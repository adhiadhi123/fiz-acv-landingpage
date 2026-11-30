import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FizTube } from './FizTube'
import { TUBE } from './tubeGeometry'
import { Studio } from './Studio'
import { UpperFixture, LowerPlatform, type FixtureRefs } from './StageFixtures'
import { FLAVOURS } from '../../data/flavours'
import { FACETS, HERO_POSE, PERSONALITY, N, indexAt, slotPose, wrapSlot, type StageState } from './stageController'

const lerp = THREE.MathUtils.lerp
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const ss = THREE.MathUtils.smoothstep
const easeOut3 = (x: number) => 1 - Math.pow(1 - x, 3)

/** Vertical layout of the stage (world units, tube height 4.5). */
const FIXTURE_Y = 3.05
const PLATFORM_Y = -2.85
/** Framing: fixture top under the nav, platform ring high enough to leave room for the name.
 *  Portrait screens get their own distance and height so the lower third stays free for UI. */
const FRAME = {
  landscape: { camFormed: 17.5, camStart: 11.5, lookY: -0.21, spread: 1 },
  portrait: { camFormed: 20.9, camStart: 13.5, lookY: -0.7, spread: 0.75 },
}

interface Props {
  state: { current: StageState }
  pointer: { current: { x: number; y: number; tx: number; ty: number } }
  /** Stage element: receives --accent-live, the colour the platform light currently shows. */
  stageEl: { current: HTMLDivElement | null }
  productButton: { current: HTMLButtonElement | null }
  selectedIndex: number
  lowRes: boolean
  reduced: boolean
}

type TubeMats = { label: THREE.MeshPhysicalMaterial; cap: THREE.MeshPhysicalMaterial; base: THREE.MeshPhysicalMaterial; capBase: THREE.Color }

