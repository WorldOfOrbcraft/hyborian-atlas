// Tests of what the build delivers: the age maps decode into clean partitions tied to entries, the pack validates,
// statements keep their natures apart, and search works in both languages.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { checkRegionTopology, coreProfile, createRegistry, decodeRecords, decodeRegionTopology, parseContentPack, searchContent, settingProfile, topologyToLayers, validateContentPack, type RecordGeometry, type SearchIndex } from '@dajiaohuang/orbcraft/content'
import { modelProfile } from '@dajiaohuang/orbcraft/content/model'
import { LINES } from '../scripts/map/world'

const bin = (name: string) => new Uint8Array(readFileSync(`src/generated/${name}`))
const index = JSON.parse(readFileSync('src/generated/index.json', 'utf8'))
const slices = JSON.parse(readFileSync('src/generated/slices.json', 'utf8')) as { id: string; year: number; regions: { id: string; entity: string }[] }[]
const { topology, detail } = decodeRegionTopology(bin('hyboria.bin'))
const layers = topologyToLayers(topology)

describe('age maps', () => {
  test('one layer per age, in order, from before the Cataclysm to the present of the stories', () => {
    expect(layers.map(l => l.id)).toEqual(slices.map(s => s.id))
    expect(slices.map(s => s.id)).toEqual(['thurian', 'ac500', 'ac1500', 'ac2000', 'ac3000', 'ac3500', 'ac4000'])
    expect(slices.map(s => s.year)).toEqual([...slices.map(s => s.year)].sort((a, b) => a - b))
    expect(detail?.tolerances.length).toBeGreaterThanOrEqual(4)
  })
  test('the regions of each age do not overlap', () => {
    for (const layer of layers) expect(checkRegionTopology(layer, { tolerance: 1e-6 }).filter(p => p.kind === 'overlap')).toEqual([])
  })
  test('every drawn region belongs to an entry', () => {
    const ids = new Set(index.items.map((i: { id: string }) => i.id))
    for (const layer of layers) for (const region of layer.regions) expect(ids.has(String(region.attributes?.entity))).toBe(true)
  })
  test('the age of the stories has the Hyborian kingdoms of the essay', () => {
    const now = new Set(layers.at(-1)!.regions.map(r => String(r.attributes?.entity)))
    for (const k of ['aquilonia', 'nemedia', 'ophir', 'koth', 'zamora', 'zingara', 'argos', 'stygia', 'shem', 'turan', 'cimmeria', 'hyperborea'])
      expect(now.has(k)).toBe(true)
    expect(now.has('valusia')).toBe(false)
  })
  test('rivers and mountains decode', () => {
    expect(decodeRecords(bin('lines.bin')).length).toBeGreaterThan(8)
  })
  test('every river that is drawn has a named entry with its line, and the pack carries that line', () => {
    const lines = decodeRecords<{ id: string; kind: string; geometry: RecordGeometry | null }>(bin('lines.bin'))
    const rivers = lines.filter(l => l.kind === 'river')
    const named = index.items.filter((i: { type: string }) => i.type === 'river')
    expect(named.map((i: { id: string }) => i.id).sort()).toEqual(rivers.map(l => l.id).sort())
    const pack = parseContentPack(readFileSync('public/data/hyborian-atlas.pack.json', 'utf8'))
    for (const river of rivers) {
      const entity = pack.entities!.find(e => e.id === river.id)!
      // The pack carries the river as the map's source gives it (scripts/map/world.ts); lines.bin holds it densified.
      expect(entity.places![0].geometry).toEqual({ type: 'LineString', coordinates: LINES.find(l => l.id === river.id)!.points.map(p => [...p]) })
      expect(entity.claims.some(c => /-q\d+$/.test(c))).toBe(true)
    }
  })
})

describe('content', () => {
  const pack = parseContentPack(readFileSync('public/data/hyborian-atlas.pack.json', 'utf8'))
  test('the pack validates and keeps quotations and the site’s placements apart', () => {
    expect(validateContentPack(pack, { registry: createRegistry([coreProfile, settingProfile, modelProfile], { open: true }) })).toEqual([])
    const natures = new Set(pack.claims.map(c => c.nature))
    expect([...natures].sort()).toEqual(['editorial', 'illustrative'])
    for (const c of pack.claims.filter(c => c.id.endsWith('-placement'))) expect(c.nature).toBe('illustrative')
  })
  test('every position in the pack says how it was placed, and quotations are link quotes', () => {
    for (const e of pack.entities ?? []) for (const p of e.places ?? []) {
      expect(['stated', 'inferred', 'schematic']).toContain(String(p.placement?.basis))
      expect(p.placement?.claims).toEqual(p.claims)
    }
    const quoted = pack.claims.flatMap(c => c.links).filter(l => l.quote)
    expect(quoted.length).toBeGreaterThan(100)
    for (const l of pack.claims.flatMap(c => c.links)) expect(l.locator).toBeUndefined()
  })
  test('every place sits in the age of the stories and has a basis', () => {
    for (const item of index.items.filter((i: { kind: string }) => i.kind === 'place')) {
      expect(item.slices).toEqual(['ac4000'])
      expect(['stated', 'derived', 'assumed']).toContain(item.basis)
    }
  })
  test('search finds places in English and Chinese', () => {
    const search = JSON.parse(readFileSync('src/generated/search.json', 'utf8')) as SearchIndex
    expect(searchContent(search, 'Tarantia').map(h => h.ref)).toContain('tarantia')
    expect(searchContent(search, '阿奎罗尼亚').map(h => h.ref)).toContain('aquilonia')
    expect(searchContent(search, 'Cataclysm').length).toBeGreaterThan(0)
  })
})
