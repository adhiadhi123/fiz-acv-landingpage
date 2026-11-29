"""
Section 05 - "Inside the Fizz" (Meet the Moment of FIZ). One continuous slow-motion macro shot:

  0-36    The Awakening  tablet descends toward a still water surface (camera just above water)
  36-60   contact        rings spread, the camera dives through the surface
  60-108  The Spark      under water: the tablet sinks and fizzes, bubbles stream upward
  108-149 The Reveal     green-apple colour diffuses through the water, camera pulls back

    blender -b --factory-startup --python production/blender/moment_dive.py -- [--scale 0.5 --frames 10,45,90,140]

Physically based: water IOR 1.333 with absorption, air bubbles at relative IOR 1/1.333 (silvery
total-internal-reflection rims), bubble rise speed grows with radius, ripples are travelling wave
packets with decay. Bubbles are computed analytically per frame (no cache), so any frame renders
on its own.
"""
import math
import random
import sys
import os

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fizlib as L  # noqa: E402

N_FRAMES = 150
IMPACT = 35.0
args = L.cli()
scene = L.reset(res=(1600, 900), samples=args.samples or 128, scale=args.scale, look="AgX - Medium High Contrast")
L.apply_overrides(scene, args)
scene.cycles.transmission_bounces = 10
scene.cycles.max_bounces = 12
scene.cycles.volume_step_rate = 2.0
scene.cycles.volume_max_steps = 256
scene.render.fps = 30

# ------------------------------------------------------------------------------------------
# water body: displaced top grid + skirt down to a flat bottom (closed mesh)
# ------------------------------------------------------------------------------------------
X0, X1, Y0, Y1, ZB = -9.0, 9.0, -9.0, 14.0, -8.0


def warp(u):  # denser sampling near the centre
    return np.sign(u) * np.abs(u) ** 1.7


NX, NY = 280, 300
ux = warp(np.linspace(-1, 1, NX))
uy = warp(np.linspace(-1, 1, NY))
gx = np.where(ux < 0, -ux * X0, ux * X1)
gy = np.where(uy < 0, -uy * Y0, uy * Y1)
GX, GY = np.meshgrid(gx, gy)  # (NY, NX)
top = np.stack([GX.ravel(), GY.ravel(), np.zeros(GX.size)], 1)
faces = []
for j in range(NY - 1):
    for i in range(NX - 1):
        a = j * NX + i
        faces.append((a, a + 1, a + NX + 1, a + NX))
# boundary loop (counter-clockwise from above)
loop = [i for i in range(NX)] + [j * NX + NX - 1 for j in range(1, NY)] + \
       [(NY - 1) * NX + i for i in range(NX - 2, -1, -1)] + [j * NX for j in range(NY - 2, 0, -1)]
nt = len(top)
bottom = np.array([[top[k][0], top[k][1], ZB] for k in loop])
for k in range(len(loop)):
    a, b = loop[k], loop[(k + 1) % len(loop)]
    faces.append((b, a, nt + k, nt + (k + 1) % len(loop)))
faces.append(tuple(nt + k for k in range(len(loop)))[::-1])
verts = np.vstack([top, bottom])
water = L.mesh_from("water", verts, faces)
water_mat = L.mat_water("water", absorb=(0.9, 0.965, 0.975, 1), density=0.035)
water.data.materials.append(water_mat)
absorb_node = water_mat.node_tree.nodes[water_mat["absorb_node"]]
import bmesh  # noqa: E402

bm = bmesh.new()
bm.from_mesh(water.data)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(water.data)
bm.free()
water.data.shade_smooth()
base_co = np.empty(len(water.data.vertices) * 3, dtype=np.float32)
water.data.vertices.foreach_get("co", base_co)
base_co = base_co.reshape(-1, 3)
R2 = GX ** 2 + GY ** 2


