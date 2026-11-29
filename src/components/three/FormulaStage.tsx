import { useMemo, useRef, type MutableRefObject, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FizTube } from './FizTube'
import { Studio } from './Studio'
import { TUBE } from './tubeGeometry'

/**
 * Scroll position of the chapter as one continuous number:
 *   0 = opening close-up, 1 = Apple Cider Vinegar, 2 = Fruit Flavours, 3 = Effervescent Formula,
 *   4 = closing view. Fractions are the camera moves between them.
 */
export interface FormulaState {
  s: number
}

/** A framing of the product: which height of the label the camera studies, and how. */
interface Pose {
  /** height on the tube (tube units, label spans -2.2 .. 1.82) the camera is aimed at */
  y: number
  /** camera distance from the label surface */
  d: number
  /** spin: which part of the wrap faces the camera */
  ry: number
  /** tilt of the whole pack in the picture plane (negative = cap toward the upper right) */
  rz: number
  /** lean toward the camera */
  rx: number
  /** where the studied point sits on screen (normalised device coords, -1..1) */
  sx: number
  sy: number
}

const TALL: Pose[] = [
  { y: 1.0, d: 6.6, ry: -0.5, rz: -0.3, rx: 0.08, sx: 0.12, sy: 0.04 }, // opening: cap + upper label, three-quarter turn
  { y: 1.4, d: 4.2, ry: 0.0, rz: -0.36, rx: 0.0, sx: 0.06, sy: 0.0 }, // "Apple Cider Vinegar Tablets"
  { y: -1.56, d: 4.7, ry: 0.5, rz: -0.28, rx: -0.04, sx: 0.06, sy: 0.06 }, // the fruit artwork
  { y: -0.91, d: 4.3, ry: -0.19, rz: -0.38, rx: 0.0, sx: 0.17, sy: 0.02 }, // "Effervescent Tablets"
  { y: 0.05, d: 10.8, ry: -0.3, rz: -0.2, rx: 0.06, sx: 0.22, sy: 0.0 }, // the whole pack
]
// phones: mirrored tilt (cap toward the upper left) so the capsule window owns the upper right
const PORTRAIT: Pose[] = [
  { y: 0.9, d: 9.4, ry: -0.5, rz: 0.26, rx: 0.08, sx: -0.16, sy: 0.46 },
  { y: 1.4, d: 7.2, ry: 0.0, rz: 0.3, rx: 0.0, sx: -0.2, sy: 0.42 },
  { y: -1.5, d: 7.8, ry: 0.5, rz: 0.24, rx: -0.04, sx: -0.2, sy: 0.44 },
  { y: -0.91, d: 7.0, ry: -0.19, rz: 0.32, rx: 0.0, sx: -0.2, sy: 0.42 },
  { y: 0.05, d: 17, ry: -0.3, rz: 0.16, rx: 0.06, sx: 0.0, sy: 0.4 },
]

/**
 * The printed areas each ingredient points to, read from the label wrap
 * (u -> angle phi = (u - 0.5) * 2pi from the front, v -> height): centre, height, half-angle.
 */
const AREAS = [
  { phi: 0.0, y: 1.4, h: 0.58, half: 0.62 }, // APPLE CIDER VINEGAR TABLETS (u .42-.58, v .05-.16)
  { phi: -0.5, y: -1.56, h: 1.1, half: 0.78 }, // fruit artwork (u .30-.54, v .70-.98)
  { phi: 0.19, y: -0.914, h: 0.27, half: 0.56 }, // EFFERVESCENT TABLETS (u .46-.61, v .66-.70)
]

const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Chapter 04 stage - "Inside the Formula".
 * One Green Apple pack, large and tilted across the frame like a product macro. The camera
 * travels along it to the printed area that tells each ingredient's part (and spins the pack
 * so that area faces the lens), a narrow white spotlight follows the studied point, and a
 * bracket frame (DOM, written here so it is never a frame behind the picture) marks it exactly.
 * Everything is a function of one damped number, so scrolling back plays the same path in
 * reverse and stopping the scroll holds the shot.
 */
