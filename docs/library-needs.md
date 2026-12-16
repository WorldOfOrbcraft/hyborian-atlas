# What the atlas still needs from Orbcraft

Written as general capabilities, not patches for this site. Checked against 0.17.0 (2026-12-11); the inventory of
what the site adopted is in [orbcraft-0170.md](orbcraft-0170.md).

1. **Seed partitions with a distance of the caller's choosing.** `seedPartition` grows plain Voronoi cells. Drawn
   borders of a fictional world need more: weighted seeds (a large kingdom pushes its border out), a domain warp (so
   borders wander like hand-drawn ones), and barrier lines a cell may not reach across (mountain walls). This site
   still assigns the cells of a jittered grid to the nearest seed by its own warped, weighted, barrier-aware distance
   (`scripts/build-map.ts`) and hands the cells to `buildRegionTopology` + `dissolveTopologyLayer`. A `distance` hook
   (or `weight`, `warp`, `barriers` options) on `seedPartition`, evaluated on a grid or as a power diagram, would
   replace about 60 lines of it and give exact borders instead of grid-cell staircases before refinement.
2. **`LabelProjection` should accept a d3 `GeoProjection`.** The `./labels` docs say `project` may be a d3
   projection, but under `strictFunctionTypes` `GeoProjection.stream` is not assignable to `LabelProjection.stream`
   (`(sink: object) => {point}`), so every call needs `as unknown as LabelProjection`. Declare the member as a method
   (bivariant) or as `GeoProjection['stream']`.
3. **Graticule labels on a globe: keep off the limb.** `graticuleLabelRequests` with `meridianLatitude` /
   `parallelLongitude` still places meridians whose sampled position is hidden at the rim of an orthographic globe,
   where the lines crowd together. The site refuses them with a `cost` (distance from the centre over 0.88 of the
   scale). An option such as `limbMargin` (a fraction of the visible disc), or sampling only the visible part of each
   line, would make the default right on every azimuthal view.
4. **Region labels from the visible part of a region.** `regionLabelAnchors` is computed once per region (pole,
   centre, other parts); when a large region's anchors are all off screen (zoomed in on its corner) it gets no label
   though most of the canvas is inside it. A per-view generator (the pole of the region clipped to the viewport, cached
   per camera step) would name the region the reader is looking at.
5. **Relative times for spans.** `AgeInterval.relative` describes one anchored statement and its resolution is the
   whole interval. An age of this atlas is the span from one statement ("five hundred years after the Cataclysm") to
   the next; there is no way to say "older bound relative to A, younger bound relative to B", so the site keeps its
   own numeric axis (years after the Cataclysm, counted back from the stories' present). Relative bounds per side would
   let such sequences re-date themselves.
6. **A first-screen budget in the site kit.** `orbcraft-site` has no `size` command; the site keeps `scripts/size.ts`
   (the Brotli size of the entry, its static imports and the map page chunk). A command reading Vite's output (or
   manifest) with a budget from `site.config.mjs` would replace this script on every site.
7. **Painter frames on a Worker for large topologies.** At 4× CPU slowdown a drag frame of the age-of-Conan map costs
   about 105–120 ms on the main thread; a CPU profile of a drag puts d3's rotation, resampling and clipping of the
   region painter's geometry at the top (the label layout does not appear among the top functions). `./raster`
   (0.16.0) draws `drawRegions` layers in a Worker; a Worker path for `createRegionPainter` topologies with its detail
   levels, picking and selection outlines would move that off the main thread without giving up the shared arcs.

## After Orbcraft 0.20.0 (2026-12-12)

Covered and removed this round: the `LabelProjection` cast (d3 projections type-check since 0.19), item 6
(scripts/size.ts → `firstScreen` and `orbcraft-site size`; 112.1 of 160 KiB) and scripts/phone.ts
(→ `orbcraft-phone-perf --site`). Item 5 has `relativeOlder` / `relativeYounger` (0.19) but the site's numeric age
axis is not migrated. Still open:

- 7: `./raster/regions` (0.19) serves region layers from a Worker, but not a `createRegionPainter` topology with
  its detail levels and selection outlines.
- `firstScreen.include` names a chunk by its manifest key or name; without a manifest (`from: 'html'`) only a file
  pattern matches, which is easy to get wrong (`'MapPage'` silently matched nothing).

## After Orbcraft 0.23.0 (2026-12-15)

The map build's even-odd `inRing` is now `pointInRing` of `./geometry/planar` and its angle constants are `RAD`/`DEG`;
`bun run map` rewrites identical files. Kept: the build's own integer hash and value noise for the domain warp, since
`./terrain/value-noise` uses a different hash and would move every border (the committed map would change).

## After Orbcraft 0.24.0 (2026-12-15)

Closed: `firstScreen.include` without a manifest. Since 0.21 a chunk name matches `Name-HASH.js` in HTML mode and an
unmatched selector is an error; `orbcraft-site size` counts `MapPage-*.js` (first screen 126.6 of 160 KiB).

Adopted this round:

- The placement badges and the map legend are the library's (`PlacementBadge`, `PlacementLegend` of `./react/model`).
  The site's three bases map to the pack's (stated, inferred, schematic); their labels are the site's words through a
  registry's `relabel.placementBases` (0.24), the explanations are each placement's note. The `BASIS` table is gone.
- `src/map/geodata.ts` reads the map's binaries with `fetchBytes` of `./data/bytes` (same limits) in place of its own
  fetch and `readMaybeGzip`.
- The stereographic projection for the northern ice (lazy chunk).

Still open: 5 (the numeric age axis onto `relativeOlder` / `relativeYounger`) and 7 (a Worker path for
`createRegionPainter`). Left for later rounds, each needing its own check: solving the derived places with
`locateOnSphere` from cited distances and bearings, and `placeDescribed` for the assumed ones (both move places and
rewrite the map); the seed partition on `./content/seed-distance` (redraws every border: needs the owner's consent);
curved river labels; `EraList` on the ages page (the page's own list already carries the quote, the regions and the
map link per age); the label order (`ORDER` has the site's own `major` and `focus` categories, and the globe-rim cost
still needs a visual check against the library's limb handling).

## After Orbcraft 0.25.0 (2026-12-15)

- Budgets closed: `firstScreen.budget` (160 KiB) is gone; `orbcraft-site size` reports (first screen 127.3 KiB).
- The projection menu takes the library's choices (`./projections/catalog`); the site's `PROJECTIONS` names, its
  `LAZY` loaders and `registerProjection` bookkeeping are gone.
- 7 (a Worker path for `createRegionPainter`): 0.25 adds `RegionRasterLayer.outlines` to `serveRegionRaster`, which
  covers the outline of several selected regions. Not adopted: the map draws on the page with the painter's detail
  levels and selection; moving it into the Worker is a large change with its own measurements, left for a round of its
  own.
- Curved river names (`curvedLineLabelCandidates`, 0.25): not adopted. The rivers (Styx, Khorotas, ...) have no named
  entries in the pack yet; naming them needs entries with citations first (content work, not the library).
- Still open: 5 (the age axis onto `relativeOlder` / `relativeYounger`); `locateOnSphere`, `placeDescribed` and the
  seed partition (each moves places or borders, see 0.24); `EraList` on the ages page; the label order.

## After Orbcraft 0.26.0 (2026-12-15)

Adopted:

- One label set (`createMapLabels` of `./labels`): the region names (`addAreaLabels` with the layer's geometry, anchors
  kept by `areaLabelAnchors`), the place names (`labels.point` with the dot as a marker), the graticule's
  (`labels.graticule`) and the rivers' go into one `labels.layout`; the site's anchor cache, its candidate building and
  its request type are gone (`regionLabelAnchors`, `regionLabelCandidates`, `pointLabelCandidates`, `layoutLabels`).
  Kept on purpose: the order's own `major` and `focus` categories (large regions first, the selected place first), and the
  layout's `cost` that keeps graticule labels off the globe's rim: the library's default `limb` does not do it.
- Curved river names (`addCurvedLineLabels`, `drawCurvedLabel`): the twelve rivers of the map are named entries now
  (`content/places.json`, kind `river`, each with verbatim quotations from the texts that name it, checked by
  `bun run check`, and a bilingual entry). The pack carries each as its line (`PlaceRef.geometry`), drawn the way the
  map draws it; a river is named along its line where it fits and is not marked with a dot. The courses stay the site's
  (basis derived or the site's choice), so none is given as the text's.
- `EraList` (`./react/model`) is the ages page's index (an ordinal calendar of the seven ages on the pack's axis). The
  page's own list stays: `EraList` shows names only, and the list carries each age's quotation, regions and map link.

Not done:

- 5, the numeric age axis onto `relativeOlder` / `relativeYounger`: a relative statement needs an amount with
  `approx` and a tolerance, and the essay gives only "about" without one; a tolerance would be made up (data we would
  have to fabricate). The ages keep their axis and their `qualifier: 'approximate'`.
- `locateOnSphere` and `placeDescribed`: the distances in the texts are miles and days' rides on a world with no
  radius; converting them needs the Earth's radius (the frame's, illustrative) and a speed for a ride, which applies
  Earth's data to a fictional world and invents the speed.
- The seed partition on `./content/seed-distance`: it redraws every border of the seven ages; 0.23 and 0.24 kept the
  site's own because the committed borders would all change and need the owner's consent first.
- A Worker path for `createRegionPainter` (7): the plan lists it as not recommended; `serveRegionRaster` covers
  `drawRegions` layers, not the painter's detail levels and selection.

Open (library): nothing new.

## After Orbcraft 0.27.0

- The dark terrain preset carries the map palette overrides. Orthographic graticule labels use `disc: 0.88` and close views reserve more separation between labels.
- The library shell, link routing, projection selector and layer toggles replace site implementations. The age picker, palette and evidence panel remain site content.
- The earlier constraints on inferred durations and Earth-based placement still apply. Repartitioning would redraw the authored boundaries, and raster workers still lack the region painter's detail path. This migration adds no geographic claims.
