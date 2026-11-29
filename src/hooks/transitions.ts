import { gsap, ScrollTrigger } from './motion'

/**
 * Section-to-section transitions: the next chapter covers the previous one.
 *
 * Over the last viewport of a chapter (its bottom edge travelling from the bottom of the screen
 * to the top) the outgoing layer is held in place - translated down by exactly the distance
 * scrolled - and treated (scaled, dimmed, tilted...), while the next chapter, painted above it,
 * rises over it with its own entrance. Everything is scrubbed on the shared Lenis/ScrollTrigger
 * loop: it reverses with the scroll, holds when the scroll stops, and layout is untouched, so
 * anchors, deep links and every chapter's own timeline keep their positions.
 *
 * Pairs (each distinct):
 *   Hero -> Evolution           overlapping reveal: the film stage opens from an inset card
 *   Evolution -> Benefits       depth: Evolution tilts back and recedes under a shadowed edge
 *   Benefits -> Ingredients     diagonal curtain; Benefits pushes on into the dark
 *   Ingredients -> Moment       mask: the Moment rises through a widening circular aperture
 *   Moment -> Flavours          pull-back: the Moment shrinks into a card as Flavours arrives
 *   Flavours -> Collection      stacked: the collection slides over as the next card in a stack
 */
export function installSectionTransitions(reduced: boolean): () => void {
  if (reduced) return () => {}
  const $ = (s: string) => document.querySelector<HTMLElement>(s)
  const vh = () => window.innerHeight
  const timelines: gsap.core.Timeline[] = []

  /**
   * One scrubbed window: the previous chapter's bottom edge from screen bottom to screen top.
   * `stage`: a sticky full-screen stage to hold still for the window. It is switched to
   * position: fixed (inline) while the window is active (the switch happens exactly where the sticky stage
   * already sits at top 0, so nothing moves). Fixed positioning is composited, so the held stage
   * stays perfectly still under native touch scrolling too; past the window it returns to its
   * section, now above the screen, so its canvas stops drawing.
   */
  const window_ = (section: HTMLElement, stage?: HTMLElement, radius = 0) => {
    const tl = gsap.timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: {
        trigger: section,
        start: 'bottom bottom',
        end: 'bottom top',
        scrub: true,
        invalidateOnRefresh: true,
        onToggle: stage ? (self) => setHeld(stage, self.isActive, radius) : undefined,
      },
    })
    timelines.push(tl)
    return tl
  }
  /**
   * Inline (not a class): React re-renders the stages' className and would drop a class.
   * `radius`: rounded corners for the held stage. Applied as a constant for the whole window,
   * never animated - an animated radius (like an animated shadow) repaints the full-screen
   * layer every frame; a constant one is rasterised once and the window stays compositor-only.
   */
  const held = new Set<HTMLElement>()
  const setHeld = (el: HTMLElement, on: boolean, radius = 0) => {
    el.style.position = on ? 'fixed' : ''
    el.style.top = on ? '0px' : ''
    el.style.left = on ? '0px' : ''
    el.style.right = on ? '0px' : ''
    el.style.borderRadius = on && radius ? `${radius}px` : ''
    if (on) held.add(el)
    else held.delete(el)
  }
  /** a soft dark edge above an incoming chapter (a gradient whose opacity is animated) */
  const shades: HTMLElement[] = []
  const shade = (section: HTMLElement) => {
    const el = document.createElement('div')
    el.className = 'xf-shade'
    el.setAttribute('aria-hidden', 'true')
    section.appendChild(el)
    shades.push(el)
    return el
  }
  /** a non-sticky layer (the hero, the collection) is held / slowed by translating it */
  const hold = (tl: gsap.core.Timeline, layer: HTMLElement, parallax = 1) =>
    tl.fromTo(layer, { y: 0 }, { y: () => vh() * parallax }, 0)

  const ctx = gsap.context(() => {
    // Hero -> Evolution
    const hero = $('#beginning')
    const evo = $('#evolution')
    const evoStage = $('#evolution > .cine__stage')
    if (hero && evoStage) {
      const tl = window_(hero)
      hold(tl, hero)
      tl.fromTo(hero, { scale: 1, opacity: 1 }, { scale: 0.92, opacity: 0.25, ease: 'power1.in' }, 0)
      tl.fromTo(evoStage, { clipPath: 'inset(0% 5% 0% 5% round 36px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'power2.out' }, 0)
    }

    // Evolution -> Benefits
    const benefits = $('#benefits')
    const benefitsStage = $('#benefits > .cine__stage')
    if (evo && evoStage && benefits) {
      const tl = window_(evo, evoStage)
      tl.fromTo(
        evoStage,
        { scale: 1, rotationX: 0, opacity: 1, transformPerspective: 1600, transformOrigin: '50% 100%' },
        { scale: 0.84, rotationX: 9, opacity: 0.3, ease: 'power1.in' },
        0,
      )
      tl.fromTo(shade(benefits), { opacity: 1 }, { opacity: 0, ease: 'power1.in' }, 0)
    }

    // Benefits -> Ingredients
    const storyStage = $('#story .inside__stage')
    if (benefits && benefitsStage && storyStage) {
      const tl = window_(benefits, benefitsStage)
      tl.fromTo(benefitsStage, { opacity: 1 }, { opacity: 0.15, ease: 'power1.in' }, 0)
      tl.fromTo(storyStage, { clipPath: 'polygon(0% 18%, 100% 0%, 100% 100%, 0% 100%)' }, { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', ease: 'power2.out' }, 0)
    }

    // Ingredients -> Moment
    const story = $('#story')
    const momentStage = $('#moment > .cine__stage')
    if (story && storyStage && momentStage) {
      const tl = window_(story)
      tl.fromTo(storyStage, { opacity: 1 }, { opacity: 0.65, ease: 'power1.in' }, 0)
      tl.fromTo(momentStage, { clipPath: 'circle(0% at 50% 0%)' }, { clipPath: 'circle(160% at 50% 0%)', ease: 'power1.in' }, 0)
    }

    // Moment -> Flavours
    const moment = $('#moment')
    if (moment && momentStage) {
      const tl = window_(moment, momentStage, 40)
      tl.fromTo(momentStage, { scale: 1, opacity: 1, transformOrigin: '50% 22%' }, { scale: 0.68, opacity: 0.55, ease: 'power2.out' }, 0)
    }

    // Flavours -> Collection
    const world = $('#flavours')
    const worldStage = $('#flavours .world__stage')
    const collection = $('#collection')
    if (world && worldStage && collection) {
      const tl = window_(world, worldStage, 28)
      tl.fromTo(worldStage, { scale: 1, opacity: 1, transformOrigin: '50% 0%' }, { scale: 0.92, opacity: 0.4, ease: 'power1.in' }, 0)
      // the collection arrives as the next card in a stack: rounded top edge (constant, see
      // .collection in sections-v2.css) over a soft shadow
      tl.fromTo(shade(collection), { opacity: 1 }, { opacity: 0, ease: 'power2.in' }, 0)
    }

  })

  // transforms on a section that is also a trigger (the hero, the collection) must not distort
  // measurement: every window rewinds to its untouched start before ScrollTrigger measures
  const rewind = () => timelines.forEach((t) => t.progress(0))
  ScrollTrigger.addEventListener('refreshInit', rewind)
  return () => {
    ScrollTrigger.removeEventListener('refreshInit', rewind)
    ctx.revert()
    held.forEach((el) => setHeld(el, false))
    shades.forEach((el) => el.remove())
  }
}
