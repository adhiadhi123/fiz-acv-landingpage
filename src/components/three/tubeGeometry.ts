import * as THREE from 'three'

/**
 * Master FIZ tube geometry (one instance shared by every flavour).
 *
 * Proportions measured from the supplied multi-angle sheets (body Ø 204 px = 1.0 unit):
 *   printed label 821 px -> 4.02   cap 88 px -> 0.43 (max Ø 225 px -> r 0.55)   base rim 0.05
 * Origin = geometric centre of the whole pack; overall height 4.5 units.
 *
 * Label UV layout matches production/scripts/build_labels.py:
 *   u = 0.5 front centre, u = 0.75 right side, u = 0 / 1 back centre (seam hidden at the back)
 */
export const TUBE = {
  radius: 0.5,
  bottom: -2.25,
  labelBottom: -2.2,
  labelTop: 1.82,
  capBottom: 1.8,
  top: 2.252,
  height: 4.5,
}

let cache: { label: THREE.BufferGeometry; cap: THREE.BufferGeometry; base: THREE.BufferGeometry } | null = null

function lathe(points: [number, number][], segments: number) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  )
}

function buildCap() {
  // profile, bottom -> top (outward normals)
  const profile: [number, number][] = [
    [0.501, 1.795],
    [0.526, 1.8],
    [0.532, 1.81],
    [0.533, 1.83],
    [0.533, 1.992], // broad, smooth tamper band
    [0.529, 2.01],
    [0.517, 2.018],
    [0.517, 2.033],
    [0.539, 2.041],
    [0.547, 2.052],
    [0.546, 2.069],
    [0.536, 2.078],
    [0.537, 2.089],
    [0.551, 2.099],
    [0.553, 2.116],
    [0.542, 2.129],
    [0.542, 2.143],
    [0.551, 2.152],
    [0.554, 2.169],
    [0.548, 2.189],
    [0.539, 2.211],
    [0.523, 2.233],
    [0.507, 2.247],
    [0.49, 2.2525],
    [0.3, 2.252],
    [0.12, 2.2505],
    [0.0, 2.25],
  ]
  const geo = lathe(profile, 192)
  geo.computeVertexNormals()
  geo.rotateY(Math.PI) // lathe seam (theta = 0 faces +z) -> hide it at the back
  return geo
}

function buildBase() {
  const profile: [number, number][] = [
    [0.0, -2.238],
    [0.3, -2.242],
    [0.43, -2.25],
    [0.475, -2.247],
    [0.494, -2.236],
    [0.5, -2.222],
    [0.5, -2.195],
  ]
  const geo = lathe(profile, 160)
  geo.computeVertexNormals()
  geo.rotateY(Math.PI)
  return geo
}

function buildLabel() {
  const h = TUBE.labelTop - TUBE.labelBottom
  const geo = new THREE.CylinderGeometry(TUBE.radius, TUBE.radius, h, 192, 1, true, Math.PI, Math.PI * 2)
  geo.translate(0, (TUBE.labelTop + TUBE.labelBottom) / 2, 0)
  return geo
}

export function getTubeGeometry() {
  if (!cache) cache = { label: buildLabel(), cap: buildCap(), base: buildBase() }
  return cache
}

/** Effervescent tablet: pressed disc with bevelled edges, planar-projected UVs. */
let tabletGeo: THREE.BufferGeometry | null = null
export function getTabletGeometry() {
  if (tabletGeo) return tabletGeo
  const R = 0.5
  const H = 0.13
  const b = 0.035
  const pts: [number, number][] = [[0, -H / 2]]
  // bottom bevel, side, top bevel (quarter-circle approximations)
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2)
    pts.push([R - b + Math.sin(a) * b, -H / 2 + b - Math.cos(a) * b])
  }
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2)
    pts.push([R - b + Math.cos(a) * b, H / 2 - b + Math.sin(a) * b])
  }
  pts.push([0, H / 2])
  const geo = lathe(pts, 96)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (2 * R) + 0.5, pos.getZ(i) / (2 * R) + 0.5)
  }
  geo.computeVertexNormals()
  tabletGeo = geo
  return geo
}
