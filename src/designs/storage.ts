import type { SavedDesign } from './model'

const KEY = 'matchstudio.designs.v1'

export function readDesigns(teamId?: string): SavedDesign[] {
  try {
    const value = localStorage.getItem(KEY)
    const designs: SavedDesign[] = value ? JSON.parse(value) : []
    return teamId ? designs.filter((design) => design.teamId === teamId) : designs
  } catch {
    return []
  }
}

export function writeDesigns(designs: SavedDesign[]): void {
  localStorage.setItem(KEY, JSON.stringify(designs))
  window.dispatchEvent(new Event('matchstudio:data-changed'))
}
