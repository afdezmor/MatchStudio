import { useMemo, useState } from 'react'
import { Check, Pencil, Plus, Search, Shield, Trash2, Upload, UserRound, Users, X, Award } from 'lucide-react'
import type { Player, PlayerPosition, Team } from '../types'
import { savePlayers } from '../lib/playerStorage'
import './players.css'

const futsalPositions: PlayerPosition[] = ['Portero', 'Cierre', 'Ala', 'Pívot']
const footballPositions: PlayerPosition[] = ['Portero', 'Defensa', 'Centrocampista', 'Delantero']
const basketPositions: PlayerPosition[] = ['Base', 'Escolta', 'Alero', 'Ala-Pívot', 'Pívot']
const defaultPositions: PlayerPosition[] = ['Portero', 'Cierre', 'Ala', 'Pívot', 'Base', 'Alero', 'Defensa', 'Centrocampista', 'Delantero']

function getSportPositions(sport?: string): PlayerPosition[] {
  if (!sport) return futsalPositions
  const s = sport.toLowerCase()
  if (s.includes('sala')) return futsalPositions
  if (s.includes('basket') || s.includes('baloncesto')) return basketPositions
  if (s.includes('11') || s.includes('7') || s.includes('fútbol')) return footballPositions
  return defaultPositions
}

const blank = (teamId: string, sport?: string): Player => {
  const sportPos = getSportPositions(sport)
  return {
    id: crypto.randomUUID(),
    teamId,
    name: '',
    shortName: '',
    number: 1,
    position: sportPos[0] || 'Jugador',
    photo: '',
    regularCaptain: false,
    viceCaptain: false,
    active: true
  }
}

