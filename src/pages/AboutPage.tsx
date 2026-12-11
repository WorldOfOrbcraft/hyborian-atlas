import { useEffect, useState } from 'react'
import { t, useLang } from '../i18n'
import { loadIndex, type AtlasIndex } from '../content/data'
import { A } from '../shell'

export default function AboutPage() {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  document.title = `${t('来源与许可', 'Sources and licence', l)} · ${t('海伯利亚时代图集', 'Hyborian Age Atlas', l)}`
  return (
    <main className="page prose-page">
      <h1>{t('来源与许可', 'Sources and licence', l)}</h1>
      <h2>{t('只用逐篇核实为美国公有领域的文本', 'Only texts checked one by one as US public domain', l)}</h2>
      <p>{t('罗伯特·E·霍华德（1906–1936）的这些作品首次发表于 1929–1936 年的美国杂志。按美国法律，1964 年以前发表的作品须在第 28 年续展版权，否则进入公有领域。本站逐篇核对：1930 年及以前发表的三篇已因保护期届满进入公有领域；1932–1936 年《诡丽幻谭》（Weird Tales）上的 17 篇未见续展记录（Wikisource 将其列为“未续展”公有领域，霍华德遗产方的续展记录从 1937 年 8 月刊才开始）；随笔《海伯利亚时代》只采用 1936 年在《幻影》（The Phantagraph）上连载、未续展的前半部分。1938 年才首次印行的后半部分无法确认状态，本站不使用。详细依据见仓库中的 docs/licensing.md。', 'These works by Robert E. Howard (1906–1936) first appeared in American magazines between 1929 and 1936. Under US law a work published before 1964 had to have its copyright renewed in its 28th year or it passed into the public domain. The site checks each work: the three published by 1930 are public domain by term; for the 17 stories in Weird Tales from 1932 to 1936 no renewal is on record (Wikisource lists them as public domain, not renewed; the Howard estate’s renewals begin with the August 1937 issue); of the essay “The Hyborian Age” the site uses only the first part, serialised unrenewed in The Phantagraph in 1936. The second part, first printed in 1938, could not be confirmed and is not used. The full reasoning is in docs/licensing.md in the repository.', l)}</p>
      <p>{t('本站不采用其他作者的续写、改写，也不采用漫画、电影、游戏或角色扮演资料中的任何设定、地图与名称；书名、人物名在美国另受商标保护，本站只作为作品内容的事实性指称使用，并非任何品牌。', 'Nothing from other writers’ continuations or rewrites, nor any setting, map or name from comics, films, games or role-playing books, is used. Titles and character names are separately protected as trademarks in the US; the site uses them only to refer to the works’ content, never as a brand.', l)}</p>
      <table className="works-table">
        <thead><tr><th>{t('作品', 'Text', l)}</th><th>{t('首次发表', 'First published', l)}</th><th>{t('刊物', 'Venue', l)}</th></tr></thead>
        <tbody>{index?.works.map(w => <tr key={w.id}><td><A href={`/works/${w.id}`}>{l === 'zh' ? `《${w.zh}》` : w.en}</A></td><td>{w.published}</td><td><a href={w.text} rel="noopener">{w.venue}</a></td></tr>)}</tbody>
      </table>
      <h2>{t('两种陈述分开标注', 'Two kinds of statement, kept apart', l)}</h2>
      <ul>
        <li><strong>{t('原文所说（编辑性）', 'What the texts say (editorial)', l)}</strong>：{t('每条要点都附有出处作品与一句简短原文，引文经脚本逐字核对。', 'every fact carries its text and a short quotation, checked word for word by script.', l)}</li>
        <li><strong>{t('本站推定（示意性）', 'The site’s inferences (illustrative)', l)}</strong>：{t('整张地图都是本站自绘的示意图：海岸线、国界、河流和经纬度都是依据原文的方向、距离与邻接关系推定或安排的，不是任何已出版地图的描摹，也不对应真实地球。每个地区和地点注明“原文给出 / 据原文推定 / 本站所定”，并附所依据的原文。各时代的划分按随笔给出的间隔，年份为近似值。', 'the whole map is the site’s own illustrative drawing: coasts, borders, rivers and coordinates are inferred or arranged from the texts’ directions, distances and neighbours. It traces no published map and does not correspond to the real Earth. Every region and place is marked as stated, derived or the site’s choice, with the passages it rests on. The ages follow the essay’s intervals; years are approximate.', l)}</li>
      </ul>
      <h2>{t('声明', 'Notice', l)}</h2>
      <p>{t('本站为非官方、非商业的爱好者作品，无广告、无销售、无捐助链接，与任何出版方、权利人、商标持有人或改编作品无关联。条目由本站以自己的话写成；不托管任何封面、插图、标志或字体。', 'This is an unofficial, non-commercial fan work with no advertising, sales or donation links, and no connection with any publisher, rights holder, trademark owner or adaptation. Entries are written in the site’s own words; no covers, illustrations, logos or fonts are hosted.', l)}</p>
      <h2>{t('数据下载', 'Data', l)}</h2>
      <p><a href="/data/hyborian-atlas.pack.json" download>{t('全部内容（Orbcraft 内容包 JSON）', 'All content (Orbcraft content pack, JSON)', l)}</a>。{t('地图使用 Orbcraft 渲染。', 'The map is drawn with Orbcraft.', l)}</p>
    </main>
  )
}
