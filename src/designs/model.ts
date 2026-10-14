import type { Team } from '../types'
import type { ApiStanding } from '../matches/model'

export type DesignKind = 'matchday' | 'callup' | 'lineup' | 'result' | 'mvp' | 'standings'
export type TemplateStyle = 'cinematic' | 'minimal' | 'geometric'
export interface CallupPlayerSnapshot { id: string; name: string; displayName: string; number: number; position: string; photo: string; regularCaptain: boolean }

export interface DesignFields {
  opponent: string
  opponentAfadeTeamId: number | null
  matchId: string
  date: string
  time: string
  venue: string
  competition: string
  round: string
  headline: string
  message: string
  players: string
  goalkeeper: string
  secondGoalkeeper: string
  captain: string
  homeTeam: string
  awayTeam: string
  homeGoals: string
  awayGoals: string
  scorers: string
  mvpPlayerId: string
  playerName: string
  playerNumber: string
  playerPhoto: string
  opponentCrest: string
  teamLocation: 'home' | 'away'
  callupPlayers: CallupPlayerSnapshot[]
  lineupPlayers: CallupPlayerSnapshot[]
  stats: string
  primaryColor: string
  secondaryColor: string
  accentColor: string
  showCrest: boolean
  showCallupPhotos: boolean
  showLineupPhotos: boolean
  showDate: boolean
  playerPositions: Record<string, { x: number; y: number }>
  standingsSnapshot: ApiStanding[]
  standingsCount: number
}

export interface SavedDesign {
  id: string
  teamId: string
  name: string
  kind: DesignKind
  template: TemplateStyle
  fields: DesignFields
  teamSnapshot: Team
  createdAt: string
  updatedAt: string
}

export const kindLabels: Record<DesignKind, string> = {
  matchday: 'Matchday', callup: 'Convocatoria', lineup: 'Alineación', result: 'Resultado', mvp: 'MVP', standings: 'Clasificación',
}

export const templateLabels: Record<TemplateStyle, string> = {
  cinematic: 'Cinemática', minimal: 'Minimalista', geometric: 'Geométrica',
}

export function createFields(team: Team): DesignFields {
  return {
    opponent: '', opponentAfadeTeamId: null, matchId: '', date: '', time: '', venue: '', competition: '', round: '', headline: '', message: '',
    players: '', goalkeeper: '', secondGoalkeeper: '', captain: '', homeTeam: team.shortName || team.name || 'Local', awayTeam: '',
    homeGoals: '', awayGoals: '', scorers: '', mvpPlayerId: '', playerName: '', playerNumber: '', playerPhoto: '', opponentCrest: '', teamLocation: 'home', callupPlayers: [], lineupPlayers: [], stats: '',
    primaryColor: team.primaryColor, secondaryColor: team.secondaryColor, accentColor: team.accentColor,
    showCrest: true, showCallupPhotos: true, showLineupPhotos: true, showDate: true, playerPositions: {}, standingsSnapshot: [], standingsCount: 0,
  }
}

