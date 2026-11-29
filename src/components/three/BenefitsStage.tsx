import { useEffect, useMemo, useRef, type MutableRefObject, type RefObject } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { assets, flavourById, SHARED_ASSETS } from '../../data/flavours'
import { Loader, configure, textureFor } from './FizTube'
import { Studio } from './Studio'
import { Effervescence } from './Effervescence'
import { TUBE, getTubeGeometry } from './tubeGeometry'
import { BENEFIT_WINDOWS, FLAVOUR_PASS } from './benefitsTiming'

/**
 * Chapter 03 stage - "The FIZ Difference". One continuous scroll-scrubbed shot, built from the
 * approved elements only: the accurate FIZ tube (same geometry and reconstructed labels as every
 * other stage), the effervescent tablet of the Cycles films (same profile and surface recipe:
 * production/scripts/build_tablet_surface.py) and the site's bubble shader.
 *
 *   intro        the Green Apple tube stands in a pool of studio light, turning toward the lens
 *   01 measuring the cap lifts away and ONE tablet rises out of the tube, turns to the camera and
 *                comes forward into a macro close-up; the tube sinks out of the shot
 *   02 mixing    the tablet effervesces - a column of rising bubbles and a fizz halo - and slowly
 *                shrinks as it dissolves
 *   03 flavour   the tube returns; a scan line travels up its label and passes it through all ten
 *                flavours (spectrum order, back to Green Apple) while the rim light takes each
 *                flavour's accent. The tube only turns +-0.3 rad: the back panel (unverified mockup
 *                claims) is never shown.
 *
 * Every movement of the subject is a function of one damped scroll value (`progress`, written by
 * ScrollTrigger), so scrolling back plays the shot in reverse and a stopped scroll holds it. Only
 * the bubbles rise on their own (stopped under reduced motion).
 */

const PASS_IDS = FLAVOUR_PASS.slice(0, 10)

/* ---- scroll tracks ------------------------------------------------------------------------ */
type Keys = [number, number][]
/** eased (smoothstep) between keys: every key is a gentle stop, never a jolt */
function track(keys: Keys, p: number) {
  if (p <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [p1, v1] = keys[i]
    if (p <= p1) {
      const [p0, v0] = keys[i - 1]
      const t = (p - p0) / Math.max(1e-6, p1 - p0)
      return v0 + (v1 - v0) * t * t * (3 - 2 * t)
    }
  }
  return keys[keys.length - 1][1]
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ramp = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
const lerp = THREE.MathUtils.lerp

/* ---- the tablet: the Cycles films' profile (R 0.5, H 0.17, bevel 0.045, crowned faces) scaled
   to fit inside the tube; faces planar-mapped, the band cylindrically (one texture tile = one unit) */
const TAB = { R: 0.44, H: 0.15, bevel: 0.04, crown: 0.0035 }
function tabletGeometry() {
  const { R, H, bevel: b, crown: c } = TAB
  const prof: [number, number][] = [[0, -H / 2 + c]]
  for (let i = 1; i <= 6; i++) prof.push([R * 0.92 * (i / 6), -H / 2 + c * (1 - (i / 6) ** 2)])
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    prof.push([R - b + Math.sin(a) * b, -H / 2 + b - Math.cos(a) * b])
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    prof.push([R - b + Math.cos(a) * b, H / 2 - b + Math.sin(a) * b])
  }
  for (let i = 6; i >= 1; i--) prof.push([R * 0.92 * (i / 6), H / 2 - c * (1 - (i / 6) ** 2)])
  prof.push([0, H / 2 - c])
  const geo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 160)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (Math.abs(y) < H / 2 - b * 0.55) {
      // the band: arc length around, height up
      uv.setXY(i, Math.atan2(x, z) * R + 0.25, y + 0.5)
    } else {
      // the faces: straight down (the two faces use different parts of the tile)
      uv.setXY(i, x + (y < 0 ? 0.37 : 0), z + (y < 0 ? 0.61 : 0))
    }
  }
  return geo
}

