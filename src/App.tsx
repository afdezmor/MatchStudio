import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  ImagePlus,
  Instagram,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Shield,
  Sparkles,
  Trophy,
  Upload,
  Users,
  X
} from 'lucide-react'
import type { Player, Team } from './types'
import { addTeam, readTeam, readTeams, saveTeam, selectTeam } from './lib/teamStorage'
import { readPlayers } from './lib/playerStorage'
import PlayerRoster from './players/PlayerRoster'
import DesignStudio from './designs/DesignStudio'
import SavedDesigns from './designs/SavedDesigns'
import Poster from './designs/Poster'
import { kindLabels, type DesignKind } from './designs/model'
import { readDesigns } from './designs/storage'
import MatchCenter from './matches/MatchCenter'
import { readMatches, readStandings, writeMatches } from './matches/storage'
import { syncAfade } from './matches/api'
import {
  isFutureMatch,
  isPlayed,
  isTeamMatch,
  matchValue,
  resolveAfadeTeamId,
  type ApiStanding,
  type LeagueMatch,
  type MatchEditKey,
  type MatchEdits
} from './matches/model'
import CrestImage from './matches/CrestImage'
import ConfigCenter from './config/ConfigCenter'

type Section =
  | 'Inicio'
  | 'Mi equipo'
  | 'Plantilla'
  | 'Partidos y convocatorias'
  | 'Crear diseño'
  | 'Mis diseños'
  | 'Configuración'

const nav: { label: Section; icon: typeof LayoutDashboard; group: string }[] = [
  { label: 'Inicio', icon: LayoutDashboard, group: 'ESPACIO DE EQUIPO' },
  { label: 'Mi equipo', icon: Shield, group: 'ESPACIO DE EQUIPO' },
  { label: 'Plantilla', icon: Users, group: 'GESTIÓN' },
  { label: 'Partidos y convocatorias', icon: CalendarDays, group: 'GESTIÓN' },
  { label: 'Crear diseño', icon: Sparkles, group: 'ESTUDIO' },
  { label: 'Mis diseños', icon: ImagePlus, group: 'ESTUDIO' },
  { label: 'Configuración', icon: Settings2, group: 'OTROS' }
]

