import type { FlavourId } from '../../data/flavours'

export type IngredientPhoto = 'acv' | 'vinegar' | 'formula' | 'tablet' | FlavourId

export function ingredientPlate(id: IngredientPhoto, mobile: boolean) {
  return `${import.meta.env.BASE_URL}assets/ingredients/photo-${id}-${mobile ? 'm' : 'd'}.webp`
}
