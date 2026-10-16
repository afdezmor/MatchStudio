import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'

const documentKeys = ['teams', 'players', 'designs', 'matches', 'standings', 'crest-adjustments', 'preferences'] as const
type DocumentKey = typeof documentKeys[number]
type WorkspaceSnapshot = Record<DocumentKey, unknown>
type WorkspaceDocument = { document_key: DocumentKey; payload: unknown; updated_at?: string }

const localKeys: Record<DocumentKey, string> = {
  teams: 'matchstudio.teams.v1',
  players: 'matchstudio.players.v1',
  designs: 'matchstudio.designs.v1',
  matches: 'matchstudio.afade.matches.v1',
  standings: 'matchstudio.afade.standings.v1',
  'crest-adjustments': 'matchstudio.afade.crest-adjustments.v1',
  preferences: 'matchstudio.activeTeam.v1'
}
const backupPrefix = 'matchstudio.private-backup.v1.'
const migrationPrefix = 'matchstudio.cloud-migrated.v1.'
const localOwnerKey = 'matchstudio.local-owner.v1'
const uploadedAssets = new Set<string>()
const assetUrlByPath = new Map<string, string>()
const assetPathByUrl = new Map<string, string>()
const emptySnapshot = (): WorkspaceSnapshot => ({
  teams: [],
  players: [],
  designs: [],
  matches: [],
  standings: [],
  'crest-adjustments': {},
  preferences: {}
})

function parseLocalValue<T>(key: string, fallback: T): T {
  const value = localStorage.getItem(key)
  if (!value) return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    throw new Error(`No se pudo leer el dato local "${key}". No se ha modificado ni eliminado.`)
  }
}

function readLocalSnapshot(): WorkspaceSnapshot {
  const snapshot = emptySnapshot()
  for (const key of documentKeys) {
    if (key === 'preferences') {
      snapshot.preferences = { activeTeamId: localStorage.getItem(localKeys.preferences) }
      continue
    }
    const fallback = key === 'crest-adjustments' ? {} : []
    snapshot[key] = parseLocalValue(localKeys[key], fallback)
  }
  if (!localStorage.getItem(localKeys.teams)) {
    const legacyTeam = localStorage.getItem('matchstudio.team.v1')
    if (legacyTeam) {
      try {
        snapshot.teams = [JSON.parse(legacyTeam)]
      } catch {
        throw new Error('No se pudo leer el perfil local del equipo. No se ha eliminado.')
      }
    }
  }
  return snapshot
}

function mergeRecords(localValue: unknown, cloudValue: unknown, key: DocumentKey): unknown {
  if (key === 'preferences') return { ...(localValue as Record<string, unknown>), ...(cloudValue as Record<string, unknown>) }
  if (key === 'crest-adjustments') {
    return { ...(localValue as Record<string, unknown>), ...(cloudValue as Record<string, unknown>) }
  }
  if (!Array.isArray(localValue) || !Array.isArray(cloudValue)) return cloudValue
  const idKey = key === 'standings' ? 'equipo_id' : 'id'
  const records = new Map<string, Record<string, unknown>>()
  for (const item of localValue) {
    if (item && typeof item === 'object' && idKey in item) records.set(String(item[idKey]), item)
  }
  for (const item of cloudValue) {
    if (item && typeof item === 'object' && idKey in item) records.set(String(item[idKey]), item)
  }
  return [...records.values()]
}

function replaceObjectUrlsWithAssetMarkers(value: unknown): unknown {
  if (typeof value === 'string') {
    const path = assetPathByUrl.get(value)
    return path ? `matchstudio-asset://${path}` : value
  }
  if (Array.isArray(value)) return value.map(replaceObjectUrlsWithAssetMarkers)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceObjectUrlsWithAssetMarkers(item)]))
  }
  return value
}

function writeSnapshotToLocal(snapshot: WorkspaceSnapshot): void {
  for (const key of documentKeys) {
    if (key === 'preferences') continue
    localStorage.setItem(localKeys[key], JSON.stringify(snapshot[key]))
  }
  const teams = Array.isArray(snapshot.teams) ? snapshot.teams as Array<{ id?: string }> : []
  const preferences = snapshot.preferences as { activeTeamId?: string | null }
  const activeId = preferences.activeTeamId || localStorage.getItem('matchstudio.activeTeam.v1')
  const activeTeam = teams.find((team) => team.id === activeId) || teams[0]
  if (activeTeam) {
    localStorage.setItem('matchstudio.team.v1', JSON.stringify(activeTeam))
    if (activeTeam.id) localStorage.setItem('matchstudio.activeTeam.v1', activeTeam.id)
  } else {
    localStorage.removeItem('matchstudio.team.v1')
    localStorage.removeItem('matchstudio.activeTeam.v1')
  }
  window.dispatchEvent(new Event('matchstudio:cloud-data-updated'))
}

