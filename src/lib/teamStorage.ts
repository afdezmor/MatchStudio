import { createEmptyTeam, emptyTeam, type Team } from '../types'
const TEAM_KEY='matchstudio.team.v1'
const TEAMS_KEY='matchstudio.teams.v1'
const ACTIVE_TEAM_KEY='matchstudio.activeTeam.v1'
function notifyDataChanged():void{window.dispatchEvent(new Event('matchstudio:data-changed'))}
function readLegacyTeam():Team{try{const stored=localStorage.getItem(TEAM_KEY);return stored?{...emptyTeam,...JSON.parse(stored) as Partial<Team>}:emptyTeam}catch{return emptyTeam}}
export function readTeams():Team[]{try{const saved=localStorage.getItem(TEAMS_KEY);if(saved){const parsed=JSON.parse(saved) as Team[];return parsed.length?parsed:[readLegacyTeam()]}return [readLegacyTeam()]}catch{return [readLegacyTeam()]}}
export function readTeam():Team{const teams=readTeams();const active=localStorage.getItem(ACTIVE_TEAM_KEY);return teams.find(team=>team.id===active)||teams[0]||readLegacyTeam()}
export function selectTeam(id:string):Team{const team=readTeams().find(item=>item.id===id)||readTeam();localStorage.setItem(ACTIVE_TEAM_KEY,team.id);localStorage.setItem(TEAM_KEY,JSON.stringify(team));notifyDataChanged();return team}
export function saveTeam(team:Team):void{const teams=readTeams();const next=teams.some(item=>item.id===team.id)?teams.map(item=>item.id===team.id?team:item):[...teams,team];localStorage.setItem(TEAMS_KEY,JSON.stringify(next));localStorage.setItem(ACTIVE_TEAM_KEY,team.id);localStorage.setItem(TEAM_KEY,JSON.stringify(team));notifyDataChanged()}
export function addTeam():Team{const team=createEmptyTeam();saveTeam(team);return team}
