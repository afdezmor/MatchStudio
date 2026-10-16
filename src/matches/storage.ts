import type { ApiStanding, LeagueMatch } from './model'
const KEY = 'matchstudio.afade.matches.v1'
const STANDING_KEY = 'matchstudio.afade.standings.v1'
export function readMatches(): LeagueMatch[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]') as LeagueMatch[] } catch { return [] } }
export function writeMatches(matches: LeagueMatch[]) { localStorage.setItem(KEY, JSON.stringify(matches)); window.dispatchEvent(new Event('matchstudio:data-changed')) }
export function readStandings(): ApiStanding[] { try { return JSON.parse(localStorage.getItem(STANDING_KEY) || '[]') as ApiStanding[] } catch { return [] } }
export function writeStandings(standings: ApiStanding[]) { localStorage.setItem(STANDING_KEY, JSON.stringify(standings)); window.dispatchEvent(new Event('matchstudio:data-changed')) }
