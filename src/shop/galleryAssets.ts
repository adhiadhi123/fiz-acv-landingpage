import type { FlavourId } from '../data/flavours.ts'

export const GALLERY_SHOTS = [
  {
    file: '01-hero', label: 'The next generation of ACV fizz',
    description: 'The next generation of ACV fizz. Original FIZ tube in a clear handled trophy with flavour-inspired fruit.',
  },
  {
    file: '02-lifestyle', label: 'Make it FIZ',
    description: 'When you need a refreshing break, make it FIZ. Overhead scene with the FIZ tube, fruit, food and sparkling water.',
  },
  {
    file: '03-highlights', label: 'Product highlights',
    description: 'Apple cider vinegar tablets, effervescent tablet format, fruit-flavoured experience and a modern daily ritual.',
  },
  {
    file: '04-ingredients', label: 'Ingredients and flavour',
    description: 'Apple cider vinegar in a tablet that dissolves in water. The fruit illustrates flavour inspiration.',
  },
  {
    file: '05-how-to-use', label: 'Drop. Fizz. Sip.',
    description: 'Drop. Fizz. Sip. Add the tablet to water and let it dissolve. Follow the directions on your pack.',
  },
  {
    file: '06-features', label: 'Formula and experience',
    description: 'The FIZ formula is an apple cider vinegar effervescent tablet that dissolves in water. The FIZ experience is a fruit-flavoured fizz.',
  },
  {
    file: '07-experience', label: 'Real routines. Refreshing moments.',
    description: 'Real routines. Refreshing moments. Two lifestyle photographs show pouring water and lifting a glass for a sip.',
  },
] as const

type GalleryFile = typeof GALLERY_SHOTS[number]['file']
const base = import.meta.env?.BASE_URL ?? '/'

export function galleryImage(id: FlavourId, file: GalleryFile = GALLERY_SHOTS[0].file, thumbnail = false) {
  return `${base}products/${id}/gallery/${thumbnail ? 'thumbs/' : ''}${file}.webp`
}
