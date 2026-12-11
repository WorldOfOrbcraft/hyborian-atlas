# Orbcraft 0.15.9 → 0.17.0 (2026-12-11)

The site moved from the vendored 0.15.9 tarball to 0.17.0 (sha256 `3259a8fb…3351`). This page lists every capability
added in 0.16.0 and 0.17.0 and whether the site uses it, with the reason when not; then the checks and measurements of
the move. What the library still lacks is in [library-needs.md](library-needs.md).

## Inventory

### 0.16.0

| Capability | Here | Why |
|---|---|---|
| `featurePaths` winds polygons as `drawRegions` on a sphere (behaviour change) | not affected | the site draws regions with `createRegionPainter` and lines with `mapPath` |
| painter `seams`, `labelBoxes` | no | the map does not cross ±180° (it spans 37° W – 137° E); labels now come from `./labels` |
| `auditContentPack` `verbatim` / `Claim.verbatim` | **yes** | the English quotations are marked verbatim: 226 "missing translations" were all quotations, now 0 |
| audit `nonEntityRefs`, `orphans`, region layer refs | no | the pack has no region layers; the 137 `orphan-entity` notes are works and places without relations, as intended |
| `FrameLink`, `/content/frames` conversions | no | one frame (`hyboria`) |
| `outlineContentPack({datings})` | no | the site ships its own index, not outlines |
| `/content/seeds` `seedPartition` | no | plain Voronoi cells; the site's borders need weights, a domain warp and mountain barriers (library-needs 1) |
| `/content/days` | no | the texts give no calendar |
| `/content/antimeridian`, `/content/transform`, `/content/nearest`, `/content/union` | no | no seam, one frame, no nearest-region or union query on the page |
| `/content/repair` `repairRegionLayer` | **yes**, through `roundingGuardWith` | see 0.17.0 |
| `/data/shapefile`, `/data/contours` | no | no external data; the map is drawn |
| `/geodesy/locate` `locateOnSphere` | not yet | it fits a position to stated distances and bearings; the site's "derived" placements could be written as such statements (a content task: the evidence is prose today) |
| `/raster`, `/raster/worker` | no | it draws `drawRegions` layers; the site's painter works on a shared-arc topology with detail levels (library-needs 7) |
| `/view` plane cameras, `fitCamera` | no | a map of a sphere; focus jumps to a point |
| `afterFirstPaint` | **yes** | replaces the site's paint observer (map data load after the first paint, no idle wait, as before) |
| `/perf` `measurePages`, `orbcraft-phone-perf` | **yes** | `scripts/phone.ts` replaces the Lighthouse wrapper |
| `/bundler` plugin types for Vite 7/8 | used as is | `splitModules`, `copySharedChunks`, `firstScreenGuard` unchanged |

### 0.17.0

