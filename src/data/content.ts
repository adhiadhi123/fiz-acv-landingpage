/**
 * Approved website copy — verbatim from FIZ_Final_Evolution_Landing_Page.pdf (single source
 * of truth). Only structural labels that the brief itself specifies (e.g. the four stages of
 * the evolution) are added, and they are marked as such.
 *
 * 2026-11-28: the Origin chapter was removed on request and a Benefits chapter added after the
 * Evolution. The FAQ follows the collection. Origin's
 * approved copy remains in the PDF.
 */

export const BRAND = {
  name: 'FIZ',
  tagline: 'Timeless Roots. Modern Rituals.',
  header: 'The Evolution of an Everyday Ritual',
}

/**
 * Where "Shop Now" points. The PDF specifies the CTA but no store exists yet, so no purchase
 * flow is invented: while this is empty the CTA scrolls to the collection grid.
 */
export const SHOP_URL = ''

export const SECTIONS = [
  { id: 'beginning', index: '01', label: 'The Beginning', nav: 'Home' },
  { id: 'evolution', index: '02', label: 'A Generation of Change', nav: 'Evolution' },
  { id: 'benefits', index: '03', label: 'The FIZ Difference', nav: 'Benefits' },
  { id: 'story', index: '04', label: 'The Story Within', nav: 'Ingredients' },
  { id: 'moment', index: '05', label: 'The Moment of Transformation', nav: 'The Moment' },
  { id: 'flavours', index: '06', label: 'A World of Flavour', nav: 'Flavours' },
  { id: 'collection', index: '07', label: 'The FIZ Collection', nav: 'Collection' },
  { id: 'faq', index: '08', label: 'Frequently Asked Questions', nav: 'FAQ' },
] as const

export type SectionId = (typeof SECTIONS)[number]['id']

/** Hero (redesigned 2026-11-28): the brief reduces the first screen to these six lines. */
export const HERO = {
  eyebrow: 'The Next Generation of Apple Cider Vinegar',
  /** line 1 rises letter by letter; line 2 is the highlighted line in the angled mask */
  headline: ['A Timeless Tradition.', 'A Whole New Generation.'] as const,
  support: 'Apple cider vinegar, reimagined.',
  tagline: BRAND.tagline,
  cta: 'Discover the Evolution',
}

/**
 * The approved long-form introduction of section 01 (PDF), no longer shown in the hero. Kept
 * verbatim here - the single source of copy - so it can be placed elsewhere without retyping.
 */
export const HERO_INTRO = {
  intro: ['Some things are worth keeping.', 'Others are worth reinventing.'],
  body: 'Introducing FIZ — a refreshing new way to experience apple cider vinegar, transformed into fruit-flavoured effervescent tablets for a generation that lives differently.',
  emphasis: 'The familiar, made extraordinary.',
}

export const EVOLUTION = {
  eyebrow: '02 / A Generation of Change',
  kicker: 'Chapter One — The Evolution',
  headline: ['The World Changed.', 'Why Shouldn’t the Ritual?'],
  lines: ['Life became faster.', 'Routines became simpler.', 'Our expectations became different.'],
  problem:
    'Yet enjoying traditional apple cider vinegar still meant measuring, mixing and getting past its intense sourness.',
  question: 'That inspired a different kind of question.',
  bigQuestion: 'What if we could keep the inspiration, but completely transform the experience?',
  transformation:
    'From a traditional liquid to a dissolvable tablet. From a sharp, familiar taste to a world of exciting fruit flavours.',
  meets: 'A timeless ingredient meets a modern generation.',
  begins: "And that's where FIZ begins.",
  emphasis: 'Not a different tradition. A different way to experience it.',
  cta: 'Meet the New Generation',
  /** Structural scene labels from the creative brief (not PDF body copy). */
  stages: ['The Traditional Liquid', 'The Transformation', 'The Innovation', 'The New Generation'],
}

