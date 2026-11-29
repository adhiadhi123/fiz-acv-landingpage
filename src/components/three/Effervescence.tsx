import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

interface EffervescenceProps {
  count?: number
  /** box the bubbles live in: [width, height, depth] */
  box?: [number, number, number]
  position?: [number, number, number]
  color?: string
  size?: number
  rise?: number
  /** read every frame — lets GSAP/scroll drive intensity without re-renders */
  opacityRef?: { current: number }
  opacity?: number
}

const vertex = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uTime;
  uniform vec3 uBox;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uRise;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec3 p = position;
    float t = uTime * (0.35 + aSeed.x) * uRise + aSeed.z * 17.0;
    p.y = mod(p.y + t + uBox.y * 0.5, uBox.y) - uBox.y * 0.5;
    p.x += sin(t * 1.7 + aSeed.z * 6.283) * 0.05 * uBox.x;
    p.z += cos(t * 1.3 + aSeed.z * 3.1) * 0.05 * uBox.z;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.35 + aSeed.y) * uPixelRatio * (10.0 / -mv.z);
    float e = (p.y + uBox.y * 0.5) / uBox.y;
    vAlpha = smoothstep(0.0, 0.15, e) * smoothstep(1.0, 0.75, e);
    vSeed = aSeed.y;
  }
`

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float r = length(uv);
    if (r > 1.0) discard;
    // thin refractive rim + faint body + offset specular glint = a real bubble read
    float rim = smoothstep(0.6, 0.93, r) * (1.0 - smoothstep(0.93, 1.0, r));
    float body = 0.06 * (1.0 - r);
    float spec = smoothstep(0.32, 0.0, length(uv - vec2(-0.34, 0.36)));
    float a = (rim * 0.85 + body + spec) * vAlpha * uOpacity;
    vec3 c = mix(uColor, vec3(1.0), clamp(spec + rim * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(c * a, a);
  }
`

/** GPU effervescence: rising micro-bubbles rendered as shaded point sprites (one draw call). */
export function Effervescence({
  count = 200,
  box = [4, 6, 3],
  position = [0, 0, 0],
  color = '#ffffff',
  size = 9,
  rise = 0.6,
  opacityRef,
  opacity = 1,
}: EffervescenceProps) {
  const dpr = useThree((s) => s.viewport.dpr)
  const mat = useRef<THREE.ShaderMaterial>(null)
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const p = new Float32Array(count * 3)
    const s = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * box[0]
      p[i * 3 + 1] = (Math.random() - 0.5) * box[1]
      p[i * 3 + 2] = (Math.random() - 0.5) * box[2]
      s[i * 3] = Math.random()
      s[i * 3 + 1] = Math.pow(Math.random(), 2.2)
      s[i * 3 + 2] = Math.random()
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(s, 3))
    return g
    // depend on the box values, not the (new every render) array identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, box[0], box[1], box[2]])
  useEffect(() => () => geo.dispose(), [geo])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBox: { value: new THREE.Vector3(...box) },
      uPixelRatio: { value: dpr },
      uSize: { value: size },
      uRise: { value: rise },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  useFrame((_, dt) => {
    if (!mat.current) return
    const u = mat.current.uniforms
    if (!still) u.uTime.value += Math.min(dt, 0.05)
    u.uPixelRatio.value = dpr
    u.uSize.value = size
    u.uRise.value = rise
    u.uColor.value.set(color)
    u.uOpacity.value = opacityRef ? opacityRef.current : opacity
  })
  return (
    <points geometry={geo} position={position} frustumCulled={false}>
      <shaderMaterial
        ref={mat}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
