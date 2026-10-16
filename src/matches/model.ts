export interface ApiStanding {
  equipo_id: number; equipo_nombre: string; equipo_imagen: string | null; posicion?: number | null; j?: number | null; g?: number | null; e?: number | null; p?: number | null; favor?: number | null; contra?: number | null; puntos?: number | null; g_id: string | number
}
export interface ApiFixture {
  g_id: string | number; g_nombre: string; j_numero: number; colegio_local_imagen: string | null
  equipo_local_nombre_publico: string | null; fecha_celebracion: string | null; sede_nombre: string | null; sede_direccion: string | null
  colegio_visitante_imagen: string | null; equipo_visitante_nombre_publico: string | null; cam_id: number; estado: number
  marcador_local: number | null; marcador_visitante: number | null; e1_id: number | null; e2_id: number | null
  [key: string]: unknown
}
export interface MatchSide { teamId: number | null; name: string; crest: string }
export interface MatchEdits { round: string; homeName: string; awayName: string; homeCrest: string; awayCrest: string; date: string; time: string; venue: string; address: string; homeGoals: string; awayGoals: string }
export type MatchEditKey = keyof MatchEdits

export interface LeagueMatch {
  id: string
  groupId: string
  group: string
  round: string
  home: MatchSide
  away: MatchSide
  date: string
  venue: string
  address: string
  state: number
  homeGoals: number | null
  awayGoals: number | null
  raw?: ApiFixture | null
  edits: Partial<MatchEdits>
  updatedAt: string
  isManual?: boolean
  teamOwnerId?: string
  competition?: string
}

export const AFADE_BASE = 'https://ligaafade.es/'
export const DEFAULT_AFADE_GROUP = '2030'
export const getStandingsUrl = (groupId = DEFAULT_AFADE_GROUP) => `https://ligaafade.es/open/api/clasificaciones/grupo/${groupId}`
export const getFixturesUrl = (groupId = DEFAULT_AFADE_GROUP) => `https://ligaafade.es/open/api/partidos/resultados/${groupId}`
export const STANDINGS_URL = getStandingsUrl(DEFAULT_AFADE_GROUP)
export const FIXTURES_URL = getFixturesUrl(DEFAULT_AFADE_GROUP)

export function imageUrl(path?: string | null, resolution?: '120x120') {
  if (!path) return ''
  try {
    const resolved = new URL(path, AFADE_BASE)
    if (resolution) resolved.pathname = resolved.pathname.replace(/_(?:28|48)x(?:28|48)(?=\.[a-z0-9]+$)/i, `_${resolution}`)
    return resolved.href
  } catch {
    return path.startsWith('data:') || path.startsWith('blob:') || path.startsWith('http') ? path : ''
  }
}

function madridParts(value: string, options: Intl.DateTimeFormatOptions) {
  try {
    return Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', ...options }).formatToParts(new Date(value)).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]))
  } catch {
    return { year: '2026', month: '01', day: '01', hour: '12', minute: '00' }
  }
}

export function matchValue(match: LeagueMatch, key: MatchEditKey): string {
  if (key in match.edits && match.edits[key] !== undefined) return match.edits[key] || ''
  switch (key) {
    case 'round': return match.round || ''
    case 'homeName': return match.home?.name || ''
    case 'awayName': return match.away?.name || ''
    case 'homeCrest': return match.home?.crest || ''
    case 'awayCrest': return match.away?.crest || ''
    case 'date': {
      if (!match.date) return ''
      if (/^\d{4}-\d{2}-\d{2}$/.test(match.date)) return match.date
      const part = madridParts(match.date, { year: 'numeric', month: '2-digit', day: '2-digit' })
      return `${part.year}-${part.month}-${part.day}`
    }
    case 'time': {
      if (!match.date) return ''
      if (/^\d{2}:\d{2}/.test(match.date.split('T')[1] || '')) return match.date.split('T')[1].slice(0, 5)
      const part = madridParts(match.date, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      return `${part.hour}:${part.minute}`
    }
    case 'venue': return match.venue || ''
    case 'address': return match.address || ''
    case 'homeGoals': return match.homeGoals === null ? '' : String(match.homeGoals)
    case 'awayGoals': return match.awayGoals === null ? '' : String(match.awayGoals)
  }
}

export function matchDateTime(match: LeagueMatch) {
  const date = matchValue(match, 'date')
  const time = matchValue(match, 'time')
  if (!date) return ''
  return `${date}T${time || '00:00'}:00`
}

export function isTeamMatch(
  match: LeagueMatch,
  teamAfadeId?: number,
  teamInfo?: { id?: string; name?: string; shortName?: string }
) {
  if (match.teamOwnerId && teamInfo?.id && match.teamOwnerId === teamInfo.id) return true
  if (teamAfadeId != null && (match.home.teamId === teamAfadeId || match.away.teamId === teamAfadeId)) return true
  if (teamInfo) {
    const normalize = (v?: string) => (v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
    const names = [teamInfo.shortName, teamInfo.name].map(normalize).filter(Boolean)
    const home = normalize(matchValue(match, 'homeName'))
    const away = normalize(matchValue(match, 'awayName'))
    if (names.some((n) => n && (home.includes(n) || away.includes(n) || n.includes(home) || n.includes(away)))) {
      return true
    }
  }
  return false
}

export function isPlayed(match: LeagueMatch) {
  return match.state === 1 || (matchValue(match, 'homeGoals') !== '' && matchValue(match, 'awayGoals') !== '')
}

export function isFutureMatch(match: LeagueMatch, now = new Date()) {
  const date = matchValue(match, 'date')
  const time = matchValue(match, 'time')
  if (!date) return false
  const parts = madridParts(now.toISOString(), { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const current = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
  return `${date}T${time || '00:00'}` >= current
}

export function resolveAfadeTeamId(team: { name: string; shortName: string; afadeTeamId?: number }, standings: ApiStanding[]): number | undefined {
  if (team.afadeTeamId != null && standings.some((standing) => Number(standing.equipo_id) === Number(team.afadeTeamId))) return Number(team.afadeTeamId)
  const normalize = (value: string) => value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
  const names = [team.name, team.shortName].map(normalize).filter(Boolean)
  const exact = standings.find((standing) => names.includes(normalize(standing.equipo_nombre)))
  return exact ? Number(exact.equipo_id) : undefined
}

export function createManualMatch(teamInfo: { id: string; name: string; shortName: string; crest: string }): LeagueMatch {
  const now = new Date().toISOString()
  return {
    id: `manual-${crypto.randomUUID()}`,
    groupId: 'manual',
    group: 'Amistoso / Liga',
    round: '1',
    home: {
      teamId: null,
      name: teamInfo.shortName || teamInfo.name || 'Mi Equipo',
      crest: teamInfo.crest || ''
    },
    away: {
      teamId: null,
      name: '',
      crest: ''
    },
    date: new Date().toISOString().slice(0, 10),
    venue: '',
    address: '',
    state: 0,
    homeGoals: null,
    awayGoals: null,
    raw: null,
    edits: {},
    updatedAt: now,
    isManual: true,
    teamOwnerId: teamInfo.id,
    competition: 'Amistoso'
  }
}