/** a seamless surface texture from a decoded image (tablet colour / height) */
function surfaceTexture(src: unknown, srgb: boolean, anisotropy: number) {
  const t = src instanceof THREE.Texture ? src : new THREE.Texture(src as ImageBitmap)
  if (!(src instanceof THREE.Texture)) t.flipY = false
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = anisotropy
  t.needsUpdate = true
  return t
}

/* ---- the label that passes through the flavours: the tube's own physical label material plus a
   second map and a horizontal scan line (onBeforeCompile; one extra program, compiled in warm-up) */
function useScanLabel() {
  const uniforms = useMemo(() => ({ uMapB: { value: null as THREE.Texture | null }, uWipe: { value: -1 }, uGlow: { value: 0 } }), [])
  const material = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      roughness: 0.42,
      metalness: 0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      specularIntensity: 0.45,
      envMapIntensity: 1,
    })
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uMapB;\nuniform float uWipe;\nuniform float uGlow;')
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
            vec4 sampledDiffuseColor = texture2D( map, vMapUv );
            // below the scan line the next flavour's print
            sampledDiffuseColor = mix( sampledDiffuseColor, texture2D( uMapB, vMapUv ), step( vMapUv.y, uWipe ) );
            diffuseColor *= sampledDiffuseColor;
          #endif`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          #ifdef USE_MAP
            // the scan line itself: a thin band of white light around the pack
            float scan = exp( -pow( ( vMapUv.y - uWipe ) * 95.0, 2.0 ) ) + 0.25 * exp( -pow( ( vMapUv.y - uWipe ) * 22.0, 2.0 ) );
            totalEmissiveRadiance += vec3( 1.0 ) * scan * uGlow;
          #endif`,
        )
    }
    m.customProgramCacheKey = () => 'fiz-scan-label'
    return m
  }, [uniforms])
  useEffect(() => () => material.dispose(), [material])
  return { material, uniforms }
}

const capColor = new THREE.Color('#fdfdfb')
/** the cap's centre height (its pivot when it lifts off) */
const CAP_Y = (TUBE.capBottom + TUBE.top) / 2
let capDisc: THREE.CircleGeometry | null = null
const getCapDisc = () => {
  if (!capDisc) {
    capDisc = new THREE.CircleGeometry(0.47, 96)
    capDisc.rotateX(-Math.PI / 2)
    capDisc.translate(0, 2.2534, 0)
  }
  return capDisc
}
/** the tube's top lip (wall thickness), seen once the cap is off */
let lip: THREE.TorusGeometry | null = null
const getLip = () => {
  if (!lip) {
    lip = new THREE.TorusGeometry(0.488, 0.013, 12, 160)
    lip.rotateX(Math.PI / 2)
    lip.translate(0, TUBE.labelTop + 0.004, 0)
  }
  return lip
}
/** inner wall below the lip (never a see-through tube) */
let neck: THREE.CylinderGeometry | null = null
const getNeck = () => {
  if (!neck) {
    neck = new THREE.CylinderGeometry(0.476, 0.476, 0.5, 96, 1, true)
    neck.translate(0, TUBE.labelTop - 0.25, 0)
  }
  return neck
}

interface BenefitsStageProps {
  progress: MutableRefObject<number>
  reduced: boolean
  /** the flavour name under the tube during the flavour pass (written here, never via React) */
  ticker: RefObject<HTMLElement | null>
}