async function dataUrlToBlob(value: string): Promise<Blob> {
  const response = await fetch(value)
  if (!response.ok) throw new Error('No se pudo preparar una imagen local para subirla a Supabase Storage.')
  return response.blob()
}

function storagePathFromUrl(value: string): string | null {
  try {
    const path = new URL(value).pathname
    const match = path.match(/\/storage\/v1\/object\/(?:sign|authenticated)\/workspace-assets\/(.+)$/)
    return match ? decodeURIComponent(match[1]) : null
  } catch {
    return null
  }
}

async function toCloudValue(value: unknown, workspaceId: string, uploads: Map<string, Promise<void>>): Promise<unknown> {
  if (typeof value === 'string') {
    const localAssetPath = assetPathByUrl.get(value)
    if (localAssetPath) return `matchstudio-asset://${localAssetPath}`
    if (value.startsWith('blob:')) {
      throw new Error('Se encontró una imagen temporal que no se puede sincronizar. Vuelve a seleccionar el archivo original.')
    }
    const marker = value.startsWith('matchstudio-asset://') ? value.slice('matchstudio-asset://'.length) : null
    const signedPath = storagePathFromUrl(value)
    const existingPath = marker || signedPath
    if (existingPath) {
      if (!existingPath.startsWith(`${workspaceId}/`)) {
        throw new Error('Se encontró una referencia de imagen perteneciente a otro espacio de trabajo.')
      }
      return `matchstudio-asset://${existingPath}`
    }
    if (!value.startsWith('data:image/')) return value

    const blob = await dataUrlToBlob(value)
    if (blob.size > 3 * 1024 * 1024) throw new Error('Una imagen supera el límite de 3 MB y no se ha subido.')
    const contentType = blob.type.toLowerCase().split(';', 1)[0].trim()
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(contentType)) {
      throw new Error(`No se admite el tipo de imagen "${contentType}" para Supabase Storage.`)
    }
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
    const hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    const extension = contentType === 'image/jpeg' ? 'jpg' : contentType.split('/')[1]
    const path = `${workspaceId}/assets/${hash}.${extension}`
    if (uploadedAssets.has(path)) return `matchstudio-asset://${path}`
    let upload = uploads.get(path)
    if (!upload) {
      const uploadTask = supabase!.storage.from('workspace-assets').upload(path, blob, {
        contentType,
        upsert: true,
        cacheControl: '31536000'
      }).then(({ error }) => {
        if (error) throw new Error(`No se pudo subir una imagen a Supabase Storage: ${error.message}`)
        uploadedAssets.add(path)
      })
      uploads.set(path, uploadTask)
      upload = uploadTask
    }
    await upload
    return `matchstudio-asset://${path}`
  }
  if (Array.isArray(value)) return Promise.all(value.map((item) => toCloudValue(item, workspaceId, uploads)))
  if (value && typeof value === 'object') {
    const entries = await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await toCloudValue(item, workspaceId, uploads)] as const))
    return Object.fromEntries(entries)
  }
  return value
}

async function toLocalValue(value: unknown): Promise<unknown> {
  if (typeof value === 'string' && value.startsWith('matchstudio-asset://')) {
    const path = value.slice('matchstudio-asset://'.length)
    const cachedUrl = assetUrlByPath.get(path)
    if (cachedUrl) return cachedUrl
    const { data, error } = await supabase!.storage.from('workspace-assets').createSignedUrl(path, 60)
    if (error) throw new Error(`No se pudo recuperar una imagen de Supabase Storage: ${error.message}`)
    const response = await fetch(data.signedUrl)
    if (!response.ok) throw new Error(`No se pudo descargar una imagen de Supabase Storage (${response.status}).`)
    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)
    assetUrlByPath.set(path, objectUrl)
    assetPathByUrl.set(objectUrl, path)
    return objectUrl
  }
  if (Array.isArray(value)) return Promise.all(value.map(toLocalValue))
  if (value && typeof value === 'object') {
    const entries = await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await toLocalValue(item)] as const))
    return Object.fromEntries(entries)
  }
  return value
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error || new Error('No se pudo preparar la imagen para la copia de seguridad.'))
    reader.readAsDataURL(blob)
  })
}