export default function App({
  onSignOut,
  cloudStatus,
  cloudStatusMessage,
  onCloudRetry
}: {
  onSignOut: () => void
  cloudStatus: 'syncing' | 'synced' | 'error'
  cloudStatusMessage: string
  onCloudRetry: () => void
}) {
  const [team, setTeam] = useState<Team>(() => readTeam())
  const [teams, setTeams] = useState<Team[]>(() => readTeams())
  const [teamMenu, setTeamMenu] = useState(false)
  const [players, setPlayers] = useState<Player[]>(() => readPlayers(team.id))
  const [matches, setMatches] = useState<LeagueMatch[]>(() => readMatches())
  const [standings, setStandings] = useState<ApiStanding[]>(() => readStandings())
  const [syncingMatches, setSyncingMatches] = useState(false)
  const [designMatchId, setDesignMatchId] = useState<string | null>(null)
  const [section, setSection] = useState<Section>('Inicio')
  const [editing, setEditing] = useState(false)
  const [designToEdit, setDesignToEdit] = useState<string | null>(null)
  const [draft, setDraft] = useState(team)
  const [notice, setNotice] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)

  const initials = (team.shortName || team.name || 'MS').slice(0, 2).toUpperCase()
  const lastMatchSync = localStorage.getItem('matchstudio.afade.syncedAt') || ''

  // Atajo de teclado global ⌘ K o Ctrl+K
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen((prev) => !prev)
      }
      if (e.key === 'Escape') {
        setCommandPaletteOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    function refreshFromCloud() {
      const nextTeam = readTeam()
      setTeams(readTeams())
      setTeam(nextTeam)
      setDraft((current) => editing ? current : nextTeam)
      setPlayers(readPlayers(nextTeam.id))
      setMatches(readMatches())
      setStandings(readStandings())
    }
    window.addEventListener('matchstudio:refresh-app-data', refreshFromCloud)
    return () => window.removeEventListener('matchstudio:refresh-app-data', refreshFromCloud)
  }, [editing])

  async function refreshMatches(reportSuccess = true) {
    setSyncingMatches(true)
    try {
      const groupId = team.afadeGroupId || '2030'
      const result = await syncAfade(groupId)
      setMatches(result.matches)
      setStandings(result.standings)
      if (reportSuccess) {
        setNotice(`AFADE actualizado: ${result.count} partidos y ${result.standings.length} equipos.`)
      }
    } catch (error) {
      setNotice(
        error instanceof TypeError
          ? 'No se pudo conectar con AFADE. Se conservan los últimos datos válidos.'
          : error instanceof Error
            ? error.message
            : 'No se pudo actualizar AFADE. Se conservan los últimos datos válidos.'
      )
    } finally {
      setSyncingMatches(false)
    }
  }

  useEffect(() => {
    if (section === 'Partidos y convocatorias' || section === 'Inicio') {
      void refreshMatches(false)
    }
  }, [section])

  function switchTeam(next: Team) {
    const selected = selectTeam(next.id)
    setTeam(selected)
    setTeams(readTeams())
    setDraft(selected)
    setPlayers(readPlayers(selected.id))
    setDesignToEdit(null)
    setDesignMatchId(null)
    setEditing(false)
    setTeamMenu(false)
    void refreshMatches(false)
  }

  function createTeam() {
    const created = addTeam()
    setTeam(created)
    setTeams(readTeams())
    setDraft(created)
    setPlayers(readPlayers(created.id))
    setEditing(true)
    setSection('Mi equipo')
    setTeamMenu(false)
  }

  function editMatch(id: string, edits: Partial<MatchEdits>) {
    const updated = matches.map((match) =>
      match.id === id
        ? {
            ...match,
            edits: { ...match.edits, ...edits },
            updatedAt: new Date().toISOString()
          }
        : match
    )
    writeMatches(updated)
    setMatches(updated)
    setNotice('Cambios guardados en este dispositivo.')
  }

  function restoreMatchField(id: string, key: MatchEditKey) {
    const updated = matches.map((match) => {
      if (match.id !== id) return match
      const edits = { ...match.edits }
      delete edits[key]
      return { ...match, edits, updatedAt: new Date().toISOString() }
    })
    writeMatches(updated)
    setMatches(updated)
  }

  function addManualMatch(newMatch: LeagueMatch) {
    const updated = [newMatch, ...matches]
    writeMatches(updated)
    setMatches(updated)
    setNotice('Partido manual añadido con éxito.')
  }

  function deleteMatch(id: string) {
    if (!window.confirm('¿Deseas eliminar este partido?')) return
    const updated = matches.filter((m) => m.id !== id)
    writeMatches(updated)
    setMatches(updated)
    setNotice('Partido eliminado.')
  }

  function openEditor() {
    setDraft(team)
    setEditing(true)
    setSection('Mi equipo')
  }

  function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    const updated = {
      ...draft,
      name: draft.name.trim(),
      shortName: draft.shortName.trim()
    }
    try {
      saveTeam(updated)
      setTeam(updated)
      setTeams(readTeams())
      setNotice('Perfil del equipo guardado correctamente.')
      setEditing(false)
    } catch {
      setNotice('No se pudo guardar. Comprueba el espacio disponible del navegador.')
    }
    window.setTimeout(() => setNotice(''), 3500)
  }

  function uploadCrest(file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
      setNotice('Usa una imagen PNG, JPEG, WebP o SVG.')
      return
    }
    if (file.size > 3 * 1024 * 1024) {
      setNotice('El archivo supera los 3 MB. Elige una imagen más ligera.')
      return
    }
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader()
      reader.onload = () => {
        try {
          const parsed = new DOMParser().parseFromString(String(reader.result), 'image/svg+xml')
          if (parsed.querySelector('parsererror')) throw Error()
          parsed.querySelectorAll('script,foreignObject,iframe,object,embed').forEach((node) => node.remove())
          parsed.querySelectorAll('*').forEach((node) => {
            for (const attr of [...node.attributes]) {
              if (
                attr.name.toLowerCase().startsWith('on') ||
                ((attr.name === 'href' || attr.name === 'xlink:href') &&
                  !attr.value.startsWith('#') &&
                  !attr.value.startsWith('data:image/'))
              ) {
                node.removeAttribute(attr.name)
              }
            }
          })
          const svg = new XMLSerializer().serializeToString(parsed.documentElement)
          setDraft((current) => ({
            ...current,
            crest: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
          }))
        } catch {
          setNotice('No se pudo leer el SVG. Comprueba que el archivo sea válido.')
        }
      }
      reader.readAsText(file)
      return
    }
    const reader = new FileReader()
    reader.onload = () => setDraft((current) => ({ ...current, crest: String(reader.result) }))
    reader.readAsDataURL(file)
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <button
          className="brand"
          onClick={() => {
            setDesignToEdit(null)
            setSection('Inicio')
            setMobileOpen(false)
          }}
        >
          <span className="brand-mark">
            <span />
          </span>
          <span className="brand-name">
            match<span>studio</span>
          </span>
          <span className="brand-beta">PRO</span>
        </button>

        <div className="team-menu-wrap">
          <button className="team-switcher" onClick={() => setTeamMenu(!teamMenu)}>
            <div
              className="team-avatar"
              style={{ background: team.crest ? 'transparent' : team.primaryColor }}
            >
              {team.crest ? <img src={team.crest} alt="" /> : initials}
            </div>
            <div className="team-switch-copy">
              <strong>{team.shortName || 'Tu equipo'}</strong>
              <span>{team.sport || 'Club Deportivo'}</span>
            </div>
            <ChevronDown size={15} />
          </button>
          {teamMenu && (
            <div className="team-menu">
              {teams.map((item) => (
                <button
                  key={item.id}
                  className={item.id === team.id ? 'selected' : ''}
                  onClick={() => switchTeam(item)}
                >
                  <span>
                    {item.crest ? (
                      <img src={item.crest} alt="" />
                    ) : (
                      item.shortName.slice(0, 2).toUpperCase() || 'MS'
                    )}
                  </span>
                  <b>{item.shortName || item.name || 'Equipo sin nombre'}</b>
                </button>
              ))}
              <button className="team-menu-add" onClick={createTeam}>
                <Plus size={14} /> Añadir equipo
              </button>
            </div>
          )}
        </div>

        <nav className="side-nav">
          {['ESPACIO DE EQUIPO', 'GESTIÓN', 'ESTUDIO', 'OTROS'].map((group) => (
            <div className="nav-group" key={group}>
              <p className="nav-heading">{group}</p>
              {nav
                .filter((item) => item.group === group)
                .map(({ label, icon: Icon }) => (
                  <button
                    key={label}
                    className={`nav-item ${section === label ? 'active' : ''}`}
                    onClick={() => {
                      setSection(label)
                      setDesignToEdit(null)
                      if (label !== 'Mi equipo') setEditing(false)
                      setMobileOpen(false)
                    }}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                    {label === 'Crear diseño' && (
                      <span className="nav-plus">
                        <Plus size={13} />
                      </span>
                    )}
                  </button>
                ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="season-card">
            <div className="season-icon">
              <Trophy size={16} />
            </div>
            <div>
              <strong>{team.season || 'Temporada 26/27'}</strong>
              <span>{team.category || 'Tu historia empieza aquí'}</span>
            </div>
            <ArrowUpRight size={14} />
          </div>
          <button className="help-link" onClick={() => setNotice('MatchStudio: Aplicación profesional para identidad deportiva.')}>
            <CircleHelp size={16} /> Centro de ayuda <ArrowUpRight size={13} />
          </button>
          <div className="user-row">
            <div className="user-avatar" style={{ background: team.primaryColor || '#d6ff4f' }}>
              {initials}
            </div>
            <div>
              <strong>{team.shortName || 'Mi Club'}</strong>
              <span>Edición Comercial</span>
            </div>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Cerrar menú"
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileOpen(true)}>
            <Menu size={20} />
          </button>
          <div className="breadcrumbs">
            <span>MatchStudio</span>
            <span className="crumb-slash">/</span>
            <strong>{section}</strong>
          </div>
          <div className="top-actions">
            <button
              className="search-button"
              onClick={() => setCommandPaletteOpen(true)}
              title="Abrir buscador rápido"
            >
              <Search size={16} />
              <span>Buscar</span>
              <kbd>⌘ K</kbd>
            </button>
            <div className={`cloud-status-inline ${cloudStatus === 'error' ? 'is-error' : ''}`} role="status" title={cloudStatusMessage || undefined}>
              <span className={cloudStatus === 'syncing' ? 'cloud-pulse' : ''}/>
              <span>{cloudStatus === 'syncing' ? 'Sincronizando' : cloudStatus === 'error' ? 'Error nube' : 'En nube'}</span>
              {cloudStatus === 'error' && <button onClick={onCloudRetry}>Reintentar</button>}
            </div>
            <span className="top-divider" />
            <div className="top-user" style={{ background: team.primaryColor || '#d6ff4f' }}>
              {initials}
            </div>
            <button className="signout-button" onClick={onSignOut} title="Cerrar sesión" aria-label="Cerrar sesión">
              <LogOut size={16}/>
            </button>
          </div>
        </header>

        {section === 'Inicio' ? (
          <Dashboard
            team={team}
            players={players}
            matches={matches}
            standings={standings}
            onRefresh={() => void refreshMatches()}
            syncing={syncingMatches}
            onSetup={openEditor}
            onNavigate={(next) => {
              if (next === 'Crear diseño') setDesignToEdit(null)
              setSection(next)
            }}
          />
        ) : section === 'Mi equipo' ? (
          <TeamPage
            team={editing ? draft : team}
            playersCount={players.length}
            standings={standings}
            editing={editing}
            setEditing={setEditing}
            setDraft={setDraft}
            onSave={saveProfile}
            onUpload={uploadCrest}
            onEdit={openEditor}
            onNavigateRoster={() => setSection('Plantilla')}
            onNavigateStudio={() => setSection('Crear diseño')}
          />
        ) : section === 'Configuración' ? (
          <ConfigCenter
            team={team}
            onTeamUpdate={(updated) => {
              setTeam(updated)
              setDraft(updated)
              setTeams(readTeams())
            }}
            onNotice={setNotice}
          />
        ) : section === 'Plantilla' ? (
          <PlayerRoster
            team={team}
            players={players}
            onPlayersChange={setPlayers}
            onNotice={setNotice}
          />
        ) : section === 'Crear diseño' ? (
          <DesignStudio
            team={team}
            players={players}
            standings={standings}
            matches={matches}
            initialMatchId={designMatchId}
            initialDesignId={designToEdit}
            onBack={() => {
              setDesignToEdit(null)
              setSection('Inicio')
            }}
            onNotice={setNotice}
          />
        ) : section === 'Partidos y convocatorias' ? (
          <MatchCenter
            matches={matches}
            standings={standings}
            team={team}
            teamName={team.shortName || team.name}
            teamAfadeId={resolveAfadeTeamId(team, standings)}
            syncing={syncingMatches}
            lastSync={lastMatchSync}
            onSync={() => void refreshMatches()}
            onEdit={editMatch}
            onFieldRestore={restoreMatchField}
            onAddManualMatch={addManualMatch}
            onDeleteMatch={deleteMatch}
            onCreate={(_kind, matchId) => {
              setDesignToEdit(null)
              setDesignMatchId(matchId)
              setSection('Crear diseño')
            }}
          />
        ) : section === 'Mis diseños' ? (
          <SavedDesigns
            teamId={team.id}
            onEdit={(id) => {
              setDesignToEdit(id)
              setSection('Crear diseño')
            }}
            onNotice={setNotice}
          />
        ) : (
          <Placeholder
            section={section}
            onCreate={() => {
              setDesignToEdit(null)
              setSection('Crear diseño')
            }}
          />
        )}
      </main>

      {/* Modal interactivo de búsqueda y comandos ⌘ K */}
      {commandPaletteOpen && (
        <CommandPaletteModal
          team={team}
          players={players}
          onClose={() => setCommandPaletteOpen(false)}
          onNavigate={(sec) => {
            setSection(sec)
            setCommandPaletteOpen(false)
          }}
          onCreateDesign={(_kind) => {
            setDesignToEdit(null)
            setSection('Crear diseño')
            setCommandPaletteOpen(false)
          }}
        />
      )}

      {notice && (
        <div className="toast">
          <Check size={16} />
          {notice}
          <button onClick={() => setNotice('')}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  )
}

function Dashboard({
  team,
  players,
  matches,
  standings,
  onRefresh,
  syncing,
  onSetup,
  onNavigate
}: {
  team: Team
  players: Player[]
  matches: LeagueMatch[]
  standings: ApiStanding[]
  onRefresh: () => void
  syncing: boolean
  onSetup: () => void
  onNavigate: (s: Section) => void
}) {
  const savedDesigns = readDesigns(team.id)
  const today = new Date()
  const todayLabel = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`
  const teamAfadeId = resolveAfadeTeamId(team, standings)

  const nextMatch = matches
    .filter((match) => isTeamMatch(match, teamAfadeId, team) && !isPlayed(match) && isFutureMatch(match))
    .sort((a, b) =>
      `${matchValue(a, 'date')}T${matchValue(a, 'time')}`.localeCompare(
        `${matchValue(b, 'date')}T${matchValue(b, 'time')}`
      )
    )[0]

  return (
    <div className="page-content dashboard">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> TU CENTRO DE MANDO <span className="eyebrow-line" />
          </div>
          <h1>
            La temporada se
            <br className="title-break" /> diseña <span>desde aquí.</span>
          </h1>
          <p className="welcome-sub">
            {team.name || 'Tu equipo'} · {team.sport || 'Fútbol Sala'} · {team.season || 'Temporada 26/27'}
          </p>
        </div>
        <div className="welcome-date">
          <span>HOY</span>
          <strong className="dashboard-date">{todayLabel}</strong>
          <span>MATCHSTUDIO · {team.sport?.toUpperCase() || 'DEPORTE'}</span>
          <div className="date-rule" />
        </div>
      </div>

      {!team.name && (
        <div className="setup-banner">
          <div className="setup-art">
            <div className="art-circle circle-one" />
            <div className="art-circle circle-two" />
            <Shield size={32} />
          </div>
          <div className="setup-copy">
            <span className="setup-kicker">CONFIGURACIÓN INICIAL · 1 MIN</span>
            <h2>Tu equipo merece su propio espacio profesional.</h2>
            <p>Añade el nombre, escudo y colores del club. Todo lo demás se adapta a ti.</p>
          </div>
          <button className="button-primary" onClick={onSetup}>
            Configurar equipo <ArrowUpRight size={16} />
          </button>
        </div>
      )}

      <div className="stat-grid">
        <StatCard
          icon={<Users size={16} />}
          label="JUGADORES ACTIVOS"
          value={String(players.filter((player) => player.active).length)}
          foot={`${players.length} jugadores en plantilla`}
          tone="lime"
        />
        <UpcomingMatchCard
          match={nextMatch}
          team={team}
          teamAfadeId={teamAfadeId}
          onRefresh={onRefresh}
          syncing={syncing}
        />
        <StatCard
          icon={<ImagePlus size={16} />}
          label="DISEÑOS CREADOS"
          value={String(savedDesigns.length)}
          foot="Guardados en este dispositivo"
          tone="orange"
        />
      </div>

      <div className="section-heading recent-heading">
        <div>
          <div className="eyebrow small-eyebrow">HECHO PARA LA CANCHA</div>
          <h2>
            Tu estudio creativo <span>↘</span>
          </h2>
        </div>
        <button className="text-link" onClick={() => onNavigate('Mis diseños')}>
          Ver mis diseños <ArrowUpRight size={15} />
        </button>
      </div>

      <div className="design-grid">
        {savedDesigns.slice(0, 3).map((design) => (
          <button
            className="design-card saved-design-home"
            key={design.id}
            onClick={() => onNavigate('Mis diseños')}
          >
            <div className="home-poster">
              <Poster
                kind={design.kind}
                template={design.template}
                fields={design.fields}
                team={design.teamSnapshot}
              />
            </div>
            <div className="design-card-meta">
              <div>
                <span>
                  {kindLabels[design.kind].toUpperCase()} · {design.template.toUpperCase()}
                </span>
                <strong>{design.name}</strong>
              </div>
              <span className="design-date">
                {new Date(design.updatedAt).toLocaleDateString('es-ES')}
              </span>
            </div>
          </button>
        ))}
        <button className="create-card" onClick={() => onNavigate('Crear diseño')}>
          <span className="create-icon">
            <Plus size={20} />
          </span>
          <strong>Empieza algo nuevo</strong>
          <span>Crea un Matchday, convocatoria, alineación o resultado.</span>
          <span className="create-cta">
            Crear diseño <ArrowUpRight size={15} />
          </span>
        </button>
      </div>

      <div className="bottom-row">
        <div className="bottom-note">
          <div className="note-icon">
            <Sparkles size={17} />
          </div>
          <div>
            <span>EL DETALLE QUE MARCA LA DIFERENCIA</span>
            <strong>Una identidad. Una sola voz.</strong>
            <p>Los equipos que se ven como profesionales, compiten como profesionales.</p>
          </div>
          <ArrowUpRight size={17} />
        </div>
        <button className="match-shortcut" onClick={() => onNavigate('Partidos y convocatorias')}>
          <span className="shortcut-icon">
            <CalendarDays size={17} />
          </span>
          <span>
            <small>CALENDARIO Y PARTIDOS</small>
            <strong>Gestionar encuentros</strong>
          </span>
          <ArrowUpRight size={16} />
        </button>
      </div>

      <footer className="page-footer">
        <span>MATCHSTUDIO · PRODUCTO PARA CLUBES DEPORTIVOS</span>
        <span><b>2026</b></span>
      </footer>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  foot,
  tone
}: {
  icon: React.ReactNode
  label: string
  value: string
  foot: React.ReactNode
  tone: string
}) {
  return (
    <div className={`stat-card tone-${tone}`}>
      <div className="stat-top">
        <span className="stat-icon">{icon}</span>
        <span>{label}</span>
        <ArrowUpRight size={14} />
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-foot">{foot}</span>
      <div className="stat-decoration" />
    </div>
  )
}

function UpcomingMatchCard({
  match,
  team,
  teamAfadeId,
  onRefresh,
  syncing
}: {
  match?: LeagueMatch
  team: Team
  teamAfadeId?: number
  onRefresh: () => void
  syncing: boolean
}) {
  const teamIsHome = match?.home.teamId === teamAfadeId || match?.home.name === (team.shortName || team.name)
  const rival = match
    ? teamIsHome
      ? matchValue(match, 'awayName')
      : matchValue(match, 'homeName')
    : ''
  const rivalCrest = match
    ? teamIsHome
      ? matchValue(match, 'awayCrest')
      : matchValue(match, 'homeCrest')
    : ''
  const ownCrest =
    team.crest ||
    (match
      ? teamIsHome
        ? matchValue(match, 'homeCrest')
        : matchValue(match, 'awayCrest')
      : '')
  const date = match ? matchValue(match, 'date') : ''
  const time = match ? matchValue(match, 'time') : ''
  const dateLabel = date ? date.split('-').reverse().join('/') : ''

  return (
    <div className="stat-card tone-blue upcoming-card">
      <div className="stat-top">
        <span className="stat-icon">
          <CalendarDays size={16} />
        </span>
        <span>PRÓXIMO ENCUENTRO</span>
        <button aria-label="Actualizar próximo partido" disabled={syncing} onClick={onRefresh}>
          <RefreshCw size={13} className={syncing ? 'spin' : ''} />
        </button>
      </div>
      {match ? (
        <>
          <div className="upcoming-versus">
            <CrestImage src={ownCrest} teamId={teamAfadeId} alt={team.shortName || team.name} size={36} />
            <span>VS</span>
            <CrestImage
              src={rivalCrest}
              teamId={teamIsHome ? match?.away.teamId ?? undefined : match?.home.teamId ?? undefined}
              alt={rival || 'Rival'}
              size={36}
            />
          </div>
          <strong className="upcoming-rival">{rival || 'Rival pendiente de confirmación'}</strong>
          <div className="upcoming-details">
            <span>
              {dateLabel}
              {time ? ` · ${time}` : ''}
            </span>
            <span>{matchValue(match, 'venue') || 'Campo pendiente'}</span>
          </div>
          <small className="upcoming-location">
            {teamIsHome ? 'Local' : 'Visitante'} · {match.competition || `Jornada ${matchValue(match, 'round') || '—'}`}
          </small>
        </>
      ) : (
        <>
          <strong className="upcoming-empty">Sin partidos futuros confirmados</strong>
          <span className="stat-foot">Añade un partido manual o sincroniza desde AFADE.</span>
        </>
      )}
    </div>
  )
}

function TeamPage({
  team,
  playersCount,
  standings,
  editing,
  setEditing,
  setDraft,
  onSave,
  onUpload,
  onEdit,
  onNavigateRoster,
  onNavigateStudio
}: {
  team: Team
  playersCount: number
  standings: ApiStanding[]
  editing: boolean
  setEditing: (v: boolean) => void
  setDraft: React.Dispatch<React.SetStateAction<Team>>
  onSave: (e: React.FormEvent) => void
  onUpload: (f?: File) => void
  onEdit: () => void
  onNavigateRoster: () => void
  onNavigateStudio: () => void
}) {
  const update = (key: keyof Team, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }))

  return (
    <div className="page-content inner-page">
      <div className="page-title-row">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> IDENTIDAD DEL CLUB
          </div>
          <h1>
            Mi equipo<span>.</span>
          </h1>
          <p>El punto de partida de todo lo que vas a crear en MatchStudio.</p>
        </div>
        {!editing && (
          <button className="button-primary" onClick={onEdit}>
            <Settings2 size={16} /> Editar identidad
          </button>
        )}
      </div>
      {editing ? (
        <form className="team-form panel" onSubmit={onSave}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow small-eyebrow">INFORMACIÓN DEL CLUB</span>
              <h2>Cuéntanos quiénes sois.</h2>
            </div>
            <span className="required-note">* Campos obligatorios</span>
          </div>
          <div className="form-layout">
            <div className="crest-upload">
              <span className="field-label">ESCUDO DEL EQUIPO</span>
              <label className="crest-drop">
                {team.crest ? (
                  <img src={team.crest} alt="Previsualización del escudo" />
                ) : (
                  <div className="crest-placeholder">
                    <Shield size={31} />
                    <span>Tu escudo</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => onUpload(e.target.files?.[0])}
                />
                <span className="upload-hint">
                  <Upload size={14} /> {team.crest ? 'Cambiar imagen' : 'Subir imagen'}
                </span>
              </label>
              <small>PNG, JPEG, WebP o SVG · máx. 3 MB</small>
              {team.crest && (
                <button
                  type="button"
                  className="remove-crest"
                  onClick={() => setDraft((current) => ({ ...current, crest: '' }))}
                >
                  Eliminar escudo
                </button>
              )}
            </div>
            <div className="field-grid">
              <label className="field full-field">
                <span className="field-label">EQUIPO VINCULADO A AFADE (OPCIONAL)</span>
                <select
                  value={team.afadeTeamId ?? ''}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      afadeTeamId: event.target.value ? Number(event.target.value) : undefined
                    }))
                  }
                >
                  <option value="">Detectar por nombre del equipo</option>
                  {standings.map((item) => (
                    <option key={item.equipo_id} value={item.equipo_id}>
                      {item.equipo_nombre.trim()}
                    </option>
                  ))}
                </select>
                <small>Se usa para destacar la clasificación y partidos en la liga AFADE.</small>
              </label>
              <label className="field">
                <span className="field-label">
                  NOMBRE COMPLETO <b>*</b>
                </span>
                <input
                  required
                  maxLength={64}
                  value={team.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder="Ej. Futsal Club Norte"
                />
              </label>
              <label className="field">
                <span className="field-label">
                  NOMBRE CORTO <b>*</b>
                </span>
                <input
                  required
                  maxLength={20}
                  value={team.shortName}
                  onChange={(e) => update('shortName', e.target.value)}
                  placeholder="Ej. FC Norte"
                />
              </label>
              <div className="field full-field">
                <span className="field-label">IDENTIDAD DE COLOR</span>
                <div className="color-fields">
                  {(
                    [
                      ['primaryColor', 'Principal'],
                      ['secondaryColor', 'Secundario'],
                      ['accentColor', 'Acento']
                    ] as const
                  ).map(([key, label]) => (
                    <label className="color-field" key={key}>
                      <input
                        type="color"
                        value={team[key]}
                        onChange={(e) => update(key, e.target.value)}
                      />
                      <span>
                        {label}
                        <small>{team[key].toUpperCase()}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <label className="field">
                <span className="field-label">
                  <Instagram size={13} /> INSTAGRAM
                </span>
                <input
                  maxLength={40}
                  value={team.instagram}
                  onChange={(e) => update('instagram', e.target.value)}
                  placeholder="@tu_equipo"
                />
              </label>
              <label className="field">
                <span className="field-label">OTRA RED SOCIAL / WEB</span>
                <input
                  maxLength={60}
                  value={team.social}
                  onChange={(e) => update('social', e.target.value)}
                  placeholder="@usuario o web oficial"
                />
              </label>
            </div>
          </div>
          <div className="form-actions">
            <span>
              <span className="privacy-dot" /> Tus datos se guardan solo en este dispositivo.
            </span>
            <div>
              <button
                type="button"
                className="button-quiet"
                onClick={() => setEditing(false)}
              >
                Cancelar
              </button>
              <button className="button-primary" type="submit">
                <Check size={16} /> Guardar perfil
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="team-profile panel">
          <div
            className="team-profile-banner"
            style={{
              background: `linear-gradient(120deg, ${team.primaryColor}1c, transparent 62%), var(--surface-2)`
            }}
          >
            <div
              className="profile-crest"
              style={{ background: team.crest ? 'transparent' : team.primaryColor }}
            >
              {team.crest ? <img src={team.crest} alt="Escudo" /> : <Shield size={35} />}
            </div>
            <div>
              <span className="eyebrow small-eyebrow">
                {team.sport?.toUpperCase() || 'CLUB'} · {team.category?.toUpperCase() || 'OFICIAL'}
              </span>
              <h2>{team.name || 'Tu equipo aún no tiene nombre'}</h2>
              <p>{team.shortName || 'Añade un nombre corto para identificarlo fácilmente.'}</p>
            </div>
            <span className="profile-badge">
              <span className="live-dot" /> ACTIVO
            </span>
          </div>

          <div className="profile-details">
            <div>
              <span>IDENTIDAD DE COLOR</span>
              <div className="profile-swatches">
                {[team.primaryColor, team.secondaryColor, team.accentColor].map((c, i) => (
                  <span key={i} style={{ background: c }} title={c} />
                ))}
              </div>
            </div>
            <div>
              <span>PLANTILLA</span>
              <strong>{playersCount > 0 ? `${playersCount} jugadores registrados` : 'Sin jugadores todavía'}</strong>
            </div>
            <div>
              <span>PATROCINADOR</span>
              <strong>{team.sponsorName || 'Sin asignar'}</strong>
            </div>
            <div>
              <span>INSTAGRAM</span>
              <strong>{team.instagram || 'No configurado'}</strong>
            </div>
          </div>

          <div className="profile-next" style={{ cursor: 'pointer' }} onClick={playersCount > 0 ? onNavigateStudio : onNavigateRoster}>
            <div className="next-icon">
              <Sparkles size={17} />
            </div>
            <div>
              <strong>
                {playersCount > 0 ? 'Plantilla e identidad listas para competir' : 'El siguiente paso es crear tu plantilla'}
              </strong>
              <span>
                {playersCount > 0 ? 'Crea carteles profesionales para tus redes sociales.' : 'Añade a tus jugadores con sus dorsales y fotos.'}
              </span>
            </div>
            <ArrowUpRight size={17} />
          </div>
        </div>
      )}
    </div>
  )
}

function CommandPaletteModal({
  team,
  players,
  onClose,
  onNavigate,
  onCreateDesign
}: {
  team: Team
  players: Player[]
  onClose: () => void
  onNavigate: (section: Section) => void
  onCreateDesign: (kind: DesignKind) => void
}) {
  const [query, setQuery] = useState('')

  const actions = [
    { label: 'Crear Matchday (Previa)', desc: 'Anuncia tu próximo encuentro', action: () => onCreateDesign('matchday') },
    { label: 'Crear Convocatoria', desc: 'Presenta a los jugadores convocados', action: () => onCreateDesign('callup') },
    { label: 'Crear Alineación', desc: 'Muestra tu quinteto o formación en pista', action: () => onCreateDesign('lineup') },
    { label: 'Crear Resultado Final', desc: 'Publica el marcador y goleadores', action: () => onCreateDesign('result') },
    { label: 'Crear Cartel MVP', desc: 'Destaca al jugador del partido', action: () => onCreateDesign('mvp') },
    { label: 'Crear Cartel Clasificación', desc: 'Muestra la tabla de la liga', action: () => onCreateDesign('standings') },
    { label: 'Gestionar Plantilla', desc: `${players.length} jugadores en el equipo`, action: () => onNavigate('Plantilla') },
    { label: 'Partidos y Calendario', desc: 'Ver fechas, campos y rivales', action: () => onNavigate('Partidos y convocatorias') },
    { label: 'Mis Diseños Guardados', desc: 'Ver o descargar carteles guardados', action: () => onNavigate('Mis diseños') },
    { label: 'Ajustes y Copia de Seguridad', desc: 'Configurar deporte, patrocinador o exportar JSON', action: () => onNavigate('Configuración') },
    { label: 'Editar Perfil del Club', desc: 'Modificar nombre, escudo y colores', action: () => onNavigate('Mi equipo') }
  ]

  const filtered = actions.filter(
    (a) => a.label.toLowerCase().includes(query.toLowerCase()) || a.desc.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div className="cmd-modal-backdrop" onClick={onClose}>
      <div className="cmd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-search-bar">
          <Search size={18} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Escribe lo que quieres hacer en ${team.shortName || team.name || 'tu club'}… (Ej. Convocatoria, Plantilla)`}
          />
          <kbd>ESC</kbd>
        </div>

        <div className="cmd-list">
          {filtered.map((item, idx) => (
            <button key={idx} className="cmd-item" onClick={item.action}>
              <div>
                <strong>{item.label}</strong>
                <span>{item.desc}</span>
              </div>
              <ArrowUpRight size={14} />
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="cmd-empty">No se encontraron acciones que coincidan con «{query}»</div>
          )}
        </div>
      </div>
    </div>
  )
}

function Placeholder({ section, onCreate }: { section: Section; onCreate: () => void }) {
  return (
    <div className="page-content inner-page">
      <div className="page-title-row">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> MATCHSTUDIO
          </div>
          <h1>
            {section}<span>.</span>
          </h1>
          <p>Esta sección forma parte de MatchStudio.</p>
        </div>
      </div>
      <div className="coming-panel panel">
        <div className="coming-art">
          <span />
          <span />
          <Sparkles size={30} />
        </div>
        <span className="eyebrow small-eyebrow">ESTUDIO CREATIVO</span>
        <h2>Diseña las publicaciones de tu club.</h2>
        <button className="button-primary" onClick={onCreate}>
          Ir a crear diseño <ArrowUpRight size={16} />
        </button>
      </div>
    </div>
  )
}
