import type { Team } from '../types'
import type { ApiStanding } from '../matches/model'

export type DesignKind = 'matchday' | 'callup' | 'lineup' | 'result' | 'mvp' | 'standings'

export type TemplateStyle =
  | 'elite'
  | 'cinematic'
  | 'minimal'
  | 'street'
  | 'editorial'
  | 'futuristic'
  | 'ultras'
  | 'bold'
  | 'retro'
  | 'immersive'
  | 'geometric'

export type AspectRatio = 'stories' | 'square'

export interface CallupPlayerSnapshot {
  id: string
  name: string
  displayName?: string
  number: number
  position: string
  photo?: string
  regularCaptain?: boolean
}

export interface DesignFields {
  opponent: string
  opponentAfadeTeamId: number | string | null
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
  aspectRatio: AspectRatio
  showSponsor: boolean
  sponsorName: string
  sponsorLogo: string
  badgeText: string
  categoryText: string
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
  aspectRatio?: AspectRatio
  createdAt: string
  updatedAt: string
}

export interface TemplateDefinition {
  id: TemplateStyle
  name: string
  tagline: string
  description: string
  group: 'pro' | 'clean' | 'modern' | 'creative'
  badge: string
}

export const kindLabels: Record<DesignKind, string> = {
  matchday: 'Matchday',
  callup: 'Convocatoria',
  lineup: 'Alineación',
  result: 'Resultado',
  mvp: 'MVP',
  standings: 'Clasificación',
}

export const templateDefinitions: TemplateDefinition[] = [
  {
    id: 'elite',
    name: 'Elite Pro',
    tagline: '1ª División & Club Profesional',
    description: 'Fondos profundos, texturas sutiles de fibra de carbono, líneas de gala y composición equilibrada de alta competición.',
    group: 'pro',
    badge: 'TOP'
  },
  {
    id: 'cinematic',
    name: 'Cinematic Dark',
    tagline: 'Dramático & Noche de Partido',
    description: 'Iluminación cinematográfica, humo atmosférico, contrastes intensos y titulares potentes para partidos decisivos.',
    group: 'pro',
    badge: 'POPULAR'
  },
  {
    id: 'ultras',
    name: 'Ultras Matchday',
    tagline: 'Fuerza de Grada & Cartelería',
    description: 'Gráficos contundentes de estadio, texturas de pancarta, tipografía de combate y máxima intensidad deportiva.',
    group: 'pro',
    badge: 'ESTADIO'
  },
  {
    id: 'minimal',
    name: 'Minimal Premium',
    tagline: 'Elegancia Suiza & Espacio',
    description: 'Espacio negativo equilibrado, retícula limpia, tipografía precisa y estética de marca deportiva de lujo.',
    group: 'clean',
    badge: 'ELEGANTE'
  },
  {
    id: 'editorial',
    name: 'Editorial Magazine',
    tagline: 'Portada de Revista Deportiva',
    description: 'Composición editorial con titulares de prensa, columnas ordenadas, filetes finos y jerarquía periodística.',
    group: 'clean',
    badge: 'PRENSA'
  },
  {
    id: 'bold',
    name: 'Bold Typographic',
    tagline: 'Tipografía Monumental',
    description: 'Tipografía a escala gigante como protagonista visual. Gran impacto visual incluso sin fotografías disponibles.',
    group: 'clean',
    badge: 'IMPACTO'
  },
  {
    id: 'street',
    name: 'Street Urban',
    tagline: 'Streetwear & Cultura Urbana',
    description: 'Composiciones asimétricas, sellos de producción, tipografía stencil y energía juvenil directa a la retina.',
    group: 'modern',
    badge: 'URBANO'
  },
  {
    id: 'futuristic',
    name: 'Futuristic Digital',
    tagline: 'Ciber-Táctico & HUD',
    description: 'Retículas tácticas, coordenadas, indicadores de interfaz digital y acentos tecnológicos controlados.',
    group: 'modern',
    badge: 'CYBER'
  },
  {
    id: 'immersive',
    name: 'Player Focus',
    tagline: 'El Jugador como Protagonista',
    description: 'Foco central envolvente sobre el deportista, aura lumínica, dorsal flotante y pedestal de estadísticas.',
    group: 'creative',
    badge: 'ESTRELLA'
  },
  {
    id: 'retro',
    name: 'Retro Vintage',
    tagline: 'Cartelería Clásica de Época',
    description: 'Estética analógica inspirada en los años 70 y 80 con filetes dobles, pátina de imprenta y calidez clásica.',
    group: 'creative',
    badge: 'VINTAGE'
  },
  {
    id: 'geometric',
    name: 'Geométrica Classic',
    tagline: 'Bloques & Diagonales',
    description: 'Diseño estructurado en paneles contrastados, diagonales angulares y cortes dinámicos.',
    group: 'creative',
    badge: 'CLÁSICO'
  }
]

export const templateLabels: Record<TemplateStyle, string> = {
  elite: 'Elite Pro',
  cinematic: 'Cinematic Dark',
  ultras: 'Ultras Matchday',
  minimal: 'Minimal Premium',
  editorial: 'Editorial Magazine',
  bold: 'Bold Typographic',
  street: 'Street Urban',
  futuristic: 'Futuristic Digital',
  immersive: 'Player Focus',
  retro: 'Retro Vintage',
  geometric: 'Geométrica Classic',
}

export const ratioLabels: Record<AspectRatio, { name: string; dims: string; desc: string }> = {
  stories: { name: 'Stories (9:16)', dims: '1080 × 1920 px', desc: 'Instagram Stories, TikTok y Reels' },
  square: { name: 'Cuadrado (1:1)', dims: '1080 × 1080 px', desc: 'Instagram Feed, Twitter / X y Facebook' },
}

export function createFields(team: Team): DesignFields {
  return {
    opponent: '',
    opponentAfadeTeamId: null,
    matchId: '',
    date: '',
    time: '',
    venue: '',
    competition: '',
    round: '',
    headline: '',
    message: '',
    players: '',
    goalkeeper: '',
    secondGoalkeeper: '',
    captain: '',
    homeTeam: team.shortName || team.name || 'Local',
    awayTeam: '',
    homeGoals: '',
    awayGoals: '',
    scorers: '',
    mvpPlayerId: '',
    playerName: '',
    playerNumber: '',
    playerPhoto: '',
    opponentCrest: '',
    teamLocation: 'home',
    callupPlayers: [],
    lineupPlayers: [],
    stats: '',
    primaryColor: team.primaryColor || '#d6ff4f',
    secondaryColor: team.secondaryColor || '#16191f',
    accentColor: team.accentColor || '#a4b5ff',
    showCrest: true,
    showCallupPhotos: true,
    showLineupPhotos: true,
    showDate: true,
    aspectRatio: 'stories',
    showSponsor: Boolean(team.sponsorLogo || team.sponsorName),
    sponsorName: team.sponsorName || '',
    sponsorLogo: team.sponsorLogo || '',
    badgeText: team.sport ? team.sport.toUpperCase() : 'DEPORTE',
    categoryText: team.category || team.season || '',
    playerPositions: {},
    standingsSnapshot: [],
    standingsCount: 0,
  }
}
