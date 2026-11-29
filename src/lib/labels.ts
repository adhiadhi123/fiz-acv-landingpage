import type { FlavourId } from '../data/flavours'

/**
 * Start loading + decoding tube label textures into the shared 3D loader cache (FizTube) without
 * putting the 3D code in the first-paint bundle: the FizTube chunk is fetched on demand.
 */
export function preloadLabels(ids: FlavourId[], res: boolean | 'tiny' = false) {
  void import('../components/three/FizTube').then((m) => m.preloadLabels(ids, res))
}
