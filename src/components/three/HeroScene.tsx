import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gsap, EASE } from '../../hooks/motion'
import { FizTube } from './FizTube'
import { Studio } from './Studio'
import { Effervescence } from './Effervescence'
import type { FlavourId } from '../../data/flavours'

/**
 * Hero - the original composition and animation (restored on request, 2026-11-28; recovered from
 * the project history: the hero as it stood before the round-5 redesign):
 *   - the Green Apple tube at the centre, six flavours framing it at real depths
 *   - it rises from below the frame while turning a full rotation (2.5 s, expo.out, from 0.05 s)
 *     and settles its tilt (1.6 s from 1.35 s, no overshoot)
 *   - the supporting flavours burst out from behind it, spinning, into their places (1.8 s,
 *     expo.out, from 0.55 s, 0.07 s apart)
 *   - from 2.3 s a single slow, shallow idle float; pointer parallax and a subtle camera orbit,
 *     heavily damped; scroll drifts the products apart and dollies the camera
 * Each product's entrance is one progress value written by one GSAP timeline; the transforms are
 * written once per frame here, nowhere else.
 */

type Pose = { p: [number, number, number]; r: [number, number, number]; s: number }
type ProductFrame = { top: number; bottom: number }
interface TubeSpec {
  flavour: FlavourId
  lowRes: boolean
  to: Pose
  from: Pose
  depth: number
  amp: number
  phase: number
}

const CAM_Z = 11
const HALF_H = CAM_Z * Math.tan(THREE.MathUtils.degToRad(15))

/**
 * The Green Apple tube centred, supporting flavours framing it at real depths. Supporting
 * positions are fractions (fx, fy) of the visible frame *at their own depth*, so the framing
 * holds at every aspect ratio.
 */
function layout(aspect: number, height: number, mobile: boolean, frame?: ProductFrame): TubeSpec[] {
  const at = (fx: number, fy: number, z: number): [number, number, number] => {
    const k = (CAM_Z - z) / CAM_Z
    return [fx * HALF_H * aspect * k, fy * HALF_H * k, z]
  }
  // every supporting tube bursts out from behind the hero product
  const burst = (to: Pose, spinY: number, spinZ: number): Pose => ({
    p: [to.p[0] * 0.08, 0.5, -7],
    r: [to.r[0] + Math.PI * 0.6, to.r[1] + spinY, to.r[2] + spinZ],
    s: 0.22,
  })
  const support = (flavour: FlavourId, fx: number, fy: number, z: number, s: number, ry: number, rz: number, phase: number, spinY: number, spinZ: number, scale = 1): TubeSpec => {
    const to: Pose = { p: at(fx, fy, z), r: [0.08, ry, rz], s: s * scale }
    const from = burst(to, spinY, spinZ)
    from.s *= scale
    return { flavour, lowRes: true, depth: Math.max(0.25, 1 + z / 12), amp: 0.08 + phase * 0.01, phase, to, from }
  }
  const TAU = Math.PI * 2

  if (aspect < 0.9) {
    // Fit the three tubes between the navigation and the copy on short phones.
    const projectedHeight = height * 0.623
    const scale = mobile ? Math.min(0.775, frame ? (frame.bottom - frame.top) / projectedHeight : 0.775) : 1
    const spread = mobile ? Math.min(0.65, 0.9 - 0.145 * (scale / 0.775) / aspect) : 0
    const halfTube = projectedHeight * scale / 2
    const center = height / 2 * (1 - 0.75 / HALF_H)
    const y = frame ? HALF_H * (1 - 2 * THREE.MathUtils.clamp(center, frame.top + halfTube, frame.bottom - halfTube) / height) : 0.75
    const supportY = (fy: number) => frame ? Math.min(fy, 1 - 2 * frame.top / height - 0.38 * scale) : fy
    return [
      { flavour: 'green-apple', lowRes: false, depth: 1, amp: 0.06, phase: 0,
        to: { p: [0, y, 0], r: [0.04, -0.22, -0.12], s: 0.78 * scale },
        from: { p: [0, -5.5, -3], r: [0.2, -0.22 - TAU, 0.2], s: 0.5 * scale } },
      support('strawberry', mobile ? -spread : -0.82, supportY(0.42), -3.5, 0.6, 0.5, 0.3, 1.3, -TAU * 0.75, 1.4, scale),
      support('orange', mobile ? spread : 0.84, supportY(0.5), -5, 0.6, -0.45, -0.32, 2.2, TAU * 0.75, -1.4, scale),
    ]
  }
  return [
    { flavour: 'green-apple', lowRes: false, depth: 1, amp: 0.07, phase: 0,
      to: { p: [0, 0.42, 0], r: [0.05, -0.22, -0.13], s: 0.86 },
      from: { p: [0, -6.5, -3], r: [0.25, -0.22 - TAU, 0.25], s: 0.62 } },
    support('strawberry', -0.64, 0.2, -2.4, 0.78, 0.55, 0.42, 1.1, -TAU * 0.8, 1.6),
    support('blueberry', 0.82, 0.24, -1.2, 0.8, -0.35, -0.36, 3.3, TAU * 0.7, -1.3),
    support('orange', 0.5, 0.56, -5.5, 0.74, -0.45, -0.62, 2.4, TAU * 0.9, -1.8),
    support('pineapple', -0.93, 0.02, -6.5, 0.72, -0.5, -0.3, 0.7, -TAU * 0.6, 1.2),
    support('grape', -0.3, 0.6, -10, 0.64, 0.25, 0.85, 1.9, TAU * 0.7, 2),
    support('lemon-ginger', 0.3, -0.06, -11, 0.64, 0.7, -0.7, 2.9, -TAU * 0.7, -2),
  ]
}

