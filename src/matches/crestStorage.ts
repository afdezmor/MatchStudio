export interface CrestAdjustment { scale: number; x: number; y: number }
const KEY = 'matchstudio.afade.crest-adjustments.v1'
export function readCrestAdjustments(): Record<string, CrestAdjustment> { try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, CrestAdjustment> } catch { return {} } }
export function readCrestAdjustment(teamId?: string | number): CrestAdjustment { const defaults = { scale: 1, x: 0, y: 0 }; return teamId == null ? defaults : readCrestAdjustments()[String(teamId)] || defaults }
export function writeCrestAdjustment(teamId: string | number, value: CrestAdjustment) { const all = readCrestAdjustments(); all[String(teamId)] = value; localStorage.setItem(KEY, JSON.stringify(all)); window.dispatchEvent(new Event('matchstudio:crest-adjusted')); window.dispatchEvent(new Event('matchstudio:data-changed')) }
