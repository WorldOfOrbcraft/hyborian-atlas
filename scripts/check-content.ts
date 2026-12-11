// bun run check: content rules that the build does not enforce by itself.
// - every region, place and work has text in both languages; every fact and piece of evidence names a listed work
//   and quotes at most 40 words of it; when the texts are present locally (bun run texts, git-ignored) each quote
//   must be found in its text word for word (whitespace and dashes normalised);
// - only the works checked in docs/licensing.md are listed, all published 1929-1936;
// - nothing under public/ or src/generated holds a text file.
import { existsSync, readdirSync, readFileSync } from 'node:fs'

type Q = { work: string; quote: string }
const problems: string[] = []
const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const works = json('content/works.json') as { id: string; published: string }[]
for (const w of works) { const y = Number(w.published.slice(0, 4)); if (y < 1929 || y > 1936) problems.push(`work ${w.id} published ${w.published}: outside the checked 1929-1936 range`) }
const workIds = new Set(works.map(w => w.id))
const entities = json('content/entities.json').entities as { id: string; name: { zh?: string }; evidence: Q[] }[]
const places = json('content/places.json').places as { id: string; name: { zh?: string }; point: [number, number]; evidence: Q[] }[]
const periods = json('content/periods.json').periods as { id: string; quote: string; body: { zh?: string } }[]
const words = (s: string) => s.trim().split(/\s+/).length
const norm = (s: string) => s.replace(/[—–]|--/g, '-').replace(/\s*-\s*/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()
const texts = new Map<string, string>()
const haveTexts = existsSync('data/texts') && works.every(w => existsSync(`data/texts/${w.id}.txt`))
if (haveTexts) for (const w of works) texts.set(w.id, norm(readFileSync(`data/texts/${w.id}.txt`, 'utf8')))
let checked = 0
function quote(owner: string, q: Q): void {
  if (!workIds.has(q.work)) { problems.push(`${owner}: unknown work ${q.work}`); return }
  if (words(q.quote) > 40) problems.push(`${owner}: quote over 40 words`)
  if (haveTexts) { checked++; if (!texts.get(q.work)!.includes(norm(q.quote))) problems.push(`${owner}: quote not found in ${q.work}: “${q.quote.slice(0, 60)}…”`) }
}
for (const e of [...entities, ...places]) { if (!e.name.zh) problems.push(`${e.id}: no Chinese name`); for (const q of e.evidence) quote(e.id, q) }
for (const p of places) { const [x, y] = p.point; if (!(x >= -180 && x <= 180 && y >= -90 && y <= 90)) problems.push(`${p.id}: point out of range`) }
for (const p of periods) { quote(`period ${p.id}`, { work: 'hyborian-age', quote: p.quote }); if (!p.body.zh) problems.push(`period ${p.id}: no Chinese`) }
for (const id of [...entities.map(e => e.id), ...places.map(p => p.id)]) {
  let entry: { id: string; summary: { en: string; zh?: string }; body: { en: string; zh?: string }; facts: (Q & { en: string; zh?: string })[] }
  try { entry = json(`content/entries/${id}.json`) } catch { problems.push(`${id}: no entry text`); continue }
  if (entry.id !== id) problems.push(`${id}: entry file names id ${entry.id}`)
  if (!entry.summary?.zh || !entry.body?.zh) problems.push(`${id}: missing Chinese`)
  if (!entry.facts?.length) problems.push(`${id}: no facts`)
  for (const f of entry.facts ?? []) { quote(id, f); if (!f.zh) problems.push(`${id}: fact without Chinese`) }
}
const synopses = existsSync('content/synopses.json') ? json('content/synopses.json') as Record<string, { summary: { zh?: string }; body: { zh?: string } }> : {}
for (const w of works) if (!synopses[w.id]?.body?.zh || !synopses[w.id]?.summary?.zh) problems.push(`work ${w.id}: no bilingual synopsis`)
const shipped = [...readdirSync('public', { recursive: true }), ...readdirSync('src/generated')].map(String)
if (shipped.some(f => /\.txt$/.test(f))) problems.push('a text file is shipped under public/ or src/generated')
if (problems.length) { console.error(problems.join('\n')); console.error(`${problems.length} problems`); process.exit(1) }
console.log(`content check: ${entities.length} regions, ${places.length} places, ${works.length} works, ${periods.length} ages fine; ${haveTexts ? `${checked} quotes found in the texts` : 'texts not present locally, quotes not matched (bun run texts)'}`)
