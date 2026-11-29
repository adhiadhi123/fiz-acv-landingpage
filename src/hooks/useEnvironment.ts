import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react'
import { ScrollTrigger } from './motion'

function useMedia(query: string, initial = false) {
  const [match, setMatch] = useState(() =>
    typeof window === 'undefined' ? initial : window.matchMedia(query).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)')
export const useIsMobile = () => useMedia('(max-width: 820px)')
export const useIsCoarse = () => useMedia('(pointer: coarse)')

let webglCache: boolean | null = null
export function hasWebGL(): boolean {
  if (webglCache !== null) return webglCache
  try {
    const c = document.createElement('canvas')
    webglCache = !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    webglCache = false
  }
  return webglCache
}

/**
 * Scroll progress (0..1) of a tall "sticky stage" section, written into a ref so that render
 * loops (useFrame) can read it without React re-renders. Optional callback for UI state.
 */
export function useSectionProgress(
  ref: RefObject<HTMLElement | null>,
  onChange?: (p: number) => void,
  opts: { start?: string; end?: string } = {},
): MutableRefObject<number> {
  const progress = useRef(0)
  const cb = useRef(onChange)
  cb.current = onChange
  useEffect(() => {
    if (!ref.current) return
    const st = ScrollTrigger.create({
      trigger: ref.current,
      start: opts.start ?? 'top top',
      end: opts.end ?? 'bottom bottom',
      onUpdate: (self) => {
        progress.current = self.progress
        cb.current?.(self.progress)
      },
    })
    progress.current = st.progress
    return () => st.kill()
  }, [ref, opts.start, opts.end])
  return progress
}

/** Mount-on-approach + visibility flags for lazily created WebGL canvases. */
export function useNearViewport(ref: RefObject<HTMLElement | null>, margin = '120% 0px') {
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ioNear = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: margin })
    const ioVis = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '10% 0px' })
    ioNear.observe(el)
    ioVis.observe(el)
    return () => {
      ioNear.disconnect()
      ioVis.disconnect()
    }
  }, [ref, margin])
  return { near, visible }
}

/** Normalised pointer position (-1..1), smoothed, stored in a ref. */
export function usePointer() {
  const p = useRef({ x: 0, y: 0, tx: 0, ty: 0 })
  useEffect(() => {
    const on = (e: PointerEvent) => {
      p.current.tx = (e.clientX / window.innerWidth) * 2 - 1
      p.current.ty = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', on, { passive: true })
    return () => window.removeEventListener('pointermove', on)
  }, [])
  return p
}
