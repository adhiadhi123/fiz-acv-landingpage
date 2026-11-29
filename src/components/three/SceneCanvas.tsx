import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { hasWebGL, useIsMobile, useNearViewport } from '../../hooks/useEnvironment'

/**
 * The WebGL implementation (three.js + react-three-fiber) is a separate chunk: it is requested
 * as soon as this module loads (in parallel with first paint) but never blocks it.
 */
const loadGL = () => import('./SceneCanvasGL')
const SceneCanvasGL = lazy(loadGL)
if (hasWebGL()) void loadGL()

interface SceneCanvasProps {
  children: ReactNode
  className?: string
  fov?: number
  position?: [number, number, number]
  /** Rendered instead of the canvas when WebGL is unavailable */
  fallback?: ReactNode
  /** Mount immediately (hero) instead of on approach; it still pauses when off-screen */
  eager?: boolean
  label: string
  fog?: [string, number, number]
  /** How early the canvas is created before its section scrolls in (IntersectionObserver margin) */
  margin?: string
  /** Max device-pixel-ratio on desktop */
  maxDpr?: number
  /** Upload textures and compile shaders off the critical path before the first frame is drawn
   *  (prevents a main-thread stall when the canvas mounts mid-scroll) */
  warmup?: boolean
  /** Shown instantly under the canvas and faded out after the first real 3D frame (never a blank stage) */
  poster?: ReactNode
}

/**
 * Lazily mounted, visibility-paused R3F canvas.
 * - created when its section approaches the viewport, destroyed when far away
 * - drawn by the shared ticker only while visible
 * - adaptive device-pixel-ratio, Neutral tone mapping for accurate packaging colour
 */
export function SceneCanvas({
  children,
  className,
  fov = 30,
  position = [0, 0, 11],
  fallback,
  eager = false,
  label,
  fog,
  margin,
  maxDpr = 1.75,
  warmup = false,
  poster,
}: SceneCanvasProps) {
  const host = useRef<HTMLDivElement>(null)
  const { near, visible } = useNearViewport(host, margin)
  const mobile = useIsMobile()
  const webgl = hasWebGL()
  const mounted = webgl && (eager || near)
  const dpr: [number, number] = mobile ? [1, 1.5] : [1, maxDpr]
  const [ready, setReady] = useState(!warmup)
  const markReady = useRef(() => setReady(true)).current
  const [drawn, setDrawn] = useState(false)
  const markDrawn = useRef(() => setDrawn(true)).current
  useEffect(() => {
    if (warmup && !mounted) setReady(false) // a new GL context needs a new warm-up
    if (!mounted) setDrawn(false)
  }, [warmup, mounted])

  return (
    <div ref={host} className={className} role="img" aria-label={label}>
      {!webgl && fallback}
      {webgl && poster && <div className={`scene-poster ${drawn ? 'is-hidden' : ''}`}>{poster}</div>}
      {mounted && (
        <Suspense fallback={null}>
          <SceneCanvasGL
            fov={fov}
            position={position}
            dpr={dpr}
            fog={fog}
            active={visible && ready}
            warmup={warmup}
            onReady={markReady}
            onFirstFrame={poster ? markDrawn : undefined}
          >
            {children}
          </SceneCanvasGL>
        </Suspense>
      )}
    </div>
  )
}
