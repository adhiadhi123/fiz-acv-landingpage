import { Suspense, useEffect, useRef, type ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gsap, onTick } from '../../hooks/motion'

/**
 * The WebGL half of SceneCanvas (three.js + react-three-fiber). Loaded lazily, so none of the
 * 3D code is part of the first-paint bundle; SceneCanvas shows the poster / fallback meanwhile.
 */

/**
 * Renders the R3F scene from the shared GSAP ticker (the page's single animation loop) instead
 * of R3F's own requestAnimationFrame loop, and only while the canvas is on screen.
 */
function TickerDriver({ active, onFirstFrame }: { active: boolean; onFirstFrame?: () => void }) {
  const advance = useThree((s) => s.advance)
  const first = useRef(true)
  useEffect(() => {
    if (!active) return
    if (first.current && onFirstFrame) {
      first.current = false
      // two frames in: the scene (and its environment map) has been drawn at least once
      let n = 0
      const off = onTick(() => {
        if (++n === 2) {
          onFirstFrame()
          off()
        }
      })
    }
    // R3F's frameloop="never" uses this timestamp AS clock.elapsedTime, so it must be in seconds
    // (milliseconds made every time-based motion run ~1000x too fast and defeated all damping)
    return onTick(() => advance(performance.now() / 1000))
  }, [active, advance, onFirstFrame])
  return null
}

/** requestIdleCallback with a timeout (falls back to a short timer) */
const whenIdle = (fn: () => void) => {
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ric) ric(fn, { timeout: 600 })
  else window.setTimeout(fn, 50)
}

/**
 * Warm-up: once every texture has loaded (Suspense resolved), upload them to the GPU one per
 * tick, then compile all programs with renderer.compileAsync (parallel shader compilation where
 * the browser supports it), then draw one frame off screen in idle time. Only then does the
 * canvas start drawing on screen.
 */
function Warmup({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    let cancelled = false
    const textures = new Set<THREE.Texture>()
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material
      if (!m) return
      for (const mat of Array.isArray(m) ? m : [m]) {
        for (const v of Object.values(mat)) if (v && (v as THREE.Texture).isTexture) textures.add(v as THREE.Texture)
        const u = (mat as THREE.ShaderMaterial).uniforms
        if (u) for (const k in u) if (u[k].value?.isTexture) textures.add(u[k].value)
      }
    })
    const list = [...textures]
    const step = () => {
      if (cancelled) return
      const t = list.shift()
      if (t) {
        gl.initTexture(t)
        gsap.delayedCall(0, step) // next tick: one upload per frame
        return
      }
      // compile() only visits visible objects: scenes that reveal objects later (the flavour
      // stage starts with its tubes hidden) would otherwise compile those programs synchronously
      // on the frame they appear. Show everything for the (parallel, off-thread) compile.
      const shown: THREE.Object3D[] = []
      scene.traverse((o) => {
        if (!o.visible) {
          o.visible = true
          shown.push(o)
        }
      })
      gl.compileAsync(scene, camera)
        .catch(() => {})
        .then(() => {
          shown.forEach((o) => (o.visible = false))
          if (cancelled) return
          // one real frame off screen, in idle time: environment capture + prefiltering and any
          // remaining first-draw work happen now, not on the frame the stage comes into view
          whenIdle(() => {
            if (cancelled) return
            advance(performance.now() / 1000)
            onReady()
          })
        })
    }
    step()
    return () => {
      cancelled = true
    }
  }, [gl, scene, camera, advance, onReady])
  return null
}

export interface SceneCanvasGLProps {
  children: ReactNode
  fov: number
  position: [number, number, number]
  dpr: [number, number]
  fog?: [string, number, number]
  active: boolean
  warmup: boolean
  onReady: () => void
  onFirstFrame?: () => void
}

export default function SceneCanvasGL({ children, fov, position, dpr, fog, active, warmup, onReady, onFirstFrame }: SceneCanvasGLProps) {
  return (
    <Canvas
      dpr={dpr}
      frameloop="never"
      // measure layout size (offsetWidth/Height), not the transformed bounding box: the
      // chapter transitions scale whole stages, and a transform-based size would reallocate
      // the drawing buffer (with a GPU sync) on every frame of every transition
      resize={{ offsetSize: true, scroll: false }}
      camera={{ fov, position, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        // shader error checks read back compile logs, which blocks the main thread until the
        // GPU finishes compiling (~0.4 s per first frame here); keep them for development only
        gl.debug.checkShaderErrors = import.meta.env.DEV
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 1.05
        gl.setClearColor(0x000000, 0)
      }}
      style={{ pointerEvents: 'none' }}
    >
      <TickerDriver active={active} onFirstFrame={onFirstFrame} />
      {fog && <fog attach="fog" args={fog} />}
      <Suspense fallback={null}>
        {children}
        {warmup && <Warmup onReady={onReady} />}
      </Suspense>
    </Canvas>
  )
}
