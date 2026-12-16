import { lazy, type ComponentType, type ReactNode } from 'react'
import { setLang, t, useLang } from './i18n'
import { LanguageToggle, Link, SiteShell, usePath, useSearch, type LanguageOption } from '@dajiaohuang/orbcraft/react/shell'
import type { Lang } from './i18n'

const loadMap = () => import('./map/MapPage')
const LazyMapPage = lazy(loadMap)
type MapProps = { slice: string | null; focus: string | null }
let ReadyMapPage: ComponentType<MapProps> | null = null
// When the first page is the map, main.tsx waits for its chunk before the first render, so the panel text is not
// held back behind a Suspense fallback.
export async function preloadFirstPage(): Promise<void> {
  if ((location.pathname.replace(/\/+$/, '') || '/') === '/') ReadyMapPage = (await loadMap()).default
}
function MapPage(props: MapProps) {
  const Page = ReadyMapPage ?? LazyMapPage
  return <Page {...props} />
}
const EntriesPage = lazy(() => import('./pages/EntriesPage'))
const EntryPage = lazy(() => import('./pages/EntryPage'))
const SearchPage = lazy(() => import('./pages/SearchPage'))
const AgesPage = lazy(() => import('./pages/AgesPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))

export function A({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <Link to={href} className={className}>{children}</Link>
}

function route(path: string): ReactNode {
  const url = new URL(path, location.origin)
  const p = url.pathname.replace(/\/+$/, '') || '/'
  const q = url.searchParams
  if (p === '/') return <MapPage slice={q.get('age')} focus={q.get('focus')} />
  if (p === '/entries') return <EntriesPage kind={q.get('kind')} />
  if (p.startsWith('/entries/')) return <EntryPage id={decodeURIComponent(p.slice(9))} />
  if (p === '/works') return <EntriesPage kind="work" />
  if (p.startsWith('/works/')) return <EntryPage id={`work-${decodeURIComponent(p.slice(7))}`} />
  if (p === '/ages') return <AgesPage />
  if (p === '/search') return <SearchPage query={q.get('q') ?? ''} />
  if (p === '/about') return <AboutPage />
  return <NotFound />
}

function NotFound() {
  const l = useLang()
  return <main className="page"><h1>{t('找不到这一页', 'Page not found', l)}</h1><p><A href="/">{t('回到地图', 'Back to the map', l)}</A></p></main>
}

export const SITE = { zh: '海伯利亚时代图集', en: 'Hyborian Age Atlas' }

const LANGUAGES: readonly LanguageOption<Lang>[] = [{ id: 'zh', label: '中文', lang: 'zh-Hans' }, { id: 'en', label: 'EN', lang: 'en' }]

export function Shell() {
  const l = useLang()
  const here = usePath()
  const query = useSearch()
  const nav: [string, string, string][] = [['/', '地图', 'Map'], ['/ages', '时代', 'Ages'], ['/entries', '条目', 'Entries'], ['/works', '作品', 'Texts'], ['/search', '搜索', 'Search'], ['/about', '来源与许可', 'Sources']]
  return (
    <SiteShell layout={here === '/' ? 'map' : 'wide'} className="hyborian-shell"
      brand={<span className="brand"><span className="brand-mark" aria-hidden="true" />{t(SITE.zh, SITE.en, l)}<small>{t('罗伯特·E. 霍华德公有领域作品的非官方图集', 'unofficial atlas of Robert E. Howard’s public-domain texts', l)}</small></span>}
      nav={nav.map(([to, zh, en]) => ({ to, label: t(zh, en, l) }))}
      language={<LanguageToggle languages={LANGUAGES} value={l} onChange={setLang} />}
      labels={{ skip: t('跳到正文', 'Skip to content', l), navigation: t('主导航', 'Main', l), loading: t('载入中…', 'Loading…', l) }}
      notice={here !== '/' ? <Notice /> : undefined}>
      {route(here + query)}
    </SiteShell>
  )
}

export function Notice({ compact = false }: { compact?: boolean }) {
  const l = useLang()
  const text = l === 'zh'
    ? '非官方、非商业的爱好者图集，与任何出版方、权利人、商标持有人或改编作品无关联，亦未获其认可。只取材于罗伯特·E. 霍华德经逐篇核对、已进入美国公有领域的作品；不使用后来作者的续作，也不使用漫画、影视或游戏。条目为本站用自己的话写成，引文仅为简短证据。地图、时间切片与地点位置都是本站据原文绘制的示意，并标明哪些是原文所说、哪些是推定。'
    : 'An unofficial, non-commercial fan atlas, not affiliated with or endorsed by any publisher, rights holder, trademark owner or adaptation. It draws only on works by Robert E. Howard checked one by one to be in the US public domain; no later authors’ continuations, comics, films or games are used. Entries are in the site’s own words and quotations are short evidence. The map, its time slices and the positions of places are the site’s illustrative drawing from the texts, marked as stated or inferred.'
  return <p className={compact ? 'notice compact' : 'notice'}>{text} <A href="/about">{t('来源与许可', 'Sources & licence', l)}</A></p>
}

export function Footer() {
  return <footer className="foot"><Notice /></footer>
}
