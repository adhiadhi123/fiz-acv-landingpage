import { useMemo, type Ref } from 'react'
import { useLoader, useThree, type ThreeElements } from '@react-three/fiber'
import * as THREE from 'three'
import { assets, type FlavourId } from '../../data/flavours'
import { getTubeGeometry } from './tubeGeometry'

type GroupProps = Omit<ThreeElements['group'], 'ref'>

export interface FizTubeProps extends GroupProps {
  flavour: FlavourId
  /** 1k label for background / supporting products, 2k for hero & inspection */
  lowRes?: boolean
  /** 512 px label: products that are only ever seen optically blurred (hero depth layers) */
  tiny?: boolean
  ref?: Ref<THREE.Group>
  /** 0..1 — lets scenes fade a tube in/out without swapping materials */
  opacity?: number
}

const capColor = new THREE.Color('#fdfdfb')
/** the printed disc on the cap top: radius 0.86 of the cap, a hair above its flat face */
let capDisc: THREE.CircleGeometry | null = null
const getCapDisc = () => {
  if (!capDisc) {
    capDisc = new THREE.CircleGeometry(0.47, 96)
    capDisc.rotateX(-Math.PI / 2) // image top -> back of the tube, so the print reads from the front
    capDisc.translate(0, 2.2534, 0)
  }
  return capDisc
}

/* ---- textures --------------------------------------------------------------------------
 * Labels and cap prints load as ImageBitmaps: decoded off the main thread and flipped during
 * decode, so the GPU upload is a plain copy. (drei's useTexture uploads every texture
 * synchronously on mount from an <img>, with a CPU decode + flip per texture: the flavour
 * stage's 20 textures cost a 1.5 s freeze on arrival.) Uploads happen one per frame in
 * SceneCanvas's warm-up. Safari's createImageBitmap options are unreliable: standard loader. */
const BITMAPS =
  typeof createImageBitmap !== 'undefined' && !/^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent)
export const Loader = (BITMAPS ? THREE.ImageBitmapLoader : THREE.TextureLoader) as typeof THREE.TextureLoader
export const configure = (l: THREE.Loader) => {
  if (BITMAPS) (l as unknown as THREE.ImageBitmapLoader).setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
}
/** one THREE.Texture per URL, shared by every tube and every canvas */
const textures = new Map<string, THREE.Texture>()
export function textureFor(url: string, src: unknown, anisotropy: number) {
  let t = textures.get(url)
  if (!t) {
    if (src instanceof THREE.Texture) t = src
    else {
      t = new THREE.Texture(src as ImageBitmap)
      t.flipY = false // flipped at decode
    }
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = THREE.RepeatWrapping
    t.anisotropy = anisotropy
    t.needsUpdate = true
    textures.set(url, t)
  }
  return t
}

/**
 * Photoreal FIZ tube: shared master geometry + per-flavour reconstructed label texture.
 * Materials are physically based: printed glossy label over plastic (clearcoat), satin cap.
 */
export function FizTube({ flavour, lowRes = false, tiny = false, ref, opacity = 1, ...props }: FizTubeProps) {
  const a = assets(flavour)
  const labelUrl = tiny ? a.labelTiny : lowRes ? a.labelLow : a.label
  const [labelSrc, capSrc] = useLoader(Loader, [labelUrl, a.cap], configure) as unknown[]
  const gl = useThree((s) => s.gl)
  const maxAniso = gl.capabilities.getMaxAnisotropy()
  // crisp label text at grazing angles
  const map = useMemo(() => textureFor(labelUrl, labelSrc, maxAniso), [labelUrl, labelSrc, maxAniso])
  const capMap = useMemo(() => textureFor(a.cap, capSrc, Math.min(8, maxAniso)), [a.cap, capSrc, maxAniso])
  const disc = useMemo(getCapDisc, [])
  const { label, cap, base } = getTubeGeometry()

  const transparent = opacity < 1
  return (
    <group ref={ref} {...props}>
      <mesh geometry={label} dispose={null}>
        <meshPhysicalMaterial
          map={map}
          roughness={0.42}
          metalness={0}
          clearcoat={0.35}
          clearcoatRoughness={0.18}
          specularIntensity={0.45}
          envMapIntensity={1}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>
      <mesh geometry={cap} dispose={null}>
        <meshPhysicalMaterial
          color={capColor}
          roughness={0.38}
          clearcoat={0.35}
          clearcoatRoughness={0.3}
          sheen={0.25}
          sheenRoughness={0.6}
          envMapIntensity={0.85}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>
      <mesh geometry={disc} dispose={null}>
        <meshPhysicalMaterial
          map={capMap}
          alphaTest={0.5}
          roughness={0.45}
          clearcoat={0.25}
          clearcoatRoughness={0.25}
          envMapIntensity={0.8}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>
      <mesh geometry={base} dispose={null}>
        <meshPhysicalMaterial
          color={capColor}
          roughness={0.35}
          clearcoat={0.4}
          envMapIntensity={0.8}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>
    </group>
  )
}

export type LabelRes = boolean | 'tiny'
const labelFor = (id: FlavourId, res: LabelRes) => (res === 'tiny' ? assets(id).labelTiny : res ? assets(id).labelLow : assets(id).label)

/** Preload label textures (e.g. the hero set, before the hero canvas mounts). `res`: false = 2k,
 *  true = 1k, 'tiny' = 512 px */
export function preloadLabels(ids: FlavourId[], res: LabelRes = false) {
  ids.forEach((id) => {
    useLoader.preload(Loader, [labelFor(id, res), assets(id).cap], configure)
  })
}
