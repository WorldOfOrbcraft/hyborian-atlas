// The essay's ages in order, each with the regions the map draws in it.
import { useEffect, useState } from 'react'
import { t, tr, useLang } from '../i18n'
import { A } from '../shell'
import { loadIndex, type AtlasIndex } from '../content/data'

export default function AgesPage() {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  document.title = `${t('七个时代', 'The seven ages', l)} · ${t('海伯利亚时代图集', 'Hyborian Age Atlas', l)}`
  return (
    <main className="page">
      <h1>{t('七个时代', 'The seven ages', l)}</h1>
      <p>{t('霍华德在随笔《海伯利亚时代》中按时间讲述世界的变迁：从大灾变前的图里安时代，到“柯南的时代”。本站按随笔给出的间隔把它分成七个时间切片，每片一张地图。年份以大灾变为起点，大多是据随笔推算的近似值。', 'In his essay “The Hyborian Age” Howard tells the world’s changes in order, from the Thurian age before the Cataclysm to “the world of Conan’s time”. The site cuts it into seven slices at the essay’s own intervals, one map each. Years count from the Cataclysm and are mostly approximate, worked out from the essay.', l)}</p>
      {!index ? <p role="status">{t('载入中…', 'Loading…', l)}</p> : (
        <ol className="periods">
          {index.periods.map(p => {
            const regions = index.items.filter(i => i.kind === 'region' && i.slices.includes(p.id) && i.type !== 'wild')
            return (
              <li key={p.id} id={p.id}>
                <p className="when">{tr(p.when, l)}</p>
                <h2>{tr(p.title, l)}</h2>
                <p className="period-quote">“{p.quote}” — <A href="/works/hyborian-age">{t('《海伯利亚时代》', 'The Hyborian Age', l)}</A></p>
                <p>{tr(p.body, l)}</p>
                <p className="works">{regions.map(r => <A key={r.id} href={`/entries/${r.id}`}>{tr(r.name, l)}</A>)}</p>
                <p><A href={p.id === 'ac4000' ? '/' : `/?age=${p.id}`} className="button">{t('看这一时代的地图', 'Map of this age', l)}</A></p>
              </li>
            )
          })}
        </ol>
      )}
    </main>
  )
}
