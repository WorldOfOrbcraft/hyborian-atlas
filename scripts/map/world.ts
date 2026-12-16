// The site's own drawing of the Hyborian world: land masks and the seeds from which each time slice's regions grow
// (scripts/build-map.ts partitions the land among them). Everything here is ILLUSTRATIVE: the essay gives the order
// of events and relative positions ("Zamora lies to the east", "south of the great river Styx"), never coordinates.
// Coordinates are east-positive longitude and north-positive latitude in degrees on a sphere of the Earth's radius
// (the essay's Styx "or Nile" is the only tie to the modern world); the site's placement is an inference, recorded
// per region in `basis` and `evidence` (quotes from docs/licensing.md's verified works).
export type P = [number, number]

export interface SeedRegion {
  id: string
  /** Seeds the region grows from; more seeds shape it. Weight > 1 lets it reach further. */
  seeds: P[]
  weight?: number
  /** kingdom | province | people | wild | ruin; drives fill and labels. */
  kind: 'kingdom' | 'province' | 'people' | 'wild' | 'empire'
  /** Realm a province belongs to (drawn with the realm's colour). */
  realm?: string
  /** Hue for the fill, 0–360. */
  hue: number
  /** Entity the region shows (content/entities.json); default its id. */
  entity?: string
}

export interface Slice {
  id: string
  /** Years after the (great) Cataclysm; negative before it. Approximate, from the essay's own intervals. */
  year: number
  mask: string
  regions: SeedRegion[]
  /** Barrier lines (ids of lines in LINES) that regions do not grow across. */
  barriers: string[]
}

// ---------------------------------------------------------------------------------------------------------------
// Land masks. Rings are closed implicitly. `holes` are inland seas and lakes.
// ---------------------------------------------------------------------------------------------------------------
export interface Mask { id: string; land: P[][]; holes: P[][] }