const lerp = THREE.MathUtils.lerp

interface HeroSceneProps {
  start: boolean
  reduced: boolean
  scrollRef: { current: number }
  pointerRef: { current: { x: number; y: number; tx: number; ty: number } }
  onReady: () => void
}

/**
 * Warm-up before the entrance (no visual effect): upload every texture (one per frame), compile
 * every program with every product shown (they stay hidden until the entrance starts, so
 * otherwise their shaders would compile on its first frames), then draw everything once and
 * clear it in the same task - drivers (ANGLE / D3D11) finish a program's pipeline on its first
 * real draw, which would otherwise land mid-entrance as a dropped frame. Nothing is presented.
 */
async function warm(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const nextFrame = () => new Promise<void>((r) => gsap.delayedCall(0, r))
  const textures = new Set<THREE.Texture>()
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material
    if (!m) return
    for (const mat of Array.isArray(m) ? m : [m]) {
      for (const v of Object.values(mat)) if (v && (v as THREE.Texture).isTexture) textures.add(v as THREE.Texture)
    }
  })
  for (const t of textures) {
    gl.initTexture(t)
    await nextFrame()
  }
  const shown: THREE.Object3D[] = []
  scene.traverse((o) => {
    if (!o.visible) {
      o.visible = true
      shown.push(o)
    }
  })
  await gl.compileAsync(scene, camera).catch(() => {})
  gl.setRenderTarget(null)
  gl.render(scene, camera)
  gl.clear(true, true, false)
  shown.forEach((o) => (o.visible = false))
  await nextFrame()
}

