import { useMemo, useState } from 'react'
import { CalendarDays, Check, ChevronDown, Clock3, ImagePlus, MapPin, Plus, RefreshCw, RotateCcw, Save, Search, Sparkles, Trash2, Users, X } from 'lucide-react'
import type { LeagueMatch, MatchEditKey, MatchEdits } from './model'
import { isFutureMatch, isPlayed, isTeamMatch, matchValue, type ApiStanding } from './model'
import { imageUrl } from './model'
import CrestImage from './CrestImage'
import { readCrestAdjustment, writeCrestAdjustment } from './crestStorage'
import type { DesignKind } from '../designs/model'
import type { Team } from '../types'
import './matches.css'
import './match-polish.css'

interface Props {
  matches: LeagueMatch[]
  standings: ApiStanding[]
  team: Team
  teamName: string
  teamAfadeId?: number
  syncing: boolean
  lastSync: string
  onSync: () => void
  onEdit: (id: string, edits: Partial<MatchEdits>) => void
  onFieldRestore: (id: string, key: MatchEditKey) => void
  onCreate: (kind: DesignKind, matchId: string) => void
  onAddManualMatch: (match: LeagueMatch) => void
  onDeleteMatch: (id: string) => void
}

const editFields: { key: MatchEditKey; label: string; type?: string }[] = [
  { key: 'round', label: 'Jornada / Fase' }, { key: 'date', label: 'Fecha', type: 'date' }, { key: 'time', label: 'Hora', type: 'time' },
  { key: 'homeName', label: 'Equipo local' }, { key: 'homeCrest', label: 'URL / Escudo local' }, { key: 'awayName', label: 'Equipo visitante' }, { key: 'awayCrest', label: 'URL / Escudo visitante' },
  { key: 'venue', label: 'Campo / Pabellón' }, { key: 'address', label: 'Dirección' }, { key: 'homeGoals', label: 'Goles local', type: 'number' }, { key: 'awayGoals', label: 'Goles visitante', type: 'number' },
]

