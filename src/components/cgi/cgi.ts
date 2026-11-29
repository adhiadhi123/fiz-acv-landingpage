/**
 * Pre-rendered CGI (Blender Cycles) delivered as WebP image sequences and sprite sheets.
 * public/assets/cgi/manifest.json is written by production/scripts/encode_sequences.py and
 * lists which frames exist (renders are progressive: even frames first, odd frames later).
 */
const base = import.meta.env.BASE_URL

export type SequenceName = 'evolution' | 'moment'

export interface SequenceInfo {
  total: number
  frames: number[]
  width: number
  height: number
  mobileWidth: number
}

export interface CgiManifest {
  sequences: Partial<Record<SequenceName, SequenceInfo>>
  sprites?: { names: string[]; cell: number; cols: number; rows: number }
}

let manifestPromise: Promise<CgiManifest> | null = null

export function loadManifest(): Promise<CgiManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch(`${base}assets/cgi/manifest.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : { sequences: {} }))
      .catch(() => ({ sequences: {} }))
  }
  return manifestPromise
}

export const frameUrl = (name: SequenceName, frame: number, mobile: boolean) =>
  `${base}assets/cgi/${name}/${mobile ? 'm' : 'd'}/${String(frame).padStart(4, '0')}.webp`

export const spriteUrl = (name: string) => `${base}assets/cgi/sprites/${name}.webp`

/**
 * Progressive load order: every 16th frame first, then 8th, 4th, 2nd, then the rest, so a
 * coarse but complete scrub is possible within the first few requests.
 */
export function progressiveOrder(frames: number[]) {
  const seen = new Set<number>()
  const out: number[] = []
  for (const stride of [16, 8, 4, 2, 1]) {
    frames.forEach((f, i) => {
      if (i % stride === 0 && !seen.has(f)) {
        seen.add(f)
        out.push(f)
      }
    })
  }
  const last = frames[frames.length - 1]
  if (last !== undefined) {
    out.splice(out.indexOf(last), 1)
    out.splice(1, 0, last)
  }
  return out
}
