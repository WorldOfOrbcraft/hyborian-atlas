import { LayerToggles, ProjectionSelect } from '@dajiaohuang/orbcraft/react/map-ui'
import { labelStyle, mergeTheme, themeFor } from '@dajiaohuang/orbcraft/themes'
import { createDrawMarker } from '@dajiaohuang/orbcraft/view'
// The atlas map: the site's drawing of the Hyborian world in seven time slices, from the Thurian age before the
// Cataclysm to "the world of Conan's time" (the essay's own sequence). Everything drawn is ILLUSTRATIVE: the texts
// give relative positions, never coordinates. Coordinates are east-positive longitude and north-positive latitude in
// degrees on a sphere of the Earth's radius (frame `hyboria`, 6,371,008.8 m).
import { useEffect, useMemo, useRef, useState } from 'react'
import { invertPoint, matchZoom, normalizeCamera, visiblePointProjector, type Camera, type ProjectionId } from '@dajiaohuang/orbcraft'
import { azimuthalEqualAreaChoice, conicEqualAreaChoice, equalEarthChoice, mercatorChoice, orthographicChoice, stereographicChoice } from '@dajiaohuang/orbcraft/projections/catalog'
import { afterFirstPaint, mapPath, prepareMapCanvas } from '@dajiaohuang/orbcraft/view'
import { defaultGestures, doubleTapZoom, mapCameras, mountCameraView, tapPick, type CameraViewFrame } from '@dajiaohuang/orbcraft/view/interact'
import { createRegionPainter, type RegionPainter } from '@dajiaohuang/orbcraft/overlays'
import { pickFirst, pickPoint, regionPicker, type Picker } from '@dajiaohuang/orbcraft/overlays/pick'
import { graticule } from '@dajiaohuang/orbcraft/guides'
import { addAreaLabels, addCurvedLineLabels, createMapLabels, drawCurvedLabel, drawMapLabel, type LabelBox } from '@dajiaohuang/orbcraft/labels'
import { topologyToLayers, type DecodedRegions } from '@dajiaohuang/orbcraft/content'
import type { GeoProjection } from 'd3-geo'
import { t, tr, useLang, type Lang } from '../i18n'
import { A, Notice } from '../shell'
import { PlacementBadge, PlacementLegend } from '@dajiaohuang/orbcraft/react/model'
import { BASIS_GLYPHS, BASIS_REGISTRY, loadIndex, PLACEMENT_BASIS, type AtlasIndex, type Item, type Period } from '../content/data'
import { loadLines, loadSlices, loadWorld, type LineRecord, type SliceSummary } from './geodata'

// The library's projection choices (./projections/catalog, 0.25 round): names and loaders (each extended one is a chunk
// of its own, registered when chosen). The globe keeps the site's short label.
const PROJECTIONS = [
  { ...orthographicChoice, name: { zh: '球面', en: 'Globe' } },
  equalEarthChoice, mercatorChoice, conicEqualAreaChoice, azimuthalEqualAreaChoice,
  // A polar view (0.24 round): the northern ice of the Thurian Age and the Hyborian north, conformal about the centre.
  stereographicChoice,
]
const LIMITS = { min: 0.4, max: 9 }
const HOME: Camera = { longitude: 18, latitude: 40, zoom: 2.4 }
const LAST = 'ac4000'
const homeCamera = (p: ProjectionId) => normalizeCamera({ ...HOME, zoom: matchZoom('orthographic', p, HOME) }, p, LIMITS)

const THEME = mergeTheme(themeFor('darkTerrain'), {
  background: '#100c08', ocean: '#1c2a30',
  graticule: { stroke: 'rgba(240,225,190,0.08)', width: 0.7, label: { fill: 'rgba(240,225,190,0.45)' } },
  region: { stroke: { stroke: 'rgba(30,20,10,0.75)', width: 0.9 } },
  label: {
    region: { fill: '#f6ecd6' },
    place: { fill: '#f3c46b', halo: 'rgba(20,14,8,0.85)' },
    line: { fill: '#b9dbe8', halo: 'rgba(20,14,8,0.85)' },
  },
  line: { ridge: { stroke: 'rgba(200,160,110,0.8)', width: 2.2 }, river: { stroke: 'rgba(130,180,200,0.85)' } },
  point: { fill: '#f3c46b' },
})
const fillOf = (kind: string, hue: number) =>
  kind === 'wild' ? `hsl(${hue} 14% 27%)` : kind === 'province' ? `hsl(${hue} 30% 40%)` : kind === 'people' ? `hsl(${hue} 26% 34%)` : `hsl(${hue} 36% 38%)`

