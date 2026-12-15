import { useEffect, useState } from 'react'
import { t, tr, useLang } from '../i18n'
import { A } from '../shell'
import { PlacementBadge } from '@dajiaohuang/orbcraft/react/model'
import { BASIS_GLYPHS, BASIS_NOTE, BASIS_REGISTRY, loadDetail, loadIndex, PLACEMENT_BASIS, type AtlasIndex, type EntryDetail } from '../content/data'
import { typeName } from './EntriesPage'
import { Prose } from './text'

export default function EntryPage({ id }: { id: string }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  const [detail, setDetail] = useState<EntryDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { loadIndex().then(setIndex, e => setError(String(e))) }, [])
  useEffect(() => { setDetail(null); loadDetail(id).then(setDetail, e => setError(String(e))) }, [id])
  if (error) return <main className="page"><p className="error" role="alert">{t('找不到这个条目。', 'This entry could not be found.', l)}</p></main>
  if (!index) return <main className="page"><p role="status">{t('载入中…', 'Loading…', l)}</p></main>

  const work = id.startsWith('work-') ? index.works.find(w => `work-${w.id}` === id) : undefined
  const item = index.items.find(i => i.id === id)
  if (!work && !item) return <main className="page"><h1>{t('找不到这个条目', 'Entry not found', l)}</h1></main>
  const workName = (w: string) => { const x = index.works.find(v => v.id === w); return x ? (l === 'zh' ? `《${x.zh}》` : x.en) : w }
  const ageName = (s: string) => tr(index.periods.find(p => p.id === s)?.title, l)
  const title = work ? (l === 'zh' ? `《${work.zh}》` : work.en) : tr(item!.name, l)
  document.title = `${title} · ${t('海伯利亚时代图集', 'Hyborian Age Atlas', l)}`
  const related = work ? index.items.filter(i => i.works.includes(work.id)) : []

  return (
    <main className="page entry">
      <p className="kicker">{work ? t('作品', 'Text', l) : `${item!.kind === 'place' ? t('地点', 'Place', l) : t('地区', 'Region', l)} · ${typeName(item!.type, l)}`}</p>
      <h1>{title}{l === 'zh' && !work && item!.name.zh ? <small> {item!.name.en}</small> : null}</h1>
      {work && <p className="meta">{t('首次发表', 'First published', l)} {work.published} · <em>{work.venue}</em> · <a href={work.text} rel="noopener">{t('公有领域原文（Wikisource）', 'Public-domain text (Wikisource)', l)}</a></p>}
      {(work?.summary ?? item?.summary) && <p className="lead">{tr(work?.summary ?? item!.summary, l)}</p>}
      {!detail ? <p role="status">{t('载入中…', 'Loading…', l)}</p> : (
        <>
          {detail.body && <section className="prose"><Prose text={tr(detail.body, l)} /></section>}
          {item && (
            <section className="placement">
              <h2>{t('位置与依据（示意）', 'Placement and evidence (illustrative)', l)}</h2>
              <p className="badge"><PlacementBadge placement={{ basis: PLACEMENT_BASIS[item.basis], note: BASIS_NOTE[item.basis] }} language={l}
                registry={BASIS_REGISTRY} glyphs={BASIS_GLYPHS} showNote /></p>
              {detail.note && <p>{tr(detail.note, l)}</p>}
              {item.slices.length > 0 && <p className="muted">{t('地图上见于：', 'Drawn in: ', l)}{item.slices.map(ageName).join(l === 'zh' ? '；' : '; ')}</p>}
              {(item.point ?? item.label) && <p className="muted">{t('示意坐标', 'Illustrative coordinates', l)} {fmt(item.point ?? item.label!)}</p>}
              {detail.evidence && detail.evidence.length > 0 && (
                <ul className="quotes">{detail.evidence.map((e, i) => <li key={i}><q>{e.quote}</q> — <A href={`/works/${e.work}`}>{workName(e.work)}</A></li>)}</ul>
              )}
              {item.slices.length > 0 && <p><A href={`/?${item.slices.at(-1) !== 'ac4000' ? `age=${item.slices.at(-1)}&` : ''}focus=${item.id}`} className="button">{t('在地图上查看', 'Show on the map', l)}</A></p>}
            </section>
          )}
          {detail.facts.length > 0 && (
            <section>
              <h2>{t('原文要点', 'From the texts', l)}</h2>
              <ul className="facts">{detail.facts.map((f, i) => <li key={i}>{tr(f, l)}<br /><q>{f.quote}</q> — <A href={`/works/${f.work}`}>{workName(f.work)}</A></li>)}</ul>
            </section>
          )}
        </>
      )}
      {item && item.works.length > 0 && <section><h2>{t('出处', 'Texts', l)}</h2><p className="works">{item.works.map(w => <A key={w} href={`/works/${w}`}>{workName(w)}</A>)}</p></section>}
      {related.length > 0 && <section><h2>{t('文中的地点与地区', 'Places and regions in this text', l)}</h2><p className="works">{related.map(r => <A key={r.id} href={`/entries/${r.id}`}>{tr(r.name, l)}</A>)}</p></section>}
    </main>
  )
}
const fmt = ([x, y]: [number, number]) => `${Math.abs(y).toFixed(2)}°${y >= 0 ? 'N' : 'S'}, ${Math.abs(x).toFixed(2)}°${x >= 0 ? 'E' : 'W'}`
