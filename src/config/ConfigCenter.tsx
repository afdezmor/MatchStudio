import { useState } from 'react'
import { Check, Download, HardDrive, Upload } from 'lucide-react'
import type { Team, SportType } from '../types'
import { readTeams, saveTeam } from '../lib/teamStorage'
import { readDesigns, writeDesigns } from '../designs/storage'
import { readMatches, writeMatches, readStandings, writeStandings } from '../matches/storage'
import { materializeAssetsForExport } from '../lib/cloudWorkspace'

interface Props {
  team: Team
  onTeamUpdate: (updated: Team) => void
  onNotice: (message: string) => void
}

const sports: SportType[] = [
  'Fútbol Sala',
  'Fútbol 11',
  'Fútbol 7',
  'Baloncesto',
  'Balonmano',
  'Voleibol',
  'Otro'
]

export default function ConfigCenter({ team, onTeamUpdate, onNotice }: Props) {
  const [draft, setDraft] = useState<Team>(team)
  const [dirty, setDirty] = useState(false)

  // Cálculo del espacio en localStorage
  const storageUsageKb = (() => {
    try {
      let total = 0
      for (const key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          total += (localStorage[key].length * 2)
        }
      }
      return Math.round(total / 1024)
    } catch {
      return 0
    }
  })()

  function updateField<K extends keyof Team>(key: K, value: Team[K]) {
    setDraft((curr) => ({ ...curr, [key]: value }))
    setDirty(true)
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    try {
      saveTeam(draft)
      onTeamUpdate(draft)
      setDirty(false)
      onNotice('Configuración guardada correctamente.')
    } catch {
      onNotice('Error al guardar. Comprueba el espacio del navegador.')
    }
  }

  function uploadSponsorLogo(file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
      onNotice('Usa una imagen PNG, JPEG, WebP o SVG.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotice('El logo debe pesar menos de 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onerror = () => onNotice('Error al leer el logo.')
    reader.onload = () => updateField('sponsorLogo', String(reader.result))
    reader.readAsDataURL(file)
  }

  // Exportar Backup JSON completo
  async function exportBackup() {
    try {
      const data = await materializeAssetsForExport({
        app: 'MatchStudio',
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        teams: readTeams(),
        players: localStorage.getItem('matchstudio.players.v1') ? JSON.parse(localStorage.getItem('matchstudio.players.v1') || '[]') : [],
        designs: readDesigns(),
        matches: readMatches(),
        standings: readStandings()
      })
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const teamSlug = (team.shortName || team.name || 'club').toLowerCase().replace(/[^a-z0-9]/g, '_')
      a.download = `matchstudio_backup_${teamSlug}_${new Date().toISOString().slice(0, 10)}.json`
      a.href = url
      a.click()
      URL.revokeObjectURL(url)
      onNotice('Copia de seguridad descargada en archivo JSON.')
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'No se pudo generar la copia de seguridad.')
    }
  }

  // Importar Backup JSON
  function importBackup(file?: File) {
    if (!file) return
    const reader = new FileReader()
    reader.onerror = () => onNotice('Error al leer el archivo de copia de seguridad.')
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result))
        if (!data || data.app !== 'MatchStudio' || !Array.isArray(data.teams)) {
          throw new Error('El archivo no es una copia de seguridad válida de MatchStudio.')
        }

        if (window.confirm(`Se van a restaurar los datos de ${data.teams.length} equipos, ${data.players?.length || 0} jugadores y ${data.designs?.length || 0} diseños. ¿Deseas continuar?`)) {
          if (data.teams) localStorage.setItem('matchstudio.teams.v1', JSON.stringify(data.teams))
          if (data.players) localStorage.setItem('matchstudio.players.v1', JSON.stringify(data.players))
          if (data.designs) writeDesigns(data.designs)
          if (data.matches) writeMatches(data.matches)
          if (data.standings) writeStandings(data.standings)

          // Recargar equipo activo
          const restoredTeam = data.teams.find((t: Team) => t.id === team.id) || data.teams[0]
          if (restoredTeam) {
            onTeamUpdate(restoredTeam)
            setDraft(restoredTeam)
          }

          onNotice('¡Datos restaurados con éxito!')
          window.setTimeout(() => window.location.reload(), 1200)
        }
      } catch (err) {
        onNotice(err instanceof Error ? err.message : 'Error al procesar el archivo JSON.')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div className="page-content inner-page config-page">
      <div className="page-title-row">
        <div>
          <div className="eyebrow"><span className="live-dot"/> AJUSTES Y PREPARACIÓN COMERCIAL</div>
          <h1>Configuración<span>.</span></h1>
          <p>Personaliza tu deporte, categoría, patrocinadores y gestiona copias de seguridad de tus datos.</p>
        </div>
      </div>

      <div className="config-grid">
        {/* Formulario de Parámetros del Club */}
        <form className="panel config-card" onSubmit={handleSave}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow small-eyebrow">PARÁMETROS DEL EQUIPO</span>
              <h2>Deporte, Categoría y Competición</h2>
            </div>
            {dirty && <span className="unsaved-badge">Cambios pendientes de guardar</span>}
          </div>

          <div className="form-layout">
            <div className="field-grid">
              <label className="field">
                <span className="field-label">DEPORTE PRINCIPAL</span>
                <select value={draft.sport || 'Fútbol Sala'} onChange={e => updateField('sport', e.target.value)}>
                  {sports.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <small>Adapta automáticamente las posiciones en la plantilla y la alineación.</small>
              </label>

              <label className="field">
                <span className="field-label">CATEGORÍA O DIVISIÓN</span>
                <input value={draft.category || ''} onChange={e => updateField('category', e.target.value)} placeholder="Ej. Senior Masculino, Juvenil A, Regional Preferente"/>
              </label>

              <label className="field">
                <span className="field-label">TEMPORADA</span>
                <input value={draft.season || ''} onChange={e => updateField('season', e.target.value)} placeholder="Ej. Temporada 26/27"/>
              </label>

              <label className="field">
                <span className="field-label">GRUPO AFADE (API)</span>
                <input value={draft.afadeGroupId || '2030'} onChange={e => updateField('afadeGroupId', e.target.value)} placeholder="Ej. 2030"/>
                <small>Permite vincular este club al grupo correspondiente de la liga.</small>
              </label>
            </div>

            <div className="sponsor-config-section">
              <span className="field-label">PATROCINADOR OFICIAL PRINCIPAL</span>
              <div className="two-fields">
                <label className="field">
                  <span className="field-label">NOMBRE DEL PATROCINADOR</span>
                  <input value={draft.sponsorName || ''} onChange={e => updateField('sponsorName', e.target.value)} placeholder="Ej. Iberia Sports, Construcciones Norte"/>
                </label>

                <div className="field">
                  <span className="field-label">LOGOTIPO DEL PATROCINADOR</span>
                  <div className="sponsor-upload-row">
                    <label className="button-quiet photo-upload">
                      <Upload size={13}/> {draft.sponsorLogo ? 'Cambiar logo' : 'Subir logo'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={e => uploadSponsorLogo(e.target.files?.[0])}/>
                    </label>
                    {draft.sponsorLogo && (
                      <button type="button" className="player-remove-photo" onClick={() => updateField('sponsorLogo', '')}>
                        Quitar
                      </button>
                    )}
                  </div>
                  {draft.sponsorLogo && (
                    <img className="sponsor-logo-preview" src={draft.sponsorLogo} alt="Logo patrocinador"/>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <span><span className="privacy-dot"/> Los datos se conservan localmente en tu navegador.</span>
            <button className="button-primary" type="submit" disabled={!dirty}>
              <Check size={16}/> Guardar ajustes
            </button>
          </div>
        </form>

        {/* Respaldo y Gestión Comercial de Datos */}
        <div className="panel config-card">
          <div className="panel-heading">
            <div>
              <span className="eyebrow small-eyebrow">COPIAS DE SEGURIDAD</span>
              <h2>Respaldo y Migración de Datos</h2>
            </div>
          </div>

          <p className="config-desc">
            Exporta todos tus equipos, jugadores, partidos y diseños a un archivo JSON para tener un respaldo seguro o trasladar MatchStudio a otro dispositivo sin depender de servidores externos.
          </p>

          <div className="backup-actions">
            <button type="button" className="button-primary backup-button" onClick={exportBackup}>
              <Download size={16}/> Exportar copia de seguridad (JSON)
            </button>

            <label className="button-quiet backup-button import-label">
              <Upload size={16}/> Restaurar copia de seguridad (JSON)
              <input type="file" accept=".json,application/json" onChange={e => importBackup(e.target.files?.[0])}/>
            </label>
          </div>

          <div className="storage-info-box">
            <div className="storage-metric">
              <HardDrive size={18}/>
              <div>
                <strong>{storageUsageKb} KB utilizados</strong>
                <small>Espacio ocupado en almacenamiento local del navegador</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
