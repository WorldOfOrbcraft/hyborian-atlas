# Authoring helper (output committed): content/periods.json, the essay's time slices with checked quotes.
import json, re, sys
root = sys.argv[1]
t = re.sub(r'\s+', ' ', open(f'{root}/data/texts/hyborian-age.txt', encoding='utf8').read())
P = [
 ('thurian', -100, 'The Thurian age (before the Cataclysm)', '图里安时代（大灾变前）', 'before the Cataclysm', '大灾变之前',
  'Known history begins with the waning of the Pre-Cataclysmic civilization',
  'Six kingdoms of one speech rule the Thurian Continent, Valusia in the west and Grondar in the east. Picts live on islands far out in the western ocean, Atlanteans on a small continent between them and the main land, Lemurians on a chain of islands in the east. The civilization is crumbling, and barbarian mercenaries command its armies.',
  '六个语言相近的王国统治着图里安大陆，西为瓦卢西亚，东为格隆达尔。皮克特人住在西方大洋深处的群岛上，亚特兰蒂斯人住在群岛与大陆之间的小大陆，利莫里亚人住在东方的一串岛上。这一文明正在衰落，军队多由蛮族佣兵统领。'),
 ('ac500', 500, 'Five hundred years after the Cataclysm', '大灾变后五百年', 'about 500 years after the Cataclysm', '大灾变后约五百年',
  'Five hundred years after the Cataclysm the barbaric kingdoms have vanished.',
  'Atlantis and Lemuria have sunk; the Pictish Islands have risen as the mountains of a new western land. In the west, savage Picts and Atlanteans fight endless wars. In the east, behind new mountains and a chain of lakes, the Lemurian refugees are slaves of an older race. A remnant of the Zhemri holds the south-eastern hills, and in the far north the ancestors of the Hyborians are growing.',
  '亚特兰蒂斯与利莫里亚已经沉没，皮克特群岛升起成为西方新陆地的山峰。西部的皮克特人与亚特兰蒂斯人陷入无休止的战争；东方的新山脉与湖链之后，逃难的利莫里亚人沦为一个更古老种族的奴隶。热姆里人的残部据守东南丘陵，极北之地，海伯利亚人的祖先正在成长。'),
 ('ac1500', 1500, 'A thousand years after the lesser cataclysm', '小灾变后一千年', 'about 1,500 years after the Cataclysm (inferred)', '大灾变后约一千五百年（推算）',
  'A thousand years after the lesser cataclysm, the western world is seen to be a wild country of jungles and lakes and torrential rivers.',
  'A lesser cataclysm has turned the eastern lakes into a great inland sea. Ape-men, the descendants of the Atlanteans, roam the north-west; degraded Picts live in caves to the south-west. In the east the Lemurians have risen against their masters, whose survivors go west and found Stygia on the ruins of a pre-human kingdom in the south. The Hyborians have spread over the north.',
  '一次小灾变把东方的湖链变成了一片大内海。亚特兰蒂斯人的后裔沦为猿人，游荡于西北；退化的皮克特人穴居西南。东方的利莫里亚人推翻了主人，幸存的主人西迁，在南方一个前人类王国的废墟上建立了斯提吉亚。海伯利亚人则已遍布北方。'),
 ('ac2000', 2000, 'Five hundred years later: Hyperborea', '再过五百年：许珀耳玻瑞亚', 'about 2,000 years after the Cataclysm (inferred)', '大灾变后约两千年（推算）',
  'Look at the world five hundred years later.',
  'Hyborian tribes drift south and west. One tribe learns to build in stone and founds the first Hyborian kingdom, Hyperborea. The Zhemri begin to revive their old culture; a people akin to the Shemites farms the valley of Zingg next to the Picts; nomadic Sons of Shem wander east of Stygia.',
  '海伯利亚部落向南、向西迁徙。其中一支学会用石头筑城，建立了第一个海伯利亚王国许珀耳玻瑞亚。热姆里人开始复兴旧文化；一支近似闪族的民族在皮克特人旁边的辛格谷务农；游牧的闪之子孙在斯提吉亚以东游荡。'),
 ('ac3000', 3000, 'The next thousand years: the rise of the Hyborians', '其后一千年：海伯利亚人的兴起', 'about 3,000 years after the Cataclysm (inferred)', '大灾变后约三千年（推算）',
  'The tale of the next thousand years is the tale of the rise of the Hyborians, whose warlike tribes dominate the western world.',
  'Rude kingdoms take shape. Koth is founded on the borders of Shem; the Zhemri found Zamora south-east of Hyperborea; Picts take the valley of Zingg and are conquered in turn by Hyborians, and Zingara is born. Blond savages from the far north drive the northern tribes south.',
  '粗朴的王国逐渐成形。科斯建于闪之地边境；热姆里人在许珀耳玻瑞亚东南建立扎莫拉；皮克特人侵入辛格谷，又被海伯利亚人征服，辛加拉由此诞生。极北的金发蛮族把北方部落向南驱赶。'),
 ('ac3500', 3500, 'Five hundred years later: the kingdoms defined', '再过五百年：诸国疆界分明', 'about 3,500 years after the Cataclysm (inferred)', '大灾变后约三千五百年（推算）',
  'Five hundred years later the kingdoms of the world are clearly defined.',
  'Aquilonia, Nemedia, Brythunia, Hyperborea, Koth, Ophir, Argos, Corinthia and the Border Kingdom dominate the west, with Zamora to the east and Zingara to the south-west. Stygia has been driven south of the Styx and Shem has passed under Koth. The Cimmerians, descendants of the Atlanteans, live north of Aquilonia; the Picts in the wilderness to its west.',
  '阿奎罗尼亚、尼米迪亚、布里图尼亚、许珀耳玻瑞亚、科斯、俄斐、阿尔戈斯、科林西亚与边境王国主宰西方，东有扎莫拉，西南有辛加拉。斯提吉亚被逐到冥河以南，闪之地改受科斯统治。亚特兰蒂斯人的后裔辛梅里亚人住在阿奎罗尼亚以北，皮克特人住在其西方的荒野。'),
 ('ac4000', 4000, 'Another five centuries: the world of Conan’s time', '又五个世纪：柯南的时代', 'about 4,000 years after the Cataclysm (inferred)', '大灾变后约四千年（推算）',
  "This was the world of Conan's time.",
  'Aquilonia is the strongest kingdom; the Bossonian marches guard its western border. Nordheim, divided into Vanaheim and Asgard, presses on Hyperborea. The Lemurians return to history as the Hyrkanians and found Turan on the south-western shore of the inland sea Vilayet. South of Stygia lie the black kingdoms. The stories in this atlas are set in this slice.',
  '阿奎罗尼亚最为强盛，博森边区守卫其西境。分为瓦纳海姆与阿斯加德的诺德海姆压迫着许珀耳玻瑞亚。利莫里亚人以希尔卡尼亚人之名重入历史，在内海维拉耶特的西南岸建立图兰。斯提吉亚以南是诸黑人王国。本图集收录的故事都发生在这一时期。'),
]
out = []
for (i, y, en, zh, wen, wzh, q, ben, bzh) in P:
    if re.sub(r'\s+', ' ', q) not in t: raise SystemExit(f'{i}: quote missing: {q}')
    out.append({'id': i, 'year': y, 'title': {'en': en, 'zh': zh}, 'when': {'en': wen, 'zh': wzh}, 'quote': q, 'body': {'en': ben, 'zh': bzh}})
json.dump({'periods': out}, open(f'{root}/content/periods.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(len(out), 'periods')
