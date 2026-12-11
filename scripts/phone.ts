// Page loads on a simulated phone (./perf measurePages: Lighthouse's mobile throttling applied in the browser, a new
// context per run, medians of FCP, LCP, the map's `map-drawn` mark, blocking time and bytes), against the production
// build served by its own vercel.json (./site serveVercel). bun run build:vercel && bun scripts/phone.ts [path ...]
import { measurePages } from '@dajiaohuang/orbcraft/perf'
import { serveVercel } from '@dajiaohuang/orbcraft/site'

const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['/', '/entries/aquilonia']
const served = await serveVercel({ dir: 'dist', config: JSON.parse(await Bun.file('vercel.json').text()) })
try {
  const rows = await measurePages({ origin: served.origin, pages, runs: Number(process.env.RUNS ?? 5), executablePath: process.env.CHROME })
  for (const { samples: _, ...row } of rows) console.log(JSON.stringify(row))
} finally {
  await served.close()
}
process.exit(0)
