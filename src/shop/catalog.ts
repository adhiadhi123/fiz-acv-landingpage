import { assets, FLAVOURS, type FlavourId } from '../data/flavours.ts'

export const UNIT_PRICE = 299
export const PRODUCT_TYPE = 'Apple Cider Vinegar Effervescent Tablets'
export const COLLECTION_PATH = '/#collection-grid'
export const CHECKOUT_PATH = '/checkout'

export const findFlavour = (id: string | null) => FLAVOURS.find((flavour) => flavour.id === id)
export const productPath = (id: FlavourId) => `/product/${id}`
export const productImage = (id: FlavourId) => assets(id).pack

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export const price = (amount: number) => rupees.format(amount)

// Keep quantities and monetary totals representable as integers in the absence of stock data.
export const MAX_QUANTITY = Math.floor(Number.MAX_SAFE_INTEGER / (UNIT_PRICE * FLAVOURS.length))
export const isQuantity = (quantity: unknown): quantity is number =>
  typeof quantity === 'number' && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= MAX_QUANTITY

export interface OrderLine {
  id: FlavourId
  quantity: number
}

export const subtotal = (lines: readonly OrderLine[]) =>
  lines.reduce((total, line) => total + line.quantity * UNIT_PRICE, 0)

export function buyNowPath({ id, quantity }: OrderLine) {
  return `${CHECKOUT_PATH}?${new URLSearchParams({ flavour: id, quantity: String(quantity) })}`
}

export function readBuyNow(search: string): OrderLine | null {
  const params = new URLSearchParams(search)
  const flavour = findFlavour(params.get('flavour'))
  const quantity = Number(params.get('quantity'))
  return flavour && isQuantity(quantity) ? { id: flavour.id, quantity } : null
}

export const INGREDIENTS_OVERVIEW = 'FIZ combines apple cider vinegar, fruit flavours and a dissolvable effervescent formula. See your pack for the full ingredient list.'
export const PREPARATION = 'Add the tablet to water and let it dissolve. Follow the directions on your pack.'
export const STORAGE = 'Follow the storage instructions on your pack.'
