"""
Section 03 - "The Art of Transformation". Black studio, one continuous shot:

  0-48    The Traditional Liquid   suspended amber apple cider vinegar: a slowly twisting liquid
                                   form with orbiting droplets and trapped micro-bubbles, golden
                                   back light
  48-100  The Transformation       droplets merge, the form gathers and settles into a disc; the
                                   material condenses from clear amber into pressed powder
  100-149 the tablet               the finished effervescent tablet turns to camera under a
                                   neutral light sweep, then tilts away (hand-off to the WebGL tube)

Artistic transition only - it does not depict how the product is manufactured.

    blender -b --factory-startup --python production/blender/evolution_transform.py -- [--scale 0.5 --frames 0,40,80,120]
"""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fizlib as L  # noqa: E402

N_FRAMES = 150
args = L.cli()
scene = L.reset(res=(1600, 900), samples=args.samples or 96, scale=args.scale, look="AgX - Punchy")
scene.cycles.transmission_bounces = 14
scene.cycles.max_bounces = 16
scene.render.fps = 30

# ------------------------------------------------------------------------------------------
# the liquid / tablet body: one dense sphere whose vertices are re-positioned every frame
# ------------------------------------------------------------------------------------------
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1.0)
body = bpy.context.object
body.name = "body"
bpy.ops.object.shade_smooth()
BASE = np.empty(len(body.data.vertices) * 3, dtype=np.float64)
body.data.vertices.foreach_get("co", BASE)
BASE = BASE.reshape(-1, 3)
DIRS = BASE / np.linalg.norm(BASE, axis=1, keepdims=True)

TAB_R, TAB_HH, TAB_N = 1.0, 0.17, 9.0
_xy = np.sqrt(DIRS[:, 0] ** 2 + DIRS[:, 1] ** 2)
_den = ((_xy / TAB_R) ** TAB_N + (np.abs(DIRS[:, 2]) / TAB_HH) ** TAB_N) ** (1 / TAB_N)
TABLET = DIRS / _den[:, None]
# slightly domed faces, like a real pressed tablet
TABLET[:, 2] += np.sign(TABLET[:, 2]) * 0.018 * (1 - np.clip(_xy / np.maximum(_den, 1e-6) / TAB_R, 0, 1) ** 2)

rnd = random.Random(5)
SEEDS = [Vector((rnd.uniform(-50, 50), rnd.uniform(-50, 50), rnd.uniform(-50, 50))) for _ in range(3)]


def liquid_shape(f):
    """A free-floating disc of liquid wobbling in its natural oscillation modes (saddle and
    trefoil modes of a free drop), with fine organic surface detail."""
    t = f / 30.0
    p = BASE * np.array([1.5, 1.5, 0.36])
    ang = np.arctan2(p[:, 1], p[:, 0])
    rr = np.sqrt(p[:, 0] ** 2 + p[:, 1] ** 2) / 1.5
    # in-plane rim modes
    k = 1 + 0.07 * np.sin(2 * ang + t * 0.8) + 0.045 * np.sin(3 * ang - t * 1.1) + 0.025 * np.sin(5 * ang + t * 1.7)
    p[:, 0] *= k
    p[:, 1] *= k
    # out-of-plane saddle / trefoil modes (strongest at the rim)
    p[:, 2] += (0.2 * np.sin(2 * ang + t * 0.9 + 0.6) + 0.11 * np.sin(3 * ang - t * 1.25)) * rr ** 2.2
    d = np.empty(len(p))
    o1 = SEEDS[0] + Vector((t * 0.25, -t * 0.12, t * 0.18))
    o2 = SEEDS[1] + Vector((-t * 0.4, t * 0.3, t * 0.25))
    for i, v in enumerate(p):
        d[i] = 0.07 * noise.noise(Vector(v * 1.3) + o1) + 0.025 * noise.noise(Vector(v * 3.4) + o2)
    return p + DIRS * d[:, None]


def body_state(f):
    m = L.ramp(f, 44, 90)  # shape morph liquid -> tablet
    k = L.ramp(f, 70, 106)  # crystallisation front sweeps across
    return m, k