def surface_height(f):
    """Water height field (NY, NX) at frame f."""
    t = f / 30.0
    h = 0.0045 * np.sin(GX * 2.1 + GY * 0.7 + t * 1.3) + 0.0035 * np.sin(-GX * 1.3 + GY * 2.6 + t * 1.7) \
        + 0.002 * np.sin(GX * 5.3 - GY * 3.1 + t * 2.9)
    dt = f - IMPACT
    if dt > 0:
        r = np.sqrt(R2)
        for lag, amp, K in ((0.0, 0.045, 15.0), (7.0, 0.028, 19.0), (14.0, 0.016, 23.0)):
            d = dt - lag
            if d <= 0:
                continue
            Rr = 0.42 + 0.05 * d
            W = 0.18 + 0.012 * d
            A = amp * math.exp(-d / 55.0) / math.sqrt(1 + Rr)
            h += A * np.exp(-((r - Rr) / W) ** 2) * np.cos(K * (r - Rr))
        # the brief dimple where the tablet goes in
        h -= 0.05 * math.exp(-((dt - 5) / 4.0) ** 2) * np.exp(-(r / 0.55) ** 2)
    return h


def update_water(f):
    co = base_co.copy()
    co[:nt, 2] = surface_height(f).ravel()
    water.data.vertices.foreach_set("co", co.ravel())
    water.data.update()


# ------------------------------------------------------------------------------------------
# tablet
# ------------------------------------------------------------------------------------------
tablet = L.tablet_mesh("tablet", R=0.5, H=0.17)
tablet_mat = L.mat_tablet("tablet", speck="#86ad35")
tablet.data.materials.append(tablet_mat)
tab_bsdf = tablet_mat.node_tree.nodes["Principled BSDF"]


def tablet_state(f):
    if f <= IMPACT:
        z = 0.86 - 0.77 * (f / IMPACT) ** 1.55
    else:
        z = L.track([(IMPACT, 0.09), (47, -0.32), (75, -0.78), (108, -1.08), (149, -1.3)], f)
    tilt = L.track([(0, 0.42), (IMPACT, 0.24), (70, 0.5), (149, 0.95)], f)
    spin = L.track([(0, 0.2), (149, 1.25)], f)
    s = L.track([(0, 1.0), (92, 1.0), (149, 0.6)], f)
    return Vector((0.0, 0.0, z)), Euler((tilt, 0.12 * math.sin(f / 23), spin)), s


def update_tablet(f):
    loc, rot, s = tablet_state(f)
    tablet.location = loc
    tablet.rotation_euler = rot
    tablet.scale = (s, s, s)
    # once wet, the surface darkens slightly and loses its chalkiness
    wet = L.ramp(f, IMPACT, IMPACT + 20)
    tab_bsdf.inputs["Roughness"].default_value = 0.78 - 0.28 * wet


# ------------------------------------------------------------------------------------------
# bubbles: deterministic per-bubble parameters, positions evaluated analytically per frame
# ------------------------------------------------------------------------------------------
bubble_mat = L.mat_bubble()
bubbles = L.point_cloud_object("bubbles", bubble_mat)
rnd = random.Random(1234)


def rate(f):
    if f < IMPACT:
        return 0
    if f < IMPACT + 9:
        return 150
    return int(L.track([(IMPACT + 9, 45), (62, 60), (95, 115), (149, 80)], f))


def surface_point(rnd_):
    """Random point + outward normal on the tablet (local units, R=0.5, H=0.17)."""
    a = rnd_.random()
    th = rnd_.uniform(0, 2 * math.pi)
    if a < 0.6:  # faces
        rr = 0.47 * math.sqrt(rnd_.random())
        side = 1 if rnd_.random() < 0.5 else -1
        return Vector((rr * math.cos(th), rr * math.sin(th), side * 0.085)), Vector((0, 0, side))
    zz = rnd_.uniform(-0.07, 0.07)
    return Vector((0.5 * math.cos(th), 0.5 * math.sin(th), zz)), Vector((math.cos(th), math.sin(th), 0))


