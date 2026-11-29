import { Environment, Lightformer } from '@react-three/drei'

interface StudioProps {
  /** Coloured rim / environment accent */
  accent?: string
  /** Overall environment strength */
  intensity?: number
  /** Key light side: -1 = from the left (default), 1 = from the right */
  keySide?: 1 | -1
}

/**
 * Procedural product-photography studio (no external HDRI needed):
 *  - large softbox key light, soft fill, two vertical strip rims (one tinted with the
 *    flavour accent), overhead ring for the cap highlight.
 * Rendered into a small cube map used for physically based reflections, plus matching
 * direct lights so shading has a clear key/fill ratio.
 */
export function Studio({ accent = '#FFFFFF', intensity = 1, keySide = -1 }: StudioProps) {
  const k = keySide
  return (
    <>
      {/* re-bakes once when the accent changes (keyed), never per frame */}
      <Environment key={accent} resolution={256} frames={1} environmentIntensity={intensity}>
        <color attach="background" args={['#000000']} />
        {/* key softbox */}
        <Lightformer form="rect" intensity={2.6} color="#ffffff" position={[k * 4.5, 2.2, 5]} scale={[5, 7, 1]} />
        {/* narrow strip softbox: the crisp vertical highlight streak on the glossy label */}
        <Lightformer form="rect" intensity={5} color="#ffffff" position={[k * 2.6, 0.6, 6.5]} scale={[0.9, 11, 1]} />
        {/* fill */}
        <Lightformer form="rect" intensity={0.55} color="#f5f5f5" position={[-k * 6, 0, 4]} scale={[4, 6, 1]} />
        {/* rims: vertical strip softboxes behind the product */}
        <Lightformer form="rect" intensity={2.4} color={accent} position={[-k * 5, 0.5, -3.5]} scale={[0.8, 9, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[k * 5, 0.5, -3.5]} scale={[0.7, 9, 1]} />
        {/* overhead ring */}
        <Lightformer form="ring" intensity={1.4} color="#ffffff" position={[0, 7, 1]} rotation-x={Math.PI / 2} scale={3.5} />
        {/* floor bounce */}
        <Lightformer form="rect" intensity={0.25} color={accent} position={[0, -6, 2]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} />
      </Environment>
      <directionalLight position={[k * 4, 5, 6]} intensity={1.1 * intensity} color="#ffffff" />
      <directionalLight position={[-k * 5, 1, -5]} intensity={1.2 * intensity} color={accent} />
      <ambientLight intensity={0.06} />
    </>
  )
}