export default function PlayerRoster({
  team,
  players,
  onPlayersChange,
  onNotice
}: {
  team: Team
  players: Player[]
  onPlayersChange: (players: Player[]) => void
  onNotice: (message: string) => void
}) {
  const [form, setForm] = useState<Player | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'Todos' | string>('Todos')
  const [showInactive, setShowInactive] = useState(false)

  const positions = useMemo(() => getSportPositions(team.sport), [team.sport])

  const visible = useMemo(() => {
    return players
      .filter((player) => (showInactive || player.active) && (filter === 'Todos' || player.position === filter) && `${player.name} ${player.shortName} ${player.number}`.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => a.number - b.number)
  }, [players, showInactive, filter, search])

  const activePlayers = players.filter((p) => p.active)
  const goalkeepers = activePlayers.filter((p) => p.position.toLowerCase().includes('portero'))
  const captains = activePlayers.filter((p) => p.regularCaptain || p.viceCaptain)

  function commit(next: Player[]) {
    try {
      savePlayers(team.id, next)
      onPlayersChange(next)
      return true
    } catch {
      onNotice('No se pudo guardar la plantilla. Comprueba el espacio disponible del navegador.')
      return false
    }
  }

  function savePlayer(event: React.FormEvent) {
    event.preventDefault()
    if (!form) return
    const clean: Player = {
      ...form,
      name: form.name.trim(),
      shortName: form.shortName.trim() || form.name.trim()
    }
    if (clean.active && players.some((player) => player.active && player.number === clean.number && player.id !== clean.id)) {
      onNotice(`El dorsal ${clean.number} ya está asignado a otro jugador activo.`)
      return
    }
    if (commit([clean, ...players.filter((player) => player.id !== clean.id)])) {
      setForm(null)
      onNotice('Jugador guardado en la plantilla.')
    }
  }

  function toggleActive(player: Player) {
    const updated = { ...player, active: !player.active }
    if (updated.active && players.some((item) => item.id !== player.id && item.active && item.number === player.number)) {
      onNotice(`No puedes reactivar el dorsal ${player.number}: ya está en uso.`)
      return
    }
    if (commit(players.map((item) => item.id === player.id ? updated : item))) {
      onNotice(updated.active ? 'Jugador reactivado.' : 'Jugador desactivado. Se conserva en los diseños guardados.')
    }
  }

  function remove(player: Player) {
    if (!window.confirm(`¿Eliminar a ${player.name}? Sus datos ya guardados en diseños se conservarán.`)) return
    if (commit(players.filter((item) => item.id !== player.id))) {
      onNotice('Jugador eliminado de la plantilla.')
    }
  }

  function upload(file?: File) {
    if (!file || !form) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onNotice('Usa una fotografía PNG, JPEG o WebP.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotice('La fotografía debe pesar menos de 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onerror = () => onNotice('No se pudo leer la fotografía.')
    reader.onload = () => setForm((current) => current ? { ...current, photo: String(reader.result) } : current)
    reader.readAsDataURL(file)
  }

  return <div className="page-content roster-page">
    <div className="page-title-row">
      <div>
        <div className="eyebrow"><span className="live-dot"/> PLANTILLA · {team.shortName || team.name || 'MI EQUIPO'}</div>
        <h1>Jugadores<span>.</span></h1>
        <p>Gestiona los dorsales, fotos y posiciones de tu equipo para convocatorias y alineaciones.</p>
      </div>
      <button className="button-primary" onClick={() => setForm(blank(team.id, team.sport))}>
        <Plus size={16}/> Añadir jugador
      </button>
    </div>

    {/* Resumen numérico de plantilla */}
    <div className="roster-metrics-bar">
      <div className="metric-chip">
        <Users size={14}/>
        <span><b>{activePlayers.length}</b> activos</span>
      </div>
      <div className="metric-chip">
        <Shield size={14}/>
        <span><b>{goalkeepers.length}</b> {team.sport?.toLowerCase().includes('basket') ? 'bases' : 'porteros'}</span>
      </div>
      <div className="metric-chip">
        <Award size={14}/>
        <span><b>{captains.length}</b> capitanes</span>
      </div>
    </div>

    {form && <form className="player-form panel" onSubmit={savePlayer}>
      <div className="player-form-heading">
        <div>
          <span className="eyebrow small-eyebrow">FICHA DEL JUGADOR</span>
          <h2>{players.some((player) => player.id === form.id) ? 'Editar jugador' : 'Nuevo jugador'}</h2>
        </div>
        <button type="button" className="icon-button" onClick={() => setForm(null)} aria-label="Cerrar"><X size={17}/></button>
      </div>

      <div className="player-form-grid">
        <div className="player-photo-edit">
          <div className="player-photo-preview" style={{ borderColor: team.primaryColor || '#d6ff4f' }}>
            {form.photo ? (
              <img src={form.photo} alt="Fotografía del jugador"/>
            ) : (
              <div className="player-fallback-avatar">
                <span className="player-fallback-num">#{form.number || '0'}</span>
              </div>
            )}
          </div>
          <label className="button-quiet photo-upload">
            <Upload size={13}/>{form.photo ? 'Cambiar imagen' : 'Subir imagen'}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => upload(event.target.files?.[0])}/>
          </label>
          {form.photo && <button type="button" className="player-remove-photo" onClick={() => setForm({ ...form, photo: '' })}>Quitar foto</button>}
        </div>

        <div className="player-fields">
          <label className="field">
            <span className="field-label">NOMBRE COMPLETO *</span>
            <input required maxLength={60} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Nombre y apellidos"/>
          </label>

          <label className="field">
            <span className="field-label">NOMBRE PARA CARTELES</span>
            <input maxLength={32} value={form.shortName} onChange={(event) => setForm({ ...form, shortName: event.target.value })} placeholder="Se usará en alineaciones y convocatorias"/>
          </label>

          <label className="field">
            <span className="field-label">DORSAL *</span>
            <input required type="number" min="0" max="99" value={form.number} onChange={(event) => setForm({ ...form, number: Number(event.target.value) })}/>
          </label>

          <label className="field">
            <span className="field-label">POSICIÓN HABITUAL</span>
            <select value={form.position} onChange={(event) => setForm({ ...form, position: event.target.value })}>
              {positions.map((position) => <option key={position} value={position}>{position}</option>)}
            </select>
          </label>

          <div className="roster-roles-checkboxes">
            <label className="captain-check">
              <input type="checkbox" checked={form.regularCaptain} onChange={(event) => setForm({ ...form, regularCaptain: event.target.checked, viceCaptain: event.target.checked ? false : form.viceCaptain })}/>
              <span>Capitán del equipo (C)</span>
            </label>
            <label className="captain-check">
              <input type="checkbox" checked={form.viceCaptain || false} onChange={(event) => setForm({ ...form, viceCaptain: event.target.checked, regularCaptain: event.target.checked ? false : form.regularCaptain })}/>
              <span>Segundo Capitán (SC)</span>
            </label>
          </div>
        </div>
      </div>

      <div className="player-form-actions">
        <button type="button" className="button-quiet" onClick={() => setForm(null)}>Cancelar</button>
        <button className="button-primary"><Check size={16}/> Guardar jugador</button>
      </div>
    </form>}

    <div className="roster-toolbar">
      <label className="roster-search">
        <Search size={15}/>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar nombre o dorsal…"/>
      </label>

      <select value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="Todos">Todas las posiciones ({players.length})</option>
        {positions.map((position) => <option key={position} value={position}>{position}</option>)}
      </select>

      <label className="inactive-toggle">
        <input type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)}/>
        <span>Ver inactivos</span>
      </label>
    </div>

    {visible.length ? <div className="player-grid">
      {visible.map((player) => (
        <article className={`player-card panel ${player.active ? '' : 'is-inactive'}`} key={player.id}>
          <div className="player-card-photo" style={{ background: `linear-gradient(135deg, ${team.primaryColor}22, ${team.secondaryColor || '#111'})` }}>
            {player.photo ? (
              <img src={player.photo} alt={`Foto de ${player.name}`}/>
            ) : (
              <div className="player-avatar-fallback">
                <span className="fallback-initials">{(player.shortName || player.name).slice(0, 2).toUpperCase()}</span>
              </div>
            )}
            <b style={{ background: team.primaryColor, color: '#111' }}>{player.number}</b>
          </div>

          <div className="player-card-info">
            <div className="player-card-name">
              <strong>{player.shortName || player.name}</strong>
              {player.regularCaptain && <span className="captain-badge" title="Capitán">C</span>}
              {player.viceCaptain && <span className="subcaptain-badge" title="Segundo Capitán">SC</span>}
            </div>
            <div className="player-position">
              <Shield size={12}/> {player.position}
            </div>
            <div className={`player-status ${player.active ? 'active' : ''}`}>
              {player.active ? 'ACTIVO' : 'INACTIVO'}
            </div>
          </div>

          <div className="player-card-actions">
            <button title="Editar" onClick={() => setForm(player)}><Pencil size={14}/></button>
            <button title={player.active ? 'Desactivar' : 'Reactivar'} onClick={() => toggleActive(player)}>
              {player.active ? <X size={14}/> : <Check size={14}/>}
            </button>
            <button title="Eliminar" onClick={() => remove(player)}><Trash2 size={14}/></button>
          </div>
        </article>
      ))}
    </div> : <div className="roster-empty panel">
      <span className="saved-empty-icon"><UserRound size={24}/></span>
      <span className="eyebrow small-eyebrow">PLANTILLA</span>
      <h2>{players.length ? 'No hay jugadores con esos filtros.' : 'Añade a los jugadores de tu equipo.'}</h2>
      <p>{players.length ? 'Prueba a cambiar el filtro o limpiar el buscador.' : 'Crea tus jugadores una sola vez y úsalos en todos tus carteles deportivos.'}</p>
      {!players.length && <button className="button-primary" onClick={() => setForm(blank(team.id, team.sport))}><Plus size={15}/> Añadir primer jugador</button>}
    </div>}
  </div>
}
