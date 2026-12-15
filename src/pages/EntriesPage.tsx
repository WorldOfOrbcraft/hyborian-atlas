import { useEffect, useMemo, useState } from 'react'
import { t, tr, useLang, type Lang } from '../i18n'
import { A } from '../shell'
import { loadIndex, type AtlasIndex } from '../content/data'

export const TYPES: Record<string, [string, string]> = {
  kingdom: ['王国', 'Kingdom'], province: ['行省', 'Province'], people: ['民族与地域', 'People and land'], wild: ['荒野', 'Wilds'],
  city: ['城市', 'City'], town: ['城镇', 'Town'], village: ['村落', 'Village'], fort: ['要塞', 'Fort'], ruin: ['遗址', 'Ruin'],
  pass: ['山口', 'Pass'], mountain: ['山', 'Mountain'], lake: ['湖', 'Lake'], island: ['岛', 'Island'], desert: ['沙漠', 'Desert'],
  river: ['河流', 'River'], 'people-land': ['地域', 'Land'], other: ['其他', 'Other'],
}
export const typeName = (type: string, l: Lang) => { const k = TYPES[type]; return k ? t(k[0], k[1], l) : type }
const KINDS: [string, string, string][] = [['region', '地区', 'Regions'], ['place', '地点', 'Places'], ['work', '作品', 'Texts']]

export default function EntriesPage({ kind }: { kind: string | null }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  const list = useMemo(() => {
    if (!index) return []
    if (kind === 'work') return index.works.map(w => ({ id: `work-${w.id}`, href: `/works/${w.id}`, name: { en: w.en, zh: `《${w.zh}》` }, summary: w.summary, meta: `${w.published} · ${w.venue}` }))
    return index.items
      .filter(i => !kind || i.kind === kind)
      .sort((a, b) => tr(a.name, l).localeCompare(tr(b.name, l), l === 'zh' ? 'zh' : 'en'))
      .map(i => ({ id: i.id, href: `/entries/${i.id}`, name: i.name, summary: i.summary, meta: `${typeName(i.type, l)}${i.kind === 'region' ? ` · ${t(`${i.slices.length} 个时代`, `${i.slices.length} age${i.slices.length === 1 ? '' : 's'}`, l)}` : ''}` }))
  }, [index, kind, l])
  document.title = `${kind === 'work' ? t('作品', 'Texts', l) : t('条目', 'Entries', l)} · ${t('海伯利亚时代图集', 'Hyborian Age Atlas', l)}`
  return (
    <main className="page">
      <h1>{kind ? t(KINDS.find(k => k[0] === kind)?.[1] ?? kind, KINDS.find(k => k[0] === kind)?.[2] ?? kind, l) : t('全部条目', 'All entries', l)}</h1>
      <nav className="chips" aria-label={t('类别', 'Kinds', l)}>
        <A href="/entries" className={!kind ? 'on' : undefined}>{t('全部', 'All', l)}</A>
        {KINDS.map(([k, zh, en]) => <A key={k} href={k === 'work' ? '/works' : `/entries?kind=${k}`} className={kind === k ? 'on' : undefined}>{t(zh, en, l)}</A>)}
      </nav>
      {!index ? <p role="status">{t('载入中…', 'Loading…', l)}</p> : (
        <ul className="cards">
          {list.map(e => <li key={e.id}><A href={e.href}><strong>{tr(e.name, l)}</strong><span className="meta">{e.meta}</span>{e.summary && <span className="sum">{tr(e.summary, l)}</span>}</A></li>)}
        </ul>
      )}
    </main>
  )
}