export function HeroScene({ start, reduced, scrollRef, pointerRef, onReady }: HeroSceneProps) {
  const { size, camera, gl, scene } = useThree()
  const aspect = size.width / size.height
  const portrait = aspect < 0.9
  const mobile = portrait && size.width <= 820
  const [frame, setFrame] = useState<ProductFrame>()

  // Layout offsets stay stable while the existing copy and chapter transitions animate.
  useLayoutEffect(() => {
    if (!mobile) return
    const hero = gl.domElement.closest('.hero')
    const heading = hero?.querySelector<HTMLElement>('.hero__heading')
    const actions = hero?.querySelector('.hero__actions')
    const nav = document.querySelector<HTMLElement>('.nav')
    if (!hero || !heading || !actions || !nav) return
    const measure = () => {
      const top = nav.offsetTop + nav.offsetHeight + 14
      const bottom = heading.offsetTop - 12
      if (top >= bottom) return
      setFrame((previous) => previous?.top === top && previous.bottom === bottom ? previous : { top, bottom })
    }
    const observer = new ResizeObserver(measure)
    for (const element of [hero, heading, actions, nav]) observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [gl, mobile])

  const specs = useMemo(() => layout(aspect, size.height, mobile, mobile ? frame : undefined), [aspect, size.height, mobile, frame])
  const refs = useRef<(THREE.Group | null)[]>([])
  const anim = useRef({ p: specs.map(() => 0), settle: 0, idle: 0 })
  const started = useRef(false)
  const warmState = useRef<'no' | 'busy' | 'yes'>('no')
  const frames = useRef(0)

  // keep progress arrays aligned when the layout swaps (resize desktop <-> portrait)
  useEffect(() => {
    const a = anim.current
    if (a.p.length !== specs.length) a.p = specs.map(() => (started.current ? 1 : 0))
  }, [specs])

  // the entrance plays once the page says go AND this scene is warm (textures on the GPU,
  // programs compiled), so it never stalls on its first frames
  const tl = useRef<gsap.core.Timeline | null>(null)
  const tryStart = useRef(() => {})
  tryStart.current = () => {
    if (started.current || !start || warmState.current !== 'yes') return
    started.current = true
    performance.mark('fiz:hero-3d-start')
    const a = anim.current
    if (reduced) {
      a.p = a.p.map(() => 1)
      a.settle = 1
      return
    }
    // hero product rises and turns first; the supporting flavours burst out from behind it
    const t = gsap.timeline()
    t.addLabel('hero', 0.05).addLabel('burst', 0.55)
    a.p.forEach((_, i) => {
      const obj = { v: 0 }
      t.to(obj, {
        v: 1, duration: i === 0 ? 2.5 : 1.8, ease: i === 0 ? EASE.out : 'expo.out',
        onUpdate: () => { a.p[i] = obj.v },
      }, i === 0 ? 'hero' : `burst+=${(i - 1) * 0.07}`)
    })
    t.to(a, { settle: 1, duration: 1.6, ease: 'power3.out' }, 1.35) // no overshoot: the product lands, it does not bounce
    t.to(a, { idle: 1, duration: 1.4, ease: 'sine.inOut' }, 2.3)
    tl.current = t
  }
  useEffect(() => tryStart.current(), [start, reduced])
  useEffect(() => () => { tl.current?.kill() }, [])

  const camBase = useRef(new THREE.Vector3(0, 0, CAM_Z))
  useFrame((state, dt) => {
    if (++frames.current === 1) performance.mark('fiz:hero-3d-mounted')
    // warm-up once every label has resolved and the environment has been captured (first frames)
    if (warmState.current === 'no' && frames.current >= 3) {
      warmState.current = 'busy'
      void warm(gl, scene, camera).then(() => {
        performance.mark('fiz:hero-3d-ready')
        warmState.current = 'yes'
        onReady()
        tryStart.current()
      })
    }

    const t = state.clock.elapsedTime
    const a = anim.current
    const ptr = pointerRef.current
    const k = 1 - Math.exp(-dt * 2.0) // heavier damping: the pointer nudges, never jolts
    if (!reduced) {
      ptr.x += (ptr.tx - ptr.x) * k
      ptr.y += (ptr.ty - ptr.y) * k
    }
    const sc = scrollRef.current
    specs.forEach((s, i) => {
      const g = refs.current[i]
      if (!g) return
      const p = a.p[i] ?? 0
      const settle = i === 0 ? a.settle : 1
      const idle = reduced ? 0 : a.idle
      // one slow, shallow float (~9 s period) - calm, never a wobble; no rotational oscillation
      const fl = Math.sin(t * 0.7 + s.phase) * s.amp * 0.4 * idle
      // position: entrance lerp + idle float + pointer parallax (depth weighted) + scroll drift
      g.position.set(
        lerp(s.from.p[0], s.to.p[0], p) + ptr.x * 0.12 * s.depth + sc * (s.to.p[0] > 0 ? 0.9 : -0.9) * (1 - s.depth * 0.3),
        lerp(s.from.p[1], s.to.p[1], p) + fl + ptr.y * 0.08 * s.depth + sc * (1.4 + s.depth * 0.8),
        lerp(s.from.p[2], s.to.p[2], p),
      )
      const tilt = i === 0 ? lerp(s.from.r[2], s.to.r[2], settle) : lerp(s.from.r[2], s.to.r[2], p)
      g.rotation.set(
        lerp(s.from.r[0], s.to.r[0], p) + ptr.y * -0.02 * s.depth,
        lerp(s.from.r[1], s.to.r[1], p) + ptr.x * 0.05 * s.depth + sc * 0.6,
        tilt,
      )
      g.scale.setScalar(lerp(s.from.s, s.to.s, p))
      g.visible = p > 0.001
    })
    // camera: subtle pointer orbit + dolly on scroll
    camBase.current.set(ptr.x * 0.25, ptr.y * 0.15 - sc * 0.6, CAM_Z - sc * 1.8)
    camera.position.lerp(camBase.current, 1 - Math.exp(-dt * 4))
    camera.lookAt(0, -sc * 0.4, 0)
  })

  return (
    <>
      <Studio />
      {specs.map((s, i) => (
        <FizTube key={`${s.flavour}-${portrait}`} ref={(el) => { refs.current[i] = el }} flavour={s.flavour} lowRes={s.lowRes} visible={false} />
      ))}
      <Effervescence count={portrait ? 60 : 150} box={[14, 9, 8]} position={[0, 0, -2]} size={portrait ? 6 : 7} rise={0.3} color="#ffffff" opacity={0.4} />
    </>
  )
}
