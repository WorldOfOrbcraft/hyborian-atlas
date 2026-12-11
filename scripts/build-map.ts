// Builds the map of the Hyborian world from the site's drawing in scripts/map/world.ts (all of it ILLUSTRATIVE):
//   src/generated/hyboria.bin   orbcraft.regions topology: one layer per time slice, sharing coast and border arcs,
//                               with levels of detail (rankRegionTopology).
//   src/generated/lines.bin     orbcraft.records/v1: rivers and mountain walls, refined (refineLine).
// Both are written as they are: the build's precompression (orbcraft-site precompress) sends them with Brotli 11,
// 15 % smaller than gzip -9.
//   src/generated/slices.json   per slice: its regions' kind, realm, hue, label point and area.
// Partition: the site assigns the cells of a jittered grid to the nearest weighted seed, measured through a warped
// domain and refused across mountain walls (Orbcraft's seedPartition grows plain Voronoi cells: no weights, warp or
// barriers, docs/library-needs.md), then lets the library do the rest:
// buildRegionTopology + dissolveTopologyLayer (cells into regions, shared edges exact), simplifyRegionLayers (one
// thinning for every slice), refineRegionLayers (seeded illustrative detail, seamless), checkRegionTopology,
// rankRegionTopology and encodeRegionTopology guarded by roundingGuardWith.        bun scripts/build-map.ts
import { gzipSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import {
  buildRegionTopology, checkRegionTopology, decodeRegionTopology, regionLabelPoint, dissolveTopologyLayer, encodeRecords, encodeRegionTopology, interiorPoint,
  rankRegionTopology, refineLine, refineRegionLayers, simplifyRegionLayers, topologyStats, topologyToLayers,
  type Region, type RegionLayer,
} from '@dajiaohuang/orbcraft/content'
import { roundingGuardWith } from '@dajiaohuang/orbcraft/content/repair'
import { sphereArea, windForSphere } from '@dajiaohuang/orbcraft/geodesy'
import type { MultiPolygon, Polygon, Position } from 'geojson'
import { LINES, MASKS, SLICES, type P } from './map/world'

const OUT = 'src/generated'
mkdirSync(OUT, { recursive: true })

// Deterministic hash noise.
function hash(i: number, j: number, k = 0): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function valueNoise(x: number, y: number, k: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
  const s = (t: number) => t * t * (3 - 2 * t)
  const a = hash(xi, yi, k), b = hash(xi + 1, yi, k), c = hash(xi, yi + 1, k), d = hash(xi + 1, yi + 1, k)
  return (a + (b - a) * s(fx)) + ((c + (d - c) * s(fx)) - (a + (b - a) * s(fx))) * s(fy)
}
const fbm = (x: number, y: number, k: number) => valueNoise(x, y, k) * 0.6 + valueNoise(x * 2.1, y * 2.1, k + 7) * 0.3 + valueNoise(x * 4.3, y * 4.3, k + 13) * 0.1

function inRing(p: P, ring: P[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
function crosses(a: P, b: P, c: P, d: P): boolean {
  const o = (p: P, q: P, r: P) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0
}

const D = 0.5
const LON0 = -37, LON1 = 137, LAT0 = -9, LAT1 = 76
const NI = Math.round((LON1 - LON0) / D), NJ = Math.round((LAT1 - LAT0) / D)
const corner = (i: number, j: number): P => {
  const edge = i === 0 || j === 0 || i === NI || j === NJ
  const jx = edge ? 0 : (hash(i, j, 1) - 0.5) * 0.55 * D, jy = edge ? 0 : (hash(i, j, 2) - 0.5) * 0.55 * D
  return [Math.round((LON0 + i * D + jx) * 1e6) / 1e6, Math.round((LAT0 + j * D + jy) * 1e6) / 1e6]
}
const corners: P[] = []
for (let j = 0; j <= NJ; j++) for (let i = 0; i <= NI; i++) corners.push(corner(i, j))
const cornerAt = (i: number, j: number) => corners[j * (NI + 1) + i]!

const lineById = new Map(LINES.map(l => [l.id, l]))
const sliceLayers: RegionLayer[] = []
const summaries: { id: string; year: number; regions: { id: string; entity: string; kind: string; realm?: string; hue: number; label: P; area: number }[] }[] = []

for (const slice of SLICES) {
  const mask = MASKS.find(m => m.id === slice.mask)!
  const barriers = slice.barriers.flatMap(id => { const l = lineById.get(id)!; return l.points.slice(1).map((b, k) => [l.points[k]!, b] as [P, P]) })
  const component = (p: P) => mask.land.findIndex(ring => inRing(p, ring))
  const seeds = slice.regions.flatMap(region => region.seeds.map(s => ({ region, s, comp: component(s) })))
  for (const s of seeds) if (s.comp < 0) throw Error(`${slice.id}/${s.region.id}: seed ${s.s} is not on land`)
  const cells: Region[] = []
  for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) {
    const ring = [cornerAt(i, j), cornerAt(i + 1, j), cornerAt(i + 1, j + 1), cornerAt(i, j + 1)]
    const c: P = [(ring[0]![0] + ring[1]![0] + ring[2]![0] + ring[3]![0]) / 4, (ring[0]![1] + ring[1]![1] + ring[2]![1] + ring[3]![1]) / 4]
    const comp = component(c)
    if (comp < 0 || mask.holes.some(h => inRing(c, h))) continue
    // Domain warp, so that borders wander like drawn ones.
    const q: P = [c[0] + (fbm(c[0] / 6, c[1] / 6, 3) - 0.5) * 5, c[1] + (fbm(c[0] / 6, c[1] / 6, 5) - 0.5) * 4]
    let best: string | null = null, bestD = Infinity
    for (const s of seeds) {
      if (s.comp !== comp && seeds.some(t => t.comp === comp)) continue
      const k = Math.cos(((q[1] + s.s[1]) / 2) * Math.PI / 180)
      let d = Math.hypot((q[0] - s.s[0]) * k, q[1] - s.s[1]) / (s.region.weight ?? 1)
      if (barriers.some(([a, b]) => crosses(c, s.s, a, b))) d += 1000
      if (d < bestD) { bestD = d; best = s.region.id }
    }
    cells.push({ id: `c${i}_${j}`, name: { en: '' }, parent: best!, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]!]] } })
  }
  const cellLayer: RegionLayer = { id: `${slice.id}-cells`, title: { en: slice.id }, regions: cells, claims: [] }
  const topology = buildRegionTopology(cellLayer, { tolerance: 1e-7 })
  const meta = new Map(slice.regions.map(r => [r.id, r]))
  const dissolved = dissolveTopologyLayer(topology, 0, {
    group: region => region.parent ?? null,
    describe: group => { const m = meta.get(group)!; return { id: group, ref: `hyborian-atlas:region:${group}`, name: { en: group }, kind: 'land', attributes: { kind: m.kind, hue: m.hue, entity: m.entity ?? m.id, ...(m.realm ? { realm: m.realm } : {}) } } },
  })
  topology.layers = [dissolved]
  const [layer] = topologyToLayers(topology)
  layer!.id = slice.id
  layer!.title = { en: slice.id }
  layer!.frame = 'hyboria'
  const missing = slice.regions.filter(r => !layer!.regions.some(x => x.id === r.id)).map(r => r.id)
  if (missing.length) throw Error(`${slice.id}: regions without land: ${missing.join(', ')}`)
  sliceLayers.push(layer!)
  console.log(`${slice.id}: ${cells.length} cells → ${layer!.regions.length} regions`)
}

