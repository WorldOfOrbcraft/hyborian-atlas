// The atlas map: the site's drawing of the Hyborian world in seven time slices, from the Thurian age before the
// Cataclysm to "the world of Conan's time" (the essay's own sequence). Everything drawn is ILLUSTRATIVE: the texts
// give relative positions, never coordinates. Coordinates are east-positive longitude and north-positive latitude in
// degrees on a sphere of the Earth's radius (frame `hyboria`, 6,371,008.8 m).
import { useEffect, useMemo, useRef, useState } from 'react'
import { invertPoint, matchZoom, normalizeCamera, registerProjection, visiblePointProjector, type Camera, type ProjectionId } from '@dajiaohuang/orbcraft'
import { mapPath, mountMapView, prepareMapCanvas, type MapViewFrame } from '@dajiaohuang/orbcraft/view'
import { createRegionPainter, mapLabelBoxes, placeMapLabels, type MapKeepOut, type RegionPainter } from '@dajiaohuang/orbcraft/overlays'
import { graticule, graticuleLabels } from '@dajiaohuang/orbcraft/guides'
import type { DecodedRegions } from '@dajiaohuang/orbcraft/content'
import type { GeoProjection } from 'd3-geo'
import { t, tr, useLang, type Lang } from '../i18n'
import { A, Notice } from '../shell'
import { BASIS, loadIndex, type AtlasIndex, type Item, type Period } from '../content/data'
import { loadLines, loadSlices, loadWorld, type LineRecord, type SliceSummary } from './geodata'

const PROJECTIONS: { id: ProjectionId; zh: string; en: string }[] = [
  { id: 'orthographic', zh: '球面', en: 'Globe' },
  { id: 'equal-earth', zh: '等面积世界', en: 'Equal Earth' },
  { id: 'mercator', zh: '墨卡托', en: 'Mercator' },
  { id: 'conic-equal-area', zh: '等积圆锥', en: 'Conic equal-area' },
  { id: 'azimuthal-equal-area', zh: '方位等积', en: 'Azimuthal equal-area' },
]
const LAZY: Partial<Record<ProjectionId, () => Promise<{ definition: Parameters<typeof registerProjection>[0] }>>> = {
  'conic-equal-area': () => import('@dajiaohuang/orbcraft/projections/conic-equal-area'),
  'azimuthal-equal-area': () => import('@dajiaohuang/orbcraft/projections/azimuthal-equal-area'),
}
const registered = new Set<ProjectionId>(['orthographic', 'mercator', 'equal-earth', 'equirectangular'])
const LIMITS = { min: 0.4, max: 9 }
const HOME: Camera = { longitude: 18, latitude: 40, zoom: 2.4 }
const LAST = 'ac4000'

const C = {
  space: '#100c08', sea: '#1c2a30', grid: 'rgba(240,225,190,0.08)', gridLabel: 'rgba(240,225,190,0.45)',
  border: 'rgba(30,20,10,0.75)', label: '#f6ecd6', halo: 'rgba(20,14,8,0.85)', river: 'rgba(130,180,200,0.85)', mountains: 'rgba(200,160,110,0.8)',
  place: '#f3c46b', placeInk: '#2a1d0e',
}
const fillOf = (kind: string, hue: number) =>
  kind === 'wild' ? `hsl(${hue} 14% 27%)` : kind === 'province' ? `hsl(${hue} 30% 40%)` : kind === 'people' ? `hsl(${hue} 26% 34%)` : `hsl(${hue} 36% 38%)`

interface Drawn { id: string; x: number; y: number; r: number }
interface Data { index: AtlasIndex | null; world: DecodedRegions | null; slices: SliceSummary[] | null; lines: LineRecord[] | null }

