export type SportType = 'Fútbol Sala' | 'Fútbol 11' | 'Fútbol 7' | 'Baloncesto' | 'Balonmano' | 'Voleibol' | 'Otro'

export interface Team {
  id: string
  name: string
  shortName: string
  crest: string
  primaryColor: string
  secondaryColor: string
  accentColor: string
  instagram: string
  social: string
  sport?: SportType | string
  category?: string
  season?: string
  sponsorName?: string
  sponsorLogo?: string
  afadeGroupId?: string
  afadeTeamId?: number
}

export type PlayerPosition = 'Portero' | 'Cierre' | 'Ala' | 'Pívot' | 'Base' | 'Alero' | 'Pívot (Basket)' | 'Defensa' | 'Centrocampista' | 'Delantero' | string

export interface Player {
  id: string
  teamId: string
  name: string
  shortName: string
  number: number
  position: PlayerPosition
  photo: string
  regularCaptain: boolean
  viceCaptain?: boolean
  role?: 'player' | 'goalkeeper' | 'staff'
  active: boolean
}

export const emptyTeam: Team = {
  id: crypto.randomUUID(),
  name: '',
  shortName: '',
  crest: '',
  primaryColor: '#d6ff4f',
  secondaryColor: '#16191f',
  accentColor: '#a4b5ff',
  instagram: '',
  social: '',
  sport: 'Fútbol Sala',
  category: 'Primer Equipo',
  season: 'Temporada 26/27',
  sponsorName: '',
  sponsorLogo: '',
  afadeGroupId: '2030'
}

export function createEmptyTeam(): Team {
  return {
    ...emptyTeam,
    id: crypto.randomUUID(),
    name: '',
    shortName: '',
    crest: '',
    instagram: '',
    social: '',
    sport: 'Fútbol Sala',
    category: 'Primer Equipo',
    season: 'Temporada 26/27',
    sponsorName: '',
    sponsorLogo: '',
    afadeGroupId: '2030'
  }
}
