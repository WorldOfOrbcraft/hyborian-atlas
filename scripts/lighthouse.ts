// Mobile Lighthouse (default mobile preset: Moto G-class CPU slowdown, slow 4G) against the production build served
// as Vercel serves it: bun run build:vercel && bun scripts/lighthouse.ts [path ...]. One browser at a time; Lighthouse
// starts and closes its own headless Chrome. PORT must be free.
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'

const port = Number(process.env.PORT ?? 47432)
const paths = process.argv.slice(2).length ? process.argv.slice(2) : ['/', '/entries/aquilonia']
const server = Bun.spawn([process.execPath, 'scripts/serve.ts', String(port)], { stdout: 'ignore', stderr: 'inherit' })
await Bun.sleep(600)
mkdirSync('.local/lighthouse', { recursive: true })
// Lighthouse closes its Chrome with taskkill through cmd.exe, which cannot search a PATH longer than about 8,191
// characters; give it a de-duplicated, shortened one with System32 first (on Windows the key may be spelled Path).
const pathKey = Object.keys(process.env).find(k => k.toUpperCase() === 'PATH') ?? 'PATH'
const parts = [...new Set(['C:\\Windows\\System32', 'C:\\Windows', ...(process.env[pathKey] ?? '').split(';').filter(Boolean)])]
const kept: string[] = []
for (const part of parts) if ([...kept, part].join(';').length < 7000) kept.push(part)
const env = { ...process.env, [pathKey]: kept.join(';') }
try {
  for (const path of paths) {
    const out = `.local/lighthouse/${path === '/' ? 'home' : path.replace(/\W+/g, '_')}.json`
    rmSync(out, { force: true })
    // Lighthouse logs a lot to stderr: a pipe nobody drains fills up and blocks it, so the log goes to a file.
    const log = out.replace(/\.json$/, '.log')
    const run = Bun.spawn([process.execPath, 'x', 'lighthouse@12.8.2', `http://localhost:${port}${path}`, '--output=json', `--output-path=${out}`,
      '--only-categories=performance', `--chrome-path=${process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'}`, '--chrome-flags=--headless=new'], { stdout: 'ignore', stderr: Bun.file(log), env })
    const code = await run.exited
    if (code !== 0 && !existsSync(out)) throw Error(`lighthouse failed on ${path}: ${readFileSync(log, 'utf8').slice(-800)}`)
    const r = JSON.parse(readFileSync(out, 'utf8'))
    const a = r.audits
    console.log(`${path}: score ${Math.round(r.categories.performance.score * 100)}, FCP ${a['first-contentful-paint'].displayValue}, LCP ${a['largest-contentful-paint'].displayValue}, TBT ${a['total-blocking-time'].displayValue}, CLS ${a['cumulative-layout-shift'].displayValue}, transfer ${Math.round(a['total-byte-weight'].numericValue / 1024)} KB`)
  }
} finally { server.kill() }