export function BenefitsStage({ progress, reduced, ticker }: BenefitsStageProps) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const aniso = gl.capabilities.getMaxAnisotropy()

  // textures: ten 1k labels (the tube is never wider than ~170 px here, so 1k is already 3x
  // oversampled; 2k would only cost uploads and memory) + cap prints, loaded as the same
  // [label, cap] pairs FizTube and the preloader use (shared decode cache); the tablet surface
  const labelUrls = PASS_IDS.map((id) => assets(id).labelLow)
  const capUrls = PASS_IDS.map((id) => assets(id).cap)
  // a fixed list: the hooks run in the same order on every render
  const pairs = labelUrls.map((u, i) => useLoader(Loader, [u, capUrls[i]], configure) as unknown[]) // eslint-disable-line react-hooks/rules-of-hooks
  const surface = useLoader(Loader, [SHARED_ASSETS.tabletGreenApple, SHARED_ASSETS.tabletGreenAppleHeight], configure) as unknown[]
  const labels = useMemo(() => labelUrls.map((u, i) => textureFor(u, pairs[i][0], aniso)), [aniso, ...pairs]) // eslint-disable-line react-hooks/exhaustive-deps
  const caps = useMemo(() => capUrls.map((u, i) => textureFor(u, pairs[i][1], Math.min(8, aniso))), [aniso, ...pairs]) // eslint-disable-line react-hooks/exhaustive-deps
  const tabletMap = useMemo(() => surfaceTexture(surface[0], true, Math.min(8, aniso)), [surface, aniso])
  const tabletBump = useMemo(() => surfaceTexture(surface[1], false, Math.min(8, aniso)), [surface, aniso])
  // every texture the shot will use is referenced here, so SceneCanvas' warm-up uploads them all
  // (one per frame) before the first frame - none is uploaded mid-scroll when its flavour arrives
  const primer = useMemo(() => {
    const u: Record<string, { value: THREE.Texture }> = {}
    ;[...labels, ...caps, tabletMap, tabletBump].forEach((t, i) => (u[`t${i}`] = { value: t }))
    return u
  }, [labels, caps, tabletMap, tabletBump])
  const accents = useMemo(() => FLAVOUR_PASS.map((id) => new THREE.Color(flavourById(id).accent)), [])

  const { label, cap, base } = getTubeGeometry()
  const tabletGeo = useMemo(tabletGeometry, [])
  useEffect(() => () => tabletGeo.dispose(), [tabletGeo])
  const scan = useScanLabel()
  // set before the first compile (render phase), so the label program is built with its map
  if (scan.material.map === null) {
    scan.material.map = labels[0]
    scan.uniforms.uMapB.value = labels[1]
  }

  const tube = useRef<THREE.Group>(null)
  const capGroup = useRef<THREE.Group>(null)
  const capMat = useRef<THREE.MeshPhysicalMaterial>(null)
  const tablet = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const tabletMat = useRef<THREE.MeshPhysicalMaterial>(null)
  const fizz = useRef<THREE.Group>(null)
  const column = useRef(0)
  const stream = useRef(0)
  const halo = useRef(0)
  const key = useRef<THREE.SpotLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  const rimColor = useMemo(() => new THREE.Color(), [])
  const white = useMemo(() => new THREE.Color('#ffffff'), [])
  const smoothed = useRef(progress.current)
  const shown = useRef(-1)
  const passIndex = useRef(-1)
  const v = useMemo(() => new THREE.Vector3(), [])

  // layout: the subject right of the copy (wide screens) or above it (portrait)
  const aspect = size.width / Math.max(1, size.height)
  const portrait = aspect < 0.9 // same threshold as the CSS (max-aspect-ratio: 9/10)
  const CZ = portrait ? 15.5 : 11
  const halfH = (z: number) => (CZ - z) * Math.tan(THREE.MathUtils.degToRad(15))
  /** a point at fractions (fx, fy) of the visible half-frame at depth z */
  const at = (fx: number, fy: number, z: number): [number, number, number] => [fx * halfH(z) * aspect, fy * halfH(z), z]

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30) // a dropped frame never becomes a jump
    // light damping only: Lenis already smooths the wheel; this removes per-tick steps
    smoothed.current = reduced ? progress.current : progress.current + (smoothed.current - progress.current) * Math.exp(-9 * dt)
    const p = smoothed.current
    const W = BENEFIT_WINDOWS

    /* ---- tube ---- */
    const home = portrait ? at(0, 0.5, 0) : at(0.34, -0.04, 0)
    const ts = portrait ? 0.55 : 1
    // out of the shot and back: wide screens straight down and up (the copy is on the other side);
    // portrait sideways (the copy is below), leaving left and returning from the right
    const out = portrait
      ? p < 0.4
        ? track([[W.rise[1], 0], [0.33, -1]], p)
        : track([[W.tubeBack[0], 1], [W.tubeBack[1], 0]], p)
      : track([[W.rise[1], 0], [0.33, 1], [W.tubeBack[0], 1], [W.tubeBack[1], 0]], p)
    const tx = portrait ? home[0] + out * 3.4 : home[0]
    const ty = portrait ? home[1] : home[1] - out * 7.6
    const tRy = track([[0, -1.05], [0.135, -0.3], [W.rise[1], -0.12], [0.33, 0.3], [W.tubeBack[0], -0.85], [W.tubeBack[1], -0.3], [W.pass[1], 0.3], [1, 0.05]], p)
    const tRz = track([[0, -0.07], [0.125, -0.07], [W.open, 0], [0.33, 0], [W.tubeBack[0], -0.07], [1, -0.07]], p)
    const g = tube.current
    if (g) {
      g.position.set(tx, ty, home[2])
      g.rotation.set(0.04, tRy, tRz)
      g.scale.setScalar(ts)
      g.visible = Math.abs(out) < 0.99
    }

    /* ---- cap: lifts, tilts its print toward the lens, leaves the shot; back on while the tube
       is out of frame ---- */
    const lift = track([[W.open, 0], [W.rise[1], 1], [0.29, 2.3]], p)
    const cg = capGroup.current
    if (cg) {
      // pivot = the cap's own centre; it clears the mouth sideways so the tablet rises past it
      const up = Math.min(lift, 1)
      const away = Math.max(0, lift - 1)
      cg.position.set(up * 0.98 + away * 0.9, CAP_Y + up * 0.85 + away * 4.0, up * 0.25)
      cg.rotation.set(up * 0.62, 0, -up * 0.32)
      cg.visible = p < 0.3 || p > 0.36
      if (p > 0.36) {
        cg.position.set(0, CAP_Y, 0)
        cg.rotation.set(0, 0, 0)
      }
    }

    /* ---- the flavour pass: scan line bottom -> top, ten times ---- */
    const w = 10 * clamp01((p - W.pass[0]) / (W.pass[1] - W.pass[0]))
    const done = w >= 10 // back on Green Apple
    const idx = done ? 0 : Math.floor(w)
    const f = done ? 0 : w - idx
    if (idx !== passIndex.current) {
      // swapping one map for another needs no recompile (both are always set)
      passIndex.current = idx
      scan.material.map = labels[idx]
      scan.uniforms.uMapB.value = labels[(idx + 1) % 10]
    }
    const passing = p > W.pass[0] && p < W.pass[1]
    scan.uniforms.uWipe.value = passing ? -0.04 + 1.08 * f : -1
    scan.uniforms.uGlow.value = passing ? 1.35 * Math.sqrt(Math.sin(Math.PI * clamp01(f))) : 0
    if (capMat.current) {
      const capIdx = (f > 0.97 ? idx + 1 : idx) % 10
      if (capMat.current.map !== caps[capIdx]) capMat.current.map = caps[capIdx]
    }
    // the flavour on screen (the one covering most of the label)
    const on = done ? 10 : f < 0.5 ? idx : idx + 1
    const el = ticker.current
    if (el && on !== shown.current) {
      shown.current = on
      const fl = flavourById(FLAVOUR_PASS[on])
      const n = el.querySelector('[data-n]')
      const t = el.querySelector('[data-t]')
      if (n) n.textContent = `${String((on % 10) + 1).padStart(2, '0')} / 10`
      if (t) t.textContent = `${fl.name} — ${fl.title}`
    }

    /* ---- tablet ---- */
    const tb = tablet.current
    const sp = spin.current
    if (tb && sp) {
      const rise = track([[W.rise[0], 0], [W.rise[1], 1]], p)
      const fly = track([[W.fly[0], 0], [W.fly[1], 1]], p)
      const macro = portrait ? at(0, 0.3, 8.2) : at(0.27, 0.06, 5.5)
      // inside the tube -> just above its mouth (tube still at home) -> the macro position
      const sx = home[0]
      const sy = home[1] + (1.58 + 1.5 * rise) * ts
      const arc = Math.sin(Math.PI * fly) * 0.35
      const drift = (p - W.fly[1]) * 0.25
      tb.position.set(lerp(sx, macro[0], fly), lerp(sy, macro[1], fly) + arc + Math.max(0, drift), lerp(home[2], macro[2], fly))
      // flat in the tube; turns its face to the lens on the way; shows more of its edge as it fizzes
      const rx = track([[W.rise[1] - 0.01, 0], [W.fly[1], 1.08], [W.fizz[0], 0.98], [W.dissolve[1], 0.62]], p)
      const rz = track([[W.rise[1] - 0.01, 0], [W.fly[1], 0.24], [W.dissolve[1], 0.12]], p)
      tb.rotation.set(rx, 0, rz)
      sp.rotation.y = p * 7.5 // the speckled face turns slowly with the scroll
      // dissolving: thinner faster than narrower, then it clears
      const d = track([[W.dissolve[0], 0], [W.dissolve[1] - 0.025, 0.62], [W.dissolve[1], 1]], p)
      const r = (1 - 0.42 * d) * (d > 0.62 ? 1 - (d - 0.62) / 0.38 : 1)
      tb.scale.set(r * ts, (1 - 0.6 * d) * r * ts, r * ts)
      // drawn from the first frame (hidden inside the closed tube until it rises): its program's
      // first real draw happens in the canvas warm-up, never mid-scroll
      tb.visible = p < W.dissolve[1] && r > 0.01
      // always `transparent` (toggling it would recompile the program mid-scroll); only fades at the end
      if (tabletMat.current) tabletMat.current.opacity = 1 - ramp(p, W.dissolve[1] - 0.02, W.dissolve[1])
      // bubbles rise from the tablet (world up, whatever its tilt)
      if (fizz.current) fizz.current.position.copy(tb.position)
      const build = ramp(p, W.fizz[0], W.fizz[1])
      const clear = 1 - ramp(p, W.dissolve[1] - 0.01, W.dissolve[1] + 0.05)
      column.current = 0.85 * build * clear
      stream.current = 1.0 * build * clear
      halo.current = 0.75 * build * clear * (1 - 0.6 * ramp(p, W.dissolve[1] - 0.045, W.dissolve[1]))
    }

    /* ---- light: a soft key on the subject; the rim takes the flavour accent during the pass ---- */
    const leads = !!tb && p > W.rise[0] && p < W.dissolve[1] // the tablet is the subject once it rises
    const focus = leads && tb ? tb.position : v.set(tx, ty + 0.6 * ts, home[2])
    target.position.lerp(focus, 1 - Math.exp(-6 * dt))
    target.updateMatrixWorld()
    // from high on the left and a little behind the subject: the tablet's face takes a gradient
    if (key.current) key.current.position.set(target.position.x - 4.2, target.position.y + 4.6, target.position.z + 1.6)
    if (rim.current) {
      const k = ramp(p, W.pass[0] - 0.02, W.pass[0] + 0.01) * (1 - ramp(p, W.pass[1], W.pass[1] + 0.04))
      rimColor.copy(accents[idx]).lerp(accents[idx + 1], clamp01(f))
      rim.current.color.copy(white).lerp(rimColor, k)
      rim.current.intensity = 0.9 + 1.5 * k
    }

    /* ---- camera: a slow push in through the chapter, held level (no sway) ---- */
    const cz = CZ + track([[0, 0.7], [0.14, 0], [W.fizz[1], -0.45], [W.tubeBack[1], 0.1], [1, 0.3]], p)
    camera.position.set(0, portrait ? 0 : 0.15, cz)
    camera.lookAt(0, portrait ? 0 : 0.05, 0)
    camera.updateMatrixWorld()
  })

  return (
    <>
      <Studio intensity={0.9} />
      <primitive object={target} />
      <spotLight ref={key} target={target} angle={0.42} penumbra={1} decay={2} intensity={34} color="#ffffff" />
      <directionalLight ref={rim} position={[5, 2.5, -5]} intensity={0.9} color="#ffffff" />

      <group ref={tube}>
        <mesh geometry={label} material={scan.material} dispose={null} />
        <mesh geometry={getNeck()} dispose={null}>
          <meshPhysicalMaterial color={capColor} roughness={0.5} side={THREE.BackSide} envMapIntensity={0.6} />
        </mesh>
        <mesh geometry={getLip()} dispose={null}>
          <meshPhysicalMaterial color={capColor} roughness={0.38} clearcoat={0.35} envMapIntensity={0.85} />
        </mesh>
        <mesh geometry={base} dispose={null}>
          <meshPhysicalMaterial color={capColor} roughness={0.35} clearcoat={0.4} envMapIntensity={0.8} />
        </mesh>
        <group ref={capGroup} position={[0, CAP_Y, 0]}>
          <group position={[0, -CAP_Y, 0]}>
            <mesh geometry={cap} dispose={null}>
              <meshPhysicalMaterial color={capColor} roughness={0.38} clearcoat={0.35} clearcoatRoughness={0.3} sheen={0.25} sheenRoughness={0.6} envMapIntensity={0.85} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={getCapDisc()} dispose={null}>
              <meshPhysicalMaterial ref={capMat} map={caps[0]} alphaTest={0.5} roughness={0.45} clearcoat={0.25} clearcoatRoughness={0.25} envMapIntensity={0.8} />
            </mesh>
          </group>
        </group>
      </group>

      <group ref={tablet} visible={false}>
        <group ref={spin}>
          <mesh geometry={tabletGeo}>
            <meshPhysicalMaterial
              ref={tabletMat}
              color="#f1f4f5"
              map={tabletMap}
              bumpMap={tabletBump}
              bumpScale={0.9}
              roughness={0.78}
              metalness={0}
              sheen={0.35}
              sheenRoughness={0.8}
              sheenColor="#ffffff"
              specularIntensity={0.35}
              envMapIntensity={0.62}
              transparent
            />
          </mesh>
        </group>
      </group>

      {/* never drawn: lists every texture for the warm-up */}
      <mesh visible={false} frustumCulled={false}>
        <bufferGeometry />
        <shaderMaterial uniforms={primer} vertexShader="void main() { gl_Position = vec4(0.0); }" fragmentShader="void main() { gl_FragColor = vec4(0.0); }" />
      </mesh>

      {/* effervescence: a column rising from the tablet and a fine fizz around it */}
      <group ref={fizz}>
        {/* dense micro-bubbles streaming off the face */}
        <Effervescence count={portrait ? 360 : 560} box={[0.72, 1.5, 0.72]} position={[0, 0.78, 0]} size={portrait ? 2.6 : 3.1} rise={0.9} color="#ffffff" opacityRef={stream} />
        {/* larger bubbles carrying on upward */}
        <Effervescence count={portrait ? 120 : 190} box={[1.0, 3.8, 1.0]} position={[0, 1.95, 0]} size={portrait ? 4.6 : 5.6} rise={0.6} color="#ffffff" opacityRef={column} />
        {/* fine fizz round the edge */}
        <Effervescence count={portrait ? 160 : 240} box={[1.2, 0.55, 1.2]} position={[0, 0.06, 0]} size={portrait ? 2.2 : 2.6} rise={0.3} color="#ffffff" opacityRef={halo} />
      </group>
    </>
  )
}
