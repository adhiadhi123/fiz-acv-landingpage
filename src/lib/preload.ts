/**
 * Prioritised asset preparation (no loading screen).
 *
 *  P1 immediate   - index.html: fonts, hero label texture; App: hero labels (eager canvas)
 *  P2 background  - once the hero ENTRANCE HAS PLAYED (App: HERO_ENTRANCE_MS; decoding and
 *                   uploads must not compete with it) and the browser is idle: the coarse frames of
 *                   the next film (Evolution), the Benefits and Ingredients photographs,
 *                   and the studio packshots
 *  P3 upcoming    - next idle window: the Moment film's coarse frames, then finer frames
 *
 * Everything lands in the HTTP / texture caches the sections already use, so nothing is fetched
 * twice: FrameSequence requests the same URLs, the tubes share R3F's loader cache (FizTube).
 * Network-friendly: low fetch priority, a few requests at a time, skipped on Save-Data / 2G.
 */
import { FLAVOURS, assets, HERO_FLAVOUR } from '../data/flavours'
import { preloadLabels } from './labels'
import { frameUrl, loadManifest, progressiveOrder, type SequenceName } from '../components/cgi/cgi'
import { ingredientPlate } from '../components/sections/ingredientMedia'
import { campaignPlate } from '../components/sections/benefitMedia'
let started = false

type IdleDeadline = { timeRemaining: () => number }
const whenIdle = (fn: () => void, timeout = 2500) => {
  const ric = (window as unknown as { requestIdleCallback?: (cb: (d: IdleDeadline) => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ric) ric(() => fn(), { timeout })
  else window.setTimeout(fn, 400)
}

function constrained() {
  const c = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return !!c && (c.saveData === true || /(^|-)2g$/.test(c.effectiveType ?? ''))
}

/** Fetch image URLs into the HTTP cache, `parallel` at a time, low priority. */
function prefetch(urls: string[], parallel = 3) {
  return new Promise<void>((resolve) => {
    const queue = [...urls]
    let active = 0
    const next = () => {
      if (!queue.length && active === 0) return resolve()
      while (active < parallel && queue.length) {
        const u = queue.shift()!
        active++
        const img = new Image()
        ;(img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'low'
        img.decoding = 'async'
        img.onload = img.onerror = () => {
          active--
          next()
        }
        img.src = u
      }
    }
    next()
  })
}

async function frames(name: SequenceName, count: number, mobile: boolean) {
  const m = await loadManifest()
  const info = m.sequences[name]
  if (!info) return []
  return progressiveOrder(info.frames).slice(0, count).map((f) => frameUrl(name, f, mobile))
}

/** Call once, after the hero entrance has played. */
export function startPreloading(mobile: boolean) {
  if (started || constrained()) return
  started = true
  // P2 - next chapters, flavour-stage textures and the shared product photographs
  whenIdle(async () => {
    preloadLabels(FLAVOURS.map((f) => f.id), mobile)
    await prefetch([
      campaignPlate('ribbons', mobile),
      ...(await frames('evolution', 16, mobile)),
      campaignPlate('balance', mobile),
      campaignPlate('fruit', mobile),
      ingredientPlate('acv', mobile),
      ingredientPlate(HERO_FLAVOUR, mobile),
      ingredientPlate('formula', mobile),
      ingredientPlate('vinegar', mobile),
      ingredientPlate('tablet', mobile),
      ...FLAVOURS.map(({ id }) => assets(id).pack),
      ...FLAVOURS.filter(({ id }) => id !== HERO_FLAVOUR).map(({ id }) => ingredientPlate(id, mobile)),
    ])
    // P3 - later chapters
    whenIdle(async () => {
      await prefetch(await frames('moment', 16, mobile))
      // finer frames of every film, quietly
      whenIdle(async () => {
        await prefetch([
          ...(await frames('evolution', 48, mobile)).slice(16),
          ...(await frames('moment', 48, mobile)).slice(16),
        ], 2)
      }, 6000)
    }, 5000)
  }, 3000)
}