/** The continent of the Hyborian age (after the lesser cataclysm): one land from the western ocean to the far east. */
const HYBORIAN_CONTINENT: P[] = [
  // north-west: Vanaheim's coast, then the arctic shore eastward
  [-15, 64], [-13, 68], [-6, 70.5], [2, 72], [10, 73.5], [20, 74.5], [30, 74], [40, 73.2], [52, 73.5], [64, 72.4],
  [76, 71], [88, 70.2], [100, 68.5], [110, 66], [118, 62],
  // the far eastern shore
  [123, 56], [125, 49], [122, 42], [124, 35], [119, 28], [113, 22], [106, 17],
  // the southern shores of the east
  [98, 15], [92, 17], [87, 12], [82, 7], [78, 9], [75, 15], [70, 20], [64, 23], [58, 24], [53, 21], [48, 15],
  // the far south, beyond the black kingdoms (the edge of the known world)
  [44, 7], [40, 0], [34, -5], [26, -7], [18, -6], [10, -3], [3, 1],
  // the western shore of the black kingdoms and Stygia
  [-2, 6], [-6, 11], [-9, 16], [-10, 21], [-8, 25], [-5, 28.5],
  // the mouth of the Styx, the coast of Shem and Argos
  [-3, 30.5], [-1.5, 32.5], [0.5, 34.5], [2, 36.5], [3.5, 38.3],
  // Zingara's coast and the western capes
  [1, 38.6], [-3, 37.4], [-8, 37], [-12, 38.4], [-16.5, 39.6], [-19.5, 42.5],
  // the Pictish coast
  [-21, 46], [-20.5, 50], [-18.5, 53.5], [-16, 56.5], [-13.5, 58.6],
  // Vanaheim's western shore
  [-14.5, 61],
]
const VILAYET: P[] = [[46.5, 53], [49.5, 52.2], [51.8, 49.5], [52.6, 45.5], [52, 41.5], [50.2, 37.8], [47.6, 35.6], [45.4, 36.4], [44.2, 39.5], [44.4, 43.5], [45, 47.8]]
const LAKES_OF_THE_EAST: P[][] = [
  [[46, 50.5], [48.6, 50.8], [49.4, 48.6], [47.6, 47.4], [45.8, 48.2]],
  [[46.8, 45.4], [49.6, 45.8], [50.4, 43.4], [48.6, 42.2], [46.6, 43]],
  [[47.4, 40.6], [50, 40.4], [49.8, 38.4], [48.2, 37.6], [46.8, 38.6]],
]
// Before the Cataclysm: the Thurian Continent with Atlantis, the Pictish Islands and the Lemurian islands.
const THURIAN_CONTINENT: P[] = [
  [-6, 62], [0, 66], [10, 68.5], [22, 70], [36, 70.5], [50, 70.6], [64, 70], [78, 68.6], [92, 66.8], [104, 63.5], [112, 58],
  [114, 50], [111, 42], [113, 34], [108, 26], [100, 20], [90, 15], [80, 10], [70, 8], [58, 6], [46, 2], [36, -2], [26, -4],
  [16, -2], [8, 2], [2, 8], [-2, 15], [-4, 22], [-3, 28], [-4.5, 33], [-6, 38], [-7, 43], [-6.5, 48], [-7.5, 53], [-7, 58],
]
const ATLANTIS: P[] = [[-17, 48], [-13.5, 51.6], [-12, 55.5], [-13.8, 59], [-17.6, 60.4], [-21, 58.6], [-22, 54], [-20.4, 50.2]]
const PICTISH_ISLANDS: P[][] = [
  [[-30, 44], [-27.6, 46.4], [-28.2, 49], [-31, 49.6], [-33, 47.2], [-32.2, 44.6]],
  [[-27.4, 39.6], [-25.2, 41.2], [-25.8, 43], [-28.2, 43.2], [-29, 41]],
  [[-33.6, 40.4], [-31.8, 41.6], [-32.4, 43.2], [-34.6, 42.8], [-35, 41]],
  [[-26, 50.6], [-24.4, 52], [-25.4, 53.6], [-27.4, 53.2], [-27.6, 51.4]],
]
const LEMURIAN_ISLANDS: P[][] = [
  [[120, 38], [123, 40], [125.5, 37.5], [123, 34.5], [120.4, 35.4]],
  [[124, 30], [127.6, 31.6], [129, 28], [126.4, 25.4], [123.6, 26.8]],
  [[127, 21], [131, 22], [132, 18.4], [128.6, 16.2], [126.4, 18]],
  [[129.4, 12.6], [133.6, 13.2], [134.4, 9.4], [130.6, 7.6], [128.6, 10]],
]
// After the Cataclysm: the Pictish Islands are heaved up as the mountains of a new western land joined to the
// continent; Atlantis is gone; the continent's east is cut off by mountains and a chain of lakes.
// "the Baracha Islands off the southern coast of Zingara" (The Pool of the Black One); "the Barachan Isles, which lie
// southwest of Zingara" (Beyond the Black River).
const BARACHA_ISLANDS: P[][] = [
  [[-10.6, 34.2], [-9.2, 35.2], [-8.1, 34.9], [-8.4, 34.0], [-9.6, 33.6]],
  [[-12.6, 35.3], [-11.5, 36.0], [-10.9, 35.5], [-11.6, 34.8]],
  [[-7.6, 33.2], [-6.9, 33.7], [-6.4, 33.2], [-7.0, 32.7]],
]
const POST_CATACLYSM: P[] = HYBORIAN_CONTINENT.map(([x, y]): P => [x, y])

export const MASKS: Mask[] = [
  { id: 'thurian', land: [THURIAN_CONTINENT, ATLANTIS, ...PICTISH_ISLANDS, ...LEMURIAN_ISLANDS], holes: [] },
  { id: 'post-cataclysm', land: [POST_CATACLYSM], holes: LAKES_OF_THE_EAST },
  { id: 'hyborian', land: [HYBORIAN_CONTINENT], holes: [VILAYET] },
  { id: 'hyborian-islands', land: [HYBORIAN_CONTINENT, ...BARACHA_ISLANDS], holes: [VILAYET] },
]

