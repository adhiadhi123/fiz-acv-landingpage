import { forwardRef, useMemo } from 'react'
import * as THREE from 'three'

/**
 * Studio hardware for the flavour stage: a ceiling light fixture above the selected product and
 * a pedestal below it. Both are lathe-turned stepped profiles in brushed metal (anisotropic
 * physical material) with chrome step rings, not flat circles. Emissive parts are plain
 * unlit materials so their colour can be driven per frame through refs (no React re-renders).
 */

function lathe(profile: [number, number][], segments = 128) {
  // profile listed bottom -> top for outward-facing normals
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments)
}

/** Radial falloff texture shared by halos and floor glows. */
let glowTex: THREE.Texture | null = null
export function getGlowTexture() {
  if (glowTex) return glowTex
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  grd.addColorStop(0.6, 'rgba(255,255,255,0.12)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 256, 256)
  glowTex = new THREE.CanvasTexture(c)
  glowTex.colorSpace = THREE.SRGBColorSpace
  return glowTex
}

function useBrushedMetal(color: string, roughness: number) {
  return useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color,
        metalness: 1,
        roughness,
        anisotropy: 0.75,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
        envMapIntensity: 1.1,
        side: THREE.DoubleSide,
      }),
    [color, roughness],
  )
}

function useChrome() {
  return useMemo(() => new THREE.MeshStandardMaterial({ color: '#b9b9b9', metalness: 1, roughness: 0.12, envMapIntensity: 1.4 }), [])
}

/* ---------------------------------------------------------------------------------------- */

export interface FixtureRefs {
  ring: THREE.MeshBasicMaterial
  disc: THREE.MeshBasicMaterial
  halo: THREE.MeshBasicMaterial
  beam?: THREE.ShaderMaterial
}

const beamVS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`
const beamFS = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    // brightest at the source (top), soft edges where the cone grazes the view direction
    float along = smoothstep(0.0, 0.85, vUv.y);
    float edge = pow(abs(dot(vN, vV)), 1.6);
    float a = along * edge * uOpacity;
    gl_FragColor = vec4(vec3(1.0), a);
  }
`

/** Ceiling fixture. Local origin = underside centre; the housing rises above it. */
export const UpperFixture = forwardRef<THREE.Group, { refs: { current: Partial<FixtureRefs> } }>(function UpperFixture({ refs }, ref) {
  const housing = useMemo(
    () =>
      lathe([
        [0.0, -0.2], [0.58, -0.2], [0.6, -0.16], [0.9, -0.16], [0.92, -0.1], [1.16, -0.1], [1.18, -0.04],
        [1.42, -0.04], [1.46, 0.0], [1.56, 0.04], [1.62, 0.12], [1.64, 0.3], [1.6, 0.46], [1.48, 0.58],
        [1.32, 0.62], [0.0, 0.62],
      ]),
    [],
  )
  const metal = useBrushedMetal('#3b3b3b', 0.34)
  const chrome = useChrome()
  const glow = getGlowTexture()
  const beamUniforms = useMemo(() => ({ uOpacity: { value: 0 } }), [])
  return (
    <group ref={ref}>
      <mesh geometry={housing} material={metal} />
      {/* chrome step rings */}
      <mesh position={[0, -0.04, 0]} rotation-x={Math.PI / 2} material={chrome}>
        <torusGeometry args={[1.44, 0.018, 12, 128]} />
      </mesh>
      <mesh position={[0, -0.1, 0]} rotation-x={Math.PI / 2} material={chrome}>
        <torusGeometry args={[1.17, 0.014, 12, 128]} />
      </mesh>
      {/* emissive light ring + diffuser disc */}
      <mesh position={[0, -0.135, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.76, 0.035, 16, 128]} />
        <meshBasicMaterial ref={(m) => { if (m) refs.current.ring = m }} color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.205, 0]} rotation-x={Math.PI / 2}>
        <circleGeometry args={[0.56, 64]} />
        <meshBasicMaterial ref={(m) => { if (m) refs.current.disc = m }} color="#f5f5f5" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {/* soft halo under the fixture */}
      <mesh position={[0, -0.3, 0.2]} scale={[4.6, 1.3, 1]}>
        <planeGeometry />
        <meshBasicMaterial ref={(m) => { if (m) refs.current.halo = m }} map={glow} transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {/* faint volumetric beam onto the product */}
      <mesh position={[0, -2.6, 0]}>
        <cylinderGeometry args={[0.56, 1.45, 4.8, 64, 1, true]} />
        <shaderMaterial
          ref={(m) => { if (m) refs.current.beam = m }}
          vertexShader={beamVS}
          fragmentShader={beamFS}
          uniforms={beamUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  )
})

/** Pedestal. Local origin = top surface centre; the stepped drum extends below it. */
export const LowerPlatform = forwardRef<THREE.Group, { refs: { current: Partial<FixtureRefs> } }>(function LowerPlatform({ refs }, ref) {
  const drum = useMemo(
    () =>
      lathe([
        [0.0, -2.4], [2.15, -2.4], [2.15, -0.56], [2.11, -0.47], [1.98, -0.42], [1.72, -0.42], [1.68, -0.32],
        [1.62, -0.16], [1.56, -0.09], [1.32, -0.07], [1.29, 0.0], [0.0, 0.0],
      ]),
    [],
  )
  const metal = useBrushedMetal('#202020', 0.4)
  const chrome = useChrome()
  const glow = getGlowTexture()
  return (
    <group ref={ref}>
      <mesh geometry={drum} material={metal} />
      <mesh position={[0, -0.42, 0]} rotation-x={Math.PI / 2} material={chrome}>
        <torusGeometry args={[1.98, 0.016, 12, 160]} />
      </mesh>
      {/* flavour-coloured light ring on the step + glowing inner disc */}
      <mesh position={[0, -0.075, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[1.42, 0.03, 16, 160]} />
        <meshBasicMaterial ref={(m) => { if (m) refs.current.ring = m }} color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.006, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.95, 64]} />
        <meshBasicMaterial ref={(m) => { if (m) refs.current.disc = m }} color="#ffffff" transparent opacity={0.4} toneMapped={false} />
      </mesh>
      {/* glow pool behind the pedestal, tinted with the active flavour */}
      <mesh position={[0, 0.25, -1.2]} scale={[9, 2.6, 1]}>
        <planeGeometry />
        <meshBasicMaterial ref={(m) => { if (m) refs.current.halo = m }} map={glow} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  )
})