def update_body(f):
    m, _ = body_state(f)
    if m < 1.0:
        p = liquid_shape(f) * (1 - m) + TABLET * m
    else:
        p = TABLET
    body.data.vertices.foreach_set("co", p.astype(np.float32).ravel())
    body.data.update()
    # orientation: drifting while liquid, then the tablet turns toward camera and away again
    rx = L.track([(0, 0.25), (50, 0.1), (98, 1.05), (118, 1.25), (134, 1.12), (149, 0.35)], f)
    rz = L.track([(0, -0.25), (60, 0.15), (149, 0.9)], f)
    ry = L.track([(0, 0.0), (98, -0.1), (149, 0.18)], f)
    body.rotation_euler = (rx, ry, rz)
    body.location = (0, 0, L.track([(0, 0.0), (100, 0.0), (149, 0.15)], f))


# material: amber liquid and pressed tablet powder, mixed by a single factor
mat = L.material("transform")
n = L.NT(mat)
amber = n.principled()
L.set_inputs(amber, {"Base Color": L.hex_rgb("#fff3dc"), "Roughness": 0.0, "IOR": 1.345, "Transmission Weight": 1.0})
tab = n.nodes.new("ShaderNodeBsdfPrincipled")
L.tablet_shader(n, speck="#86ad35", scale=0.55, bsdf=tab)
mix = n.new("ShaderNodeMixShader")
mixv = n.new("ShaderNodeValue")
_tc = n.new("ShaderNodeTexCoord")
_nz = n.new("ShaderNodeTexNoise", in_Scale=1.6, in_Detail=6.0, in_Roughness=0.6)
n.link(_tc.outputs["Object"], _nz.inputs["Vector"])
_sx = n.new("ShaderNodeSeparateXYZ")
n.link(_tc.outputs["Object"], _sx.inputs[0])
# front position: noise + a diagonal bias, compared against the animated threshold
_field = n.math("ADD", n.math("MULTIPLY", _nz.outputs["Fac"], 0.7), n.math("MULTIPLY", n.math("ADD", _sx.outputs["X"], 1.6), 0.18))
_front = n.new("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
n.link(_field, _front.inputs[0])
n.link(n.math("SUBTRACT", mixv.outputs[0], 0.04), _front.inputs["From Min"])
n.link(n.math("ADD", mixv.outputs[0], 0.04), _front.inputs["From Max"])
_front.inputs["To Min"].default_value = 0.0
_front.inputs["To Max"].default_value = 1.0
n.link(_front.outputs[0], mix.inputs[0])
n.link(amber.outputs[0], mix.inputs[1])
n.link(tab.outputs[0], mix.inputs[2])
n.link(mix.outputs[0], n.output().inputs["Surface"])
vol = n.new("ShaderNodeVolumeAbsorption")
vol.inputs["Color"].default_value = (0.985, 0.76, 0.24, 1)
voldens = n.new("ShaderNodeValue")
n.link(voldens.outputs[0], vol.inputs["Density"])
n.link(vol.outputs[0], n.output().inputs["Volume"])
body.data.materials.append(mat)

# ------------------------------------------------------------------------------------------
# droplets orbiting the liquid and trapped micro-bubbles
# ------------------------------------------------------------------------------------------
drop_mat = L.mat_amber("drops", color="#fff3dc", absorb=(0.985, 0.76, 0.24, 1), density=4.0)
DROPS = []
for i in range(26):
    r = 0.025 + 0.11 * rnd.random() ** 2.2
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=1.0)
    d = bpy.context.object
    d.name = f"drop{i}"
    bpy.ops.object.shade_smooth()
    d.data.materials.append(drop_mat)
    DROPS.append(dict(obj=d, r=r, a=rnd.uniform(2.0, 3.2), b=rnd.uniform(1.6, 2.6), ph=rnd.uniform(0, 6.28),
                      sp=rnd.uniform(0.18, 0.4) * (1 if rnd.random() < 0.7 else -1), tilt=rnd.uniform(-0.7, 0.7),
                      z=rnd.uniform(-0.5, 0.5), stretch=rnd.uniform(1.0, 1.5)))


def update_drops(f):
    t = f / 30.0
    gather = L.ramp(f, 40, 84)
    for i, d in enumerate(DROPS):
        o = d["obj"]
        # each drop merges at its own moment
        g = L.ramp(f, 40 + (i % 9) * 3, 70 + (i % 9) * 3)
        ang = d["ph"] + t * d["sp"]
        rad = 1 - g
        x = math.cos(ang) * d["a"] * rad
        y = math.sin(ang) * d["b"] * rad
        z = (d["z"] + math.sin(ang * 1.3) * 0.25) * rad + math.sin(ang) * d["tilt"] * rad
        o.location = (x, y, z)
        s = d["r"] * (1 - g) ** 0.6
        o.scale = (s * d["stretch"], s, s / d["stretch"] ** 0.5)
        o.rotation_euler = (0, 0, ang + math.pi / 2)
        o.hide_render = s < 0.004 or gather >= 1.0