// ---------------------------------------------------------------------------------------------------------------
// Lines: rivers (and the mountain wall of the east) drawn on the map; some also act as barriers for the partition.
// ---------------------------------------------------------------------------------------------------------------
export interface Line { id: string; kind: 'river' | 'mountains' | 'road'; points: P[]; slices: string[] }
const CONAN_ERA = ['ac2000', 'ac3000', 'ac3500', 'ac4000']
export const LINES: Line[] = [
  // "flowing north from the shadowy hinterlands, turns almost at right angles and flows almost due west through the
  // pastoral meadowlands of Shem, to empty into the great sea" (essay); it "ran northward for a thousand miles before it
  // turned and flowed westward for some hundreds of miles" (The Hour of the Dragon): about 14.5° north, then 14° west.
  { id: 'styx', kind: 'river', slices: ['ac1500', ...CONAN_ERA], points: [[11.6, 14.4], [12.2, 17.6], [11.2, 21.2], [12, 24.6], [11.4, 27.4], [10.2, 29.1], [7, 29.7], [3.4, 29.2], [0.4, 29.8], [-2.4, 30.2]] },
  // Khorotas: curves to within a mile of Tarantia, swings eastward skirting the Poitanian mountains and reaches the
  // ocean far beyond them (The Hour of the Dragon).
  { id: 'khorotas', kind: 'river', slices: ['ac3500', 'ac4000'], points: [[4.6, 51.2], [4.3, 49.4], [3.75, 47.6], [3.62, 46.52], [3.4, 45.2], [3.6, 43.9], [5.0, 43.0], [6.1, 41.9], [6.0, 40.6], [5.3, 39.2], [4.6, 38.7]] },
  // Shirki: "a swift, turbulent river rushing southwestward"; Galparan and, south of it, Tanasul stand on it.
  { id: 'shirki', kind: 'river', slices: ['ac4000'], points: [[11.6, 51.0], [10.4, 49.8], [9.5, 48.7], [9.0, 48.0], [7.6, 47.0], [5.6, 46.2], [3.52, 45.9]] },
  // Alimane: "to the south only the Alimane separated the plains of Poitain from the plains of Zingara".
  { id: 'alimane', kind: 'river', slices: ['ac4000'], points: [[4.2, 41.7], [2.4, 41.3], [0.4, 41.5], [-1.8, 41.0], [-3.8, 40.6]] },
  // Rivers of the stories, all in the last slice. Courses are the site's; what the texts fix is in each comment.
  // Tybor: washes the southern bastions of Shamar, on the Aquilonian border (The Scarlet Citadel).
  { id: 'tybor', kind: 'river', slices: ['ac4000'], points: [[2.2, 43.5], [4.6, 43.9], [7.2, 43.95], [9.4, 43.6], [11.8, 42.9]] },
  // Thunder River bounds the Bossonian marches; Velitrium is on it (Beyond the Black River).
  { id: 'thunder-river', kind: 'river', slices: ['ac4000'], points: [[-6.2, 51.6], [-6.5, 50.4], [-6.75, 49.3], [-6.99, 48.25], [-7.05, 47.2], [-7.3, 45.8], [-7.6, 44.4]] },
  // Black River: Fort Tuscelan on its eastern bank, nineteen miles from Velitrium (about 0.41° of longitude here).
  { id: 'black-river', kind: 'river', slices: ['ac4000'], points: [[-7.1, 51.7], [-7.25, 50.3], [-7.32, 49.2], [-7.413, 48.33], [-7.43, 48.2], [-7.445, 48.06], [-7.5, 47.3], [-7.9, 45.9], [-8.3, 44.6], [-9.2, 43.4]] },
  // South Creek flows into Black River from the east, ten miles below the fort; North Creek nine miles above it.
  { id: 'south-creek', kind: 'river', slices: ['ac4000'], points: [[-7.05, 47.98], [-7.25, 48.03], [-7.445, 48.06]] },
  { id: 'north-creek', kind: 'river', slices: ['ac4000'], points: [[-7.08, 48.42], [-7.22, 48.37], [-7.413, 48.33]] },
  // The text fixes the crossing order, leaving the road bends and creek course illustrative.
  { id: 'scalp-creek', kind: 'river', slices: ['ac4000'], points: [[-7.34, 48.14], [-7.29, 48.225], [-7.265, 48.32]] },
  { id: 'tuscelan-road', kind: 'road', slices: ['ac4000'], points: [[-7.4, 48.2], [-7.35, 48.208], [-7.29, 48.225], [-7.255, 48.229], [-7.17, 48.235], [-7.08, 48.224], [-6.99, 48.25]] },
  // Zaporoska: the kozaks camp on its lower reaches, a reed wilderness by Vilayet (The Devil in Iron).
  { id: 'zaporoska', kind: 'river', slices: ['ac4000'], points: [[35.5, 55.5], [38.5, 53.6], [41.5, 51.6], [43.6, 50.1], [45.05, 48.9]] },
  // Jhumda: a Vendhyan victory over the Turanians was won on it (The People of the Black Circle).
  { id: 'jhumda', kind: 'river', slices: ['ac4000'], points: [[69.5, 29.4], [72.0, 26.6], [75.0, 24.4], [78.5, 22.6], [82.0, 19.8], [84.6, 15.6]] },
  // Zarkheba: "the river Zarkheba, which is Death", reached along the Black Coast (Queen of the Black Coast).
  { id: 'zarkheba', kind: 'river', slices: ['ac4000'], points: [[8.0, 1.8], [5.0, 3.0], [2.0, 4.2], [-0.6, 5.2], [-2.2, 6.4]] },
  { id: 'eastern-wall', kind: 'mountains', slices: ['ac500', 'ac1500'], points: [[55, 68], [56, 60], [54.5, 52], [56, 44], [55, 36], [57, 28], [56, 22]] },
]