interface Drawn { id: string; x: number; y: number; radius: number }
interface Data { index: AtlasIndex | null; world: DecodedRegions | null; slices: SliceSummary[] | null; lines: LineRecord[] | null }
// One label set for every kind (createMapLabels of ./labels, 0.26), laid out once in this order: the names of regions
// large on screen (a region has few places for its name, a place eight), the selected or hovered place, places by rank,
// the other regions by room, the rivers (along their lines), then the graticule.
const ORDER = ['major', 'focus', 'point', 'region', 'line', 'graticule']
const REGION_FONT = '600 12px Georgia, "Songti SC", serif'
const PLACE_FONT = '600 12.5px Georgia, "Songti SC", serif'
const GRID_FONT = '10.5px ui-monospace, monospace'
const RIVER_FONT = 'italic 12px Georgia, "Songti SC", serif'
// Label widths (with 2 px each side), measured once per font and text.
const widths = new Map<string, number>()
function textWidth(ctx: CanvasRenderingContext2D, text: string, font: string): number {
  const key = font + '\n' + text
  let w = widths.get(key)
  if (w === undefined) { ctx.font = font; w = ctx.measureText(text).width + 4; widths.set(key, w) }
  return w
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
  const view = useRef<ReturnType<typeof mountCameraView> | null>(null)
  const drawn = useRef<{ points: Drawn[]; projection: GeoProjection | null }>({ points: [], projection: null })
  const layers = useRef<ReturnType<typeof topologyToLayers> | null>(null)

  useEffect(() => {
    const fail = (e: unknown) => setError(String(e))
    let cancelled = false
    loadIndex().then(index => { if (!cancelled) setData(d => ({ ...d, index })) }, fail)
    // Decoding the map never delays the first screen.
    void afterFirstPaint({ idleTimeoutMs: 0 }).then(() => {
      if (cancelled) return
      loadSlices().then(slices => setData(d => ({ ...d, slices })), fail)
      loadLines().then(lines => setData(d => ({ ...d, lines })), fail)
      loadWorld().then(world => setData(d => ({ ...d, world })), fail)
    })
    return () => { cancelled = true }
  }, [])

  // Centre on an entry given in the address (?focus=id), in a slice where it is drawn.
  useEffect(() => {
    if (!data.index || !focus) return
    const item = data.index.items.find(i => i.id === focus)
    if (!item) return
    if (item.slices.length && !item.slices.includes(state.current.slice)) setSlice(item.slices.at(-1)!)
    const at = item.point ?? item.label
    if (at) { state.current.camera = { longitude: at[0], latitude: at[1], zoom: item.rank === 4 ? 8 : item.kind === 'place' ? 4.6 : 3.2 }; view.current?.controller.jumpTo(state.current.camera) }
    setSelected(focus)
  }, [data.index, focus])

  useEffect(() => {
    const el = host.current, cv = canvas.current
    if (!el || !cv) return
    const onPick = (pixel: [number, number]) => {
      const hit = pick(pixel)
      setSelected(hit)
      const params = new URLSearchParams()
      if (state.current.slice !== LAST) params.set('age', state.current.slice)
      if (hit) params.set('focus', hit)
      history.replaceState(null, '', '/' + (params.size ? `?${params}` : ''))
    }
    const onHover = (pixel: [number, number] | null) => {
      if (!pixel) { setReadout(null); return }
      const p = drawn.current.projection
      if (p) { const ll = invertPoint(p, state.current.projection, pixel); setReadout(ll ? [ll[0], ll[1]] : null) }
      const id = pick(pixel)
      if (id !== state.current.hovered) { state.current.hovered = id; v.invalidate() }
      cv.style.cursor = id ? 'pointer' : 'grab'
    }
    // Drag (with inertia), pinch, wheel, keys (Home goes home), double tap to zoom in, tap and hover to pick.
    const v = mountCameraView(el, {
      model: mapCameras(state.current.projection), camera: state.current.camera, limits: LIMITS,
      gestures: [...defaultGestures({ keys: { home: () => homeCamera(state.current.projection) } }), doubleTapZoom(), tapPick({ onPick, onHover })],
      render: frame => render(cv, frame),
      onCameraChange: camera => { state.current.camera = camera },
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

  // Places first (within 10 CSS px of their disc), then the region under the pixel.
  function pick(pixel: [number, number]): string | null {
    const painter = painterFor(state.current.slice), proj = drawn.current.projection
    const pickers: Picker<string>[] = [(p, t) => { const hit = pickPoint(drawn.current.points, p, t); return hit && { ...hit, item: hit.item.id } }]
    if (painter && proj) {
      const regions = regionPicker(painter, proj)
      pickers.push((p, t) => { const hit = regions(p, t); return hit && { ...hit, item: String(hit.item.attributes?.entity ?? hit.item.id) } })
    }
    return pickFirst(pickers, pixel, 10)?.item ?? null
  }
  function render(cv: HTMLCanvasElement, frame: CameraViewFrame) {
    const s = state.current
    const ctx = prepareMapCanvas(cv, frame)
    const { width, height } = frame.viewport
    const proj = frame.projection
    drawn.current.projection = proj
    const path = mapPath(frame, ctx)
    const zoom = frame.camera.zoom
    const names = new Map((s.data.index?.items ?? []).map(i => [i.id, i]))
    ctx.fillStyle = THEME.background; ctx.fillRect(0, 0, width, height)
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = THEME.ocean; ctx.fill()

    const project = visiblePointProjector(proj)
    const labels = createMapLabels()
    const measure = (text: string, font: string) => textWidth(ctx, text, font)
    // Places (last slice only). A river is named along its line, not marked.
    const points: (Drawn & { item: Item })[] = []
    if (s.slice === LAST) {
      const minor = zoom >= 4.2, small = zoom >= 3.2
      for (const item of (s.data.index?.items ?? []).filter(i => i.kind === 'place' && (i.type !== 'river' || i.rank === 4) && i.point).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9))) {
        const on = item.id === s.selected || item.id === s.hovered
        const rank = item.rank ?? 3
        if (!on && rank === 4 && zoom < 7) continue
        if (!on && ((rank >= 3 && !minor) || (rank === 2 && !small))) continue
        const p = project(item.point!)
        if (!p || p[0] < -20 || p[1] < -20 || p[0] > width + 20 || p[1] > height + 20) continue
        const r = on ? 5.5 : rank <= 1 ? 4.5 : 3.5
        points.push({ id: item.id, x: p[0], y: p[1], radius: r, item })
        // The dot is an obstacle the names keep off. At the opening zoom the kingdoms carry the names; places are named
        // once the reader zooms in.
        if (!on && !small) { labels.marker(p[0], p[1], r + 1); continue }
        const text = tr(item.name, s.lang)
        labels.point(p[0], p[1], measure(text, PLACE_FONT), 16, text, { kind: on ? 'focus' : 'point', priority: -rank, offset: r + 1, marker: r + 1, font: PLACE_FONT, id: item.id })
      }
    }
    // Region names, from where each region has room for one (areaLabelAnchors: the pole of its largest part, its centre,
    // the poles of other parts): the names of regions large on screen first, so that place names do not crowd out the
    // kingdoms.
    const summary = sliceOf(s.slice)
    const slayer = (layers.current ??= s.data.world ? topologyToLayers(s.data.world.topology) : null)?.[s.data.slices?.findIndex(x => x.id === s.slice) ?? -1]
    if (summary && slayer) {
      const geometry = new Map(slayer.regions.map(r => [r.id, r.geometry]))
      const areas = summary.regions.map(r => {
        const item = names.get(r.entity)
        const p0 = project(r.label), p1 = project([r.label[0] + 1, r.label[1]])
        const major = r.kind !== 'wild' && !!p0 && !!p1 && Math.sqrt(r.area) * Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) >= 110
        return { id: r.id, text: item ? tr(item.name, s.lang) : null, geometry: geometry.get(r.id), major }
      })
      for (const major of [true, false]) addAreaLabels(labels, areas.filter(a => a.major === major), proj, {
        measure: text => [measure(text, REGION_FONT), 15], font: REGION_FONT, kind: major ? 'major' : 'region', minSize: 34,
      })
    }
    // Rivers: the name runs along the line where it fits; a name with no room along its line is left off.
    if (s.data.lines) {
      ctx.font = RIVER_FONT
      const rivers = s.data.lines.filter(line => line.kind === 'river' && line.slices.split(' ').includes(s.slice))
      addCurvedLineLabels(labels, rivers.map(line => ({ id: line.id, line: line.geometry })), proj, {
        text: item => { const river = names.get(item.id); return river ? tr(river.name, s.lang) : null },
        measure: glyph => ctx.measureText(glyph).width, height: 12, font: RIVER_FONT,
      })
    }
    const lines = s.grid ? (() => { const step = zoom >= 5 ? 2 : zoom >= 3.5 ? 5 : 10; return graticule({ step: [step, step], precision: Math.min(1, step / 4) }) })() : []
    if (lines.length) {
      labels.graticule(lines, proj, {
        measure: text => [textWidth(ctx, text, GRID_FONT), 12], extent: [[0, 0], [width, height]], font: GRID_FONT,
        // On the line through the middle of the view, not along the globe's rim.
        meridianLatitude: frame.camera.latitude, parallelLongitude: frame.camera.longitude, samples: 1,
        disc: s.projection === 'orthographic' ? 0.88 : undefined,
      })
    }
    // The age strip at the foot and the floating map controls cover the canvas; keep labels out from under them (the
    // places' dots are the set's markers).
    const keepOut: LabelBox[] = [[0, height - 64, width, height]]
    const host = ctx.canvas.getBoundingClientRect()
    const box = ctx.canvas.closest('.map-page')?.querySelector('.map-controls')?.getBoundingClientRect()
    if (box && host.width) {
      const k = width / host.width
      keepOut.push([(box.left - host.left) * k - 4, (box.top - host.top) * k - 4, (box.right - host.left) * k + 4, (box.bottom - host.top) * k + 4])
    }
    const placed = labels.layout({ width, height, order: ORDER, keepOut, gap: zoom >= 4.2 ? 2 : 1 })

    const painter = painterFor(s.slice)
    if (painter && summary) {
      const meta = new Map(summary.regions.map(r => [r.id, r]))
      const regionIds = (entity: string | null) => (entity ? summary.regions.filter(r => r.entity === entity).map(r => r.id) : [])
      painter.draw(ctx, proj, {
        fill: region => { const m = meta.get(region.id); return m ? fillOf(m.kind, m.hue) : '#333' },
        stroke: THEME.region.stroke.stroke, strokeWidth: THEME.region.stroke.width,
        selected: regionIds(s.selected)[0] ?? null, hovered: regionIds(s.hovered)[0] ?? null, selectedStroke: '#ffd38a',
      })
      for (const id of regionIds(s.selected).slice(1)) painter.outline(ctx, proj, [id], { stroke: '#ffd38a', strokeWidth: 2 })
      // The first frame with the map drawn (the smoke test and phone measurements wait for it).
      markDrawn()
    }
    if (s.data.lines) for (const line of s.data.lines) {
      if (!line.slices.split(' ').includes(s.slice)) continue
      if ((line.kind === 'road' || line.id === 'scalp-creek') && zoom < 7 && line.id !== s.selected) continue
      ctx.beginPath(); path(line.geometry)
      if (line.kind === 'mountains') { ctx.setLineDash([5, 4]); ctx.strokeStyle = THEME.line.ridge.stroke; ctx.lineWidth = THEME.line.ridge.width }
      else if (line.kind === 'road') { ctx.setLineDash([3, 4]); ctx.strokeStyle = '#eac080'; ctx.lineWidth = 1.5 }
      else { ctx.strokeStyle = THEME.line.river.stroke; ctx.lineWidth = zoom >= 4 ? 1.8 : 1.3 }
      ctx.stroke(); ctx.setLineDash([])
    }
    if (lines.length) {
      ctx.beginPath(); for (const line of lines) path(line)
      ctx.strokeStyle = THEME.graticule.stroke; ctx.lineWidth = THEME.graticule.width; ctx.stroke()
    }
    // Points on top. Filled: stated; ringed: derived; dashed ring: the site's choice.
    for (const p of points) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
      if (p.item.basis === 'stated') { ctx.fillStyle = THEME.point.fill; ctx.fill() }
      else {
        ctx.fillStyle = 'rgba(20,14,8,0.7)'; ctx.fill()
        if (p.item.basis === 'assumed') ctx.setLineDash([2, 2])
        ctx.strokeStyle = THEME.point.fill; ctx.lineWidth = 1.7; ctx.stroke(); ctx.setLineDash([])
      }
      if (p.id === s.selected || p.id === s.hovered) { ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 3.5, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke() }
    }
    drawn.current.points = points
    // Labels last: region and graticule names plain, place names and the rivers' with a halo.
    ctx.lineJoin = 'round'
    for (const label of placed) {
      const kind = label.request.data!.kind
      if (kind === 'line') drawCurvedLabel(ctx, label, labelStyle(THEME, 'line'))
      else if (kind === 'point' || kind === 'focus') drawMapLabel(ctx, label, labelStyle(THEME, 'place'))
      else drawMapLabel(ctx, label, { fill: kind === 'graticule' ? THEME.graticule.label.fill : THEME.label.region.fill })
    }
    ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'
  }

  async function changeProjection(next: ProjectionId) {
    try {
      await PROJECTIONS.find(p => p.id === next)!.load()
    } catch (e) { setError(String(e)); return }
    const c = state.current.camera
    state.current.camera = normalizeCamera({ ...c, zoom: matchZoom(projection, next, c) }, next, LIMITS)
    state.current.projection = next
    view.current?.controller.setModel(mapCameras(next), state.current.camera, LIMITS)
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
    void view.current?.controller.animateTo(homeCamera(projection), { durationMs: 500 })
  }

  const sel = useMemo(() => (selected ? data.index?.items.find(i => i.id === selected) ?? null : null), [data.index, selected])
  const period = data.index?.periods.find(p => p.id === slice) ?? null
  const loading = !data.index || !data.world || !data.slices

  return (
    <main className="map-page">
      <div className="map-host" ref={host} tabIndex={0}>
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
          <ProjectionSelect choices={PROJECTIONS} value={projection} language={l} grouped={false} load={false}
            labels={{ projection: t('\u6295\u5f71', 'Projection', l) }} onChange={choice => void changeProjection(choice.id)} />
          <LayerToggles layers={[{ id: 'grid', label: t('\u7ecf\u7eac\u7f51\uff08\u793a\u610f\u6846\u67b6\uff09', 'Graticule (illustrative frame)', l) }]}
            values={{ grid }} onChange={(_, shown) => setGrid(shown)} />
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
      <PlacementLegend className="legend" bases={Object.values(PLACEMENT_BASIS)} language={lang} registry={BASIS_REGISTRY} glyphs={BASIS_GLYPHS} />
      <p><A href="/ages" className="button">{t('七个时代', 'The seven ages', lang)}</A></p>
    </div>
  )
}