export default function MatchCenter({
  matches,
  standings,
  team,
  teamName,
  teamAfadeId,
  syncing,
  lastSync,
  onSync,
  onEdit,
  onFieldRestore,
  onCreate,
  onAddManualMatch,
  onDeleteMatch,
}: Props) {
  const [expanded, setExpanded] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Partial<MatchEdits>>>({})
  const [filter, setFilter] = useState<'all' | 'team' | 'future' | 'played'>('team')
  const [search, setSearch] = useState('')
  const [showCrestTools, setShowCrestTools] = useState(false)
  const [creatingManual, setCreatingManual] = useState(false)
  const [actionMenuMatchId, setActionMenuMatchId] = useState<string | null>(null)

  // Formulario de nuevo partido manual
  const [manualForm, setManualForm] = useState({
    opponent: '',
    opponentCrest: '',
    location: 'home' as 'home' | 'away',
    competition: 'Amistoso',
    round: '1',
    date: new Date().toISOString().slice(0, 10),
    time: '18:00',
    venue: '',
    address: ''
  })

  const visible = useMemo(() => {
    return matches.filter((match) => {
      const isTeam = isTeamMatch(match, teamAfadeId, team)
      if (filter === 'team' && !isTeam) return false
      if (filter === 'future' && (isPlayed(match) || !isFutureMatch(match))) return false
      if (filter === 'played' && !isPlayed(match)) return false

      if (search.trim()) {
        const query = search.toLowerCase()
        const text = `${matchValue(match, 'homeName')} ${matchValue(match, 'awayName')} ${matchValue(match, 'venue')} ${matchValue(match, 'round')} ${match.group || ''}`.toLowerCase()
        if (!text.includes(query)) return false
      }
      return true
    })
  }, [matches, filter, search, teamAfadeId, team])

  const draftsFor = (match: LeagueMatch) => drafts[match.id] || {}
  const setDraft = (match: LeagueMatch, key: MatchEditKey, value: string) => setDrafts((state) => ({ ...state, [match.id]: { ...state[match.id], [key]: value } }))

  function save(match: LeagueMatch) {
    onEdit(match.id, draftsFor(match))
    setDrafts((state) => ({ ...state, [match.id]: {} }))
  }

  function restore(match: LeagueMatch, key: MatchEditKey) {
    onFieldRestore(match.id, key)
    setDrafts((state) => {
      const next = { ...(state[match.id] || {}) }
      delete next[key]
      return { ...state, [match.id]: next }
    })
  }

  function submitManualMatch(e: React.FormEvent) {
    e.preventDefault()
    if (!manualForm.opponent.trim()) return

    const myClubName = team.shortName || team.name || 'Mi Equipo'
    const newMatch: LeagueMatch = {
      id: `manual-${crypto.randomUUID()}`,
      groupId: 'manual',
      group: manualForm.competition || 'Amistoso',
      round: manualForm.round || '1',
      home: {
        teamId: manualForm.location === 'home' ? (teamAfadeId ?? null) : null,
        name: manualForm.location === 'home' ? myClubName : manualForm.opponent.trim(),
        crest: manualForm.location === 'home' ? (team.crest || '') : manualForm.opponentCrest
      },
      away: {
        teamId: manualForm.location === 'away' ? (teamAfadeId ?? null) : null,
        name: manualForm.location === 'away' ? myClubName : manualForm.opponent.trim(),
        crest: manualForm.location === 'away' ? (team.crest || '') : manualForm.opponentCrest
      },
      date: `${manualForm.date}T${manualForm.time || '12:00'}:00`,
      venue: manualForm.venue.trim(),
      address: manualForm.address.trim(),
      state: 0,
      homeGoals: null,
      awayGoals: null,
      raw: null,
      edits: {},
      updatedAt: new Date().toISOString(),
      isManual: true,
      teamOwnerId: team.id,
      competition: manualForm.competition
    }

    onAddManualMatch(newMatch)
    setCreatingManual(false)
    setManualForm({
      opponent: '',
      opponentCrest: '',
      location: 'home',
      competition: 'Amistoso',
      round: '1',
      date: new Date().toISOString().slice(0, 10),
      time: '18:00',
      venue: '',
      address: ''
    })
  }

  const pendingCount = matches.reduce((count, match) => count + [matchValue(match, 'homeName'), matchValue(match, 'awayName'), matchValue(match, 'date'), matchValue(match, 'venue')].filter((value) => !value).length, 0)

  return <div className="page-content inner-page match-page">
    <div className="page-title-row">
      <div>
        <div className="eyebrow"><span className="live-dot"/> CALENDARIO Y PARTIDOS · {team.shortName || team.name || 'EQUIPO'}</div>
        <h1>Partidos<span>.</span></h1>
        <p>Gestiona partidos de liga, copa y amistosos. Crea publicaciones para redes con un solo toque.</p>
      </div>
      <div className="match-header-actions">
        {lastSync && (
          <span className="match-last-sync-badge" title="Última sincronización con AFADE">
            Sincronizado: {new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        <button className="button-quiet" onClick={() => setShowCrestTools(!showCrestTools)}>Ajustar escudos</button>
        <button className="button-quiet" onClick={() => setCreatingManual(true)}><Plus size={15}/> Añadir partido</button>
        <button className="button-primary match-sync" disabled={syncing} onClick={onSync}>
          <RefreshCw size={15} className={syncing ? 'spin' : ''}/>
          {syncing ? 'Actualizando…' : 'Actualizar AFADE'}
        </button>
      </div>
    </div>

    {/* Formulario de creación de partido manual */}
    {creatingManual && (
      <form className="panel manual-match-form" onSubmit={submitManualMatch}>
        <div className="manual-form-head">
          <div>
            <span className="eyebrow small-eyebrow">NUEVO PARTIDO</span>
            <h2>Añadir partido manual o amistoso</h2>
          </div>
          <button type="button" className="icon-button" onClick={() => setCreatingManual(false)}><X size={17}/></button>
        </div>

        <div className="manual-form-grid">
          <label className="field">
            <span className="field-label">EQUIPO RIVAL *</span>
            <input required value={manualForm.opponent} onChange={e => setManualForm({ ...manualForm, opponent: e.target.value })} placeholder="Ej. Futsal Alcorcón"/>
          </label>

          <label className="field">
            <span className="field-label">MI EQUIPO JUEGA COMO</span>
            <select value={manualForm.location} onChange={e => setManualForm({ ...manualForm, location: e.target.value as 'home' | 'away' })}>
              <option value="home">Local (en casa)</option>
              <option value="away">Visitante (fuera)</option>
            </select>
          </label>

          <label className="field">
            <span className="field-label">COMPETICIÓN</span>
            <input value={manualForm.competition} onChange={e => setManualForm({ ...manualForm, competition: e.target.value })} placeholder="Ej. Amistoso, Copa, Liga Municipal"/>
          </label>

          <label className="field">
            <span className="field-label">JORNADA O FASE</span>
            <input value={manualForm.round} onChange={e => setManualForm({ ...manualForm, round: e.target.value })} placeholder="Ej. Jornada 1, Semifinal"/>
          </label>

          <label className="field">
            <span className="field-label">FECHA *</span>
            <input required type="date" value={manualForm.date} onChange={e => setManualForm({ ...manualForm, date: e.target.value })}/>
          </label>

          <label className="field">
            <span className="field-label">HORA</span>
            <input type="time" value={manualForm.time} onChange={e => setManualForm({ ...manualForm, time: e.target.value })}/>
          </label>

          <label className="field">
            <span className="field-label">PABELLÓN / CANCHA</span>
            <input value={manualForm.venue} onChange={e => setManualForm({ ...manualForm, venue: e.target.value })} placeholder="Ej. Polideportivo Municipal"/>
          </label>

          <label className="field">
            <span className="field-label">DIRECCIÓN (OPCIONAL)</span>
            <input value={manualForm.address} onChange={e => setManualForm({ ...manualForm, address: e.target.value })} placeholder="Calle y número"/>
          </label>
        </div>

        <div className="manual-form-actions">
          <button type="button" className="button-quiet" onClick={() => setCreatingManual(false)}>Cancelar</button>
          <button type="submit" className="button-primary"><Check size={16}/> Guardar partido</button>
        </div>
      </form>
    )}

    {/* Barra de herramientas y filtros */}
    <div className="match-toolbar">
      <div className="match-filter">
        <button className={filter === 'team' ? 'active' : ''} onClick={() => setFilter('team')}>Mi equipo <b>{matches.filter((m) => isTeamMatch(m, teamAfadeId, team)).length}</b></button>
        <button className={filter === 'future' ? 'active' : ''} onClick={() => setFilter('future')}>Próximos</button>
        <button className={filter === 'played' ? 'active' : ''} onClick={() => setFilter('played')}>Jugados</button>
        <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Todos <b>{matches.length}</b></button>
      </div>

      <div className="match-search-box">
        <Search size={14}/>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por rival o pabellón…"/>
      </div>
    </div>

    {showCrestTools && <section className="crest-tools panel"><div><b>Ajustes visuales de escudos</b><small>Se guardan por equipo y se aplican a carteles. No alteran el archivo original. El encuadre mantiene siempre el escudo completo.</small></div><div className="crest-tools-list">{standings.map(club => { const adjustment = readCrestAdjustment(club.equipo_id); return <div className="crest-tool-row" key={club.equipo_id}><CrestImage src={imageUrl(club.equipo_imagen, '120x120')} teamId={club.equipo_id} alt={club.equipo_nombre} size={36}/><b>{club.equipo_nombre.trim()}</b><label>Tamaño<input type="range" min="70" max="140" value={Math.round(adjustment.scale*100)} onChange={event=>writeCrestAdjustment(club.equipo_id,{...readCrestAdjustment(club.equipo_id),scale:Number(event.target.value)/100})}/></label><label>Horizontal<input type="range" min="-15" max="15" value={adjustment.x} onChange={event=>writeCrestAdjustment(club.equipo_id,{...readCrestAdjustment(club.equipo_id),x:Number(event.target.value)})}/></label><label>Vertical<input type="range" min="-15" max="15" value={adjustment.y} onChange={event=>writeCrestAdjustment(club.equipo_id,{...readCrestAdjustment(club.equipo_id),y:Number(event.target.value)})}/></label></div>})}</div></section>}

    {pendingCount > 0 && <div className="match-pending-note"><Clock3 size={15}/><span><b>Hay información pendiente.</b> Algunos partidos aún no tienen horario o sede confirmada. Puedes completarlos manualmente con el botón Editar.</span></div>}

    {visible.length ? <div className="match-list">{visible.map((match) => {
      const homeName = matchValue(match, 'homeName')
      const awayName = matchValue(match, 'awayName')
      const date = matchValue(match, 'date')
      const time = matchValue(match, 'time')
      const played = isPlayed(match)
      const isTeam = isTeamMatch(match, teamAfadeId, team)

      return <article className={`match-card ${isTeam ? 'team-match' : ''}`} key={match.id}>
        <div className="match-card-top">
          <span>{match.competition || `JORNADA ${matchValue(match, 'round') || '—'} · GRUPO ${match.group || '—'}`}</span>
          <div className="match-top-chips">
            {match.isManual && <b className="manual-match-chip">MANUAL</b>}
            {isTeam && <b className="team-match-chip">{teamName.toUpperCase()}</b>}
          </div>
        </div>

        <div className="match-fixture">
          <ClubSide crest={matchValue(match, 'homeCrest')} name={homeName} teamId={match.home.teamId}/>
          <div className="match-score-block">
            {played ? <strong>{matchValue(match, 'homeGoals')} <i>—</i> {matchValue(match, 'awayGoals')}</strong> : <strong className="match-vs">VS</strong>}
            <span>{date ? date.split('-').reverse().join('/') : 'Fecha pendiente'}{date && time ? ` · ${time}` : date ? ' · Hora pendiente' : ''}</span>
          </div>
          <ClubSide crest={matchValue(match, 'awayCrest')} name={awayName} teamId={match.away.teamId}/>
        </div>

        <div className="match-venue">
          <span><MapPin size={14}/>{matchValue(match, 'venue') || 'Campo pendiente'}</span>
          {matchValue(match, 'address') && <span>{matchValue(match, 'address')}</span>}
        </div>

        <div className="match-card-actions">
          <button onClick={() => setExpanded(expanded === match.id ? null : match.id)}>
            <ChevronDown size={15} className={expanded === match.id ? 'rotate' : ''}/>
            Editar datos
          </button>

          <div className="match-action-dropdown-wrap">
            <button className="button-primary" onClick={() => setActionMenuMatchId(actionMenuMatchId === match.id ? null : match.id)}>
              <ImagePlus size={15}/> Crear cartel <ChevronDown size={13}/>
            </button>

            {actionMenuMatchId === match.id && (
              <div className="match-quick-menu">
                <button onClick={() => { onCreate('matchday', match.id); setActionMenuMatchId(null) }}><Sparkles size={14}/> Cartel Matchday</button>
                <button onClick={() => { onCreate('callup', match.id); setActionMenuMatchId(null) }}><Users size={14}/> Convocatoria</button>
                <button onClick={() => { onCreate('lineup', match.id); setActionMenuMatchId(null) }}><Users size={14}/> Alineación en pista</button>
                <button onClick={() => { onCreate('result', match.id); setActionMenuMatchId(null) }}><ImagePlus size={14}/> Cartel de Resultado</button>
                <button onClick={() => { onCreate('mvp', match.id); setActionMenuMatchId(null) }}><Sparkles size={14}/> Cartel MVP</button>
              </div>
            )}
          </div>

          {match.isManual && (
            <button className="delete-match-button" title="Eliminar partido manual" onClick={() => onDeleteMatch(match.id)}>
              <Trash2 size={14}/>
            </button>
          )}
        </div>

        {expanded === match.id && <div className="match-edit-panel">
          <div className="match-edit-heading">
            <div>
              <b>Datos del encuentro</b>
              <small>Tus ediciones manuales se guardan en este dispositivo.</small>
            </div>
            <button className="button-primary" onClick={() => save(match)}><Save size={14}/> Guardar cambios</button>
          </div>
          <div className="match-edit-grid">
            {editFields.map(({ key, label, type }) => {
              const current = draftsFor(match)[key] ?? matchValue(match, key)
              const overridden = key in match.edits
              return <label key={key} className="match-edit-field">
                <span>{label}{overridden && <em>EDITADO</em>}</span>
                <div>
                  <input type={type || 'text'} value={current} onChange={(event) => setDraft(match, key, event.target.value)} placeholder="Pendiente"/>
                  {overridden && <button type="button" title="Restaurar dato original" onClick={() => restore(match, key)}><RotateCcw size={13}/></button>}
                </div>
              </label>
            })}
          </div>
        </div>}
      </article>
    })}</div> : <div className="panel match-empty">
      <CalendarDays size={26}/>
      <h2>{syncing ? 'Cargando partidos…' : 'No hay partidos que coincidan'}</h2>
      <p>{search ? 'Prueba con otro término de búsqueda o limpia el filtro.' : 'Puedes añadir un partido manual o sincronizar desde AFADE.'}</p>
      <button className="button-primary" onClick={() => setCreatingManual(true)}><Plus size={15}/> Añadir primer partido</button>
    </div>}
  </div>
}

function ClubSide({ crest, name, teamId }: { crest: string; name: string; teamId: number | null }) {
  return <div className="match-club">
    <CrestImage src={crest} teamId={teamId ?? undefined} alt={name || 'Equipo'} size={43}/>
    <b>{name || 'Equipo pendiente'}</b>
  </div>
}