export function FlavourStage({ state, pointer, stageEl, productButton, selectedIndex, lowRes, reduced }: Props) {
  const { camera, size } = useThree()
  const tubes = useRef<(THREE.Group | null)[]>([])
  const mats = useRef<(TubeMats | null)[]>([])
  const upper = useRef<THREE.Group>(null)
  const lower = useRef<THREE.Group>(null)
  const upperRefs = useRef<Partial<FixtureRefs>>({})
  const lowerRefs = useRef<Partial<FixtureRefs>>({})
  const spot = useRef<THREE.SpotLight>(null)
  const accentLight = useRef<THREE.PointLight>(null)
  const scanRing = useRef<THREE.Group>(null)
  const scanMat = useRef<THREE.MeshBasicMaterial>(null)
  const spotTarget = useMemo(() => new THREE.Object3D(), [])
  const accents = useMemo(() => FLAVOURS.map((f) => new THREE.Color(f.accent)), [])
  const live = useRef({ f: state.current.formation, accent: new THREE.Color(), css: '' })
  const look = useRef(new THREE.Vector3(0, FRAME.landscape.lookY, 0))
  const camTarget = useRef(new THREE.Vector3())
  const tmpColor = useMemo(() => new THREE.Color(), [])
  const hitArea = useMemo(() => ({ top: new THREE.Vector3(), bottom: new THREE.Vector3() }), [])

  useEffect(() => {
    spotTarget.position.set(0, -1.2, 0)
  }, [spotTarget])

  useFrame((st, dt) => {
    const S = state.current
    const L = live.current
    const t = st.clock.elapsedTime
    const portrait = size.width / size.height < 0.9
    const fr = portrait ? FRAME.portrait : FRAME.landscape
    const spread = fr.spread

    // smoothed formation (scroll scrub feels weighted rather than mechanical)
    L.f += (S.formation - L.f) * (reduced ? 1 : 1 - Math.exp(-dt * 5))
    const f = L.f
    const insp = S.insp
    const pos = S.pos + S.drag
    const sel = indexAt(S.pos)

    // ---- accent: blended between neighbouring flavours along the path, so the platform light
    //      changes colour exactly as fast as the products travel
    const i0 = Math.floor(pos)
    L.accent.copy(accents[((i0 % N) + N) % N]).lerp(accents[(((i0 + 1) % N) + N) % N], pos - i0)

    // ---- tubes
    for (let i = 0; i < N; i++) {
      const g = tubes.current[i]
      if (!g) continue
      if (!mats.current[i] && g.children.length >= 3) {
        const [label, cap, base] = g.children.map((c) => (c as THREE.Mesh).material as THREE.MeshPhysicalMaterial)
        mats.current[i] = { label, cap, base, capBase: cap.color.clone() }
      }
      const s = wrapSlot(i - pos)
      const p = slotPose(s, spread)
      const per = PERSONALITY[i]
      const rest = Math.abs(wrapSlot(i - Math.round(S.pos)))

      // spawn from outside the frame, staggered by distance from the centre
      const spawn = rest < 0.5 ? 1 : easeOut3(clamp01((f - 0.12 - (rest - 1) * 0.09) / 0.36))
      const sign = Math.sign(s) || 1
      const float = reduced ? 0 : Math.sin(t * 0.5 + i * 1.7) * 0.022 // slow, shallow; no wobble

      // carousel pose: personality fades out as a tube becomes the selected one
      let x = p.x
      let y = lerp(per.y * 1.6 + p.y, 0, p.focus) + float
      let z = p.z
      let scale = p.scale
      let roll = lerp(per.roll, HERO_POSE.roll, p.focus)
      let pitch = lerp(0.06, HERO_POSE.pitch, p.focus)
      // turning while travelling: the selected tube rotates towards its readable front label
      let ry = HERO_POSE.ry + s * 0.42 + per.ry * (1 - p.focus)
      let light = p.light

      // inspection: the selected tube comes forward, everything else clears away
      if (insp > 0.001) {
        if (i === sel) {
          const fi = Math.min(Math.floor(S.facet), FACETS.length - 1)
          const fj = Math.min(fi + 1, FACETS.length - 1)
          const ft = S.facet - fi
          const A = FACETS[fi], B = FACETS[fj]
          const k = insp
          x = lerp(x, portrait ? 0 : 1.55, k)
          y = lerp(y, lerp(A.y, B.y, ft) + (portrait ? 0.7 : 0), k)
          z = lerp(z, 4.0, k)
          scale = lerp(scale, 1.1, k)
          roll = lerp(roll, lerp(A.roll, B.roll, ft), k)
          pitch = lerp(pitch, lerp(A.pitch, B.pitch, ft), k)
          ry = lerp(ry, lerp(A.ry, B.ry, ft), k)
          light = lerp(light, 1, k)
        } else {
          x *= 1 + insp * 1.5
          z -= insp * 7
          y += insp * sign * 0.6
          light *= 1 - insp * 0.8
        }
      }

      const fromX = x * 1.6 + sign * 6
      const fromY = y + (i % 2 ? 6 : -6)
      g.position.set(lerp(fromX, x, spawn), lerp(fromY, y, spawn), lerp(z - 8, z, spawn))
      g.rotation.set(pitch, lerp(ry + sign * Math.PI * 1.3, ry, spawn), lerp(roll + sign * 1.4, roll, spawn))
      g.scale.setScalar(scale * lerp(0.6, 1, spawn))
      g.visible = spawn > 0.002 && !(insp > 0.985 && i !== sel)

      // lighting: the spotlit product is fully lit, the formation falls into shadow
      const m = mats.current[i]
      if (m) {
        // the selected product is always fully lit; the formation dims with depth
        const k = Math.max(light * lerp(0.8, 1, f), p.focus)
        m.label.color.setScalar(k)
        m.label.envMapIntensity = 0.3 + 0.7 * k
        m.cap.color.copy(m.capBase).multiplyScalar(k)
        m.cap.envMapIntensity = 0.85 * (0.3 + 0.7 * k)
        m.base.color.copy(m.capBase).multiplyScalar(k)
      }

      // inspection scan ring rides on the selected product's label area
      if (i === sel && scanRing.current) {
        const fi = Math.min(Math.floor(S.facet), FACETS.length - 1)
        const fj = Math.min(fi + 1, FACETS.length - 1)
        const ringY = lerp(FACETS[fi].ringY, FACETS[fj].ringY, S.facet - fi)
        scanRing.current.position.copy(g.position)
        scanRing.current.rotation.copy(g.rotation)
        scanRing.current.scale.setScalar(g.scale.x)
        scanRing.current.translateY(ringY * g.scale.x)
      }
    }

    // ---- fixtures descend / rise into frame as the formation completes, retract for inspection
    const fx = ss(f, 0.42, 0.85)
    const out = insp
    if (upper.current) upper.current.position.set(0, lerp(9, FIXTURE_Y, fx) + out * 6, 0)
    if (lower.current) lower.current.position.set(0, lerp(-9, PLATFORM_Y, fx) - out * 6, 0)
    const glowK = ss(f, 0.55, 0.95) * (1 - out)
    const U = upperRefs.current
    if (U.halo) U.halo.opacity = 0.5 * glowK
    if (U.beam) U.beam.uniforms.uOpacity.value = 0.07 * glowK
    const D = lowerRefs.current
    if (D.ring) D.ring.color.copy(L.accent).multiplyScalar(0.4 + 0.6 * glowK)
    if (D.disc) { D.disc.color.copy(L.accent); D.disc.opacity = 0.32 * glowK }
    if (D.halo) { D.halo.color.copy(tmpColor.copy(L.accent).multiplyScalar(0.7)); D.halo.opacity = 0.42 * glowK }

    if (spot.current) spot.current.intensity = lerp(10, 90, glowK) + insp * 40
    if (accentLight.current) {
      accentLight.current.color.copy(L.accent)
      accentLight.current.intensity = 16 * glowK
    }
    if (scanMat.current) {
      scanMat.current.color.copy(L.accent)
      scanMat.current.opacity = 0.85 * insp
      if (scanRing.current) scanRing.current.visible = insp > 0.01
    }

    // ---- camera: starts close on the single product, pulls back as the formation builds
    const ptr = pointer.current
    if (!reduced) {
      const k = 1 - Math.exp(-dt * 3)
      ptr.x += (ptr.tx - ptr.x) * k
      ptr.y += (ptr.ty - ptr.y) * k
    }
    const camZ = lerp(fr.camStart, fr.camFormed, ss(f, 0, 0.8)) - insp * 1.0
    camTarget.current.set(ptr.x * 0.45, fr.lookY + ptr.y * -0.2, camZ)
    look.current.y = fr.lookY
    camera.position.lerp(camTarget.current, reduced ? 1 : 1 - Math.exp(-dt * 4))
    camera.lookAt(look.current)

    // Project the selected tube's axis onto the transparent HTML button.
    const button = productButton.current
    const selected = tubes.current[selectedIndex]
    if (button && !button.hidden && selected?.visible) {
      selected.updateWorldMatrix(true, false)
      camera.updateMatrixWorld()
      const { top, bottom } = hitArea
      top.set(0, TUBE.top, 0).applyMatrix4(selected.matrixWorld).project(camera)
      bottom.set(0, TUBE.bottom, 0).applyMatrix4(selected.matrixWorld).project(camera)
      const dx = (top.x - bottom.x) * size.width / 2
      const dy = (top.y - bottom.y) * size.height / 2
      const length = Math.hypot(dx, dy)
      button.style.left = `${(top.x + bottom.x + 2) * size.width / 4}px`
      button.style.top = `${(2 - top.y - bottom.y) * size.height / 4}px`
      button.style.width = `${Math.max(44, length * 0.26)}px`
      button.style.height = `${length + 8}px`
      button.style.rotate = `${Math.atan2(dx, dy)}rad`
    }

    // ---- DOM: expose the live accent for the floor pool, slider fill and indicator
    const css = `#${L.accent.getHexString()}`
    if (css !== L.css && stageEl.current) {
      L.css = css
      stageEl.current.style.setProperty('--accent-live', css)
    }
  })

  return (
    <>
      <Studio intensity={0.8} />
      <primitive object={spotTarget} />
      <spotLight ref={spot} position={[0, FIXTURE_Y - 0.3, 0.6]} target={spotTarget} angle={0.5} penumbra={0.9} distance={16} decay={1.6} color="#ffffff" intensity={6} />
      <pointLight ref={accentLight} position={[0, PLATFORM_Y + 0.5, 1.6]} distance={7} decay={1.8} intensity={0} />
      {FLAVOURS.map((fl, i) => (
        <FizTube key={fl.id} ref={(el) => { tubes.current[i] = el }} flavour={fl.id} lowRes={lowRes} visible={false} />
      ))}
      <UpperFixture ref={upper} refs={upperRefs} />
      <LowerPlatform ref={lower} refs={lowerRefs} />
      {/* group takes the tube's transform; the torus inside lies around the tube's axis */}
      <group ref={scanRing} visible={false}>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.6, 0.012, 8, 96]} />
          <meshBasicMaterial ref={scanMat} transparent opacity={0} toneMapped={false} depthWrite={false} />
        </mesh>
      </group>
    </>
  )
}