export function FormulaStage({
  state,
  frame,
  portrait,
  reduced,
}: {
  state: MutableRefObject<FormulaState>
  frame: RefObject<HTMLDivElement | null>
  portrait: boolean
  reduced: boolean
}) {
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const spot = useRef<THREE.SpotLight>(null)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const target = useMemo(() => new THREE.Object3D(), [])
  const s = useRef(state.current.s)
  const v = useMemo(() => new THREE.Vector3(), [])
  const pts = useMemo(() => [0, 1, 2, 3].map(() => new THREE.Vector3()), [])
  const poses = portrait ? PORTRAIT : TALL

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30) // a dropped frame never becomes a jump
    s.current = damp(s.current, state.current.s, 4.2, dt)
    const S = Math.min(4, Math.max(0, s.current))
    const i = Math.min(3, Math.floor(S))
    const f = S - i
    const A = poses[i]
    const B = poses[i + 1]
    // between two framings the camera eases back a touch, then settles in (a short dolly)
    const breathe = reduced ? 0 : Math.sin(Math.PI * f) * (portrait ? 1.6 : 1.1)
    const P = {
      y: mix(A.y, B.y, f),
      d: mix(A.d, B.d, f) + breathe,
      ry: mix(A.ry, B.ry, f),
      rz: mix(A.rz, B.rz, f),
      rx: mix(A.rx, B.rx, f),
      sx: mix(A.sx, B.sx, f),
      sy: mix(A.sy, B.sy, f),
    }
    const o = outer.current
    const n = inner.current
    if (!o || !n) return
    o.rotation.set(P.rx, 0, P.rz)
    n.rotation.set(0, P.ry, 0)
    o.updateMatrixWorld(true)

    // the studied point: on the front of the cylinder at height y
    v.set(0, P.y, TUBE.radius)
    o.localToWorld(v)
    // camera straight on, offset so the point lands at (sx, sy) on screen
    const halfH = P.d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const halfW = halfH * (size.width / Math.max(1, size.height))
    camera.position.set(v.x - P.sx * halfW, v.y - P.sy * halfH, v.z + P.d)
    camera.lookAt(v.x - P.sx * halfW, v.y - P.sy * halfH, v.z)
    camera.updateMatrixWorld()

    // narrow white spotlight from above-left of the lens onto the studied point
    target.position.copy(v)
    target.updateMatrixWorld()
    const hold = 1 - Math.min(1, Math.abs(S - Math.round(S)) * 3)
    if (spot.current) {
      spot.current.position.set(camera.position.x - 2.6, camera.position.y + 3.2, camera.position.z - P.d * 0.25)
      spot.current.intensity = mix(14, 34, hold)
    }

    // bracket frame around the printed area of the active ingredient
    const el = frame.current
    if (!el) return
    const k = Math.round(S)
    const vis = k >= 1 && k <= 3 ? Math.max(0, 1 - Math.abs(S - k) * 6) : 0
    el.style.opacity = vis.toFixed(3)
    if (vis <= 0) return
    const a = AREAS[k - 1]
    const r = TUBE.radius + 0.004
    pts[0].set(Math.sin(a.phi - a.half) * r, a.y, Math.cos(a.phi - a.half) * r)
    pts[1].set(Math.sin(a.phi + a.half) * r, a.y, Math.cos(a.phi + a.half) * r)
    pts[2].set(Math.sin(a.phi) * r, a.y + a.h / 2, Math.cos(a.phi) * r)
    pts[3].set(Math.sin(a.phi) * r, a.y - a.h / 2, Math.cos(a.phi) * r)
    const W = size.width
    const H = size.height
    for (const p of pts) {
      n.localToWorld(p)
      p.project(camera)
      p.set((p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, 0)
    }
    const cx = (pts[2].x + pts[3].x) / 2
    const cy = (pts[2].y + pts[3].y) / 2
    const h = Math.hypot(pts[2].x - pts[3].x, pts[2].y - pts[3].y)
    const w = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
    const ang = Math.atan2(pts[2].x - pts[3].x, pts[3].y - pts[2].y)
    el.style.width = `${w.toFixed(1)}px`
    el.style.height = `${h.toFixed(1)}px`
    el.style.transform = `translate3d(${(cx - w / 2).toFixed(1)}px, ${(cy - h / 2).toFixed(1)}px, 0) rotate(${ang.toFixed(4)}rad)`
  })

  return (
    <>
      <Studio accent="#B6F536" intensity={0.78} />
      <primitive object={target} />
      <spotLight ref={spot} target={target} angle={0.2} penumbra={1} decay={2} intensity={0} color="#ffffff" />
      <group ref={outer}>
        <group ref={inner}>
          <FizTube flavour="green-apple" />
        </group>
      </group>
    </>
  )
}
