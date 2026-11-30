import { useEffect, useRef, type MutableRefObject } from 'react'
import { onTick, requestRefresh } from '../../hooks/motion'
import { useIsMobile, useNearViewport } from '../../hooks/useEnvironment'
import { frameUrl, loadManifest, progressiveOrder, type SequenceName } from './cgi'

interface FrameSequenceProps {
  name: SequenceName
  /** 0..1 position in the sequence, written by the section's ScrollTrigger (no React renders) */
  progress: MutableRefObject<number>
  className?: string
  /** Restrict frame loading and playback to this normalized range of the source. */
  frameRange?: [number, number]
  /** Focal point kept in view when cropping (0..1 of the frame) */
  focus?: [number, number]
  /** 1 = cover the viewport; lower values show more of the frame (letterboxed onto black) on portrait screens */
  portraitFit?: number
  /** Mobile limit on the drawn image width, as a multiple of the canvas width. */
  mobileFrameWidth?: number | ((progress: number) => number)
  /** Vertical placement of contained portrait frames, from top (0) to bottom (1). */
  portraitAlignY?: (progress: number) => number
  /** Lag in the displayed frame (0 = none). Smooths native touch scrolling. */
  smoothing?: number
  /** Landscape scale relative to "cover" (< 1 leaves black studio space around the subject;
   *  the frame edges are feathered into black) */
  zoom?: number
  /** Only blend frames this close in source time. Wider loading gaps use the nearest image. */
  maxBlendGap?: number
  label: string
}

const MAX_PARALLEL = 6

/**
 * Scroll-scrubbed CGI player: a 2D canvas that draws the frame matching `progress`, cross-fading
 * between the two nearest *loaded* frames so the scrub stays smooth while frames still stream in
 * and between the even/odd render passes. Draws on the shared GSAP ticker, only when the image
 * on screen would change, and only while the player is visible.
 */
