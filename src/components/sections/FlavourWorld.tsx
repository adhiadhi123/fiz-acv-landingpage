import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, ArrowLeft, Apple, Citrus, Sparkles } from 'lucide-react'
import { WORLD, STORY } from '../../data/content'
import { FLAVOURS, assets, flavourById, type FlavourId } from '../../data/flavours'
import { gsap, ScrollTrigger, scrollToId } from '../../hooks/motion'
import { useIsMobile, usePointer } from '../../hooks/useEnvironment'
import { SceneCanvas } from '../three/SceneCanvas'
import { FlavourStage } from '../three/scenes'
import { createStageState, goTo, indexAt, N, stopCarousel, type StageState } from '../three/stageController'
import { preloadLabels } from '../../lib/labels'
import { Headline, Eyebrow, Reveal } from '../animation/Reveal'
import { Button } from '../ui/Button'

interface Props {
  flavour: FlavourId
  onFlavour: (id: FlavourId) => void
  reduced: boolean
}

const FACET_ICONS = [Apple, Citrus, Sparkles]
/** Fraction of the scroll track over which the formation builds (the rest is a hold). */
const FORM_END = 0.8
const TAP_SLOP = 8

export function FlavourWorld({ flavour, onFlavour, reduced }: Props) {
  const root = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const sliderRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const productButton = useRef<HTMLButtonElement>(null)
  const mobile = useIsMobile()
  const pointer = usePointer()
  const f = flavourById(flavour)
  const index = FLAVOURS.findIndex((x) => x.id === flavour)
  const state = useRef<StageState>(createStageState(index, reduced))
  const [formed, setFormed] = useState(reduced)
  const [facet, setFacet] = useState(-1) // -1 = carousel, 0..2 = ingredient inspection
  const inspecting = facet >= 0
  const lastFacet = useRef(0)
  if (facet >= 0) lastFacet.current = facet
  const shownFacet = lastFacet.current

  // deferred loading: the full flavour set is fetched only when this section approaches
  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        preloadLabels(FLAVOURS.map((x) => x.id), mobile)
        io.disconnect()
      }
    }, { rootMargin: '150% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [mobile])

  // scroll-driven formation: one product -> camera pulls back -> the family forms around it
  useEffect(() => {
    const el = track.current
    if (!el) return
    if (reduced) {
      state.current.formation = 1
      setFormed(true)
      return
    }
    const update = (p: number) => {
      const v = Math.min(1, p / FORM_END)
      state.current.formation = v
      setFormed(v > 0.6)
    }
    const st = ScrollTrigger.create({
      trigger: el, start: 'top top', end: 'bottom bottom',
      onUpdate: (s) => update(s.progress),
      onRefresh: (s) => update(s.progress),
    })
    update(st.progress)
    return () => st.kill()
  }, [reduced])

  // the selected flavour (shared with the collection) drives the carousel
  useEffect(() => {
    goTo(state.current, index, reduced)
  }, [index, reduced])
  useEffect(() => () => stopCarousel(), [])

  // inspection: product forward + facet orientation, one coordinated pair of tweens
  useEffect(() => {
    const S = state.current
    const d = reduced ? 0 : 1
    const tweens = [gsap.to(S, { insp: inspecting ? 1 : 0, duration: 1.3 * d, ease: 'power3.inOut' })]
    if (inspecting) tweens.push(gsap.to(S, { facet, duration: 1.1 * d, ease: 'power3.inOut' }))
    return () => tweens.forEach((t) => t.kill())
  }, [facet, inspecting, reduced])

  // Escape leaves inspection and returns focus to the selected product.
  const wasInspecting = useRef(false)
  useEffect(() => {
    if (!inspecting) {
      if (wasInspecting.current) productButton.current?.focus({ preventScroll: true })
      wasInspecting.current = false
      return
    }
    wasInspecting.current = true
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setFacet(-1)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inspecting])

  const select = (i: number) => onFlavour(FLAVOURS[((i % N) + N) % N].id)
  const go = (dir: number) => select(index + dir)

  // ---- drag / swipe on the stage ---------------------------------------------------------
  const drag = useRef({ pointerId: null as number | null, moved: false, carouselDrag: false, x0: 0, y0: 0, lastX: 0, lastT: 0, vel: 0, per: 1 })
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    const D = drag.current
    if (!formed || inspecting || e.button !== 0 || !e.isPrimary || D.pointerId !== null) return
    const button = productButton.current
    const onProduct = button && e.target === button
    const target = onProduct ? button : e.currentTarget
    target.setPointerCapture(e.pointerId)
    D.pointerId = e.pointerId
    D.moved = false
    D.carouselDrag = !onProduct
    if (D.carouselDrag) stopCarousel()
    D.x0 = D.lastX = e.clientX
    D.y0 = e.clientY
    D.lastT = performance.now()
    D.vel = 0
    D.per = (stage.current?.clientWidth ?? window.innerWidth) * (mobile ? 0.42 : 0.16)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const D = drag.current
    if (D.pointerId !== e.pointerId) return
    const dx = e.clientX - D.x0
    D.moved ||= Math.hypot(dx, e.clientY - D.y0) > TAP_SLOP
    if (!D.carouselDrag) {
      if (!D.moved) return
      stopCarousel()
      D.carouselDrag = true
    }
    state.current.drag = -dx / D.per
    const now = performance.now()
    const dt = Math.max(1, now - D.lastT)
    D.vel = D.vel * 0.6 + (-(e.clientX - D.lastX) / D.per / (dt / 1000)) * 0.4
    D.lastX = e.clientX
    D.lastT = now
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const D = drag.current
    if (D.pointerId !== e.pointerId) return
    D.pointerId = null
    D.moved ||= e.type !== 'pointerup' || Math.hypot(e.clientX - D.x0, e.clientY - D.y0) > TAP_SLOP
    if (!D.carouselDrag) return
    const S = state.current
    S.pos += S.drag
    S.drag = 0
    const next = indexAt(S.pos + Math.max(-2, Math.min(2, D.vel * 0.18)))
    if (next !== index) select(next)
    else goTo(S, next, reduced)
  }

  // ---- slider: click or drag along the rail, arrow keys between flavours ----------------------
  const sliderPick = (clientX: number) => {
    const r = sliderRef.current?.getBoundingClientRect()
    if (!r) return
    const i = Math.round(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * (N - 1))
    if (i !== index) select(i)
  }
  const sliderDrag = useRef(false)
  const onSliderDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return // the radio buttons handle themselves
    sliderDrag.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    sliderPick(e.clientX)
  }
  const onSliderMove = (e: PointerEvent<HTMLDivElement>) => sliderDrag.current && sliderPick(e.clientX)
  const onSliderUp = () => { sliderDrag.current = false }
  const onSliderKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = e.key
    if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); go(1) }
    else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); go(-1) }
    else if (k === 'Home') { e.preventDefault(); select(0) }
    else if (k === 'End') { e.preventDefault(); select(N - 1) }
  }
  // keep focus on the checked radio while arrowing
  useEffect(() => {
    const el = sliderRef.current?.querySelector<HTMLButtonElement>(`[data-id="${flavour}"]`)
    if (el && sliderRef.current?.contains(document.activeElement)) el.focus({ preventScroll: true })
  }, [flavour])

  const onTabsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = e.key
    let next = facet
    if (k === 'ArrowDown' || k === 'ArrowRight') next = (facet + 1) % STORY.items.length
    else if (k === 'ArrowUp' || k === 'ArrowLeft') next = (facet + STORY.items.length - 1) % STORY.items.length
    else return
    e.preventDefault()
    setFacet(next)
    tabsRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus({ preventScroll: true })
  }

  const openInspect = () => {
    setFacet(0)
    window.setTimeout(() => tabsRef.current?.querySelector<HTMLButtonElement>('[role="tab"]')?.focus({ preventScroll: true }), 60)
  }

  const pct = `${(index / (N - 1)) * 100}%`
  const item = STORY.items[shownFacet]

  return (
    <section ref={root} id="flavours" className="world" aria-labelledby="flavours-title">
      <div className="container world__head">
        <div>
          <Reveal>
            <Eyebrow index={WORLD.eyebrow} kicker={WORLD.kicker} />
          </Reveal>
          <Headline lines={WORLD.headline} className="section-title" />
        </div>
        <Reveal className="world__intro">
          {WORLD.intro.map((p) => <p key={p}>{p}</p>)}
          <p className="emphasis">{WORLD.emphasis}</p>
          <div className="world__cta">
            <Button icon="down" onClick={() => scrollToId('flavour-stage')}>{WORLD.cta}</Button>
          </div>
        </Reveal>
      </div>

      <div ref={track} className={`world__track ${reduced ? 'is-static' : ''}`}>
        {/* "Find Your FIZ" lands here: the formation is complete at this scroll position */}
        <div id="flavour-stage" className="world__anchor" aria-hidden="true" />
        <div
          ref={stage}
          className={`world__stage ${formed ? 'is-formed' : ''} ${inspecting ? 'is-inspecting' : ''}`}
          style={{ ['--accent' as string]: f.accent, ['--accent-live' as string]: f.accent }}
          role="region"
          aria-roledescription="carousel"
          aria-label="FIZ flavours"
        >
          <div className="world__floor" aria-hidden="true" />
          <SceneCanvas
            className="world__canvas"
            position={[0, -0.21, 17.5]}
            fog={['#000000', 18, 36]}
            margin="220% 0px"
            warmup
            poster={<img className="world__poster" src={assets(flavour).poster} alt="" decoding="async" />}
            label={`FIZ ${f.name} tube on a lit pedestal, with the other nine flavours arranged around it`}
            fallback={<img className="stage__fallback world__fallback" src={assets(flavour).photo} alt={`FIZ ${f.name}`} />}
          >
            <FlavourStage
              state={state} pointer={pointer} stageEl={stage} productButton={productButton}
              selectedIndex={index} lowRes={mobile} reduced={reduced}
            />
          </SceneCanvas>

          <div
            className="world__drag"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onLostPointerCapture={onUp}
          >
            <button
              ref={productButton}
              type="button"
              className="world__product"
              aria-label={`Explore ingredients for ${f.name}`}
              aria-controls="world-inspection"
              hidden={!formed || inspecting}
              onClick={(e) => { if (e.detail === 0 || !drag.current.moved) openInspect() }}
            />
          </div>
          <div className="world__frame" aria-hidden="true"><i /><i /><i /><i /></div>

          {/* ---- carousel UI ---- */}
          <div className="world__ui" aria-hidden={inspecting}>
            <button type="button" className="world__arrow world__arrow--prev" onClick={() => go(-1)} aria-label="Previous flavour" tabIndex={inspecting ? -1 : 0}>
              <ChevronLeft size={22} strokeWidth={1.5} />
            </button>
            <button type="button" className="world__arrow world__arrow--next" onClick={() => go(1)} aria-label="Next flavour" tabIndex={inspecting ? -1 : 0}>
              <ChevronRight size={22} strokeWidth={1.5} />
            </button>

            <div className="world__label" aria-live="polite">
              <div key={flavour} className="world__label-in">
                <h3 className="world__name">{f.name}</h3>
                <p className="world__kind">Effervescent Tablets</p>
              </div>
            </div>

            <div className="world__bar">
              <span className="world__count">{String(index + 1).padStart(2, '0')} <i>/ {N}</i></span>
              <div
                ref={sliderRef}
                className="world__slider"
                role="radiogroup"
                aria-label="Choose a flavour"
                onKeyDown={onSliderKey}
                onPointerDown={onSliderDown}
                onPointerMove={onSliderMove}
                onPointerUp={onSliderUp}
                onPointerCancel={onSliderUp}
              >
                <div className="world__rail" aria-hidden="true"><i style={{ width: pct }} /></div>
                <span className="world__thumb" style={{ left: pct }} aria-hidden="true" />
                {FLAVOURS.map((x, i) => (
                  <button
                    key={x.id}
                    data-id={x.id}
                    type="button"
                    role="radio"
                    aria-checked={x.id === flavour}
                    aria-label={x.name}
                    title={x.name}
                    tabIndex={x.id === flavour && !inspecting ? 0 : -1}
                    className={`world__tick ${x.id === flavour ? 'is-active' : ''}`}
                    style={{ left: `${(i / (N - 1)) * 100}%`, ['--c' as string]: x.accent }}
                    onClick={() => select(i)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* ---- ingredient inspection ---- */}
          <div id="world-inspection" className="world__inspect" aria-hidden={!inspecting}>
            <button type="button" className="world__back" onClick={() => setFacet(-1)} tabIndex={inspecting ? 0 : -1}>
              <ArrowLeft size={15} strokeWidth={1.6} /> Back to flavours
            </button>
            <div className="world__facet" role="tabpanel" id="world-facet" aria-labelledby={`world-tab-${shownFacet}`}>
              <div key={shownFacet} className="world__facet-in">
                <span className="world__facet-tag"><i aria-hidden="true" />0{shownFacet + 1} — {item.name}</span>
                <h3 className="world__facet-title">{item.lead}</h3>
                <p>{item.text}</p>
                {shownFacet === 1 && <p className="world__facet-flavour"><strong>{f.name}.</strong> {f.description}</p>}
              </div>
            </div>
            <div ref={tabsRef} className="world__tabs" role="tablist" aria-orientation="vertical" aria-label="Ingredients" onKeyDown={onTabsKey}>
              {STORY.items.map((it, i) => {
                const Icon = FACET_ICONS[i]
                return (
                  <button
                    key={it.name}
                    id={`world-tab-${i}`}
                    type="button"
                    role="tab"
                    aria-selected={facet === i}
                    aria-controls="world-facet"
                    tabIndex={inspecting && facet === i ? 0 : -1}
                    className={facet === i ? 'is-active' : ''}
                    onClick={() => setFacet(i)}
                  >
                    <span className="world__tab-label">{it.name}</span>
                    <span className="world__tab-icon"><Icon size={18} strokeWidth={1.5} /></span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
