// The site kit's configuration (@dajiaohuang/orbcraft/site, orbcraft-site): vercel.json is generated from it
// (orbcraft-site vercel), the build's /assets are Brotli-compressed with exactly the extensions the generated rules
// serve, .bin map data included (orbcraft-site precompress), and orbcraft-site check / serve / smoke read it.
// firstScreen is the first screen orbcraft-site size reports: index.html's scripts and stylesheets plus the map page's
// chunk (the home page is the map) with their static imports, as sent (Brotli). No budget since the orbcraft 0.25 round.
import { defineSite } from '@dajiaohuang/orbcraft/site'

const map = { mark: 'map-drawn', canvas: true }
export default defineSite({
  vercel: { buildCommand: 'bun run build:vercel' },
  firstScreen: { from: 'html', include: ['MapPage'] },
  routes: ['/', '/entries/aquilonia', '/works/beyond-the-black-river', '/ages', '/search', '/about'],
  smoke: {
    waitUntil: 'networkidle',
    screenshots: '.local/shots',
    routes: [
      { path: '/?lang=en', name: 'map-now', text: 'Hyborian Age Atlas', ...map },
      { path: '/?age=thurian&lang=zh', name: 'map-thurian', text: '图里安', ...map },
      { path: '/?age=ac1500&lang=en', name: 'map-ac1500', text: 'Hyborian', ...map },
      { path: '/?focus=tuscelan-road&lang=en', name: 'map-conajohara', text: 'Tuscelan', ...map },
      { path: '/?focus=tarantia&lang=en', name: 'map-tarantia', text: 'Tarantia', ...map },
      { path: '/entries/aquilonia?lang=en', name: 'entry-aquilonia', text: 'Placement and evidence' },
      { path: '/entries/xuchotl?lang=zh', name: 'entry-xuchotl', text: '原文要点' },
      { path: '/works/beyond-the-black-river?lang=en', name: 'work-black-river', text: 'Beyond the Black River' },
      { path: '/ages?lang=zh', name: 'ages', text: '七个时代' },
      { path: '/search?q=Stygia&lang=en', name: 'search', text: 'Stygia' },
      { path: '/about?lang=en', name: 'about', text: 'Phantagraph' },
    ],
  },
})
