# Authoring helper (output committed): content/places.json — places of the stories, set in the last slice (ac4000).
# Evidence quotes come from the extracts in content/extract (Haiku, every quote re-checked here against data/texts).
# point: [lon, lat] in the site's illustrative frame. basis: stated | derived | assumed (see docs/licensing.md).
import json, glob, re, sys
root = sys.argv[1]
norm = lambda s: re.sub(r'\s*(?:—|--)\s*', '--', re.sub(r'\s+', ' ', s)).strip()
texts = {}
def text(w):
    if w not in texts: texts[w] = norm(open(f'{root}/data/texts/{w}.txt', encoding='utf8').read())
    return texts[w]
ex = {}
for f in glob.glob(f'{root}/content/extract/*.json'):
    d = json.load(open(f, encoding='utf8'))
    for p in d['places']: ex.setdefault(p['name'].lower().removeprefix('the '), []).append((d['work'], p))
def evidence(name, n=3, works=None):
    out = []
    for w, p in ex.get(name.lower(), []):
        if works and w not in works: continue
        for q in [r['quote'] for r in p.get('relations', [])] + [x['quote'] for x in p.get('facts', [])]:
            if len(out) < n and {'work': w, 'quote': q} not in out: out.append({'work': w, 'quote': q})
    return out