// Runs f once the browser reports its first contentful paint (or after a second), so decoding the map never delays
// the first screen.
function afterFirstPaint(f: () => void): void {
  let done = false
  const go = () => { if (!done) { done = true; f() } }
  if (performance.getEntriesByName('first-contentful-paint').length) return go()
  try {
    const observer = new PerformanceObserver(list => { if (list.getEntriesByName('first-contentful-paint').length) { observer.disconnect(); go() } })
    observer.observe({ type: 'paint', buffered: true })
  } catch { /* no paint timing */ }
  setTimeout(go, 1000)
}

export default function MapPage({ slice: initialSlice, focus }: { slice: string | null; focus: string | null }) {
  const l = useLang()
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [data, setData] = useState<Data>({ index: null, world: null, slices: null, lines: null })
  const [slice, setSlice] = useState<string>(initialSlice ?? LAST)
  const [projection, setProjection] = useState<ProjectionId>('orthographic')
  const [grid, setGrid] = useState(true)
  const [selected, setSelected] = useState<string | null>(focus)
  const [readout, setReadout] = useState<[number, number] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(() => !matchMedia('(max-width: 760px)').matches)

  const state = useRef({ camera: HOME, slice, projection, grid, data, selected: null as string | null, hovered: null as string | null, lang: l })
  Object.assign(state.current, { slice, projection, grid, data, selected, lang: l })
  const painters = useRef(new Map<string, RegionPainter>())
  const view = useRef<ReturnType<typeof mountMapView> | null>(null)
  const drawn = useRef<{ points: Drawn[]; projection: GeoProjection | null }>({ points: [], projection: null })

  useEffect(() => {
    const fail = (e: unknown) => setError(String(e))
    let cancelled = false
    loadIndex().then(index => { if (!cancelled) setData(d => ({ ...d, index })) }, fail)
    afterFirstPaint(() => setTimeout(() => {
      if (cancelled) return
      loadSlices().then(slices => setData(d => ({ ...d, slices })), fail)
      loadLines().then(lines => setData(d => ({ ...d, lines })), fail)
      loadWorld().then(world => setData(d => ({ ...d, world })), fail)
    }, 0))
    return () => { cancelled = true }
  }, [])

  // Centre on an entry given in the address (?focus=id), in a slice where it is drawn.
  useEffect(() => {
    if (!data.index || !focus) return
    const item = data.index.items.find(i => i.id === focus)
    if (!item) return
    if (item.slices.length && !item.slices.includes(state.current.slice)) setSlice(item.slices.at(-1)!)
    const at = item.point ?? item.label
    if (at) { state.current.camera = { longitude: at[0], latitude: at[1], zoom: item.kind === 'place' ? 4.6 : 3.2 }; view.current?.setCamera(state.current.camera) }
    setSelected(focus)
  }, [data.index, focus])

  useEffect(() => {
    const el = host.current, cv = canvas.current
    if (!el || !cv) return
    const v = mountMapView(el, {
      getState: () => ({ camera: state.current.camera, projection: state.current.projection, zoomLimits: LIMITS, refineDelayMs: 140 }),
      render: frame => render(cv, frame),
      onCameraChange: camera => { state.current.camera = camera },
      onPick: pixel => {
        const hit = pick(pixel)
        setSelected(hit)
        const params = new URLSearchParams()
        if (state.current.slice !== LAST) params.set('age', state.current.slice)
        if (hit) params.set('focus', hit)
        history.replaceState(null, '', '/' + (params.size ? `?${params}` : ''))
      },
      onHover: pixel => {
        if (!pixel) { setReadout(null); return }
        const p = drawn.current.projection
        if (p) { const ll = invertPoint(p, state.current.projection, pixel); setReadout(ll ? [ll[0], ll[1]] : null) }
        const id = pick(pixel)
        if (id !== state.current.hovered) { state.current.hovered = id; v.invalidate() }
        cv.style.cursor = id ? 'pointer' : 'grab'
      },
    })
    view.current = v
    return () => { v.dispose(); view.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { view.current?.invalidate() }, [projection, grid, data, selected, slice, l])

  function painterFor(id: string): RegionPainter | null {
    const { world, slices } = state.current.data
    if (!world || !slices) return null
    let p = painters.current.get(id)
    if (!p) {
      const layer = slices.findIndex(s => s.id === id)
      if (layer < 0) return null
      p = createRegionPainter(world.topology, { layer, detail: world.detail })
      painters.current.set(id, p)
    }
    return p
  }
  const sliceOf = (id: string) => state.current.data.slices?.find(s => s.id === id)

  function pick(pixel: [number, number]): string | null {
    let best: Drawn | null = null, bestD = 10
    for (const p of drawn.current.points) {
      const d = Math.hypot(p.x - pixel[0], p.y - pixel[1]) - p.r
      if (d < bestD) { bestD = d; best = p }
    }
    if (best) return best.id
    const painter = painterFor(state.current.slice), proj = drawn.current.projection
    if (!painter || !proj) return null
    const region = painter.pick(proj, pixel)
    return region ? String(region.attributes?.entity ?? region.id) : null
  }

  function render(cv: HTMLCanvasElement, frame: MapViewFrame) {
    const s = state.current
    const ctx = prepareMapCanvas(cv, frame)
    const { width, height } = frame.viewport
    const proj = frame.projection
    drawn.current.projection = proj
    const path = mapPath(frame, ctx)
    const zoom = frame.camera.zoom
    const names = new Map((s.data.index?.items ?? []).map(i => [i.id, i]))
    ctx.fillStyle = C.space; ctx.fillRect(0, 0, width, height)
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = C.sea; ctx.fill()

    // Places (last slice only) are laid out first so region labels keep clear of them.
    const project = visiblePointProjector(proj)
    const FONT = '600 12.5px Georgia, "Songti SC", serif'
    const points: (Drawn & { item: Item })[] = []
    const labels: { id: string; x: number; y: number; width: number; text: string }[] = []
    if (s.slice === LAST) {
      ctx.font = FONT
      const minor = zoom >= 4.2, small = zoom >= 3.2
      for (const item of (s.data.index?.items ?? []).filter(i => i.kind === 'place' && i.point).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9))) {
        const on = item.id === s.selected || item.id === s.hovered
        const rank = item.rank ?? 3
        if (!on && ((rank >= 3 && !minor) || (rank === 2 && !small))) continue
        const p = project(item.point!)
        if (!p || p[0] < -20 || p[1] < -20 || p[0] > width + 20 || p[1] > height + 20) continue
        const r = on ? 5.5 : rank <= 1 ? 4.5 : 3.5
        points.push({ id: item.id, x: p[0], y: p[1], r, item })
        // At the opening zoom the kingdoms carry the names; places are named once the reader zooms in.
        if (!on && !small) continue
        const text = tr(item.name, s.lang)
        labels.push({ id: item.id, x: p[0], y: p[1], width: ctx.measureText(text).width + 4, text })
      }
    }
    labels.sort((a, b) => Number(b.id === s.selected || b.id === s.hovered) - Number(a.id === s.selected || a.id === s.hovered))
    const keepOut: MapKeepOut[] = [[0, height - 64, width, height]]
    // The floating map controls cover the canvas; keep labels out from under them.
    const host = ctx.canvas.getBoundingClientRect()
    const box = ctx.canvas.closest('.map-page')?.querySelector('.map-controls')?.getBoundingClientRect()
    if (box && host.width) {
      const k = width / host.width
      keepOut.push([(box.left - host.left) * k - 4, (box.top - host.top) * k - 4, (box.right - host.left) * k + 4, (box.bottom - host.top) * k + 4])
    }
    const summary = sliceOf(s.slice)
    // Room for the names of the larger regions at the painter's label points (slices.json, regionLabelPoint), so
    // place names do not crowd them out (orbcraft 0.15.9's painter does not report where it put its labels).
    const reserved: MapKeepOut[] = []
    if (summary) {
      ctx.font = '600 12px Georgia, "Songti SC", serif'
      for (const r of summary.regions) {
        const a = project(r.label), b = project([r.label[0] + 1, r.label[1]])
        const item = names.get(r.entity)
        if (!a || !b || !item || r.kind === 'wild') continue
        if (Math.sqrt(r.area) * Math.hypot(a[0] - b[0], a[1] - b[1]) < 110) continue
        const w = ctx.measureText(tr(item.name, s.lang)).width / 2 + 4
        reserved.push([a[0] - w, a[1] - 10, a[0] + w, a[1] + 10])
      }
    }
    const placed = placeMapLabels(labels, width, height, { keepOut: [...keepOut, ...reserved] })

    const painter = painterFor(s.slice)
    if (painter && summary) {
      const meta = new Map(summary.regions.map(r => [r.id, r]))
      const regionIds = (entity: string | null) => (entity ? summary.regions.filter(r => r.entity === entity).map(r => r.id) : [])
      painter.draw(ctx, proj, {
        fill: region => { const m = meta.get(region.id); return m ? fillOf(m.kind, m.hue) : '#333' },
        stroke: C.border, strokeWidth: 0.9,
        selected: regionIds(s.selected)[0] ?? null, hovered: regionIds(s.hovered)[0] ?? null, selectedStroke: '#ffd38a',
        label: region => { const m = meta.get(region.id); const item = m && names.get(m.entity); return item ? tr(item.name, s.lang) : null },
        labelMinSize: 34, font: '600 12px Georgia, "Songti SC", serif', labelColor: C.label,
        labelKeepOut: [...mapLabelBoxes(placed, 3), ...keepOut],
      })
      for (const id of regionIds(s.selected).slice(1)) painter.outline(ctx, proj, [id], { stroke: '#ffd38a', strokeWidth: 2 })
      // The first frame with the map drawn (the smoke test and phone measurements wait for it).
      if (!performance.getEntriesByName('map-drawn', 'mark').length) performance.mark('map-drawn')
    }
    if (s.data.lines) for (const line of s.data.lines) {
      if (!line.slices.split(' ').includes(s.slice)) continue
      ctx.beginPath(); path(line.geometry)
      if (line.kind === 'mountains') { ctx.setLineDash([5, 4]); ctx.strokeStyle = C.mountains; ctx.lineWidth = 2.2 }
      else { ctx.strokeStyle = C.river; ctx.lineWidth = zoom >= 4 ? 1.8 : 1.3 }
      ctx.stroke(); ctx.setLineDash([])
    }
    if (s.grid) {
      const step = zoom >= 5 ? 2 : zoom >= 3.5 ? 5 : 10
      const lines = graticule({ step: [step, step], precision: Math.min(1, step / 4) })
      ctx.beginPath(); for (const line of lines) path(line)
      ctx.strokeStyle = C.grid; ctx.lineWidth = 0.7; ctx.stroke()
      ctx.font = '10.5px ui-monospace, monospace'; ctx.fillStyle = C.gridLabel
      const gl = graticuleLabels(lines, {
        projection: p => project(p), minSpacingPx: 6, measure: text => [ctx.measureText(text).width + 4, 12],
        extent: [[0, 0], [width, height - 64]], avoid: mapLabelBoxes(placed, 2),
      })
      for (const g of gl) { const p = project(g.position as [number, number]); if (p) ctx.fillText(g.text, p[0] + 2, p[1] - 2) }
    }
    // Points and their labels on top. Filled: stated; ringed: derived; dashed ring: the site's choice.
    for (const p of points) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      if (p.item.basis === 'stated') { ctx.fillStyle = C.place; ctx.fill() }
      else {
        ctx.fillStyle = 'rgba(20,14,8,0.7)'; ctx.fill()
        if (p.item.basis === 'assumed') ctx.setLineDash([2, 2])
        ctx.strokeStyle = C.place; ctx.lineWidth = 1.7; ctx.stroke(); ctx.setLineDash([])
      }
      if (p.id === s.selected || p.id === s.hovered) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3.5, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke() }
    }
    drawn.current.points = points
    ctx.font = FONT
    for (const label of placed) {
      ctx.lineWidth = 3; ctx.strokeStyle = C.halo; ctx.lineJoin = 'round'
      ctx.strokeText(label.text, label.x, label.y + 11)
      ctx.fillStyle = C.place; ctx.fillText(label.text, label.x, label.y + 11)
    }
  }

  async function changeProjection(next: ProjectionId) {
    try {
      const lazy = LAZY[next]
      if (lazy && !registered.has(next)) { registerProjection((await lazy()).definition); registered.add(next) }
    } catch (e) { setError(String(e)); return }
    const c = state.current.camera
    state.current.camera = normalizeCamera({ ...c, zoom: matchZoom(projection, next, c) }, next, LIMITS)
    state.current.projection = next
    view.current?.setCamera(state.current.camera)
    setProjection(next)
  }
  function changeSlice(next: string) {
    state.current.slice = next
    setSlice(next)
    const params = new URLSearchParams()
    if (next !== LAST) params.set('age', next)
    const item = selected ? data.index?.items.find(i => i.id === selected) : null
    if (item && item.slices.includes(next)) params.set('focus', item.id)
    else setSelected(null)
    history.replaceState(null, '', '/' + (params.size ? `?${params}` : ''))
  }
  function home() {
    state.current.camera = normalizeCamera({ ...HOME, zoom: matchZoom('orthographic', projection, HOME) }, projection, LIMITS)
    view.current?.setCamera(state.current.camera)
  }

  const sel = useMemo(() => (selected ? data.index?.items.find(i => i.id === selected) ?? null : null), [data.index, selected])
  const period = data.index?.periods.find(p => p.id === slice) ?? null
  const loading = !data.index || !data.world || !data.slices

  return (
    <main className="map-page">
      <div className="map-host" ref={host}>
        <canvas ref={canvas} aria-label={t('交互地图：拖动平移，滚轮或双指缩放', 'Interactive map: drag to pan, wheel or pinch to zoom', l)} role="img" />
        <nav className="slices" aria-label={t('时代', 'Ages', l)}>
          {(data.index?.periods ?? []).map(p => (
            <button key={p.id} type="button" className={p.id === slice ? 'on' : ''} aria-pressed={p.id === slice} onClick={() => changeSlice(p.id)}>
              {ageShort(p, l)}<small>{tr(p.when, l)}</small>
            </button>
          ))}
        </nav>
      </div>
      <section className="map-controls" aria-label={t('地图设置', 'Map settings', l)}>
        <button type="button" className="more" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(o => !o)}>{settingsOpen ? t('收起设置', 'Hide settings', l) : t('投影与图层…', 'Projection & layers…', l)}</button>
        {settingsOpen && <>
          <label className="select">{t('投影', 'Projection', l)}
            <select value={projection} onChange={e => void changeProjection(e.target.value as ProjectionId)}>
              {PROJECTIONS.map(p => <option key={p.id} value={p.id}>{t(p.zh, p.en, l)}</option>)}
            </select>
          </label>
          <label><input type="checkbox" checked={grid} onChange={() => setGrid(g => !g)} /> {t('经纬网（示意框架）', 'Graticule (illustrative frame)', l)}</label>
          <button type="button" className="home" onClick={home}>{t('复位', 'Reset view', l)}</button>
        </>}
      </section>
      <aside className="map-panel">
        {sel ? <ItemPanel item={sel} lang={l} index={data.index!} slice={slice} />
          : period ? <PeriodPanel period={period} lang={l} /> : null}
        {readout && <p className="readout">{`${Math.abs(readout[1]).toFixed(2)}°${readout[1] >= 0 ? 'N' : 'S'} ${Math.abs(readout[0]).toFixed(2)}°${readout[0] >= 0 ? 'E' : 'W'}`} · {t('示意坐标', 'illustrative', l)}</p>}
        {loading && !error && <p className="muted" role="status">{t('地图数据载入中…', 'Loading map data…', l)}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <Notice compact />
      </aside>
    </main>
  )
}

