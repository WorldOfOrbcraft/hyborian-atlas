// Loads the map's binary assets (scripts/build-map.ts; Vite hashes them, the build precompresses them with Brotli):
//   hyboria.bin   the site's drawing of the world: one region layer per time slice in one arc topology, with levels
//                 of detail (illustrative)
//   lines.bin     rivers and mountain walls (illustrative)
import { decodeRecords, decodeRegionTopology, type DecodedRegions } from '@dajiaohuang/orbcraft/content'
import { fetchBytes } from '@dajiaohuang/orbcraft/data/bytes'
import type { LineString } from 'geojson'
import hyboriaUrl from '../generated/hyboria.bin?url'
import linesUrl from '../generated/lines.bin?url'
import slicesUrl from '../generated/slices.json?url'

// The bytes as built (fetchBytes: a stored gzip copy is decoded, a Brotli one the browser already decoded), under the
// same limits as before: 8 MiB as sent, 32 MiB decoded.
const bytes = (url: string) => fetchBytes(url, { maximumEncodedBytes: 8 << 20, maximumBytes: 32 << 20 })
const once = <T>(load: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= load()) }

export interface LineRecord { geometry: LineString; id: string; kind: 'river' | 'mountains' | 'road'; slices: string }
export interface SliceRegion { id: string; entity: string; kind: string; realm?: string; hue: number; label: [number, number]; area: number }
export interface SliceSummary { id: string; year: number; regions: SliceRegion[] }

export const loadWorld = once(async (): Promise<DecodedRegions> => decodeRegionTopology(await bytes(hyboriaUrl)))
export const loadLines = once(async () => decodeRecords<LineRecord>(await bytes(linesUrl)))
export const loadSlices = once(async (): Promise<SliceSummary[]> => {
  const r = await fetch(slicesUrl)
  if (!r.ok) throw Error(`slices: HTTP ${r.status}`)
  return r.json() as Promise<SliceSummary[]>
})
