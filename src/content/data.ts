// What scripts/build-content.ts delivers. Two natures of statement are kept apart everywhere: what a text says
// (editorial, with a quote) and the site's own map and placements (illustrative).
import indexUrl from '../generated/index.json?url'
import type { L } from '../i18n'

export type Basis = 'stated' | 'derived' | 'assumed'
export interface Work { id: string; en: string; zh: string; published: string; venue: string; text: string; series: string; summary?: L }
export interface Period { id: string; year: number; title: L; when: L; quote: string; body: L }
export interface Item {
  id: string; kind: 'region' | 'place'; type: string; name: L; summary?: L; basis: Basis; works: string[]; slices: string[]
  point?: [number, number]; label?: [number, number]; rank?: number
}
export interface AtlasIndex { works: Work[]; periods: Period[]; items: Item[] }
export interface Fact extends L { work: string; quote: string }
export interface EntryDetail { body?: L; facts: Fact[]; evidence?: { work: string; quote: string }[]; note?: L }

let index: Promise<AtlasIndex> | null = null
const details = new Map<string, Promise<EntryDetail>>()
async function json<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw Error(`${url}: HTTP ${response.status}`)
  return response.json() as Promise<T>
}
export const loadIndex = () => (index ??= json<AtlasIndex>(indexUrl))
export function loadDetail(id: string): Promise<EntryDetail> {
  let p = details.get(id)
  if (!p) { p = json<EntryDetail>(`/data/e/${encodeURIComponent(id)}.json`); details.set(id, p) }
  return p
}
// The site's three bases are the library's placement bases (as scripts/build-content.ts writes them into the pack):
// stated, inferred, schematic. The badges and the legend are the library's (PlacementBadge, PlacementLegend); the
// site rewords their labels (a profile's relabel, 0.24) and keeps its own explanation of each as the note.
export const PLACEMENT_BASIS = { stated: 'stated', derived: 'inferred', assumed: 'schematic' } as const satisfies Record<Basis, string>
export const BASIS_REGISTRY = { relabel: { placementBases: {
  stated: { zh: '原文给出', en: 'Stated in the text' },
  inferred: { zh: '据原文推定', en: 'Derived from the text' },
  schematic: { zh: '本站所定', en: 'The site’s choice' },
} } }
export const BASIS_NOTE: Record<Basis, { zh: string; en: string }> = {
  stated: { zh: '位置或方位由原文直接给出。', en: 'The text itself gives the position or direction.' },
  derived: { zh: '原文给出方向、距离或邻接关系，本站据此推定。', en: 'The texts give directions, distances or neighbours; the site derives the position from them.' },
  assumed: { zh: '原文线索很少，位置为本站安排，仅作示意。', en: 'The texts give few clues; the position is the site’s own arrangement, for illustration only.' },
}
/** No glyphs: the map's markers (filled, hollow, dashed) are the key, drawn by the stylesheet from data-basis. */
export const BASIS_GLYPHS = { stated: '', inferred: '', schematic: '' }