function ItemPanel({ item, lang, index, slice }: { item: Item; lang: Lang; index: AtlasIndex; slice: string }) {
  const works = item.works.map(id => index.works.find(w => w.id === id)).filter(Boolean)
  const shown = item.slices.includes(slice)
  return (
    <div>
      <p className="kicker">{item.kind === 'place' ? t('地点', 'Place', lang) : t('地区', 'Region', lang)} · <PlacementBadge basis={PLACEMENT_BASIS[item.basis]} language={lang} registry={BASIS_REGISTRY} glyphs={BASIS_GLYPHS} /></p>
      <h2>{tr(item.name, lang)}</h2>
      {item.summary && <p>{tr(item.summary, lang)}</p>}
      {!shown && <p className="muted">{t('不在当前时代的地图上。', 'Not drawn in the age shown.', lang)}</p>}
      {item.slices.length > 0 && <p className="muted">{t('见于：', 'Drawn in: ', lang)}{item.slices.map(s => ageShort(index.periods.find(p => p.id === s)!, lang)).join(lang === 'zh' ? '、' : ', ')}</p>}
      <p className="works">{works.slice(0, 8).map(w => <A key={w!.id} href={`/works/${w!.id}`}>{lang === 'zh' ? `《${w!.zh}》` : w!.en}</A>)}</p>
      <p><A href={`/entries/${item.id}`} className="button">{t('阅读条目与依据', 'Entry and evidence', lang)}</A></p>
    </div>
  )
}

const markDrawn = createDrawMarker('map-drawn', 'page')
