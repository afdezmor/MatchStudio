import { useEffect, useRef, useState } from 'react'
import { Copy, Download, Edit3, ImagePlus, Trash2 } from 'lucide-react'
import type { Team } from '../types'
import Poster from './Poster'
import { kindLabels, templateLabels, type SavedDesign } from './model'
import { readDesigns, writeDesigns } from './storage'
import { downloadPoster } from './export'

export default function SavedDesigns({ teamId, onEdit, onNotice }: { teamId: string; onEdit: (id: string) => void; onNotice: (message: string) => void }) {
  const [designs, setDesigns] = useState<SavedDesign[]>(() => readDesigns(teamId))
  useEffect(() => setDesigns(readDesigns(teamId)), [teamId])

  function commit(next: SavedDesign[]): boolean {
    try {
      const otherTeams = readDesigns().filter((design) => design.teamId !== teamId)
      writeDesigns([...otherTeams, ...next]); setDesigns(next); return true
    } catch { onNotice('No se pudo actualizar la biblioteca. Comprueba el espacio disponible.'); return false }
  }
  function duplicate(design: SavedDesign) {
    const now = new Date().toISOString()
    if (commit([{ ...design, id: crypto.randomUUID(), name: `${design.name} (copia)`, createdAt: now, updatedAt: now }, ...designs])) onNotice('Diseño duplicado.')
  }
  function remove(design: SavedDesign) {
    if (!window.confirm(`¿Eliminar «${design.name}»? Esta acción no se puede deshacer.`)) return
    if (commit(designs.filter((item) => item.id !== design.id))) onNotice('Diseño eliminado.')
  }
  function rename(design: SavedDesign, nextName: string) {
    if (!nextName.trim()) { onNotice('Escribe un nombre para guardar el cambio.'); return }
    if (commit(designs.map((item) => item.id === design.id ? { ...item, name: nextName.trim(), updatedAt: new Date().toISOString() } : item))) onNotice('Nombre actualizado.')
  }

  return <div className="page-content inner-page saved-page"><div className="page-title-row"><div><div className="eyebrow"><span className="live-dot"/> TU BIBLIOTECA LOCAL</div><h1>Mis diseños<span>.</span></h1><p>Diseños editables guardados en este dispositivo.</p></div></div>
    {designs.length ? <div className="saved-grid">{designs.map((design) => <SavedCard key={design.id} design={design} onEdit={() => onEdit(design.id)} onDuplicate={() => duplicate(design)} onDelete={() => remove(design)} onRename={(name) => rename(design, name)} onDownload={onNotice}/>)}</div> : <div className="saved-empty panel"><span className="saved-empty-icon"><ImagePlus size={24}/></span><span className="eyebrow small-eyebrow">TU ESTUDIO TE ESPERA</span><h2>Aquí aparecerán tus carteles.</h2><p>Crea un Matchday, una convocatoria, una alineación, un resultado o un MVP. Podrás volver a editar cada diseño cuando quieras.</p></div>}
  </div>
}

function SavedCard({ design, onEdit, onDuplicate, onDelete, onRename, onDownload }: { design: SavedDesign; onEdit: () => void; onDuplicate: () => void; onDelete: () => void; onRename: (name: string) => void; onDownload: (message: string) => void }) {
  const posterRef = useRef<HTMLElement>(null)
  const [busy, setBusy] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(design.name)

  const ratio = design.fields.aspectRatio || design.aspectRatio || 'stories'

  async function download() {
    if (!posterRef.current) return
    setBusy(true)
    try {
      const { width, height } = await downloadPoster(posterRef.current, design.name, ratio)
      onDownload(`PNG descargado con éxito (${width} × ${height} px).`)
    } catch (error) {
      onDownload(error instanceof Error ? error.message : 'No se pudo exportar el PNG.')
    } finally {
      setBusy(false)
    }
  }

  const date = new Date(design.updatedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
  const team: Team = design.teamSnapshot

  return <article className="saved-card panel">
    <button className={`saved-thumb ${ratio === 'square' ? 'thumb-square' : ''}`} onClick={onEdit} aria-label={`Editar ${design.name}`}>
      <Poster ref={posterRef} kind={design.kind} template={design.template} fields={design.fields} team={team}/>
    </button>
    <div className="saved-meta">
      <div className="saved-tags">
        <span>{kindLabels[design.kind]}</span>
        <i>·</i>
        <span>{templateLabels[design.template]}</span>
        <i>·</i>
        <span className="ratio-tag">{ratio === 'square' ? '1:1' : '9:16'}</span>
      </div>
      <strong>{design.name}</strong>
    </div>
    <div className="saved-actions">
      <button onClick={onEdit}><Edit3 size={14}/> Editar</button>
      <button onClick={() => setRenaming(true)}>Renombrar</button>
      <button onClick={onDuplicate}><Copy size={14}/> Duplicar</button>
      <button disabled={busy} onClick={download}><Download size={14}/>{busy ? 'Exportando…' : 'PNG'}</button>
      <button className="delete-action" onClick={onDelete}><Trash2 size={14}/></button>
    </div>
    <span className="saved-date">Actualizado el {date}</span>
    {renaming && <div className="rename-overlay"><label>Nuevo nombre<input autoFocus value={name} maxLength={60} onChange={(event) => setName(event.target.value)}/></label><button className="button-quiet" onClick={() => setRenaming(false)}>Cancelar</button><button className="button-primary" onClick={() => { onRename(name); setRenaming(false) }}>Guardar</button></div>}
  </article>
}

