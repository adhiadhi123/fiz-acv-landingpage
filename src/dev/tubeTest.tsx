/** Dev-only quality checkpoint: renders the master tube from several angles. Not in the build. */
import { createRoot } from 'react-dom/client'
import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import * as THREE from 'three'
import { FizTube } from '../components/three/FizTube'
import { Studio } from '../components/three/Studio'
import type { FlavourId } from '../data/flavours'

const q = new URLSearchParams(location.search)
const flavour = (q.get('f') ?? 'green-apple') as FlavourId
const angles = (q.get('a') ?? '0,-90,180,90').split(',').map(Number)
const tilt = THREE.MathUtils.degToRad(Number(q.get('tilt') ?? 0))
if (q.get('bg') === 'none') for (const el of [document.documentElement, document.body, document.getElementById('root')!]) el.style.background = 'transparent'

createRoot(document.getElementById('root')!).render(
  <Canvas dpr={Number(q.get('dpr') ?? 1)} gl={{ alpha: true }} camera={{ fov: 26, position: [0, 0, 16] }}
    onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.05 }}>
    <Suspense fallback={null}>
      <Studio />
      {angles.map((a, i) => (
        <FizTube key={i} flavour={flavour} position={[(i - (angles.length - 1) / 2) * 1.9, 0, 0]}
          rotation={[0, THREE.MathUtils.degToRad(-a), tilt]} />
      ))}
    </Suspense>
  </Canvas>,
)