bub_mat = L.mat_bubble("micro")
L.set_inputs(bub_mat.node_tree.nodes["Principled BSDF"], {"IOR": 1 / 1.345})
micro = L.point_cloud_object("micro", bub_mat)
MB = np.array([[rnd.uniform(-1.1, 1.1), rnd.uniform(-1.1, 1.1), rnd.uniform(-0.2, 0.2), rnd.uniform(0.006, 0.026),
                rnd.uniform(0, 6.28)] for _ in range(70)])


def update_micro(f):
    m, _ = body_state(f)
    if m > 0.45:
        L.set_points(micro, [], [])
        return
    t = f / 30.0
    p = MB[:, :3].copy()
    p[:, 0] += 0.05 * np.sin(t * 0.7 + MB[:, 4])
    p[:, 2] += 0.04 * np.cos(t * 0.9 + MB[:, 4])
    # follow the body's rotation
    R = np.array(body.rotation_euler.to_matrix())
    p = p * (1 - m) @ R.T
    L.set_points(micro, p, MB[:, 3] * (1 - m / 0.45))


# ------------------------------------------------------------------------------------------
# studio: black, a warm glow panel behind the liquid, rims; light turns neutral for the tablet
# ------------------------------------------------------------------------------------------
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 9, 0), rotation=(math.radians(90), 0, 0))
back = bpy.context.object
back.scale = (26, 16, 1)
bm_ = L.material("glow")
n = L.NT(bm_)
n.nodes.remove(n.principled())
tc = n.new("ShaderNodeTexCoord")
g = n.new("ShaderNodeTexGradient", gradient_type="SPHERICAL")
mp = n.new("ShaderNodeMapping")
mp.inputs["Location"].default_value = (-0.95, -1.05, 0)
mp.inputs["Scale"].default_value = (2.6, 3.6, 1)
mp.inputs["Location"].default_value = (-1.3, -1.08, 0)
n.link(tc.outputs["Generated"], mp.inputs[0])
n.link(mp.outputs[0], g.inputs[0])
glow_col = n.new("ShaderNodeRGB")
glow = n.new("ShaderNodeEmission")
fac = n.math("POWER", g.outputs["Fac"], 2.8)
n.link(n.mix_rgb(fac, (0, 0, 0, 1), glow_col.outputs[0]), glow.inputs["Color"])
glow_str = n.new("ShaderNodeValue")
n.link(glow_str.outputs[0], glow.inputs["Strength"])
n.link(glow.outputs[0], n.output().inputs["Surface"])
back.data.materials.append(bm_)

key = L.area("key", (-5.2, -1.6, 2.4), (0, 0, 0), (2.2, 2.2), 380)
back_l = L.area("backlight", (0.4, 3.6, 1.6), (0, 0, 0), (2.4, 2.4), 900)
rimL = L.area("rimL", (-3.4, 1.6, 0.4), (0, 0, 0), (0.5, 4.0), 700)
rimR = L.area("rimR", (3.4, 1.8, 0.8), (0, 0, 0), (0.5, 4.0), 800)
top = L.area("top", (0.3, 0.2, 4.0), (0, 0, 0), (3.0, 3.0), 260)
sweep = L.area("sweep", (-4, -2.0, 1.2), (0, 0, 0), (0.6, 5.0), 0)
for li in (key, back_l, rimL, rimR, top, sweep):
    li.visible_camera = False
back_l.visible_transmission = False
top.visible_transmission = False
top.visible_glossy = False
back_l.visible_glossy = False

# diffuser panel behind the liquid, seen only through it (the studio stays black)
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 3.8, -1.3))
diff = bpy.context.object
diff.scale = (6.5, 4.2, 1)
L.aim(diff, (0, -9.0, 2.6))
diff.visible_camera = False
diff.visible_diffuse = False
dmat = L.material("diffuser")
n = L.NT(dmat)
n.nodes.remove(n.principled())
tc = n.new("ShaderNodeTexCoord")
gd = n.new("ShaderNodeTexGradient", gradient_type="SPHERICAL")
mpd = n.new("ShaderNodeMapping")
mpd.inputs["Location"].default_value = (-1.0, -1.0, 0)
mpd.inputs["Scale"].default_value = (2.0, 2.0, 1)
n.link(tc.outputs["Generated"], mpd.inputs[0])
n.link(mpd.outputs[0], gd.inputs[0])
emd = n.new("ShaderNodeEmission", in_Color=(1.0, 0.82, 0.55, 1))
diff_str = n.new("ShaderNodeValue")
n.link(n.math("MULTIPLY", n.math("POWER", gd.outputs["Fac"], 0.7), diff_str.outputs[0]), emd.inputs["Strength"])
n.link(emd.outputs[0], n.output().inputs["Surface"])
diff.data.materials.append(dmat)