export async function materializeAssetsForExport(value: unknown): Promise<unknown> {
  if (typeof value === 'string' && assetPathByUrl.has(value)) {
    const response = await fetch(value)
    if (!response.ok) throw new Error(`No se pudo recuperar una imagen para la copia de seguridad (${response.status}).`)
    return blobToDataUrl(await response.blob())
  }
  if (Array.isArray(value)) return Promise.all(value.map(materializeAssetsForExport))
  if (value && typeof value === 'object') {
    const entries = await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await materializeAssetsForExport(item)] as const))
    return Object.fromEntries(entries)
  }
  return value
}

async function upsertSnapshot(workspaceId: string, snapshot: WorkspaceSnapshot): Promise<string> {
  const updatedAt = new Date().toISOString()
  const uploads = new Map<string, Promise<void>>()
  const rows = await Promise.all(documentKeys.map(async (document_key) => ({
    workspace_id: workspaceId,
    document_key,
    payload: await toCloudValue(snapshot[document_key], workspaceId, uploads),
    updated_at: updatedAt
  })))
  const { error } = await supabase!.from('workspace_documents').upsert(rows, { onConflict: 'workspace_id,document_key' })
  if (error) throw new Error(`No se pudieron sincronizar los datos con Supabase: ${error.message}`)
  return updatedAt
}

async function initializeWorkspace(user: User): Promise<string> {
  if (!supabase) throw new Error('Falta configurar Supabase.')

  const previousLocalOwner = localStorage.getItem(localOwnerKey)
  if (previousLocalOwner && previousLocalOwner !== user.id) {
    savePrivateBackup(previousLocalOwner)
    clearLocalWorkspaceData()
  }

  const { data: memberships, error: membershipError } = await supabase
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', user.id)
    .limit(1)
  if (membershipError) throw new Error(`No se pudo comprobar el espacio de trabajo: ${membershipError.message}`)

  let workspaceId = memberships?.[0]?.workspace_id as string | undefined
  if (!workspaceId) {
    const { data, error } = await supabase.rpc('ensure_personal_workspace')
    if (error) throw new Error(`No se pudo preparar el espacio de trabajo: ${error.message}`)
    if (typeof data !== 'string') {
      throw new Error('Supabase no devolvió un identificador válido para el espacio de trabajo.')
    }
    workspaceId = data
  }

  const { data: documents, error: documentsError } = await supabase
    .from('workspace_documents')
    .select('document_key,payload')
    .eq('workspace_id', workspaceId)
  if (documentsError) throw new Error(`No se pudieron cargar los datos en la nube: ${documentsError.message}`)

  const cloudSnapshot = emptySnapshot()
  const loadedDocumentKeys = new Set<DocumentKey>()
  for (const document of (documents || []) as WorkspaceDocument[]) {
    if (documentKeys.includes(document.document_key)) {
      cloudSnapshot[document.document_key] = await toLocalValue(document.payload)
      loadedDocumentKeys.add(document.document_key)
    }
  }
  if (loadedDocumentKeys.size < documentKeys.length) {
    const localSnapshot = readLocalSnapshot()
    for (const key of documentKeys) {
      if (!loadedDocumentKeys.has(key)) cloudSnapshot[key] = localSnapshot[key]
    }
  }

  const migrationKey = `${migrationPrefix}${user.id}.${workspaceId}`
  const backupKey = `${backupPrefix}${user.id}`
  const migrationPending = localStorage.getItem(migrationKey) !== 'complete'
  const hasBackup = localStorage.getItem(backupKey) !== null
  let snapshot = cloudSnapshot

  if (migrationPending || hasBackup || loadedDocumentKeys.size < documentKeys.length) {
    const localSnapshot = readLocalSnapshot()
    if (hasBackup) {
      const backup = JSON.parse(localStorage.getItem(backupKey) || '{}') as Partial<WorkspaceSnapshot>
      for (const key of documentKeys) {
        if (backup[key] !== undefined) {
          localSnapshot[key] = mergeRecords(localSnapshot[key], await toLocalValue(backup[key]), key)
        }
      }
    }
    for (const key of documentKeys) {
      snapshot[key] = hasBackup
        ? mergeRecords(cloudSnapshot[key], localSnapshot[key], key)
        : mergeRecords(localSnapshot[key], cloudSnapshot[key], key)
    }
    await upsertSnapshot(workspaceId, snapshot)
    localStorage.setItem(migrationKey, 'complete')
    localStorage.removeItem(backupKey)
  }

  writeSnapshotToLocal(snapshot)
  localStorage.setItem(localOwnerKey, user.id)
  return workspaceId
}