| Capability | Here | Why |
|---|---|---|
| `ringWinding` round a pole, `rewindForD3` caps (behaviour change) | not affected | not called; no polar rings |
| `splitAtAntimeridian({caps: 'd3'})` | no | no seam |
| `windForSphere` (`/geodesy`) | **yes** | region areas in `slices.json` are `sphereArea(windForSphere(g))` in square degrees, replacing a planar estimate |
| `seedPartition` masks and blocks | no | as `seedPartition` above |
| `sphereSurface` refinement | not yet | refinement is in the longitude–latitude plane; on the sphere the northern detail would be less squeezed, but every coast and border would change (a drawing decision for a later round) |
| encoder `verify`, `roundingGuard`/`roundingGuardWith` | **yes** | replaces the decode-and-check loop in `scripts/build-map.ts`; now every detail level is checked; bytes unchanged |
| `/content/levels` | not yet | the map is one 329 kB file with detail levels inside; a coarse file first would draw the map sooner (next round, measured against `map-drawn`) |
| `Placement` | **yes** | every position in the pack: stated / inferred (the site's "derived") / schematic (the site's own arrangement) |
| `ClaimLink.locator` (`CitationLocator`) | fixed | the site had put each fact's quotation in `locator` as a string; it is now `ClaimLink.quote`. No structured locator: the works are short stories without chapter references in the site's data |
| `textPolicy` names-only | no | the site has prose entries |
| `NameRecord.verification`, `nameRecordsFrom` | no | names are the site's translations, with no standing table |
| `AgeInterval.relative`, ordinal calendars | no | an age is the span between two statements; `relative` resolves one statement to the whole interval (library-needs 5) |
| schematic frames, realms, place levels, nesting layouts | no | one map frame, no realms or stacked places |
| `modelProfile`, `modelRules`, `AuditRule` | **yes** | the pack is validated and audited with `modelProfile` in the registry (types open as before) |
| `./labels` | **yes** | one layout for region, place and graticule labels (replaces `placeMapLabels`, reserved region boxes, the painter's labels and `graticuleLabels`) |
| `./view/interact` | **yes** | `mountCameraView` + `mapCameras`: inertia, double tap, keys (the map is focusable now), animated reset, `setModel` for the projection switch |
| `./overlays/pick` | **yes** | `pickFirst(pickPoint, regionPicker)` replaces the site's nearest-point loop and `painter.pick` |
| `borderClasses` | no | borders are all between land regions or on the coast; one pen reads well |
| `./site`, `orbcraft-site` | **yes** | `site.config.mjs`; vercel.json, precompression, serve and smoke from the kit |
| `/bundler` `extensions`, `PRECOMPRESS_DATA_EXTENSIONS` | **yes**, through the kit | the `.bin` map data is written raw and precompressed with Brotli 11 |

## Deleted site code

| File | Lines | Replaced by |
|---|---:|---|
| `scripts/vercel-config.ts` | 21 | `orbcraft-site vercel` (fixes the repeated `/assets` `Cache-Control` rule) |
| `scripts/precompress.ts` | 8 | `orbcraft-site precompress` |
| `scripts/serve.ts` | 25 | `orbcraft-site serve` / `serveVercel` |
| `scripts/smoke.ts` | 59 | `orbcraft-site smoke` with the routes in `site.config.mjs` |
| `scripts/lighthouse.ts` | 32 | `scripts/phone.ts` (15 lines, `measurePages` + `serveVercel`) |
| `scripts/build-map.ts`: decode-and-check loop, planar ring area | 11 | `roundingGuardWith`, `sphereArea(windForSphere())` |
| `src/map/MapPage.tsx`: paint observer, nearest-point pick, reserved label boxes, label chain | ≈60 | `afterFirstPaint`, `pickFirst`, `layoutLabels` and generators |

## Checks

`bun run typecheck`, `bun run check` (typecheck, content rules with every quote found in the texts, tests),
`bun run build:vercel`, `orbcraft-site check` (vercel-json, vercelignore, licensing: 0 issues) and `orbcraft-site
smoke` (10 routes × 2 viewports, 0 problems) exit 0, each run on its own.

### Fixed views, pixel by pixel

Twenty fixed views (ten map states — ages, focused entries, four projections — at desktop 1366 × 820 and phone
390 × 844 @2) read as raw canvas pixels. Two runs of the same 0.15.9 build differ by up to 8 scattered pixels
(antialiasing), the noise floor.

- **Upgrade only** (0.17.0, site code unchanged): every view within the noise (≤ 18 scattered pixels); every
  generated file byte-identical.
- **Site kit** (raw `.bin` with Brotli, served by vercel.json): within the noise.
- **Spherical areas**: two views differ (2,288 and 2,529 px): smaller, correct areas reserved fewer region-name boxes,
  so Fort Tuscelan and Conajohara took the place of the name Picts at the stygia focus. Superseded by the next step.
- **One label layout**: every view differs in its labels and nothing else (regions, rivers, points identical):
  names the old chain dropped are placed (Aquilonia beside a selected Tarantia, Koth and Khorshemish, Valley of the
  Valkia), graticule degrees appear along the lines through the middle of the view where the old edge-only labels put
  none (on the opening globe it put one); no label covers a place's dot; labels at the rim of the globe are refused.

## Measurements

Before is the 0.15.9 build (commit bd4d845, in a worktree), after is this one; both served by `serveVercel` from
their own vercel.json, measured alternately.

| What | Before | After |
|---|---:|---:|
| First screen (map page), Brotli, `scripts/size.ts` (budget 163,840 B) | 105,560 B | 110,532 B (+4,972: labels, camera controller, pickers) |
| `hyboria.bin` as sent | 239,446 B (gzip −9, stored) | 202,597 B (Brotli 11) |
| `lines.bin` as sent | 6,096 B | 5,565 B |
| Build output (`dist`) | 1,845,694 B, 169 files | 2,178,571 B, 171 files (the raw `.bin` beside its Brotli copy) |
| Phone `/`, median of 3, two alternating rounds: FCP / LCP | 1,280 / 1,660 · 1,272 / 1,608 ms | 1,232 / 1,584 · 1,248 / 1,556 ms |
| Phone `/`: blocking time | 521 · 531 ms | 427 · 335 ms |
| Phone `/`: bytes transferred | 365.1 KB | 333.5 KB |
| Phone `/`: `map-drawn` (the map's first frame) | no mark | 2,926 · 2,888 ms |
| Phone `/entries/aquilonia`: FCP / LCP | 856 / 1,464 · 908 / 1,520 ms | 880 / 1,476 · 824 / 1,432 ms |
| Drag frame at 4× CPU, median (4 runs alternating; 40 steps × 3) | 104.6, 108.7, 99.6, 113.8 ms | 115.9, 120.7, 117.0, 92.7 ms |
| Wheel frame at 4× CPU, median | 109.3, 110.5, 103.7, 112.8 ms | 118.8, 129.4, 138.7, 116.6 ms |

Phone numbers come from `./perf` `measurePages` (Lighthouse's mobile throttling applied in the browser). The
Lighthouse score of the old script is not comparable with them. A drag or wheel frame costs about the same as before
within the noise; the label layout adds a few per cent at most (the last two "after" runs cache label widths). A
CPU profile shows d3 projecting the painter's geometry as the cost (library-needs 7). Budgets stay as measured:
first screen 160 KB Brotli (110.5 KB used), phone LCP ≤ 2.5 s (1.6 s).