# warm bounce below: refractions through the underside see amber, not black
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 0.5, -3.6))
bounce = bpy.context.object
bounce.scale = (14, 10, 1)
bounce.visible_camera = False
bmat2 = L.material("bounce")
n = L.NT(bmat2)
n.nodes.remove(n.principled())
tc = n.new("ShaderNodeTexCoord")
g2 = n.new("ShaderNodeTexGradient", gradient_type="SPHERICAL")
mp2 = n.new("ShaderNodeMapping")
mp2.inputs["Location"].default_value = (-1.0, -1.0, 0)
mp2.inputs["Scale"].default_value = (2.0, 2.0, 1)
n.link(tc.outputs["Generated"], mp2.inputs[0])
n.link(mp2.outputs[0], g2.inputs[0])
em2 = n.new("ShaderNodeEmission", in_Color=(1.0, 0.55, 0.16, 1))
bounce_str = n.new("ShaderNodeValue")
n.link(n.math("MULTIPLY", g2.outputs["Fac"], bounce_str.outputs[0]), em2.inputs["Strength"])
n.link(em2.outputs[0], n.output().inputs["Surface"])
bounce.data.materials.append(bmat2)

WARM = (1.0, 0.72, 0.36)
GOLD = (1.0, 0.6, 0.2)
NEUTRAL = (1.0, 0.98, 0.95)


def update_light(f):
    _, k = body_state(f)
    w = 1 - k
    key.data.color = L.lerp(NEUTRAL, (1.0, 0.86, 0.66), w)
    key.data.energy = L.lerp(210, 260, w)
    back_l.data.color = L.lerp(NEUTRAL, GOLD, w)
    back_l.data.energy = L.lerp(160, 700, w)
    rimL.data.color = L.lerp((0.92, 0.96, 1.0), WARM, w)
    rimR.data.color = L.lerp(NEUTRAL, GOLD, w)
    top.data.energy = L.lerp(170, 140, w)
    glow_col.outputs[0].default_value = L.lerp((0.16, 0.17, 0.17, 1), (1.0, 0.62, 0.26, 1), w)
    glow_str.outputs[0].default_value = L.lerp(0.2, 0.8, w)
    diff_str.outputs[0].default_value = 1.7 * w
    bounce_str.outputs[0].default_value = L.lerp(0.02, 0.35, w)
    # a light sweep across the finished tablet face
    sw = L.ramp(f, 104, 134)
    sweep.location = (L.lerp(-4.2, 4.2, sw), -2.2, 1.4)
    L.aim(sweep, (0, 0, 0))
    sweep.data.energy = 650 * math.sin(math.pi * sw) if 0 < sw < 1 else 0
    mixv.outputs[0].default_value = L.lerp(1.35, -0.1, k)  # threshold: high = all liquid
    voldens.outputs[0].default_value = 3.0 * (1 - k) ** 2 + 0.0001


cam = L.camera("cam", lens=70, fstop=4.0)
CAM = [(0, (-1.0, -9.8, 3.3)), (48, (0.4, -9.2, 2.8)), (100, (0.1, -8.6, 2.5)), (130, (-0.2, -7.8, 2.0)),
       (149, (0.0, -8.8, 1.5))]
TGT = [(0, (0.0, 0.0, 0.05)), (100, (0.0, 0.0, 0.0)), (149, (0.0, 0.0, 0.12))]


def update_camera(f):
    loc = L.track_cr(CAM, f)
    tgt = L.track_cr(TGT, f)
    L.place_camera(cam, loc, tgt)
    cam.data.dof.aperture_fstop = L.track([(0, 4.0), (100, 4.5), (130, 5.6), (149, 5.0)], f)


def update(f):
    update_body(f)
    update_drops(f)
    update_micro(f)
    update_light(f)
    update_camera(f)


L.render_frames(scene, L.parse_frames(args.frames, N_FRAMES), args.out or "evolution", update, force=args.force)
