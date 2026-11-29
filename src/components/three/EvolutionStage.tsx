import { useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { FizTube } from './FizTube'
import { Studio } from './Studio'

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

/**
 * Chapter 02, scenes 3-4: the Green Apple tube emerges from below through a light sweep,
 * decelerating out of a 1¼ turn, then settles in a clean studio (contact shadow, soft floor light).
 * `progress` (0..1) is the tube phase of the section, written by ScrollTrigger - read per frame,
 * never through React state.
 */
export function EvolutionStage({ progress, mobile }: { progress: MutableRefObject<number>; mobile: boolean }) {
  const tube = useRef<THREE.Group>(null)
  const sweep = useRef<THREE.SpotLight>(null)
  const camera = useThree((s) => s.camera)
  const scale = mobile ? 0.8 : 1

  useFrame((state) => {
    const p = progress.current
    const rise = ease(p / 0.42) // emergence
    const settle = smooth((p - 0.5) / 0.4) // into the studio
    const t = state.clock.elapsedTime
    if (tube.current) {
      // the turn is driven by scroll only; once landed, a single slow, shallow float
      tube.current.position.set(0, -7.2 * (1 - rise) + 0.02 * Math.sin(t * 0.6) * settle + (mobile ? 0.5 : 0.15), 0)
      tube.current.rotation.set(0.03 * (1 - settle), -Math.PI * 2.5 * (1 - rise) - 0.32, -0.04 * (1 - rise))
    }
    if (sweep.current) {
      // a hard light passes over the label as the product arrives, then softens
      sweep.current.position.x = THREE.MathUtils.lerp(-7, 6, smooth((p - 0.1) / 0.45))
      sweep.current.intensity = 180 * Math.sin(Math.PI * smooth((p - 0.08) / 0.5))
    }
    // camera: close on the emergence, pulling back into the studio
    camera.position.set(0, 0.35 + 0.4 * settle, 11.2 + 2.2 * settle)
    camera.lookAt(0, 0.1 - 0.35 * settle, 0)
  })

  return (
    <>
      <Studio accent="#D9F99D" intensity={1.05} />
      <spotLight ref={sweep} position={[-7, 4, 6]} angle={0.32} penumbra={0.7} intensity={0} color="#ffffff" />
      <group ref={tube} scale={scale}>
        <FizTube flavour="green-apple" />
      </group>
      <ContactShadows position={[0, -2.27 * scale + (mobile ? 0.5 : 0.15), 0]} opacity={0.6} scale={9} blur={2.6} far={3} frames={Infinity} />
    </>
  )
}
