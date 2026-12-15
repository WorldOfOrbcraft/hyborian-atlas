// Builds what the site delivers from content/*.json, content/entries/*.json and the map's src/generated/slices.json:
//   src/generated/index.json      works, periods, the map's regions and places with names, summaries and positions
//   src/generated/search.json     Orbcraft search index (orbcraft.search/v1), loaded by the search page
//   public/data/e/<id>.json        one entry's body, facts with quotes, placement note and evidence (on demand)
//   public/data/hyborian-atlas.pack.json   the whole content as an Orbcraft content pack (download)
// The pack is validated (validateContentPack) and audited (auditContentPack). Statements keep their natures apart:
// what a text says is editorial (with a quote); the site's map and placements are illustrative. Nothing here is
// scientific data: the world is fiction and its coordinates are the site's.
import { mkdirSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import {
  CONTENT_PACK_FORMAT, auditContentPack, buildSearchIndex, coreProfile, createRegistry, serializeContentPack, settingProfile, validateContentPack,
  type Claim, type ContentEntity, type ContentEvent, type ContentPack, type Placement, type SearchDocument, type SourceRecord, type WorldFrame,
} from '@dajiaohuang/orbcraft/content'
import { modelProfile } from '@dajiaohuang/orbcraft/content/model'
import { LINES } from './map/world'

interface L { en: string; zh?: string }
interface Work { id: string; en: string; zh: string; published: string; venue: string; text: string; series: string; note?: string }
interface Evidence { work: string; quote: string }
type Basis = 'stated' | 'derived' | 'assumed'
interface Entity { id: string; type: string; name: L; basis: Basis; evidence: Evidence[]; note: L }
interface Place { id: string; kind: string; name: L; slice: string; point: [number, number]; basis: Basis; rank: number; works: string[]; evidence: Evidence[]; note: L }
interface Period { id: string; year: number; title: L; when: L; quote: string; body: L }
interface SliceRegion { id: string; entity: string; kind: string; realm?: string; hue: number; label: [number, number]; area: number }
interface EntryText { id: string; summary: L; body: L; facts: (L & Evidence)[] }

const read = async <T>(path: string): Promise<T> => JSON.parse(await Bun.file(path).text()) as T
const works = await read<Work[]>('content/works.json')
const entities = (await read<{ entities: Entity[] }>('content/entities.json')).entities
const places = (await read<{ places: Place[] }>('content/places.json')).places
const periods = (await read<{ periods: Period[] }>('content/periods.json')).periods
const slices = await read<{ id: string; year: number; regions: SliceRegion[] }[]>('src/generated/slices.json')
const synopses = existsSync('content/synopses.json') ? await read<Record<string, { summary: L; body: L }>>('content/synopses.json') : {}
const texts = new Map<string, EntryText>()
if (existsSync('content/entries')) for (const f of readdirSync('content/entries').filter(f => f.endsWith('.json'))) {
  const e = await read<EntryText>(`content/entries/${f}`)
  texts.set(e.id, e)
}

const problems: string[] = []
const workIds = new Set(works.map(w => w.id))
const ids = [...entities.map(e => e.id), ...places.map(p => p.id), ...works.map(w => `work-${w.id}`)]
if (new Set(ids).size !== ids.length) problems.push('duplicate ids')
const entityIds = new Set(entities.map(e => e.id))
for (const s of slices) for (const r of s.regions) if (!entityIds.has(r.entity)) problems.push(`slice ${s.id}: region ${r.id} has no entity ${r.entity}`)
for (const e of [...entities, ...places]) for (const ev of e.evidence) if (!workIds.has(ev.work)) problems.push(`${e.id}: unknown work ${ev.work}`)
for (const [id, t] of texts) {
  if (!ids.includes(id)) problems.push(`entry ${id}: no such entity, place or work`)
  for (const f of t.facts) if (!workIds.has(f.work)) problems.push(`entry ${id}: unknown work ${f.work}`)
}

// Where each entity is drawn: the slices it has a region in, with its label point there.
const drawn = new Map<string, { slice: string; label: [number, number] }[]>()
for (const s of slices) for (const r of s.regions) {
  const list = drawn.get(r.entity) ?? []
  if (!list.some(x => x.slice === s.id)) list.push({ slice: s.id, label: r.label })
  drawn.set(r.entity, list)
}
const worksOf = (evidence: Evidence[], id: string) => [...new Set([...evidence.map(e => e.work), ...(texts.get(id)?.facts ?? []).map(f => f.work)])]

// Content pack.
const P = 'hyborian-atlas'
const ref = (type: string, id: string) => `${P}:${type}:${id}`
const frame: WorldFrame = {
  id: 'hyboria', label: { en: 'The Hyborian world (the site’s drawing)', zh: '海伯利亚世界（本站绘制）' },
  shape: 'sphere', radiusM: 6_371_008.8, radiusStatus: 'known', nature: 'illustrative',
}
const sources: SourceRecord[] = [
  ...works.map(w => ({ id: `work-${w.id}`, title: w.en, authors: 'Robert E. Howard', year: Number(w.published.slice(0, 4)), url: w.text, publisher: w.venue, license: 'Public domain in the United States (see docs/licensing.md)', accessed: '2026-12-11' })),
  { id: 'src-site', title: 'Hyborian atlas: the map, its time slices and placements', authors: 'hyborian-atlas', year: 2026, license: 'Site content' },
]
const claims: Claim[] = []
const claim = (id: string, subject: string, statement: L, nature: Claim['nature'], sourceId: string, quote?: string, confidence: Claim['confidence'] = 'high'): string => {
  claims.push({ id, subject, statement, nature, confidence, links: [{ sourceId, relation: 'supports', ...(quote ? { quote } : {}) }] })
  return id
}
const confidence = (b: Basis): Claim['confidence'] => (b === 'stated' ? 'high' : b === 'derived' ? 'medium' : 'low')
// How each position was arrived at (Orbcraft's Placement, checked by modelProfile): stated by a text, inferred by the
// site from directions and neighbours in the texts, or the site's own arrangement (schematic: only the arrangement
// means something). The placement claim, illustrative, carries the site's note.
const BASES: Record<Basis, Placement['basis']> = { stated: 'stated', derived: 'inferred', assumed: 'schematic' }
const placement = (b: Basis, claimId: string): Placement => ({ basis: BASES[b], claims: [claimId] })
const packEntities: ContentEntity[] = []
for (const e of entities) {
  const t = texts.get(e.id)
  const c = e.evidence.map((ev, i) => claim(`c-${e.id}-q${i}`, ref(e.type, e.id), { en: `“${ev.quote}”` }, 'editorial', `work-${ev.work}`))
  const placementClaim = claim(`c-${e.id}-placement`, ref(e.type, e.id), e.note, 'illustrative', 'src-site', undefined, confidence(e.basis))
  for (const [i, f] of (t?.facts ?? []).entries()) c.push(claim(`c-${e.id}-f${i}`, ref(e.type, e.id), { en: f.en, zh: f.zh }, 'editorial', `work-${f.work}`, f.quote))
  packEntities.push({
    id: e.id, ref: ref(e.type, e.id), type: e.type, name: e.name, summary: t?.summary, body: t?.body,
    places: (drawn.get(e.id) ?? []).map(d => ({ kind: 'place' as const, position: d.label, frame: frame.id, claims: [placementClaim], placement: placement(e.basis, placementClaim) })),
    attributes: { basis: e.basis, slices: (drawn.get(e.id) ?? []).map(d => d.slice).join(' ') }, claims: [...c, placementClaim],
  })
}
const riverLine = (p: Place) => {
  const line = p.kind === 'river' ? LINES.find(l => l.id === p.id) : undefined
  return line ? { geometry: { type: 'LineString' as const, coordinates: line.points.map(point => [...point]) } } : {}
}
for (const p of places) {
  const t = texts.get(p.id)
  const c = p.evidence.map((ev, i) => claim(`c-${p.id}-q${i}`, ref('place', p.id), { en: `“${ev.quote}”` }, 'editorial', `work-${ev.work}`))
  const placementClaim = claim(`c-${p.id}-placement`, ref('place', p.id), p.note, 'illustrative', 'src-site', undefined, confidence(p.basis))
  for (const [i, f] of (t?.facts ?? []).entries()) c.push(claim(`c-${p.id}-f${i}`, ref('place', p.id), { en: f.en, zh: f.zh }, 'editorial', `work-${f.work}`, f.quote))
  packEntities.push({
    id: p.id, ref: ref('place', p.id), type: 'place', name: p.name, summary: t?.summary, body: t?.body,
    // A river is drawn as its line (the map's, scripts/map/world.ts); its point is one position on it.
    places: [{ kind: 'place', position: p.point, frame: frame.id, ...riverLine(p), claims: [placementClaim], placement: placement(p.basis, placementClaim) }],
    attributes: { kind: p.kind, basis: p.basis, slice: p.slice, works: p.works.join(' ') }, claims: [...c, placementClaim],
  })
}
for (const w of works) {
  const s = synopses[w.id]
  packEntities.push({ id: `work-${w.id}`, ref: ref('work', w.id), type: 'work', name: { en: w.en, zh: w.zh }, summary: s?.summary, body: s?.body, attributes: { published: w.published, venue: w.venue, text: w.text }, claims: [claim(`c-work-${w.id}`, ref('work', w.id), { en: `First published ${w.published}, ${w.venue}`, zh: `首次发表：${w.published}，${w.venue}` }, 'editorial', `work-${w.id}`)] })
}
// Periods as events on a fictional axis: years after the Cataclysm. Orbcraft's axis counts years before present;
// the site counts back from Conan's time (taken as year 0 of the axis' present) so that order and spans are right.
const PRESENT = 4000
const packEvents: ContentEvent[] = periods.map((p, i) => {
  const next = periods[i + 1]
  return {
    id: `period-${p.id}`, ref: ref('event', `period-${p.id}`), kind: 'period', title: p.title, summary: p.body,
    time: { older: PRESENT - p.year, younger: next ? PRESENT - next.year : PRESENT - p.year, basis: 'fictional', qualifier: 'approximate' } as ContentEvent['time'],
    claims: [claim(`c-period-${p.id}`, ref('event', `period-${p.id}`), { en: `“${p.quote}”` }, 'editorial', 'work-hyborian-age')],
  }
})
const pack: ContentPack = {
  format: CONTENT_PACK_FORMAT, id: P, version: '0.1.0', producer: P, generatedAt: '2026-12-11T00:00:00Z',
  license: 'Texts quoted: US public domain (docs/licensing.md). Site text, map and placements: the site’s own.',
  title: { en: 'Hyborian Age Atlas', zh: '海伯利亚时代图集' },
  frames: [frame], sources, claims, entities: packEntities, events: packEvents,
}
// The evidence claims and the ages' claims are quotations in the language Howard wrote: verbatim, not untranslated.
for (const c of claims) if (/-q\d+$/.test(c.id) || c.id.startsWith('c-period-')) c.verbatim = true
// Validated and audited with the 0.17 model fields (placements, quotes) checked; types stay open, as before.
const registry = createRegistry([coreProfile, settingProfile, modelProfile], { open: true })
for (const p of validateContentPack(pack, { registry })) problems.push(`pack: ${JSON.stringify(p)}`)
const audit = auditContentPack(pack, { maxIssuesPerCode: 5, registry })
mkdirSync('public/data', { recursive: true })
writeFileSync(`public/data/${P}.pack.json`, serializeContentPack(pack))

// Index for the pages.
const short = (l?: L) => (l ? { en: l.en, ...(l.zh ? { zh: l.zh } : {}) } : undefined)
const index = {
  works: works.map(w => ({ id: w.id, en: w.en, zh: w.zh, published: w.published, venue: w.venue, text: w.text, series: w.series, summary: short(synopses[w.id]?.summary) })),
  periods: periods.map(p => ({ id: p.id, year: p.year, title: p.title, when: p.when, quote: p.quote, body: p.body })),
  items: [
    ...entities.map(e => ({ id: e.id, kind: 'region', type: e.type, name: e.name, summary: short(texts.get(e.id)?.summary), basis: e.basis, works: worksOf(e.evidence, e.id), slices: (drawn.get(e.id) ?? []).map(d => d.slice), label: drawn.get(e.id)?.at(-1)?.label })),
    ...places.map(p => ({ id: p.id, kind: 'place', type: p.kind, name: p.name, summary: short(texts.get(p.id)?.summary), basis: p.basis, works: worksOf(p.evidence, p.id), slices: [p.slice], point: p.point, rank: p.rank })),
  ],
}
mkdirSync('src/generated', { recursive: true })
writeFileSync('src/generated/index.json', JSON.stringify(index))

// Entry files.
rmSync('public/data/e', { recursive: true, force: true })
mkdirSync('public/data/e', { recursive: true })
for (const x of [...entities, ...places]) {
  const t = texts.get(x.id)
  writeFileSync(`public/data/e/${x.id}.json`, JSON.stringify({ body: t?.body, facts: t?.facts ?? [], evidence: x.evidence, note: x.note }))
}
for (const w of works) writeFileSync(`public/data/e/work-${w.id}.json`, JSON.stringify({ body: synopses[w.id]?.body, facts: [] }))

// Search.
const documents: SearchDocument[] = [
  ...index.items.map(i => ({ ref: i.id, kind: i.kind, fields: { name: [i.name.en, i.name.zh ?? ''], summary: [i.summary?.en ?? '', i.summary?.zh ?? ''], body: [texts.get(i.id)?.body.en ?? '', texts.get(i.id)?.body.zh ?? ''] } })),
  ...works.map(w => ({ ref: `work-${w.id}`, kind: 'work', fields: { name: [w.en, w.zh], summary: [synopses[w.id]?.summary.en ?? '', synopses[w.id]?.summary.zh ?? ''], body: [synopses[w.id]?.body.en ?? '', synopses[w.id]?.body.zh ?? ''] } })),
  ...periods.map(p => ({ ref: `period-${p.id}`, kind: 'period', fields: { name: [p.title.en, p.title.zh ?? ''], summary: [p.when.en, p.when.zh ?? ''], body: [p.body.en, p.body.zh ?? ''] } })),
]
writeFileSync('src/generated/search.json', JSON.stringify(buildSearchIndex(documents)))

const missing = [...entities.map(e => e.id), ...places.map(p => p.id)].filter(id => !texts.has(id))
const zh = [...texts.values()].filter(t => t.body.zh).length
console.log(`regions ${entities.length}, places ${places.length}, works ${works.length}, periods ${periods.length}; entries with text ${texts.size} (Chinese body ${zh}); synopses ${Object.keys(synopses).length}; claims ${claims.length}`)
console.log(`audit: ${JSON.stringify(audit.issueCounts)}`)
if (missing.length) console.log(`without text yet (${missing.length}): ${missing.join(', ')}`)
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
