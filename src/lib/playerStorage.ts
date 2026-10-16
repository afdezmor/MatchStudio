import type { Player } from '../types'

const KEY = 'matchstudio.players.v1'

export function readPlayers(teamId: string): Player[] {
  try {
    const all: Player[] = JSON.parse(localStorage.getItem(KEY) || '[]')
    return all.filter((player) => player.teamId === teamId)
  } catch { return [] }
}

export function savePlayers(teamId: string, players: Player[]): void {
  const all = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') as Player[] } catch { return [] } })()
  localStorage.setItem(KEY, JSON.stringify([...all.filter((player) => player.teamId !== teamId), ...players]))
  window.dispatchEvent(new Event('matchstudio:data-changed'))
}