# id, kind, en, zh, point, basis, evidence-name(s), note en, note zh, rank
PL = [
 ('tamar','city','Tamar','塔玛','assumed',[2.4,47.4],['tamar'],'Called the king’s capital in The Scarlet Citadel as first printed (The Hour of the Dragon names Tarantia); no position is given, so the site sets it north-west of Tarantia.','初刊版《猩红城堡》称其为国王的都城（《龙之时刻》中都城为塔兰提亚）；原文未给方位，本站置于塔兰提亚西北。',1),
 ('shamar','city','Shamar','沙马尔','derived',[7.2,44.1],['shamar'],'A city on the Aquilonian border whose southern walls the Tybor washes; invaders from Koth cross the river to besiege it.','阿奎罗尼亚边境城市，提伯河冲刷其南墙；科斯军渡河围城。',2),
 ('khorshemish','city','Khorshemish','科尔谢米什','assumed',[17.0,39.4],['khorshemish'],'The capital of Koth’s king in The Scarlet Citadel, “the Queen of the South”; placed in the middle of Koth.','《猩红城堡》中科斯国王的都城，“南方女王”；置于科斯中部。',1),
 ('shadizar','city','Shadizar','沙迪扎尔','assumed',[31.0,45.2],['shadizar'],'“The Wicked”, a city of Zamora by its reputation in the stories; placed in Zamora.','故事中称“邪恶之城”，属扎莫拉；置于扎莫拉境内。',2),
 ('kordava','city','Kordava','科尔达瓦','assumed',[-6.2,39.0],['kordava'],'Seat of a duke of Zingara; placed on Zingara’s coast.','辛加拉一位公爵的驻地；置于辛加拉海岸。',2),
 ('tortage','town','Tortage','托塔吉','derived',[-9.1,34.7],['tortage','baracha islands'],'The outlaws’ rendezvous in the Baracha Islands, which lie off Zingara’s southern coast.','巴拉查群岛上海盗的聚集地，群岛位于辛加拉南岸外海。',3),
 ('khemi','city','Khemi','凯米','derived',[-2.3,29.9],['khemi'],'Stygia’s port, where “the Styx river emptied its gigantic flood into the ocean”.','斯提吉亚的港口，位于冥河入海的大海湾。',1),
 ('luxur','city','Luxur','卢克苏尔','assumed',[5.0,25.0],['luxur'],'A Stygian city (a woman of Xuthal calls herself its daughter); placed inland south of the Styx.','斯提吉亚城市（苏塔尔的一名女子自称其女）；置于冥河以南的内陆。',2),
 ('sukhmet','town','Sukhmet','苏赫梅特','derived',[8.0,15.6],['sukhmet'],'A border town on the grasslands guarding the Stygian frontier against raids from Darfar.','草原上的边境镇，守卫斯提吉亚边界，防备来自达尔法的袭掠。',3),
 ('darfar','people-land','Darfar','达尔法','derived',[9.0,12.2],['darfar'],'The land beyond Stygia’s southern frontier from which raids come north.','斯提吉亚南部边界以外的地区，袭掠由此北上。',3),
 ('xuchotl','city','Xuchotl','苏霍特尔','assumed',[6.2,8.6],['xuchotl'],'A walled city on a plain ringed by forest, reached from the Darfar border; the site places it south of Darfar.','位于森林环绕的平原上的城，从达尔法边界出发可抵；本站置于达尔法以南。',2),
 ('lake-zuad','lake','Lake Zuad','祖阿德湖','derived',[2.2,11.0],['lake zuad'],'“Near the border of Kush”; the people of Xuchotl came from its shores.','“靠近库什边界”；苏霍特尔人来自其湖岸。',3),
 ('keshan','kingdom','Keshan','凯山','derived',[13.0,6.2],['keshan'],'A barbaric kingdom “in the eastern hinterlands of Kush where the broad grasslands merge with the forests”.','“位于库什东部腹地、草原与森林交汇处”的蛮族王国。',2),
 ('keshia','city','Keshia','凯希亚','assumed',[13.8,6.5],['keshia'],'The royal city of Keshan.','凯山的王城。',3),
 ('alkmeenon','ruin','Alkmeenon','阿尔克米农','derived',[11.6,4.9],['alkmeenon'],'Cliffs and a ruined city in the south-western corner of Keshan.','位于凯山西南角的悬崖与废城。',3),
 ('punt','kingdom','Punt','蓬特','derived',[20.0,5.6],['punt'],'Keshan’s hereditary enemy, lying east of it.','凯山的世仇，位于其东。',3),
 ('zembabwei','kingdom','Zembabwei','赞巴布韦','derived',[29.0,6.6],['zembabwei'],'A trading kingdom of twin kings “many days’ march to the east” of Keshan.','由双王统治的商业王国，在凯山以东“许多天行程之外”。',3),
 ('kuthchemes','ruin','Kuthchemes','库特切梅斯','derived',[20.0,27.0],['kuthchemes','desert'],'Ruins in the desert “east of Stygia, far south of the Kothian hills”, on the bank of a vanished river; here east of the Styx’s northward course.','位于“斯提吉亚以东、科斯丘陵以南远处”的荒漠中，建在已消失的古河岸边；本图画在冥河北流段以东。',2),
 ('pass-of-shamla','pass','Pass of Shamla','沙姆拉隘口','derived',[23.0,35.6],['pass of shamla'],'The pass between the Kothian uplands and the southern desert, Khoraja’s gate.','科斯高地与南方荒漠之间的隘口，科拉贾的门户。',3),
 ('khauran-city','city','Khauran (city)','考兰城','derived',[25.8,36.8],['city of khauran','khauran'],'The only city of size in Khauran, the most south-easterly of the old Kothian principalities, on the edge of the deserts of eastern Shem.','考兰唯一的大城；考兰是科斯旧日诸公国中最东南的一个，紧邻东闪的荒漠。',2),
 ('shumir','city','Shumir','舒米尔','assumed',[3.6,32.4],['shumir'],'A Shemite city of the asshuri, with Nippr and Eruk; placed in Shem.','与尼普尔、埃鲁克同为闪族阿舒里骑兵的城市；置于闪之地。',3),
 ('eruk','city','Eruk','埃鲁克','assumed',[6.6,33.4],['eruk'],'A Shemite city of the asshuri; placed in Shem.','闪族阿舒里骑兵的城市；置于闪之地。',3),
 ('nippr','city','Nippr','尼普尔','assumed',[9.6,32.6],['nippr'],'A Shemite city of the asshuri; placed in Shem.','闪族阿舒里骑兵的城市；置于闪之地。',3),
 ('akbatana','city','Akbatana','阿克巴塔纳','assumed',[12.6,34.2],['akbatana'],'A city with a palace, named in Black Colossus; placed in Shem by the site.','《黑色巨像》中提到的有宫殿的城市；本站置于闪之地。',3),
 ('asgalun','city','Asgalun','阿斯加伦','assumed',[1.4,33.4],['asgalun'],'A city whose frescoes Conan remembers; placed on the Shemite coast by the site.','柯南记得其壁画的城市；本站置于闪的海岸。',3),
 ('shushan','city','Shushan','舒山','derived',[17.2,31.6],['shushan'],'Turan’s rule over the Shemites reaches “as far west as Shushan”: an eastern Shemite city.','图兰对闪族的统治“西至舒山”，可见它是东闪的城市。',3),
 ('zamboula','city','Zamboula','赞布拉','derived',[31.0,31.0],['zamboula','kharamun'],'Turan’s westernmost outpost, a city among oases in the sands of the Kharamun.','图兰最西的前哨，位于卡拉蒙沙漠中的绿洲之间。',2),
 ('aghrapur','city','Aghrapur','阿格拉普尔','derived',[44.6,39.1],['aghrapur'],'“The great port city” of Turan’s king; Turan lies on the south-western shore of Vilayet.','图兰国王的“大港城”；图兰位于维拉耶特海西南岸。',1),
 ('akif','city','Akif','阿基夫','assumed',[44.4,44.6],['akif'],'“Akif of the purple gardens”, seat of a Turanian lord near Vilayet; placed on the western shore.','“紫色花园的阿基夫”，维拉耶特海附近一位图兰领主的驻地；置于西岸。',3),
 ('xapur','island','Xapur','夏普尔','assumed',[46.8,41.2],['xapur'],'An uninhabited island in Vilayet “near the mainland”.','维拉耶特海中“靠近大陆”的无人岛。',3),
 ('fort-ghori','fort','Fort Ghori','戈里堡','assumed',[38.6,48.4],['fort ghori'],'A fort at the edge of the steppes where Hyrkanian lords parley with the kozaks.','草原边缘的要塞，希尔卡尼亚领主在此与哥萨克谈判。',3),
 ('ayodhya','city','Ayodhya','阿约提亚','assumed',[78.0,21.0],['ayodhya'],'The royal court of Vendhya.','文迪亚的王廷所在。',1),
 ('peshkhauri','city','Peshkhauri','佩什考里','derived',[66.6,30.6],['peshkhauri'],'A Vendhyan frontier city an hour’s ride from the Hills.','文迪亚边境城市，距山地一小时马程。',2),
 ('zhaibar-pass','pass','Zhaibar Pass','扎伊巴尔山口','derived',[65.3,32.0],['zhaibar pass'],'A pass cut through rock, at the end of the road from Peshkhauri.','劈开岩壁的山口，在佩什考里大路的尽头。',3),
 ('ghulistan','people-land','Ghulistan','古利斯坦','derived',[64.0,34.0],['ghulistan'],'Hill country of tribesmen, with Vendhya to the south.','山地部落之地，文迪亚在其南。',3),
 ('afghulistan','people-land','Afghulistan','阿夫古利斯坦','derived',[61.8,33.6],['afghulistan'],'The villages of the Afghuli, west of Khurum in the hills.','阿夫古利人的村落，在山中库鲁姆以西。',3),
 ('yimsha','mountain','Mount Yimsha','伊姆沙山','assumed',[68.6,34.6],['yimsha'],'Mountain of the Black Seers; the hill tribes avoid it.','黑色先知的山；山地部落远远避开它。',2),
 ('secunderam','city','Secunderam','塞昆德拉姆','assumed',[57.0,37.0],['secunderam'],'A northern city held by the Turanians; placed north-west of the Himelians.','被图兰人占据的北方城市；置于希梅利亚山西北。',3),
 ('fort-tuscelan','fort','Fort Tuscelan','图塞兰堡','derived',[-7.4,48.2],['fort tuscelan'],'On the eastern bank of Black River, nineteen miles from Velitrium; the miles are converted to degrees on the frame’s sphere.','位于黑河东岸，距维利特里乌姆十九英里；英里按本图球面换算为度。',2),
 ('velitrium','town','Velitrium','维利特里乌姆','derived',[-6.99,48.25],['velitrium'],'A frontier town on Thunder River, nineteen miles east of Fort Tuscelan.','雷河岸边的边境镇，在图塞兰堡以东十九英里。',2),
 ('gwawela','village','Gwawela','格瓦维拉','derived',[-7.6,48.05],['gwawela'],'The nearest Pictish village across Black River, south of the fort.','黑河对岸最近的皮克特村落，在要塞以南。',3),
 ('conajohara','province','Conajohara','科纳约哈拉','derived',[-7.2,48.18],['conajohara'],'A spear-shaped Aquilonian province “nineteen miles wide” thrust into the Pictish wilderness between Thunder River and Black River; lost at the end of the story.','楔入皮克特荒野的阿奎罗尼亚行省，“十九英里宽”，夹在雷河与黑河之间；故事结尾失守。',2),
 ('venarium','ruin','Venarium','维纳留姆','derived',[3.6,54.2],['venarium'],'A fort-town the Gundermen built in the southern marches of Cimmeria, burned by the Cimmerians.','冈德兰人在辛梅里亚南部边地修建的堡镇，被辛梅里亚人焚毁。',2),
 ('golamira','mountain','Mount Golamira','戈拉米拉山','assumed',[5.0,48.6],['mount golamira'],'The mountain where the sage Epemitreus lies; placed in Aquilonia by the site.','贤者埃佩米特雷乌斯长眠之山；本站置于阿奎罗尼亚。',3),
 ('kharamun','desert','Kharamun','卡拉蒙沙漠','derived',[30.0,30.2],['kharamun'],'The sands over which Zamboula’s towers rise.','赞布拉塔楼所矗立的沙漠。',3),
 ('kosala','people-land','Kosala','科萨拉','assumed',[83.0,16.0],['kosala'],'A land of the far south-east named in two stories; placed beyond Vendhya.','两篇故事提到的东南远方之地；置于文迪亚以东南。',3),

 ('tarantia','city','Tarantia','塔兰提亚','derived',[3.5,46.5],['tarantia','khorotas'],'Aquilonia’s capital in The Hour of the Dragon; the Khorotas “curves to within a mile of the walls”.','《龙之时刻》中阿奎罗尼亚的都城；霍罗塔斯河“弯到离城墙不到一英里处”。',1),
 ('belverus','city','Belverus','贝尔维鲁斯','derived',[12.2,49.6],['belverus'],'Nemedia’s capital and its largest city “so near the border” with Aquilonia.','尼米迪亚的都城，也是“如此靠近边境”的最大城市。',1),
 ('galparan','town','Galparan','加尔帕兰','derived',[9.5,48.7],['galparan'],'A town on the Shirki where the Nemedian army gathered.','希尔基河畔的城镇，尼米迪亚大军在此集结。',3),
 ('tanasul','village','Tanasul','塔纳苏尔','derived',[9.0,48.0],['tanasul'],'A small fortified village south of Galparan, where a reef of rocks bridges the Shirki.','加尔帕兰以南的设防小村，一道礁石在此横跨希尔基河。',3),
 ('valley-of-lions','other','Valley of Lions','狮谷','derived',[8.55,47.9],['valley of lions','goralian hills'],'A fan-shaped valley in the Goralian hills, which rise a few miles beyond the Shirki.','戈拉利亚丘陵中的扇形山谷，丘陵在希尔基河对岸几英里处升起。',3),
 ('valkia','other','Valley of the Valkia','瓦尔基亚河谷','derived',[10.75,49.4],['valkia'],'“Ten miles west of the boundary line” between Nemedia and Aquilonia (about 0.2° of longitude here).','在尼米迪亚与阿奎罗尼亚边界线“以西十英里”（本图约合 0.2 经度）。',3),
 ('messantia','city','Messantia','梅桑提亚','assumed',[4.7,38.9],['messantia'],'“The great southern trading city” of Argos; placed at the mouth of the Khorotas on the coast.','阿尔戈斯“南方的大商城”；置于海岸的霍罗塔斯河口。',1),
 ('poitanian-mountains','mountain','Poitanian mountains','普瓦坦山脉','derived',[2.0,43.4],['poitanian mountains','alimane'],'Ranges in Poitain skirted by the Khorotas; south of them the plains of Poitain run to the Alimane.','普瓦坦境内的山脉，霍罗塔斯河绕其而行；山南的普瓦坦平原一直延伸到阿利曼河。',3),
 ('python','ruin','Python (Acheron)','皮同（阿刻戎）','assumed',[8.0,45.6],['python','acheron'],'Capital of the fallen empire of Acheron, which once ruled Ophir, Corinthia and western Koth; marked as a ruin in the Hyborian west.','已覆灭的阿刻戎帝国的都城，阿刻戎曾统治俄斐、科林西亚与科斯西部；标为海伯利亚西部的遗址。',3),
]
places, bad = [], []
for (i, kind, en, zh, basis, pt, names, ne, nz, rank) in PL:
    ev = []
    for n in names: ev += evidence(n, 3 - len(ev))
    for e in ev:
        if norm(e['quote']) not in text(e['work']): bad.append(f"{i}: {e['quote']}")
    if not ev: bad.append(f'{i}: no evidence')
    places.append({'id': i, 'kind': kind, 'name': {'en': en, 'zh': zh}, 'slice': 'ac4000', 'point': pt, 'basis': basis, 'rank': rank,
                   'works': sorted({e['work'] for e in ev}), 'evidence': ev, 'note': {'en': ne, 'zh': nz}})
if bad: raise SystemExit('\n'.join(bad))
json.dump({'places': places}, open(f'{root}/content/places.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(len(places), 'places')
