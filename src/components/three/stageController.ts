import { gsap } from '../../hooks/motion'
import { FLAVOURS } from '../../data/flavours'

/**
 * Shared, mutable state of the flavour stage. GSAP tweens it and the render loop reads it every
 * frame, so selection, drag, scroll formation and inspection never re-render React per frame.
 */
export interface StageState {
  /** Continuous selected index (unbounded). Tube i sits at slot wrap(i - pos). */
  pos: number
  /** Live drag offset in slots, added on top of pos while a pointer drags the carousel. */
  drag: number
  /** Scroll-driven formation target, 0 = single product, 1 = full formation. */
  formation: number
  /** Ingredient inspection blend, 0 = carousel, 1 = single-product inspection. */
  insp: number
  /** Continuous ingredient facet (0 ACV, 1 Fruit Flavours, 2 Effervescent Formula). */
  facet: number
}

export const N = FLAVOURS.length

export const createStageState = (index: number, formed: boolean): StageState => ({
  pos: index,
  drag: 0,
  formation: formed ? 1 : 0,
  insp: 0,
  facet: 0,
})

/** Wrap a slot offset into [-N/2, N/2). */
export const wrapSlot = (x: number) => ((((x + N / 2) % N) + N) % N) - N / 2

/** Index of the flavour nearest to a continuous position. */
export const indexAt = (pos: number) => ((Math.round(pos) % N) + N) % N

/** Position value that reaches `index` from `pos` by the shortest way round the ring. */
export const shortestTarget = (pos: number, index: number) => pos + wrapSlot(index - pos)

let posTween: gsap.core.Tween | null = null
let posTarget = NaN

/**
 * Move the carousel to a flavour. Retargets smoothly when called mid-flight (rapid clicks):
 * an interrupted move continues from its current position and velocity instead of restarting.
 */
export function goTo(s: StageState, index: number, reduced: boolean) {
  const target = shortestTarget(s.pos, index)
  if (posTween?.isActive() && Math.abs(target - posTarget) < 1e-3) return
  const moving = !!posTween?.isActive()
  posTween?.kill()
  posTarget = target
  if (reduced) {
    s.pos = target
    return
  }
  const dist = Math.min(Math.abs(target - s.pos), 5)
  posTween = gsap.to(s, {
    pos: target,
    duration: 1.0 + dist * 0.08,
    ease: moving ? 'power2.out' : 'power3.inOut',
  })
}

export function stopCarousel() {
  posTween?.kill()
  posTween = null
  posTarget = NaN
}

/* -------------------------------------------------------------------------------------------
 * Formation geometry: slot s (continuous) -> pose on an elliptical path receding into depth.
 * ----------------------------------------------------------------------------------------- */

/** Fixed per-tube personality (roll / height / turn) so the formation never looks like a row. */
export const PERSONALITY = [
  { roll: -0.3, y: 0.18, ry: 0.15 },
  { roll: 0.24, y: -0.12, ry: -0.2 },
  { roll: -0.26, y: 0.3, ry: 0.1 },
  { roll: 0.3, y: -0.05, ry: -0.12 },
  { roll: -0.2, y: 0.22, ry: 0.22 },
  { roll: 0.26, y: 0.08, ry: -0.18 },
  { roll: -0.34, y: -0.1, ry: 0.12 },
  { roll: 0.2, y: 0.26, ry: -0.08 },
  { roll: -0.24, y: 0.02, ry: 0.2 },
  { roll: 0.28, y: 0.16, ry: -0.16 },
]

/** Selected product pose: centred, slightly tilted, front label towards the camera. */
export const HERO_POSE = { roll: 0.17, pitch: 0.05, ry: -0.12 }

export interface SlotPose {
  x: number
  y: number
  z: number
  scale: number
  /** 1 = fully lit (selected) ... ~0.3 = background */
  light: number
  /** 0..1 how "selected" the slot is (drives tilt/turn blending) */
  focus: number
}

/** Pose for a continuous slot. `spread` < 1 tightens the ring on narrow portrait screens. */
export function slotPose(s: number, spread: number): SlotPose {
  const a = Math.abs(s)
  const sign = Math.sign(s)
  let x = sign * (2.7 * a - 0.12 * a * a) * spread
  let z = -(0.55 * a + 0.32 * a * a)
  // beyond the last visible slot the path bends far out of frame, so the wrap-around is unseen
  if (a > 4.2) {
    const e = (a - 4.2) * (a - 4.2)
    x += sign * e * 16
    z -= e * 6
  }
  const focus = Math.exp(-a * a * 2.2)
  return {
    x,
    y: 0.12 * Math.min(a, 4),
    z,
    scale: 0.82 + 0.26 * Math.exp(-a * a * 1.5),
    light: 0.26 + 0.74 * focus,
    focus,
  }
}

/** Selected-product pose per ingredient facet during inspection (tube-local label areas). */
export const FACETS = [
  { ry: -0.06, y: -1.15, roll: -0.08, pitch: 0.12, ringY: 1.25 }, // Apple Cider Vinegar: upper label
  { ry: 0.62, y: 1.05, roll: 0.1, pitch: -0.04, ringY: -1.2 }, // Fruit Flavours: fruit artwork
  { ry: 2.55, y: 0.1, roll: -0.12, pitch: 0.05, ringY: 0.1 }, // Effervescent Formula: back panel
]