const SHORT: Record<string, [string, string]> = {
  thurian: ['图里安时代', 'Thurian age'], ac500: ['灾后五百年', 'After the Cataclysm'], ac1500: ['小灾变之后', 'After the lesser cataclysm'],
  ac2000: ['许珀耳玻瑞亚', 'Hyperborea rises'], ac3000: ['海伯利亚人兴起', 'Rise of the Hyborians'], ac3500: ['诸国分明', 'Kingdoms defined'], ac4000: ['柯南的时代', 'Conan’s time'],
}
const ageShort = (p: Period, l: Lang) => { const s = SHORT[p.id]; return s ? t(s[0], s[1], l) : tr(p.title, l) }

function PeriodPanel({ period, lang }: { period: Period; lang: Lang }) {
  return (
    <div>
      <p className="kicker">{t('时代', 'Age', lang)} · {tr(period.when, lang)}</p>
      <h2>{tr(period.title, lang)}</h2>
      <p className="period-quote">“{period.quote}”</p>
      <p>{tr(period.body, lang)}</p>
      <p className="muted">{t('地图为本站据霍华德随笔《海伯利亚时代》第一部分（1936）及公有领域故事绘制的示意图：疆界与坐标都是推定，不是作者给出的地图。点击地区或地点查看依据。', 'The map is the site’s illustrative drawing from the first part of Howard’s essay “The Hyborian Age” (1936) and the public-domain stories: borders and coordinates are inferred, not a map the author gave. Click a region or place for the evidence.', lang)}</p>
      <ul className="legend">
        <li><span className="dot stated" />{t(BASIS.stated[0], BASIS.stated[1], lang)}</li>
        <li><span className="dot derived" />{t(BASIS.derived[0], BASIS.derived[1], lang)}</li>
        <li><span className="dot assumed" />{t(BASIS.assumed[0], BASIS.assumed[1], lang)}</li>
      </ul>
      <p><A href="/ages" className="button">{t('七个时代', 'The seven ages', lang)}</A></p>
    </div>
  )
}

