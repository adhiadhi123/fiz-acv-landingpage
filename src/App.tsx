import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { initSmoothScroll, ScrollTrigger, scrollToId } from './hooks/motion'
import { installSectionTransitions } from './hooks/transitions'
import { hasWebGL, useIsMobile, useReducedMotion } from './hooks/useEnvironment'
import { startPreloading } from './lib/preload'
import { HERO_FLAVOUR, type FlavourId } from './data/flavours'
import { preloadLabels } from './lib/labels'
import { Nav } from './components/layout/Nav'
import { Footer } from './components/layout/Footer'
import { Hero } from './components/sections/Hero'
import { Evolution } from './components/sections/Evolution'
import { Benefits } from './components/sections/Benefits'
import { Ingredients } from './components/sections/Ingredients'
import { Moment } from './components/sections/Moment'
import { FlavourWorld } from './components/sections/FlavourWorld'
import { Collection } from './components/sections/Collection'
import { Faq } from './components/sections/Faq'

// hero assets get priority: start fetching before React even mounts the canvas (the hero's
// original composition: the Green Apple tube at 2k, its six supporting flavours at 1k)
preloadLabels([HERO_FLAVOUR])
preloadLabels(['strawberry', 'orange', 'blueberry', 'pineapple', 'grape', 'lemon-ginger'], true)

/** The hero entrance (products land by ~2.9 s, the copy by ~3 s) plus a margin: background asset preparation
 *  waits for it, so decoding and uploads never compete with the product choreography. */
const HERO_ENTRANCE_MS = 3600

/** Longest the hero copy waits for the 3D products before it plays on its own (the products then
 *  play their own entrance as soon as they are ready, never half-loaded). */
const HERO_START_TIMEOUT_MS = 2500

export default function App() {
  const reduced = useReducedMotion()
  // The hero entrance plays as soon as its 3D scene is drawn and compiled, so the products never
  // arrive half-textured or stutter in. Without WebGL (photo fallback) or under reduced motion
  // (no entrance choreography) there is nothing to wait for: start at once.
  const [heroStarted, setHeroStarted] = useState(() => reduced || !hasWebGL())
  const [flavour, setFlavour] = useState<FlavourId>(HERO_FLAVOUR)
  const mobile = useIsMobile()

  // P2/P3 asset preparation starts once the hero entrance has played (see src/lib/preload.ts)
  useEffect(() => {
    if (!heroStarted) return
    const id = window.setTimeout(() => startPreloading(mobile), reduced ? 0 : HERO_ENTRANCE_MS)
    return () => window.clearTimeout(id)
  }, [heroStarted, mobile, reduced])

  useLayoutEffect(() => {
    initSmoothScroll(reduced)
    const dispose = installSectionTransitions(reduced)
    ScrollTrigger.refresh()
    return dispose
  }, [reduced])

  // Fresh visits to a chapter URL still land there once layout has settled.
  useEffect(() => {
    let id: string
    try {
      id = decodeURIComponent(window.location.hash.slice(1))
    } catch {
      return
    }
    if (!id || !document.getElementById(id)) return

    let timer = 0
    const go = () => {
      timer = window.setTimeout(() => scrollToId(id, { immediate: true }), 200)
    }
    if (document.readyState === 'complete') go()
    else window.addEventListener('load', go, { once: true })
    return () => {
      window.removeEventListener('load', go)
      window.clearTimeout(timer)
    }
  }, [])

  // safety net: slow or failed textures must never leave the hero empty
  useEffect(() => {
    if (heroStarted) return
    const id = window.setTimeout(() => setHeroStarted(true), HERO_START_TIMEOUT_MS)
    return () => window.clearTimeout(id)
  }, [heroStarted])

  const exploreFlavour = (id: FlavourId) => {
    setFlavour(id)
    document.getElementById('story')?.focus({ preventScroll: true })
    scrollToId('story-fruit', { immediate: reduced, offset: reduced ? -88 : 0 })
    history.replaceState(null, '', '#story')
  }

  const onHeroReady = useCallback(() => setHeroStarted(true), [])

  return (
    <>
      <Nav />
      <main id="main" tabIndex={-1}>
        <Hero start={heroStarted} reduced={reduced} onReady={onHeroReady} />
        <Evolution reduced={reduced} />
        <Benefits reduced={reduced} />
        <Ingredients flavour={flavour} onFlavour={setFlavour} reduced={reduced} />
        <Moment reduced={reduced} />
        <FlavourWorld flavour={flavour} onFlavour={setFlavour} reduced={reduced} />
        <Collection onSelect={exploreFlavour} reduced={reduced} />
        <Faq />
      </main>
      <Footer />
    </>
  )
}