// One thinning and one refinement for every slice, so shared coasts and borders stay identical across slices.
const simplified = simplifyRegionLayers(sliceLayers, 0.32, { tolerance: 1e-7 })
const refined = refineRegionLayers(simplified, { maxSegment: 0.13, roughness: 0.3, seed: 'hyboria-4', tolerance: 1e-7, maxDeviation: 0.55 })
const final = refined.map(r => r.layer)
for (const layer of final) {
  const issues = checkRegionTopology(layer, { tolerance: 1e-7 })
  if (issues.length) throw Error(`${layer.id}: ${JSON.stringify(issues.slice(0, 5))}`)
}
const round = (v: number) => Math.round(v * 1e4) / 1e4
for (const layer of final) for (const region of layer.regions) {
  const fix = (ring: Position[]) => ring.map(p => [round(p[0]!), round(p[1]!)])
  const g = region.geometry
  region.geometry = g.type === 'Polygon' ? { ...g, coordinates: g.coordinates.map(fix) } : { ...g, coordinates: g.coordinates.map(p => p.map(fix)) }
}
const all = buildRegionTopology(final, { tolerance: 1e-5 })
const detail = rankRegionTopology(all, [0.02, 0.06, 0.18, 0.5])
// What the page decodes must still be a clean partition after rounding, at every level of detail: the library's
// guard decodes the bytes and checks each layer; were rounding to make overlaps it would repair the layers and encode
// again, or throw (when nothing is found the bytes are those of the plain encoding).
const verify = roundingGuardWith({ check: layer => checkRegionTopology(layer, { tolerance: 1e-6 }).filter(i => i.kind === 'overlap') })
const bytes = encodeRegionTopology(all, { digits: 4, detail, verify })
writeFileSync(`${OUT}/hyboria.bin`, bytes)
console.log(`hyboria.bin: ${JSON.stringify(topologyStats(all))}; ${bytes.length} B, gzip ${gzipSync(bytes, { level: 9 }).length} B`)
console.log('detail', detail.stats.map(s => `${s.tolerance}: ${s.points} pts`).join(', '))

