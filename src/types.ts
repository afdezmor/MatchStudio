export interface Team { id:string; name:string; shortName:string; crest:string; primaryColor:string; secondaryColor:string; accentColor:string; instagram:string; social:string; afadeTeamId?: number }
export type PlayerPosition = 'Portero' | 'Cierre' | 'Ala' | 'Pívot'
export interface Player { id:string; teamId:string; name:string; shortName:string; number:number; position:PlayerPosition; photo:string; regularCaptain:boolean; active:boolean }
export const emptyTeam:Team={id:crypto.randomUUID(),name:'',shortName:'',crest:'',primaryColor:'#d6ff4f',secondaryColor:'#16191f',accentColor:'#a4b5ff',instagram:'',social:''}
export function createEmptyTeam(): Team { return { ...emptyTeam, id: crypto.randomUUID(), name: '', shortName: '', crest: '', instagram: '', social: '' } }
