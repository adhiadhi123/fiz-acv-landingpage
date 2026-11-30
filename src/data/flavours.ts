/**
 * Centralised FIZ product data.
 *
 * Every flavour was matched to its studio photograph and multi-angle sheet by inspecting the
 * artwork itself (flavour name printed on the tube), not by filename number. The `source`
 * field records the original supplied file names for traceability.
 *
 * Copy (title / description / collection note) is verbatim from
 * FIZ_Final_Evolution_Landing_Page.pdf — sections 06 and 07.
 */
export type FlavourId =
  | 'apple'
  | 'green-apple'
  | 'lemon-ginger'
  | 'orange'
  | 'strawberry'
  | 'blueberry'
  | 'mixed-berry'
  | 'pineapple'
  | 'watermelon'
  | 'grape'

export interface Flavour {
  id: FlavourId
  name: string
  /** Section 06 personality line, e.g. "The Original" */
  title: string
  /** Section 06 description */
  description: string
  /** Section 07 collection descriptor, e.g. "Classic & Crisp" */
  note: string
  /** UI / environment accent */
  accent: string
  /** Drink tint used in the transformation scene */
  liquid: string
  source: { productImage: string; multiAngle: string }
}

export const FLAVOURS: Flavour[] = [
  {
    id: 'apple',
    name: 'Apple',
    title: 'The Original',
    description: 'A crisp, classic taste that takes you back to where it all began.',
    note: 'Classic & Crisp',
    accent: '#E32D38',
    liquid: '#f0b38a',
    source: { productImage: 'fiz-1.png', multiAngle: '360/fiz-1.png' },
  },
  {
    id: 'green-apple',
    name: 'Green Apple',
    title: 'The Fresh Escape',
    description: 'A bright, tangy twist inspired by fresh green orchards.',
    note: 'Fresh & Tangy',
    accent: '#B6F536',
    liquid: '#c8ef7a',
    source: { productImage: 'fiz-2.png', multiAngle: '360/fiz-7.png' },
  },
  {
    id: 'lemon-ginger',
    name: 'Lemon Ginger',
    title: 'The Zesty Awakening',
    description: 'A lively citrus experience with a warming ginger finish.',
    note: 'Zesty & Warming',
    accent: '#FFD335',
    liquid: '#f7df7a',
    source: { productImage: 'fiz-3.png', multiAngle: '360/fiz-2.png' },
  },
  {
    id: 'orange',
    name: 'Orange',
    title: 'The Golden Burst',
    description: 'A sunny splash of refreshing citrus flavour.',
    note: 'Bright & Citrus',
    accent: '#FF7918',
    liquid: '#ffb15c',
    source: { productImage: 'fiz-4.png', multiAngle: '360/fiz-5.png' },
  },
  {
    id: 'strawberry',
    name: 'Strawberry',
    title: 'The Sweet Side',
    description: 'A vibrant, playful berry-inspired experience.',
    note: 'Sweet & Vibrant',
    accent: '#FF4868',
    liquid: '#ff8a98',
    source: { productImage: 'fiz-8.png', multiAngle: '360/fiz-10.png' },
  },
  {
    id: 'blueberry',
    name: 'Blueberry',
    title: 'The Velvet Escape',
    description: 'A smooth, rounded berry flavour with a character of its own.',
    note: 'Smooth & Fruity',
    accent: '#6659E8',
    liquid: '#9d8cf0',
    source: { productImage: 'fiz-5.png', multiAngle: '360/fiz-6.png' },
  },
  {
    id: 'mixed-berry',
    name: 'Mixed Berry',
    title: 'The Wild Blend',
    description: 'A colourful fusion of bold and exciting berry flavours.',
    note: 'Bold & Playful',
    accent: '#D92183',
    liquid: '#e070ae',
    source: { productImage: 'fiz-6.png', multiAngle: '360/fiz-9.png' },
  },
  {
    id: 'pineapple',
    name: 'Pineapple',
    title: 'The Tropical Escape',
    description: 'A golden taste inspired by sun-filled tropical days.',
    note: 'Golden & Tropical',
    accent: '#FFBE24',
    liquid: '#ffd36e',
    source: { productImage: 'fiz-9.png', multiAngle: '360/fiz-4.png' },
  },
  {
    id: 'watermelon',
    name: 'Watermelon',
    title: 'The Summer Moment',
    description: 'A light, refreshing flavour reminiscent of endless summer.',
    note: 'Light & Refreshing',
    accent: '#FF5260',
    liquid: '#ff9aa2',
    source: { productImage: 'fiz-10.png', multiAngle: '360/fiz-8.png' },
  },
  {
    id: 'grape',
    name: 'Grape',
    title: 'The Purple Delight',
    description: 'A rich, fruity experience with a satisfyingly juicy character.',
    note: 'Rich & Juicy',
    accent: '#A44DCC',
    liquid: '#c08ae0',
    source: { productImage: 'fiz-7.png', multiAngle: '360/fiz-3.png' },
  },
]

export const HERO_FLAVOUR: FlavourId = 'green-apple'

export const flavourById = (id: FlavourId): Flavour => {
  const f = FLAVOURS.find((x) => x.id === id)
  if (!f) throw new Error(`Unknown flavour ${id}`)
  return f
}

export const PACKSHOT_SIZE = { width: 376, height: 952 } as const

const base = import.meta.env?.BASE_URL ?? '/'

/** Asset paths, derived from the flavour id (files produced by production/scripts). */
export const assets = (id: FlavourId) => ({
  /** Lossless cutout of the front and tablets from the supplied multi-angle sheet. */
  pack: `${base}assets/products/pack-${id}.webp`,
  photo: `${base}assets/products/${id}.webp`,
  photoSm: `${base}assets/products/${id}-sm.webp`,
  sheet: `${base}assets/storyboards/${id}-sheet.webp`,
  label: `${base}assets/textures/label-${id}.webp`,
  labelLow: `${base}assets/textures/label-${id}-1k.webp`,
  /** 512 px: products only ever seen out of focus (hero depth-of-field layers) */
  labelTiny: `${base}assets/textures/label-${id}-512.webp`,
  /** printed cap top (from the TOP VIEW of the supplied sheets) */
  cap: `${base}assets/textures/cap-${id}.webp`,
  /** transparent render of the 3D tube: instant stand-in while a 3D stage warms up */
  poster: `${base}assets/products/poster-${id}.webp`,
  bokeh: `${base}assets/fruits/${id}-bokeh.webp`,
})

export const SHARED_ASSETS = {
  tabletColor: `${base}assets/textures/tablet-color.webp`,
  tabletBump: `${base}assets/textures/tablet-bump.webp`,
  /** the Green Apple tablet of the Cycles films, as tileable textures (production/scripts/build_tablet_surface.py) */
  tabletGreenApple: `${base}assets/textures/tablet-green-apple.webp`,
  tabletGreenAppleHeight: `${base}assets/textures/tablet-green-apple-height.webp`,
  leaves: `${base}assets/environment/leaves-1.webp`,
  lightGreen: `${base}assets/environment/light-green-apple.webp`,
  lightApple: `${base}assets/environment/light-apple.webp`,
  lightOrange: `${base}assets/environment/light-orange.webp`,
}
