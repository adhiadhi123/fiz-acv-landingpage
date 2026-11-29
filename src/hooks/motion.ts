import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger, useGSAP)
// mobile browser chrome showing/hiding must not re-layout every pinned stage mid-scroll
ScrollTrigger.config({ ignoreMobileResize: true })

/** Signature easing curves used across the site (keeps motion language consistent). */
export const EASE = {
  out: 'expo.out',
  inOut: 'power3.inOut',
  settle: 'back.out(1.15)',
  soft: 'power2.out',
}

/*
 * ONE coordinated animation system
 * --------------------------------
 * GSAP's ticker is the only requestAnimationFrame loop on the page. Every frame it:
 *   1. advances Lenis (smooth wheel scrolling)            -> initSmoothScroll
 *   2. Lenis' scroll event updates ScrollTrigger          -> lenis.on('scroll', ScrollTrigger.update)
 *   3. advances the visible R3F canvases                  -> SceneCanvas (frameloop "never" + advance)
 *   4. draws the CGI frame sequences                      -> FrameSequence
 * Touch devices keep native scrolling (syncTouch off). Under prefers-reduced-motion Lenis is not
 * created at all: the page scrolls natively and ScrollTrigger listens to native scroll events.
 */
let lenis: Lenis | null = null
let started = false

export function initSmoothScroll(reduced: boolean) {
  if (started) return lenis
  started = true
  // Lenis reads the native position when it is constructed. Clear ScrollTrigger's
  // recorded position before the first layout refresh can restore it.
  if (!window.location.hash) {
    ScrollTrigger.clearScrollMemory('manual')
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }
  installRefreshHooks()
  installAnchorHandling()
  if (reduced) return null
  lenis = new Lenis({
    lerp: 0.1, // responsive: settles in ~350 ms, no long glide
    wheelMultiplier: 1,
    smoothWheel: true,
    syncTouch: false, // phones and tablets keep their native momentum scrolling
    autoRaf: false, // driven by gsap.ticker below - never a second rAF loop
  })
  lenis.on('scroll', ScrollTrigger.update)
  // prioritised: Lenis moves the page first, so everything drawn later in the same tick
  // (ScrollTrigger, canvases, frame players) uses this frame's scroll position
  gsap.ticker.add((time) => lenis?.raf(time * 1000), false, true)
  gsap.ticker.lagSmoothing(0)
  return lenis
}

export function getLenis() {
  return lenis
}

/** Current native scroll position. Lenis writes it every frame, and it is the value that
 *  getBoundingClientRect() is relative to, so absolute positions are always rect.top + scrollY(). */
export function scrollY() {
  return window.scrollY
}

function scrollDuration(target: number) {
  const d = Math.abs(target - scrollY())
  return Math.min(2.4, Math.max(0.9, 0.8 + d / 5000))
}

/** Smooth-scroll to an element id (falls back to native when Lenis is disabled). */
export function scrollToId(id: string, opts: { offset?: number; duration?: number; immediate?: boolean } = {}) {
  const el = document.getElementById(id)
  if (!el) return
  // The hero itself is translated during the Evolution cover transition.
  const top = (id === 'beginning' ? 0 : el.getBoundingClientRect().top + scrollY()) + (opts.offset ?? 0)
  scrollToY(top, opts.duration ?? scrollDuration(top), opts.immediate)
}

export function scrollToY(y: number, duration?: number, immediate = false) {
  if (lenis) {
    lenis.scrollTo(y, { duration: duration ?? scrollDuration(y), immediate, force: true })
  } else {
    window.scrollTo({ top: y, behavior: immediate || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
}

/* ScrollTrigger measures layout; fonts and images can change it after first paint. */
let refreshTimer = 0
export function requestRefresh(delay = 150) {
  window.clearTimeout(refreshTimer)
  refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), delay)
}

function installRefreshHooks() {
  document.fonts?.ready.then(() => requestRefresh(0))
  if (document.readyState === 'complete') requestRefresh()
  else window.addEventListener('load', () => requestRefresh(), { once: true })
}

/* In-page anchors (#id) anywhere on the page go through the same smooth scroll. */
function installAnchorHandling() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null
    if (!a) return
    const id = decodeURIComponent(a.getAttribute('href')!.slice(1))
    if (!id || !document.getElementById(id)) return
    e.preventDefault()
    scrollToId(id)
    history.replaceState(null, '', `#${id}`)
  })
}

/** Register a per-frame callback on the shared ticker; returns the unsubscribe function. */
export function onTick(fn: () => void) {
  gsap.ticker.add(fn)
  return () => gsap.ticker.remove(fn)
}

export { gsap, ScrollTrigger, useGSAP }

// dev-only handle for QA scripts (inspecting trigger positions); stripped from production builds
if (import.meta.env.DEV) Object.assign(window, { __ST: ScrollTrigger })