BUB = []
for f in range(int(IMPACT), N_FRAMES + 1):
    for k in range(rate(f)):
        p, nrm = surface_point(rnd)
        loc, rot, s = tablet_state(f + rnd.random())
        M = Matrix.LocRotScale(loc, rot.to_quaternion(), Vector((s, s, s)))
        wp = M @ p
        wn = (rot.to_matrix() @ nrm).normalized()
        tiny = rnd.random() < 0.45
        if f < IMPACT + 9 and rnd.random() < 0.2:
            r0 = rnd.uniform(0.018, 0.05)  # air trapped as the tablet goes under
        elif tiny:
            r0 = rnd.uniform(0.0025, 0.0065)
        else:
            r0 = 0.006 + 0.026 * rnd.random() ** 2.4
        BUB.append((
            f + rnd.random(), wp.x, wp.y, wp.z, wn.x, wn.y, wn.z, r0,
            rnd.uniform(0.004, 0.02),             # outward kick
            rnd.uniform(0.0, 0.035 if not tiny else 0.06),  # wobble amplitude
            rnd.uniform(0.08, 0.3),               # wobble frequency
            rnd.uniform(0, 6.283),                # phase
            1.0 if tiny else 0.0,
        ))
BUB = np.array(BUB, dtype=np.float64)
print(f"[FIZ] bubbles spawned: {len(BUB)}")


def update_bubbles(f):
    b = BUB[BUB[:, 0] <= f]
    if len(b) == 0:
        L.set_points(bubbles, [], [])
        return
    age = f - b[:, 0]
    r0 = b[:, 7]
    tiny = b[:, 12]
    r = r0 * (1 + 0.004 * age)
    vz = 0.006 + 0.75 * r  # slow-motion terminal velocity, larger bubbles rise faster
    vz = np.where(tiny > 0, vz * 0.55, vz)
    rise = vz * (age - 5.0 * (1 - np.exp(-age / 5.0)))
    kick = b[:, 8] * 6.0 * (1 - np.exp(-age / 6.0))
    wob = b[:, 9] * np.minimum(1.0, age / 12.0)
    ph = b[:, 11] + age * b[:, 10]
    x = b[:, 1] + b[:, 4] * kick + wob * np.sin(ph)
    y = b[:, 2] + b[:, 5] * kick + wob * np.cos(ph * 0.83)
    z = b[:, 3] + b[:, 6] * kick + rise
    alive = z < -r * 1.2
    pts = np.stack([x, y, z], 1)[alive]
    L.set_points(bubbles, pts, r[alive])


# ------------------------------------------------------------------------------------------
# colour diffusion: a noise-driven volume that grows from the tablet
# ------------------------------------------------------------------------------------------
bpy.ops.mesh.primitive_cube_add(size=1.0)
dye = bpy.context.object
dye.name = "dye"
dye.scale = (9.0, 9.0, 6.0)
dye_mat = L.material("dye")
n = L.NT(dye_mat)
n.nodes.remove(n.principled())
tc = n.new("ShaderNodeTexCoord")
mapn = n.new("ShaderNodeVectorMath", operation="MULTIPLY")
mapn.inputs[1].default_value = (9.0, 9.0, 6.0)
n.link(tc.outputs["Object"], mapn.inputs[0])
offset = n.new("ShaderNodeVectorMath", operation="SUBTRACT")
n.link(mapn.outputs[0], offset.inputs[0])
dist = n.new("ShaderNodeVectorMath", operation="LENGTH")
n.link(offset.outputs[0], dist.inputs[0])
noise = n.new("ShaderNodeTexNoise", noise_dimensions="4D", in_Scale=0.55, in_Detail=7.0, in_Roughness=0.62)
n.link(offset.outputs[0], noise.inputs["Vector"])
radius_v = n.new("ShaderNodeValue")
strength_v = n.new("ShaderNodeValue")
fall = n.new("ShaderNodeMapRange", in_To__Min=1.0, in_To__Max=0.0, interpolation_type="SMOOTHSTEP")
n.link(dist.outputs["Value"], fall.inputs[0])
n.link(n.math("MULTIPLY", radius_v.outputs[0], 0.25), fall.inputs["From Min"])
n.link(radius_v.outputs[0], fall.inputs["From Max"])
wisps = n.new("ShaderNodeMapRange", in_From__Min=0.42, in_From__Max=0.72, in_To__Min=0.0, in_To__Max=1.0)
n.link(noise.outputs["Fac"], wisps.inputs[0])
dens = n.math("MULTIPLY", n.math("MULTIPLY", fall.outputs[0], wisps.outputs[0]), strength_v.outputs[0])
vol = n.new("ShaderNodeVolumePrincipled")
vol.inputs["Color"].default_value = (0.42, 0.72, 0.22, 1)
vol.inputs["Absorption Color"].default_value = (0.3, 0.62, 0.08, 1)
vol.inputs["Anisotropy"].default_value = 0.35
n.link(dens, vol.inputs["Density"])
n.link(vol.outputs[0], n.output().inputs["Volume"])
dye.data.materials.append(dye_mat)
dye_noise = noise


