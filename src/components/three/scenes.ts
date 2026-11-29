import { lazy } from 'react'

/**
 * The 3D scenes, loaded on demand. They render inside SceneCanvas's <Canvas> (under its
 * Suspense), so three.js and every scene stay out of the first-paint bundle.
 */
export const HeroScene = lazy(() => import('./HeroScene').then((m) => ({ default: m.HeroScene })))
export const EvolutionStage = lazy(() => import('./EvolutionStage').then((m) => ({ default: m.EvolutionStage })))
export const FlavourStage = lazy(() => import('./FlavourStage').then((m) => ({ default: m.FlavourStage })))