export function FrameSequence({ name, progress, className, frameRange, focus = [0.5, 0.5], portraitFit = 0.62, mobileFrameWidth, portraitAlignY, smoothing = 0.22, zoom = 1, maxBlendGap = Infinity, label }: FrameSequenceProps) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [rangeStart, rangeEnd] = frameRange ?? [0, 1]
  const mobile = useIsMobile()
  const { near, visible } = useNearViewport(host, '160% 0px')
  const visibleRef = useRef(visible)
  visibleRef.current = visible
  // display options live in a ref: changing them never restarts loading
  const opts = useRef({ focus, portraitFit, mobileFrameWidth, portraitAlignY, smoothing, zoom, maxBlendGap })
  opts.current = { focus, portraitFit, mobileFrameWidth, portraitAlignY, smoothing, zoom, maxBlendGap }

  useEffect(() => {
    if (!near) return
    let cancelled = false
    const images = new Map<number, HTMLImageElement>()
    let loaded: number[] = [] // sorted list of decoded frame numbers
    let first = 0
    let last = 0
    let shown = -1
    let lastKey = ''
    let dirty = true

    const cv = canvas.current!
    const ctx = cv.getContext('2d', { alpha: false })!

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75)
      // layout size, not the transformed box (chapter transitions scale the stage)
      cv.width = Math.max(1, Math.round(cv.clientWidth * dpr))
      cv.height = Math.max(1, Math.round(cv.clientHeight * dpr))
      dirty = true
    }
    const ro = new ResizeObserver(resize)
    ro.observe(cv)
    resize()

    const insert = (f: number) => {
      let i = loaded.length
      while (i > 0 && loaded[i - 1] > f) i--
      loaded.splice(i, 0, f)
      dirty = true
    }

    loadManifest().then((m) => {
      const info = m.sequences[name]
      if (!info || cancelled) return
      first = Math.floor(rangeStart * (info.total - 1))
      last = Math.ceil(rangeEnd * (info.total - 1))
      const queue = progressiveOrder(info.frames.filter((f) => f >= first && f <= last))
      let active = 0
      const pump = () => {
        while (!cancelled && active < MAX_PARALLEL && queue.length) {
          const f = queue.shift()!
          const img = new Image()
          img.decoding = 'async'
          img.src = frameUrl(name, f, mobile)
          active++
          img
            .decode()
            .then(() => {
              if (cancelled) return
              images.set(f, img)
              insert(f)
              if (loaded.length === 1) requestRefresh()
            })
            .catch(() => {})
            .finally(() => {
              active--
              pump()
            })
        }
      }
      pump()
    })

    let rect = { x: 0, y: 0, w: 0, h: 0 }
    const draw = (f: number, alpha: number, alignY: number, widthLimit = Infinity) => {
      const img = images.get(f)!
      const W = cv.width
      const H = cv.height
      const iw = img.width
      const ih = img.height
      const cover = Math.max(W / iw, H / ih)
      const contain = Math.min(W / iw, H / ih)
      const portrait = H > W * 1.05
      const { focus, portraitFit, zoom } = opts.current
      const fit = portrait ? contain + (cover - contain) * portraitFit : cover * zoom
      const s = Math.min(fit, W * widthLimit / iw)
      const dw = iw * s
      const dh = ih * s
      // keep the focal point in view while cropping
      const x = dw > W ? Math.min(0, Math.max(W - dw, W / 2 - focus[0] * dw)) : (W - dw) / 2
      const y = dh > H ? Math.min(0, Math.max(H - dh, H / 2 - focus[1] * dh)) : (H - dh) * alignY
      ctx.globalAlpha = alpha
      ctx.drawImage(img, x, y, dw, dh)
      rect = { x, y, w: dw, h: dh }
    }

    /** Where the frame does not cover the canvas, dissolve its edges into the black studio. */
    const feather = (alignY: number) => {
      const { x, y, w, h } = rect
      const W = cv.width
      const H = cv.height
      ctx.globalAlpha = 1
      const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
        const g = ctx.createLinearGradient(x0, y0, x1, y1)
        g.addColorStop(0, 'rgba(0,0,0,1)')
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = g
        ctx.fillRect(rx, ry, rw, rh)
      }
      const fx = w * 0.14
      const fy = h * 0.16
      if (x > 0.5) {
        edge(x, 0, x + fx, 0, x, 0, fx, H)
        edge(x + w, 0, x + w - fx, 0, x + w - fx, 0, fx, H)
      }
      if (y > 0.5) edge(0, y, 0, y + fy, 0, y, W, fy)
      const bottom = y + h
      const bottomFeather = alignY === 0.5 ? (y > 0.5 ? fy : 0) : Math.min(fy, H - bottom)
      if (bottomFeather > 0.5) {
        edge(0, bottom, 0, bottom - bottomFeather, 0, bottom - bottomFeather, W, bottomFeather)
      }
    }

    const off = onTick(() => {
      if (!visibleRef.current || !loaded.length) return
      const p = Math.min(1, Math.max(0, progress.current))
      const target = first + p * (last - first)
      const alignY = cv.height > cv.width * 1.05 ? (opts.current.portraitAlignY?.(p) ?? 0.5) : 0.5
      const { smoothing } = opts.current
      shown = shown < 0 || smoothing <= 0 ? target : shown + (target - shown) * (1 - smoothing)
      if (Math.abs(shown - target) < 0.01) shown = target
      // nearest loaded frames around the displayed position
      let lo = loaded[0]
      let hi = loaded[loaded.length - 1]
      for (const f of loaded) {
        if (f <= shown) lo = f
        if (f >= shown) {
          hi = f
          break
        }
      }
      if (lo > shown) hi = lo
      if (hi - lo > opts.current.maxBlendGap) {
        lo = hi = shown - lo <= hi - shown ? lo : hi
      }
      const t = hi === lo ? 0 : (shown - lo) / (hi - lo)
      const width = mobile ? opts.current.mobileFrameWidth : undefined
      const widthLimit = typeof width === 'function' ? width((shown - first) / Math.max(1, last - first)) : width
      const key = `${lo}|${hi}|${t.toFixed(2)}|${alignY.toFixed(4)}|${widthLimit?.toFixed(3) ?? ''}`
      if (!dirty && key === lastKey) return
      lastKey = key
      dirty = false
      ctx.globalAlpha = 1
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, cv.width, cv.height)
      draw(lo, 1, alignY, widthLimit)
      if (t > 0.01 && hi !== lo) draw(hi, t, alignY, widthLimit)
      feather(alignY)
      ctx.globalAlpha = 1
    })

    return () => {
      cancelled = true
      off()
      ro.disconnect()
      images.clear()
    }
  }, [near, name, mobile, progress, rangeStart, rangeEnd])

  return (
    <div ref={host} className={className} role="img" aria-label={label}>
      <canvas ref={canvas} className="seq__canvas" />
    </div>
  )
}