def update_dye(f):
    loc, _, _ = tablet_state(f)
    dye.location = loc + Vector((0, 0, 0.6))
    offset.inputs[1].default_value = (0.0, 0.0, -0.6)
    k = L.ramp(f, 104, 149)
    radius_v.outputs[0].default_value = 0.25 + 4.6 * k ** 0.8
    strength_v.outputs[0].default_value = 0.0 if f < 104 else 0.16 * L.ramp(f, 104, 122) * (1 - 0.3 * L.ramp(f, 132, 149))
    dye_noise.inputs["W"].default_value = f * 0.018
    # the whole glass of water takes on the flavour colour
    g = L.ramp(f, 112, 149)
    absorb_node.inputs["Color"].default_value = L.lerp((0.9, 0.965, 0.975, 1.0), (0.76, 0.93, 0.56, 1.0), g)
    absorb_node.inputs["Density"].default_value = 0.035 + 0.1 * g
    BACK_EM.inputs["Strength"].default_value = 1.0 - 0.5 * g
    SKY_EM.inputs["Strength"].default_value = 1.6 - 0.6 * g
    dye.hide_render = f < 104


# ------------------------------------------------------------------------------------------
# studio: black void, a dark teal horizon, softboxes above, rim lights under water
# ------------------------------------------------------------------------------------------
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 42, 0), rotation=(math.radians(90), 0, 0))
back = bpy.context.object
back.scale = (110, 60, 1)
bmat = L.material("backdrop")
n = L.NT(bmat)
n.nodes.remove(n.principled())
tc = n.new("ShaderNodeTexCoord")
grad = n.new("ShaderNodeTexGradient", gradient_type="SPHERICAL")
mp = n.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (2.2, 3.4, 1.0)
n.link(tc.outputs["Generated"], mp.inputs[0])
mp.inputs["Location"].default_value = (-1.1, -1.7, 0)
n.link(mp.outputs[0], grad.inputs[0])
cr = n.ramp(grad.outputs["Fac"], [(0.0, (0, 0, 0, 1)), (0.45, L.hex_rgb("#0f221c")), (1.0, L.hex_rgb("#4f8370"))])
em = n.new("ShaderNodeEmission", in_Strength=1.0)
n.link(cr.outputs[0], em.inputs["Color"])
n.link(em.outputs[0], n.output().inputs["Surface"])
back.data.materials.append(bmat)
BACK_EM = em

lights = [
    L.area("top", (0.0, 0.6, 5.5), (0, 0, -1), (5.0, 5.0), 1050, (1.0, 0.99, 0.97)),
    L.area("key", (-2.6, -2.4, 2.1), (0, 0, 0.6), (2.0, 2.0), 210, (1.0, 0.97, 0.93)),
    L.area("rimTop", (1.9, 2.3, 1.5), (0, 0, 0.6), (0.8, 2.4), 260, (0.93, 0.98, 1.0)),
    # under water: point-like spots, so bubbles get crisp sparkles instead of big rectangles
    L.spot("rimL", (-2.4, 2.0, -0.9), (0, 0, -1.0), 950, (0.92, 0.98, 1.0), 70, 0.9, 0.22),
    L.spot("rimR", (2.5, 2.2, -1.2), (0, 0, -1.1), 1100, (0.95, 1.0, 0.96), 70, 0.9, 0.22),
    L.spot("fill", (0.6, -2.8, -2.3), (0, 0, -1.0), 160, (0.9, 0.97, 1.0), 80, 1.0, 0.6),
]
for li in lights:
    li.visible_camera = False
    li.visible_transmission = False
for li in lights[:3]:
    li.visible_glossy = False  # softboxes above water must not print hard rectangles on the surface