/** Development copy for the requested themes. Product outcomes require approved substantiation. */
export const BENEFITS = {
  headline: 'The FIZ Difference.',
  intro: HERO_INTRO.body,
  items: [
    {
      art: 'ribbons',
      label: 'Digestive Comfort',
      text: 'Flowing glass takes its cue from the feeling of lightness and ease.',
    },
    {
      art: 'balance',
      label: 'Weight Management',
      text: 'A study in balance, inspired by consistency in everyday routines.',
    },
    {
      art: 'fruit',
      label: 'Cravings & Appetite',
      text: 'Bright fruit and bold flavour bring a little variety to a familiar ritual.',
    },
  ],
} as const


export const STORY = {
  eyebrow: '04 / The Story Within',
  kicker: 'Chapter Three — What Makes Us FIZ',
  headline: ['Every Ingredient.', 'A Part of the Story.'],
  intro: [
    'Great experiences begin with thoughtful ingredients.',
    'Inside every FIZ tablet, a familiar ingredient meets a new flavour experience and an effervescent transformation.',
  ],
  items: [
    {
      name: 'Apple Cider Vinegar',
      lead: 'Where our story begins.',
      text: 'The timeless ingredient that inspired a completely new way to experience an everyday ritual.',
    },
    {
      name: 'Fruit Flavours',
      lead: 'Where nature inspires taste.',
      text: 'From crisp orchard apples to vibrant berries and tropical fruits, every flavour brings its own refreshing character.',
    },
    {
      name: 'Effervescent Formula',
      lead: 'Where the transformation happens.',
      text: 'A dissolvable formula that brings water to life through thousands of tiny bubbles.',
    },
  ],
  outro: 'Three elements. One thoughtful experience.',
  emphasis: 'Everything comes together in one little tablet.',
  cta: "Discover What's Inside",
}

export const MOMENT = {
  eyebrow: '05 / The Moment of Transformation',
  kicker: 'Chapter Four — From Ordinary to Extraordinary',
  headline: ['Meet the Moment of FIZ.'],
  intro: 'It begins with something small.',
  lines: ['A little tablet.', 'A glass of water.', 'A moment of anticipation.'],
  turn: 'And then, everything changes.',
  steps: [
    { name: 'The Awakening', text: 'The tablet meets water, and the transformation begins.' },
    { name: 'The Spark', text: 'Tiny bubbles rise. The tablet dissolves. A new experience unfolds.' },
    { name: 'The Reveal', text: 'What was once a simple glass of water becomes a refreshing, fruit-flavoured drink.' },
  ],
  outro: ['From stillness to sparkle.', 'From tradition to transformation.'],
  emphasis: 'Some moments are simply worth experiencing.',
  cta: 'Experience the Magic',
}

export const WORLD = {
  eyebrow: '06 / A World of Flavour',
  kicker: 'Chapter Five — One Idea, Ten Expressions',
  headline: ['Nature Has Many Flavours.', 'So Do We.'],
  intro: [
    'One familiar ingredient opened the door to an entire world of taste.',
    'Inspired by colourful orchards, vibrant berry gardens and tropical landscapes, FIZ brings you ten different ways to experience apple cider vinegar.',
  ],
  emphasis: 'Ten flavours. Ten personalities. One FIZ.',
  cta: 'Find Your Favourite',
}

export const COLLECTION = {
  eyebrow: '07 / The FIZ Collection',
  kicker: 'Chapter Six — Made for Your Everyday',
  headline: ['Meet the Family.', 'Find Your FIZ.'],
  intro: [
    'Every flavour tells a different story.',
    'Every tube holds a new experience.',
    'Discover our complete collection of Apple Cider Vinegar Effervescent Tablets, created around one simple idea — making a familiar ritual more enjoyable.',
  ],
  emphasis: 'Your routine. Your taste. Your choice.',
  cta: 'Shop Now',
  secondaryCta: 'Explore the Collection',
}
