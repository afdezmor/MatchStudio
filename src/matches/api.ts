import { AFADE_BASE, FIXTURES_URL, STANDINGS_URL, imageUrl, type ApiFixture, type ApiStanding, type LeagueMatch } from './model'
import { readMatches, writeMatches, writeStandings } from './storage'

function parseJson<T>(value: unknown, label: string): T[] {
  if (!Array.isArray(value)) throw new Error(`AFADE ha devuelto un formato inesperado en ${label}.`)
  return value as T[]
}
export async function syncAfade(): Promise<{ matches: LeagueMatch[]; standings: ApiStanding[]; count: number }> {
  const [standingResponse, fixtureResponse] = await Promise.all([
    fetch(STANDINGS_URL, { headers: { Accept: 'application/json' } }),
    fetch(FIXTURES_URL, { headers: { Accept: 'application/json' } }),
  ])
  if (!standingResponse.ok || !fixtureResponse.ok) throw new Error(`AFADE no está disponible ahora (clasificación ${standingResponse.status}, partidos ${fixtureResponse.status}).`)
  const standings = parseJson<ApiStanding>(await standingResponse.json(), 'clasificación')
  const fixtures = parseJson<ApiFixture>(await fixtureResponse.json(), 'partidos')
  const teams = new Map(standings.map((team) => [Number(team.equipo_id), team]))
  const current = readMatches()
  const claimed = new Set<string>()
  const now = new Date().toISOString()
  const updated = fixtures.map((raw) => {
    const groupId = String(raw.g_id); const round = String(raw.j_numero)
    const homeId = raw.e1_id == null ? null : Number(raw.e1_id); const awayId = raw.e2_id == null ? null : Number(raw.e2_id)
    const homeTeam = homeId == null ? undefined : teams.get(homeId); const awayTeam = awayId == null ? undefined : teams.get(awayId)
    const home: LeagueMatch['home'] = { teamId: homeId, name: raw.equipo_local_nombre_publico?.trim() || homeTeam?.equipo_nombre?.trim() || '', crest: imageUrl(raw.colegio_local_imagen) || imageUrl(homeTeam?.equipo_imagen) }
    const away: LeagueMatch['away'] = { teamId: awayId, name: raw.equipo_visitante_nombre_publico?.trim() || awayTeam?.equipo_nombre?.trim() || '', crest: imageUrl(raw.colegio_visitante_imagen) || imageUrl(awayTeam?.equipo_imagen) }
    const candidateId = `${groupId}:${round}:${homeId ?? 'pending'}:${awayId ?? 'pending'}`
    // A pending opponent can later receive an ID. Preserve the original local record and its edits by matching the known side and jornada.
    const previous = current.find((entry) => !claimed.has(entry.id) && (entry.id === candidateId || (entry.groupId === groupId && entry.round === round && ((homeId != null && (entry.home.teamId === homeId || entry.away.teamId === homeId)) || (awayId != null && (entry.home.teamId === awayId || entry.away.teamId === awayId))))))
    const id = previous?.id || candidateId; claimed.add(id)
    return { id, groupId, group: raw.g_nombre || '', round, home, away, date: raw.fecha_celebracion || '', venue: raw.sede_nombre || '', address: raw.sede_direccion || '', state: Number(raw.estado), homeGoals: raw.marcador_local == null ? null : Number(raw.marcador_local), awayGoals: raw.marcador_visitante == null ? null : Number(raw.marcador_visitante), raw, edits: previous?.edits || {}, updatedAt: now } satisfies LeagueMatch
  })
  // Retain a user-edited record if an API refresh temporarily omits that fixture.
  for (const old of current) if (!claimed.has(old.id) && Object.keys(old.edits).length) updated.push(old)
  updated.sort((a, b) => Number(a.round) - Number(b.round) || (a.date || '9999').localeCompare(b.date || '9999'))
  writeMatches(updated)
  writeStandings(standings)
  localStorage.setItem('matchstudio.afade.syncedAt', now)
  return { matches: updated, standings, count: fixtures.length }
}
export function afadeImage(path: string) { return imageUrl(path || '') || AFADE_BASE }