# soft-edged horizon panel: reflects in the water as a luminous band (no hard light shapes)
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 22.0, 1.1), rotation=(math.radians(90), 0, 0))
hz = bpy.context.object
hz.scale = (54, 0.9, 1)
hz.visible_camera = False
hz.visible_transmission = False
hz.visible_diffuse = False
hmat = L.material("horizon")
n = L.NT(hmat)
n.nodes.remove(n.principled())
tc = n.new("ShaderNodeTexCoord")
sep = n.new("ShaderNodeSeparateXYZ")
n.link(tc.outputs["Generated"], sep.inputs[0])
vy = n.math("SINE", n.math("MULTIPLY", sep.outputs["Y"], math.pi))
vx = n.math("POWER", n.math("SINE", n.math("MULTIPLY", sep.outputs["X"], math.pi)), 0.6)
em = n.new("ShaderNodeEmission", in_Color=(0.85, 0.97, 0.93, 1))
n.link(n.math("MULTIPLY", n.math("MULTIPLY", n.math("POWER", vy, 2.0), vx), 1.5), em.inputs["Strength"])
n.link(em.outputs[0], n.output().inputs["Surface"])
hz.data.materials.append(hmat)
backdrop_em = None

# soft overhead "sky": what Snell's window shows from under water (no hard light shapes)
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 1.0, 7.0))
sky = bpy.context.object
sky.scale = (22, 22, 1)
sky.rotation_euler = (math.radians(180), 0, 0)
smat = L.material("sky")
n = L.NT(smat)
n.nodes.remove(n.principled())
tc = n.new("ShaderNodeTexCoord")
g = n.new("ShaderNodeTexGradient", gradient_type="SPHERICAL")
mp = n.new("ShaderNodeMapping")
mp.inputs["Location"].default_value = (-1.0, -1.0, 0)
mp.inputs["Scale"].default_value = (2.0, 2.0, 1.0)
n.link(tc.outputs["Generated"], mp.inputs[0])
n.link(mp.outputs[0], g.inputs[0])
cr = n.ramp(g.outputs["Fac"], [(0.0, (0, 0, 0, 1)), (0.55, L.hex_rgb("#1e2e2a")), (1.0, L.hex_rgb("#b9d8cf"))])
em = n.new("ShaderNodeEmission", in_Strength=1.6)
n.link(cr.outputs[0], em.inputs["Color"])
n.link(em.outputs[0], n.output().inputs["Surface"])
sky.data.materials.append(smat)
SKY_EM = em

# ------------------------------------------------------------------------------------------
# camera path
# ------------------------------------------------------------------------------------------
cam = L.camera("cam", lens=args.lens or 50, fstop=2.4)
CAM = [
    (0, (0.0, -3.7, 0.24)), (24, (0.02, -3.45, 0.2)), (IMPACT, (0.0, -3.25, 0.15)), (40, (0.0, -3.1, 0.07)),
    (42, (0.0, -3.05, -0.09)), (56, (0.12, -2.72, -0.52)), (90, (0.52, -2.12, -0.95)), (118, (0.3, -2.3, -1.2)),
    (149, (-0.1, -4.7, -1.12)),
]
TGT = [
    (0, (0.0, 0.0, 0.44)), (24, (0.0, 0.0, 0.34)), (IMPACT, (0.0, 0.0, 0.14)), (43, (0.0, 0.0, -0.2)),
    (56, (0.0, 0.0, -0.52)), (90, (0.0, 0.0, -0.98)), (118, (0.0, 0.0, -1.18)), (149, (0.0, 0.0, -0.62)),
]
FST = [(0, 2.4), (IMPACT, 2.2), (60, 2.8), (100, 2.4), (149, 4.0)]


def update_camera(f):
    loc = L.track_cr(CAM, f)
    tgt = L.track_cr(TGT, f)
    tl, _, _ = tablet_state(f)
    L.place_camera(cam, loc, tgt, focus=(Vector(loc) - tl).length - 0.1)
    cam.data.dof.aperture_fstop = L.track(FST, f)


def update(f):
    update_tablet(f)
    update_water(f)
    update_bubbles(f)
    update_dye(f)
    update_camera(f)


L.render_frames(scene, L.parse_frames(args.frames, N_FRAMES), args.out or "moment", update, force=args.force)