// Label points and areas (square degrees of the sphere: windForSphere reads each polygon by its figure, whichever way
// its rings run, and sphereArea measures it on the unit sphere).
function polygons(g: Polygon | MultiPolygon): Position[][][] { return g.type === 'Polygon' ? [g.coordinates] : g.coordinates }
const SQ_DEG = (180 / Math.PI) ** 2
const partArea = (part: Position[][]) => sphereArea(windForSphere({ type: 'Polygon', coordinates: part } as Polygon), 1) * SQ_DEG
// Label points are the painter's own (regionLabelPoint on the decoded geometry), so the page can keep place names
// clear of the kingdom names it will draw.
const decoded = topologyToLayers(decodeRegionTopology(bytes).topology)
for (const [k, layer] of final.entries()) {
  const slice = SLICES[k]!
  const labelOf = new Map(decoded[k]!.regions.map(r => [r.id, regionLabelPoint(r)?.point]))
  summaries.push({
    id: slice.id, year: slice.year,
    regions: layer.regions.map(region => {
      const parts = polygons(region.geometry)
      const largest = parts.reduce((a, b) => (partArea(b) > partArea(a) ? b : a))
      const m = slice.regions.find(r => r.id === region.id)!
      const point = labelOf.get(region.id) ?? interiorPoint(largest as P[][]) ?? largest[0]![0]!
      return { id: region.id, entity: m.entity ?? m.id, kind: m.kind, ...(m.realm ? { realm: m.realm } : {}), hue: m.hue, label: [round(point[0]!), round(point[1]!)] as P, area: Math.round(parts.reduce((n, p) => n + partArea(p), 0) * 10) / 10 }
    }),
  })
}
writeFileSync(`${OUT}/slices.json`, JSON.stringify(summaries))

// Lines: refined like the borders (illustrative detail), stored as records.
const lineRecords = LINES.map(l => ({
  id: l.id, kind: l.kind, slices: l.slices.join(' '),
  geometry: { type: 'LineString' as const, coordinates: refineLine(l.points, { maxSegment: 0.12, roughness: 0.28, seed: `line-${l.id}`, maxDeviation: 0.4 }).map(p => [round(p[0]!), round(p[1]!)]) },
}))
const lineBytes = encodeRecords(lineRecords, { digits: 3 })
writeFileSync(`${OUT}/lines.bin`, lineBytes)
console.log(`lines.bin: ${lineRecords.length} lines, ${lineBytes.length} B`)