const initializations = new Map<string, Promise<string>>()
function initializeOnce(user: User): Promise<string> {
  const existing = initializations.get(user.id)
  if (existing) return existing
  const pending = initializeWorkspace(user)
  initializations.set(user.id, pending)
  void pending.then(
    () => { if (initializations.get(user.id) === pending) initializations.delete(user.id) },
    () => { if (initializations.get(user.id) === pending) initializations.delete(user.id) }
  )
  return pending
}

export function clearLocalWorkspaceData(): void {
  for (const url of assetPathByUrl.keys()) URL.revokeObjectURL(url)
  assetPathByUrl.clear()
  assetUrlByPath.clear()
  uploadedAssets.clear()
  for (const key of Object.values(localKeys)) localStorage.removeItem(key)
  localStorage.removeItem('matchstudio.team.v1')
  localStorage.removeItem('matchstudio.activeTeam.v1')
  localStorage.removeItem(localOwnerKey)
}

export function savePrivateBackup(userId: string): void {
  const snapshot = replaceObjectUrlsWithAssetMarkers(readLocalSnapshot())
  localStorage.setItem(`${backupPrefix}${userId}`, JSON.stringify(snapshot))
}

export function startWorkspaceSync(
  user: User,
  onStatus: (status: 'syncing' | 'synced' | 'error', message?: string) => void,
  onRemoteUpdate: () => void
): { ready: Promise<string>; stop: () => void; syncNow: () => Promise<void> } {
  let workspaceId = ''
  let stopped = false
  let timer = 0
  let scheduleSync: (() => void) | null = null
  let lastLocalWriteAt = 0
  let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
  let pendingSync: Promise<void> | null = null

  const syncNow = async () => {
    if (!workspaceId || !supabase) return
    if (pendingSync) return pendingSync
    pendingSync = (async () => {
      onStatus('syncing')
      try {
        lastLocalWriteAt = Date.parse(await upsertSnapshot(workspaceId, readLocalSnapshot()))
        localStorage.setItem(`${migrationPrefix}${user.id}.${workspaceId}`, 'complete')
        localStorage.setItem(localOwnerKey, user.id)
        onStatus('synced')
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudieron sincronizar los cambios.'
        onStatus('error', message)
        throw error
      } finally {
        pendingSync = null
      }
    })()
    return pendingSync
  }

  const ready = initializeOnce(user).then((id) => {
    workspaceId = id
    if (stopped || !supabase) return id

    channel = supabase
      .channel(`workspace-documents-${id}-${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'workspace_documents',
        filter: `workspace_id=eq.${id}`
      }, async (event) => {
        if (event.eventType === 'DELETE' || !event.new) return
        const row = event.new as WorkspaceDocument
        if (!documentKeys.includes(row.document_key)) return
        if (row.updated_at && Date.parse(row.updated_at) === lastLocalWriteAt) return
        try {
          const localValue = await toLocalValue(row.payload)
          const snapshot = emptySnapshot()
          for (const key of documentKeys) {
            snapshot[key] = key === 'preferences'
              ? { activeTeamId: localStorage.getItem(localKeys.preferences) }
              : parseLocalValue(localKeys[key], key === 'crest-adjustments' ? {} : [])
          }
          snapshot[row.document_key] = localValue
          writeSnapshotToLocal(snapshot)
          onRemoteUpdate()
        } catch (error) {
          onStatus('error', error instanceof Error ? error.message : 'No se pudo aplicar un cambio remoto.')
        }
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          onStatus('error', 'Se perdió la conexión de sincronización en tiempo real. Los cambios locales siguen disponibles.')
        }
      })

    scheduleSync = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { void syncNow().catch(() => undefined) }, 500)
    }
    window.addEventListener('matchstudio:data-changed', scheduleSync)
    return id
  })

  const stop = () => {
    stopped = true
    window.clearTimeout(timer)
    if (scheduleSync) window.removeEventListener('matchstudio:data-changed', scheduleSync)
    if (channel && supabase) void supabase.removeChannel(channel)
  }

  return { ready, stop, syncNow }
}
