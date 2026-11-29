import type { FlavourId } from '../../data/flavours'

/**
 * Chapter 03 (Benefits) timing shared by the DOM copy (Benefits.tsx, first-paint bundle) and the
 * 3D stage (BenefitsStage.tsx, lazy WebGL chunk) - no three.js here. Fractions of the section's
 * scroll length.
 */
export const BENEFIT_WINDOWS = {
  open: 0.145, // the cap starts to lift
  rise: [0.15, 0.215] as const, // the tablet comes out of the tube
  fly: [0.215, 0.305] as const, // ... and forward into the macro close-up
  fizz: [0.4, 0.47] as const, // effervescence builds
  dissolve: [0.47, 0.645] as const, // the tablet shrinks, then clears
  tubeBack: [0.625, 0.69] as const, // the tube rises back into the shot (once the tablet has gone)
  pass: [0.69, 0.87] as const, // the label passes through the ten flavours
}

/** Where each benefit is on screen (rail state) and where the rail buttons land. */
export const BENEFIT_STEPS: [number, number][] = [
  [0.14, 0.385],
  [0.385, 0.625],
  [0.625, 0.88],
]
export const BENEFIT_LAND = [0.29, 0.52, 0.79]

/** the flavour pass: spectrum order from Green Apple round the wheel and back */
export const FLAVOUR_PASS: FlavourId[] = ['green-apple', 'lemon-ginger', 'pineapple', 'orange', 'apple', 'strawberry', 'watermelon', 'mixed-berry', 'grape', 'blueberry', 'green-apple']