// ---------------------------------------------------------------------------------------------------------------
// Time slices, in the essay's order. Region ids name entities in content/entities.json.
// ---------------------------------------------------------------------------------------------------------------
const r = (id: string, kind: SeedRegion['kind'], hue: number, seeds: P[], weight = 1, realm?: string, entity?: string): SeedRegion =>
  ({ id, kind, hue, seeds, weight, ...(realm ? { realm } : {}), ...(entity ? { entity } : {}) })

export const SLICES: Slice[] = [
  {
    // "Known history begins with the waning of the Pre-Cataclysmic civilization, dominated by the kingdoms of
    // Kamelia, Valusia, Verulia, Grondar, Thule and Commoria." Valusia westernmost, Grondar easternmost.
    id: 'thurian', year: -100, mask: 'thurian', barriers: [],
    regions: [
      r('valusia', 'kingdom', 28, [[0, 44], [-2, 38], [2, 50]], 1.15),
      r('commoria', 'kingdom', 200, [[16, 38], [13, 31]]),
      r('kamelia', 'kingdom', 330, [[14, 52], [10, 58]]),
      r('verulia', 'kingdom', 95, [[30, 46], [28, 40]]),
      r('thule', 'kingdom', 170, [[34, 60], [24, 63]]),
      r('grondar', 'kingdom', 50, [[48, 46], [46, 55]], 1.05),
      r('pictish-colony', 'people', 140, [[4, 31]], 0.55, undefined, 'picts'),
      r('atlantean-mainland', 'people', 260, [[-3, 57], [1, 60]], 0.6, undefined, 'atlanteans'),
      r('eastern-deserts', 'wild', 40, [[64, 44], [70, 52], [66, 36], [78, 46]], 1.1),
      r('unexplored-north', 'wild', 210, [[60, 64], [84, 62], [40, 67]], 0.9),
      r('pre-human-south', 'wild', 300, [[24, 8], [40, 4], [12, 6]], 1.05),
      r('jungles-of-the-south', 'wild', 120, [[46, 18], [30, 22], [60, 16]]),
      r('eastern-shore-race', 'people', 280, [[104, 40], [104, 28], [96, 52]], 1.05),
      r('the-wild-east', 'wild', 70, [[86, 40], [84, 26], [88, 56]]),
      r('atlantis', 'kingdom', 250, [[-17, 54]], 1),
      r('pictish-islands', 'people', 140, [[-30, 45], [-26.5, 41.5], [-33, 42], [-26, 52]], 1, undefined, 'picts'),
      r('lemurian-islands', 'people', 190, [[123, 37], [126, 28], [129, 19], [131, 10.5]], 1, undefined, 'lemurians'),
    ],
  },
  {
    // "Five hundred years after the Cataclysm the barbaric kingdoms have vanished."
    id: 'ac500', year: 500, mask: 'post-cataclysm', barriers: ['eastern-wall'],
    regions: [
      r('picts', 'people', 140, [[-14, 44], [-10, 38], [-16, 51]], 1.1),
      r('atlanteans', 'people', 260, [[-6, 56], [-10, 62], [2, 54]], 1.05),
      r('hyborians', 'people', 45, [[22, 68], [10, 70], [36, 69]], 1),
      r('zhemri', 'people', 330, [[36, 38], [40, 33]], 0.8),
      r('lemurians', 'people', 190, [[100, 40], [96, 28], [104, 54], [80, 46], [88, 62]], 1.2),
      r('pre-human-south', 'wild', 300, [[22, 6], [34, 2], [12, 4]], 1.1),
      r('apish-savages', 'wild', 70, [[16, 46], [26, 52], [12, 36], [28, 40], [6, 46], [40, 58], [20, 58]]),
      r('southern-wastes', 'wild', 40, [[24, 20], [40, 16], [8, 18], [50, 26], [62, 30]]),
    ],
  },
  {
    // "A thousand years after the lesser cataclysm … the western world is seen to be a wild country of jungles and
    // lakes and torrential rivers." Stygia is founded in the south; the Hyborians spread over the north.
    id: 'ac1500', year: 1500, mask: 'hyborian', barriers: ['eastern-wall', 'styx'],
    regions: [
      r('atlanteans', 'people', 260, [[-10, 56], [-4, 58], [2, 56]], 0.95),
      r('picts', 'people', 140, [[-14, 42], [-8, 39], [-17, 47]], 0.95),
      r('hyborians', 'people', 45, [[20, 66], [8, 68], [32, 64], [42, 68], [14, 60]], 1.1),
      r('stygia', 'kingdom', 300, [[4, 23], [7, 26], [1, 20], [7, 18]], 1.05),
      r('lemurians', 'people', 190, [[100, 40], [96, 28], [104, 54], [80, 46], [88, 62]], 1.2),
      r('zhemri', 'people', 330, [[36, 38], [40, 33]], 0.75),
      r('wild-west', 'wild', 70, [[14, 44], [24, 50], [6, 46], [28, 40], [18, 36], [36, 48]]),
      r('southern-wastes', 'wild', 40, [[26, 10], [38, 6], [12, 8], [46, 20], [62, 28], [36, 24]]),
    ],
  },
  {
    // "Look at the world five hundred years later." The first Hyborian kingdom, Hyperborea; Zingg; the Sons of Shem.
    id: 'ac2000', year: 2000, mask: 'hyborian', barriers: ['styx'],
    regions: [
      r('hyperborea', 'kingdom', 200, [[30, 60], [26, 64]], 0.75),
      r('hyborians', 'people', 45, [[16, 58], [8, 64], [38, 64], [20, 52], [4, 58]], 1.05),
      r('atlanteans', 'people', 260, [[-10, 57], [-5, 60]], 0.8),
      r('picts', 'people', 140, [[-15, 44], [-10, 39], [-17, 49]], 0.95),
      r('zingg', 'people', 100, [[-4, 40.5]], 0.45),
      r('zhemri', 'people', 330, [[32, 44], [36, 40]], 0.8),
      r('stygia', 'kingdom', 300, [[4, 23], [7, 26], [1, 20], [7, 18]], 1.05),
      r('shem', 'people', 20, [[30, 30], [22, 33], [36, 26]], 0.9),
      r('lemurians', 'people', 190, [[100, 40], [96, 28], [104, 54], [80, 46], [88, 62]], 1.2),
      r('wild-west', 'wild', 70, [[8, 46], [16, 40], [24, 46], [2, 50]]),
      r('southern-wastes', 'wild', 40, [[26, 10], [38, 6], [12, 8], [46, 20], [62, 30], [50, 40]]),
    ],
  },
  {
    // "The tale of the next thousand years is the tale of the rise of the Hyborians." Koth, Zamora, Zingara.
    id: 'ac3000', year: 3000, mask: 'hyborian', barriers: ['styx'],
    regions: [
      r('hyperborea', 'kingdom', 200, [[30, 60], [26, 64]], 0.8),
      r('koth', 'kingdom', 20, [[17, 39], [22, 37]], 0.9),
      r('zamora', 'kingdom', 330, [[30, 46], [33, 44]], 0.75),
      r('zingara', 'kingdom', 100, [[-4, 40.5], [-8, 41]], 0.7),
      r('hyborians', 'people', 45, [[4, 48], [12, 50], [20, 50], [10, 44], [16, 56]], 1),
      r('nordheimer', 'people', 60, [[2, 66], [14, 68], [-4, 64]], 0.9),
      r('picts', 'people', 140, [[-16, 46], [-13, 51], [-12, 42]], 0.9),
      r('atlanteans', 'people', 260, [[-6, 57], [-10, 59]], 0.7),
      r('shem', 'people', 20, [[24, 32], [14, 33], [32, 28]], 0.95),
      r('stygia', 'kingdom', 300, [[4, 23], [7, 26], [1, 20], [7, 18]], 1.05),
      r('lemurians', 'people', 190, [[100, 40], [96, 28], [104, 54], [80, 46], [88, 62]], 1.2),
      r('eastern-steppes', 'wild', 40, [[40, 50], [44, 30], [62, 40], [26, 10], [38, 6], [12, 8], [50, 20]]),
    ],
  },
  {
    // "Five hundred years later the kingdoms of the world are clearly defined."
    id: 'ac3500', year: 3500, mask: 'hyborian', barriers: ['styx'],
    regions: [
      r('aquilonia', 'kingdom', 210, [[2, 47], [-2, 44], [4, 51]], 1),
      r('nemedia', 'kingdom', 0, [[13, 49], [16, 52]], 0.9),
      r('brythunia', 'kingdom', 150, [[23, 52], [25, 55]], 0.8),
      r('hyperborea', 'kingdom', 200, [[30, 60], [24, 63]], 0.85),
      r('koth', 'kingdom', 20, [[17, 39], [22, 37]], 0.9),
      r('ophir', 'kingdom', 280, [[9, 42.5]], 0.6),
      r('argos', 'kingdom', 240, [[4, 39.5]], 0.55),
      r('corinthia', 'kingdom', 120, [[22, 45.5]], 0.6),
      r('border-kingdom', 'kingdom', 60, [[14, 56.5]], 0.6),
      r('zamora', 'kingdom', 330, [[30, 46], [33, 44]], 0.75),
      r('zingara', 'kingdom', 100, [[-5, 40.5], [-9, 41]], 0.75),
      r('shem', 'people', 20, [[3, 32.6], [8, 33], [14, 32.2], [19, 31.6]], 0.9),
      r('southern-desert', 'wild', 45, [[18, 26], [25, 24], [30, 28.5], [20, 19], [28, 16]], 1),
      r('stygia', 'kingdom', 300, [[4, 23], [7, 26], [1, 20], [7, 18]], 1.05),
      r('cimmeria', 'people', 160, [[2, 56], [8, 57]], 0.8),
      r('picts', 'people', 140, [[-15, 46], [-14, 51], [-11, 42]], 0.85),
      r('nordheimer', 'people', 60, [[2, 66], [14, 68], [-6, 63], [26, 70]], 0.9),
      r('black-kingdoms', 'people', 340, [[16, 8], [28, 4], [6, 12], [38, 10]], 1),
      r('lemurians', 'people', 190, [[100, 40], [96, 28], [104, 54], [80, 46], [88, 62]], 1.2),
      r('eastern-steppes', 'wild', 40, [[40, 50], [44, 30], [62, 40], [50, 20], [40, 60]]),
    ],
  },
  {
    // "This was the world of Conan's time."
    id: 'ac4000', year: 4000, mask: 'hyborian-islands', barriers: ['styx'],
    regions: [
      r('aquilonia', 'kingdom', 210, [[3, 47], [1, 45.5], [5, 48]], 0.85),
      r('gunderland', 'province', 210, [[4, 51.5]], 0.45, 'aquilonia'),
      r('poitain', 'province', 210, [[1.2, 42.6]], 0.42, 'aquilonia'),
      r('bossonian-marches', 'province', 210, [[-4.6, 45], [-4.4, 49], [-3.8, 52], [-4.8, 42.5]], 0.32, 'aquilonia'),
      r('picts', 'people', 140, [[-14, 46], [-13, 51], [-11, 42], [-16, 49]], 0.9),
      r('cimmeria', 'people', 160, [[4, 56], [9, 57]], 0.75),
      r('vanaheim', 'people', 10, [[-8, 63], [-2, 66]], 0.7),
      r('asgard', 'people', 55, [[10, 66], [18, 68]], 0.75),
      r('hyperborea', 'kingdom', 200, [[28, 60], [24, 63], [33, 58]], 0.85),
      r('border-kingdom', 'kingdom', 60, [[14, 56]], 0.55),
      r('nemedia', 'kingdom', 0, [[14, 49.4], [15.5, 51.6]], 0.85),
      r('brythunia', 'kingdom', 150, [[22.5, 52.5], [24.5, 55]], 0.75),
      r('corinthia', 'kingdom', 120, [[19.6, 45.8]], 0.55),
      r('zamora', 'kingdom', 330, [[29.5, 46], [32, 44]], 0.72),
      r('ophir', 'kingdom', 280, [[10.6, 43.4]], 0.55),
      r('argos', 'kingdom', 240, [[5.4, 40.3]], 0.5),
      r('zingara', 'kingdom', 100, [[-5, 40.5], [-9, 41]], 0.72),
      r('koth', 'kingdom', 20, [[16, 39], [21, 37]], 0.85),
      r('khauran', 'kingdom', 30, [[25.6, 36.6]], 0.32),
      r('khoraja', 'kingdom', 35, [[22.6, 34.4]], 0.3),
      r('shem', 'people', 20, [[3, 32.6], [8, 33], [14, 32.2], [19, 31.6]], 0.9),
      r('southern-desert', 'wild', 45, [[18, 26], [25, 24], [30, 28.5], [20, 19], [28, 16]], 1),
      r('stygia', 'kingdom', 300, [[4, 23], [7, 26], [1, 20], [7, 18]], 1.05),
      r('kush', 'kingdom', 340, [[-2, 12], [1, 10]], 0.75),
      r('black-kingdoms', 'people', 350, [[12, 6], [22, 5], [8, 2], [32, 8]], 1),
      r('turan', 'kingdom', 45, [[40, 40], [43, 36], [39, 44]], 0.85),
      r('eastern-steppes', 'wild', 40, [[37, 49], [41, 52], [36, 32], [33, 36], [44, 28]], 0.85),
      r('hyrkanians', 'people', 70, [[62, 48], [70, 56], [58, 40], [80, 52], [60, 64]], 1.1),
      r('iranistan', 'kingdom', 90, [[54, 30]], 0.6),
      r('vendhya', 'kingdom', 300, [[76, 20], [72, 26]], 0.75),
      r('himelian-mountains', 'wild', 180, [[64, 33], [70, 35]], 0.5),
      r('barachan-isles', 'people', 30, [[-9.4, 34.4], [-11.7, 35.4], [-7.0, 33.2]], 1),
      r('khitai', 'kingdom', 160, [[108, 36], [104, 46], [112, 28]], 1.05),
      r('the-far-east', 'wild', 210, [[92, 52], [86, 40], [96, 62], [88, 28]], 1.05),
      r('northern-wastes', 'wild', 220, [[38, 68], [50, 66], [28, 71]], 0.9),
    ],
  },
]
