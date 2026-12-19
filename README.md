# Hyborian Age Atlas · 海伯利亚时代图集

An unofficial, non-commercial bilingual (中文 / English) atlas of the Hyborian Age from Robert E. Howard's texts
that are in the US public domain: the first part of the essay "The Hyborian Age" (1936), the seventeen stories in
Weird Tales from 1932 to 1936, and three Kull stories (1929–1930). Not affiliated with or endorsed by any
publisher, rights holder, trademark owner or adaptation. See [docs/licensing.md](docs/licensing.md) for the
work-by-work check.

- **The map** is the site's own illustrative drawing, in seven ages from the Thurian age before the Cataclysm to
  the age of the stories. Coasts, borders and coordinates are inferred from directions, distances and neighbours
  in the texts (frame `hyboria`, illustrative, on a sphere of radius 6,371,008.8 m); nothing is traced from a
  published map. Each region and place says whether its position is *stated*, *derived* or *the site's choice*,
  with the passages it rests on.
- **Entries** (61 regions and peoples, 55 places, 21 texts, 7 ages) are written in the site's own words; every
  fact carries its text and a short quotation, checked word for word by script.
- Statements keep their nature in the Orbcraft content pack: *editorial* (what a text says) and *illustrative*
  (the site's map and placements).

## Working on it

```sh
bun install
bun run texts       # fetch the public-domain texts into data/texts (git-ignored; Python 3)
bun run map         # scripts/map/world.ts → src/generated/hyboria.bin, slices.json, lines.bin
bun run content     # content pack, index, entry files and search index
bun run dev
bun run check       # typecheck, content rules (quotes matched against data/texts when present), tests
bun run build:vercel  # vite build, then orbcraft-site precompress (Brotli 11, .bin map data included)
bun run site        # orbcraft-site check: vercel.json, .vercelignore, docs/licensing.md
bun run size        # first-screen JS, Brotli (reported only, no budget)
bun run smoke       # orbcraft-site smoke: the routes of site.config.mjs in headless Chrome, served by vercel.json
bun run phone       # page loads on a simulated phone (./perf measurePages), one browser at a time
bun run vercel      # regenerate vercel.json from site.config.mjs
```

`scripts/authoring/*.py` write `content/entities.json`, `places.json` and `periods.json`; they read the
quotation extracts in `content/extract` and check every quote against the texts.

Built on `@dajiaohuang/orbcraft` (upstream GitHub release tarball; version in `package.json` and `bun.lock`); what the site uses of it is in
[docs/orbcraft-0170.md](docs/orbcraft-0170.md), what it still needs in [docs/library-needs.md](docs/library-needs.md).