function ItemPanel({ item, lang, index, slice }: { item: Item; lang: Lang; index: AtlasIndex; slice: string }) {
  const works = item.works.map(id => index.works.find(w => w.id === id)).filter(Boolean)
  const shown = item.slices.includes(slice)
  return (
    <div>
      <p className="kicker">{item.kind === 'place' ? t('地点', 'Place', lang) : t('地区', 'Region', lang)} · {t(BASIS[item.basis][0], BASIS[item.basis][1], lang)}</p>
      <h2>{tr(item.name, lang)}</h2>
      {item.summary && <p>{tr(item.summary, lang)}</p>}
      {!shown && <p className="muted">{t('不在当前时代的地图上。', 'Not drawn in the age shown.', lang)}</p>}
      {item.slices.length > 0 && <p className="muted">{t('见于：', 'Drawn in: ', lang)}{item.slices.map(s => ageShort(index.periods.find(p => p.id === s)!, lang)).join(lang === 'zh' ? '、' : ', ')}</p>}
      <p className="works">{works.slice(0, 8).map(w => <A key={w!.id} href={`/works/${w!.id}`}>{lang === 'zh' ? `《${w!.zh}》` : w!.en}</A>)}</p>
      <p><A href={`/entries/${item.id}`} className="button">{t('阅读条目与依据', 'Entry and evidence', lang)}</A></p>
    </div>
  )
}
