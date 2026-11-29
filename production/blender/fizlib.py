"""
FIZ(TM) CGI production library - shared by every scene script in production/blender/.

Blender 4.5 LTS + Cycles. Everything is built procedurally from code (no third-party models,
textures or HDRIs), so the renders are reproducible:

    blender -b --factory-startup --python production/blender/<scene>.py -- [--scale 0.5] [--frames 0-149] [--samples 64]

Conventions
  * Z is up. 1 unit = the apple radius (about 4 cm) or the tablet radius x2 (about 25 mm).
  * Frames are written as production/renders/<sequence>/####.png; a frame that already exists is
    skipped, so an interrupted render resumes where it stopped.
  * Encoding to web assets (WebP sequences, sprite sheets) is done by
    production/scripts/encode_sequences.py, not here.
"""
import argparse
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

PROJECT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
RENDERS = os.path.join(PROJECT, "production", "renders")


# ------------------------------------------------------------------------------------------
# command line
# ------------------------------------------------------------------------------------------
def cli(extra=None):
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--frames", default="", help="'a-b', 'a,b,c' or empty for all")
    p.add_argument("--scale", type=float, default=1.0, help="resolution scale (tests)")
    p.add_argument("--samples", type=int, default=0, help="override sample count")
    p.add_argument("--out", default="", help="override output folder name")
    p.add_argument("--force", action="store_true", help="re-render existing frames")
    p.add_argument("--res", default="", help="override resolution, e.g. 960x1248 (portrait plates)")
    p.add_argument("--lens", type=float, default=0, help="override focal length (mm)")
    if extra:
        extra(p)
    return p.parse_args(argv)


def parse_frames(spec, total):
    if not spec:
        return list(range(total))
    out = []
    for part in spec.split(","):
        if "-" in part:
            a, b = part.split("-")
            out += list(range(int(a), int(b) + 1))
        else:
            out.append(int(part))
    return [f for f in out if 0 <= f < total]


# ------------------------------------------------------------------------------------------
# scene / render settings
# ------------------------------------------------------------------------------------------
def reset(res=(1600, 900), samples=96, transparent=False, look="AgX - Medium High Contrast", scale=1.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "OPTIX"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        s.cycles.device = "GPU"
    except Exception as e:  # CPU fallback keeps the script usable on any workstation
        print("[FIZ] GPU unavailable, rendering on CPU:", e)
        s.cycles.device = "CPU"
    c = s.cycles
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.015
    c.use_denoising = True
    try:
        c.denoiser = "OPENIMAGEDENOISE"
        c.denoising_use_gpu = True
    except Exception:
        pass
    c.max_bounces = 12
    c.diffuse_bounces = 3
    c.glossy_bounces = 6
    c.transmission_bounces = 12
    c.volume_bounces = 1
    c.transparent_max_bounces = 16
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = 0.8
    c.sample_clamp_indirect = 8.0
    s.render.resolution_x = int(res[0] * scale)
    s.render.resolution_y = int(res[1] * scale)
    s.render.resolution_percentage = 100
    s.render.film_transparent = transparent
    s.render.use_persistent_data = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.render.image_settings.compression = 15
    s.view_settings.view_transform = "AgX"
    try:
        s.view_settings.look = look
    except TypeError:
        pass
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0, 0, 0, 1)
    s.world = world
    return s


def apply_overrides(scene, args):
    if args.res:
        w, h = (int(v) for v in args.res.lower().split("x"))
        scene.render.resolution_x = int(w * args.scale)
        scene.render.resolution_y = int(h * args.scale)


def render_frames(scene, frames, folder, update=None, force=False):
    out = os.path.join(RENDERS, folder)
    os.makedirs(out, exist_ok=True)
    for f in frames:
        path = os.path.join(out, f"{f:04d}.png")
        if not force and os.path.exists(path):
            continue
        scene.frame_set(f)
        if update:
            update(f)
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[FIZ] {folder} frame {f} written", flush=True)


# ------------------------------------------------------------------------------------------
# animation helpers (plain Python curves; frames are rendered one by one)
# ------------------------------------------------------------------------------------------
def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def smoother(t):
    t = min(1.0, max(0.0, t))
    return t * t * t * (t * (t * 6 - 15) + 10)


def ramp(f, a, b):
    """0 before frame a, 1 after frame b, smootherstep in between."""
    if b == a:
        return 1.0 if f >= b else 0.0
    return smoother((f - a) / (b - a))


def lerp(a, b, t):
    if isinstance(a, (tuple, list)):
        return tuple(x + (y - x) * t for x, y in zip(a, b))
    return a + (b - a) * t


def track(keys, f):
    """Piecewise smooth interpolation through keyed values: keys = [(frame, value), ...]."""
    if f <= keys[0][0]:
        return keys[0][1]
    for (f0, v0), (f1, v1) in zip(keys, keys[1:]):
        if f0 <= f <= f1:
            return lerp(v0, v1, smoother((f - f0) / (f1 - f0)))
    return keys[-1][1]


def track_cr(keys, f):
    """Catmull-Rom through keyed values (continuous velocity; good for camera paths)."""
    fs = [k[0] for k in keys]
    if f <= fs[0]:
        return keys[0][1]
    if f >= fs[-1]:
        return keys[-1][1]
    i = max(j for j in range(len(fs) - 1) if fs[j] <= f)
    t = (f - fs[i]) / (fs[i + 1] - fs[i])
    p0 = np.array(keys[max(0, i - 1)][1], dtype=float)
    p1 = np.array(keys[i][1], dtype=float)
    p2 = np.array(keys[i + 1][1], dtype=float)
    p3 = np.array(keys[min(len(keys) - 1, i + 2)][1], dtype=float)
    t2, t3 = t * t, t * t * t
    v = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    return tuple(v.tolist()) if v.ndim else float(v)


# ------------------------------------------------------------------------------------------
# objects
# ------------------------------------------------------------------------------------------
def link(obj, collection=None):
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def empty(name, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    o.location = loc
    return link(o)


def camera(name="cam", lens=85, fstop=2.8, sensor=36):
    cam = bpy.data.cameras.new(name)
    cam.lens = lens
    cam.sensor_width = sensor
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = fstop
    cam.dof.aperture_blades = 9
    cam.dof.aperture_rotation = 0.3
    cam.clip_start = 0.02
    cam.clip_end = 600
    o = link(bpy.data.objects.new(name, cam))
    bpy.context.scene.camera = o
    return o


def aim(obj, target, roll=0.0):
    d = Vector(target) - obj.location
    q = d.to_track_quat("-Z", "Y")
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = q
    if roll:
        from mathutils import Quaternion
        obj.rotation_quaternion = q @ Quaternion((0, 0, 1), roll)


def place_camera(cam, loc, target, focus=None):
    cam.location = Vector(loc)
    aim(cam, target)
    cam.data.dof.focus_distance = focus if focus is not None else (Vector(target) - Vector(loc)).length


def area(name, loc, target, size=(1, 1), energy=100, color=(1, 1, 1), shape="RECTANGLE", spread=180):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = shape
    d.size = size[0]
    d.size_y = size[1]
    d.energy = energy
    d.color = color[:3]
    d.spread = math.radians(spread)
    o = link(bpy.data.objects.new(name, d))
    o.location = loc
    aim(o, target)
    return o


def spot(name, loc, target, energy=500, color=(1, 1, 1), size_deg=40, blend=0.6, radius=0.2):
    d = bpy.data.lights.new(name, "SPOT")
    d.energy = energy
    d.color = color[:3]
    d.spot_size = math.radians(size_deg)
    d.spot_blend = blend
    d.shadow_soft_size = radius
    o = link(bpy.data.objects.new(name, d))
    o.location = loc
    aim(o, target)
    return o


def sun(name, direction_to, energy=4, color=(1, 1, 1), angle_deg=0.6):
    d = bpy.data.lights.new(name, "SUN")
    d.energy = energy
    d.color = color[:3]
    d.angle = math.radians(angle_deg)
    o = link(bpy.data.objects.new(name, d))
    o.location = (0, 0, 0)
    aim(o, Vector(direction_to))
    return o


def mesh_from(name, verts, faces, smooth_shade=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    if smooth_shade:
        me.shade_smooth()
    return link(bpy.data.objects.new(name, me))


def subsurf(obj, levels=2, render=None):
    m = obj.modifiers.new("subsurf", "SUBSURF")
    m.levels = levels
    m.render_levels = render if render is not None else levels
    return m


def hex_rgb(h, a=1.0):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, a)


# ------------------------------------------------------------------------------------------
# lathe (surface of revolution) - used for the apple, the glass, the tablet
# ------------------------------------------------------------------------------------------
def catmull(points, n):
    """Resample a polyline of (r, z) points into n points along a Catmull-Rom spline."""
    P = np.array(points, dtype=float)
    P = np.vstack([P[0], P, P[-1]])
    out = []
    segs = len(P) - 3
    for i in range(segs):
        p0, p1, p2, p3 = P[i], P[i + 1], P[i + 2], P[i + 3]
        m = max(2, n // segs)
        for k in range(m):
            t = k / m
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2])
    return np.array(out)


def lathe_grid(profile, segments, radial=None):
    """profile: (k,2) array of (r, z) from one pole to the other. radial(theta, z, r) -> r'.
    Returns verts (k*segments) and quad faces; pole rows collapse to triangles."""
    k = len(profile)
    th = np.linspace(0, 2 * math.pi, segments, endpoint=False)
    verts = []
    for (r, z) in profile:
        for t in th:
            rr = radial(t, z, r) if radial else r
            verts.append((rr * math.cos(t), rr * math.sin(t), z))
    faces = []
    for i in range(k - 1):
        for j in range(segments):
            a = i * segments + j
            b = i * segments + (j + 1) % segments
            c = (i + 1) * segments + (j + 1) % segments
            d = (i + 1) * segments + j
            faces.append((a, b, c, d))
    return np.array(verts), faces


def weld_poles(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.shade_smooth()


# ------------------------------------------------------------------------------------------
# materials (node helpers)
# ------------------------------------------------------------------------------------------
class NT:
    """Tiny node-tree builder: n = NT(mat); x = n.new('ShaderNodeMath', operation='MULTIPLY')."""

    def __init__(self, mat):
        mat.use_nodes = True
        self.mat = mat
        self.tree = mat.node_tree
        self.nodes = self.tree.nodes
        self.links = self.tree.links

    def new(self, kind, **props):
        node = self.nodes.new(kind)
        for k, v in props.items():
            if k.startswith("in_"):
                key = k[3:]
                if isinstance(key, str) and key.isdigit():
                    node.inputs[int(key)].default_value = v
                else:
                    node.inputs[key.replace("__", " ")].default_value = v
            else:
                setattr(node, k, v)
        return node

    def link(self, a, b):
        self.links.new(a, b)

    def math(self, op, a, b=None, clamp=False):
        m = self.nodes.new("ShaderNodeMath")
        m.operation = op
        m.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                self.links.new(v, m.inputs[i])
        return m.outputs[0]

    def ramp(self, fac, stops):
        r = self.nodes.new("ShaderNodeValToRGB")
        cr = r.color_ramp
        cr.elements[0].position, cr.elements[0].color = stops[0][0], stops[0][1]
        cr.elements[1].position, cr.elements[1].color = stops[-1][0], stops[-1][1]
        for pos, col in stops[1:-1]:
            e = cr.elements.new(pos)
            e.color = col
        self.links.new(fac, r.inputs[0])
        return r

    def mix_rgb(self, fac, a, b, blend="MIX"):
        m = self.nodes.new("ShaderNodeMix")
        m.data_type = "RGBA"
        m.blend_type = blend
        for sock, v in ((m.inputs[0], fac), (m.inputs[6], a), (m.inputs[7], b)):
            if isinstance(v, (int, float)):
                sock.default_value = v
            elif isinstance(v, tuple):
                sock.default_value = v
            else:
                self.links.new(v, sock)
        return m.outputs[2]

    def principled(self):
        return self.nodes["Principled BSDF"]

    def output(self):
        return self.nodes["Material Output"]


def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m


def set_inputs(node, values):
    for k, v in values.items():
        node.inputs[k].default_value = v


def mat_apple_skin(name="apple_skin", base_a="#4f8f1a", base_b="#86bb33", blush="#b9d257"):
    """Granny-Smith style skin: mottled greens, vertical streaks, lenticels, waxy coat, SSS."""
    m = material(name)
    n = NT(m)
    bsdf = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    # large mottling
    mott = n.new("ShaderNodeTexNoise", in_Scale=2.6, in_Detail=6.0, in_Roughness=0.55)
    n.link(tc.outputs["Object"], mott.inputs["Vector"])
    # vertical streaks: noise stretched along z
    stretch = n.new("ShaderNodeMapping", vector_type="POINT")
    stretch.inputs["Scale"].default_value = (7.0, 7.0, 0.9)
    n.link(tc.outputs["Object"], stretch.inputs["Vector"])
    streak = n.new("ShaderNodeTexNoise", in_Scale=3.0, in_Detail=4.0)
    n.link(stretch.outputs[0], streak.inputs["Vector"])
    base = n.ramp(mott.outputs["Fac"], [(0.32, hex_rgb(base_a)), (0.55, hex_rgb("#6aa828")), (0.78, hex_rgb(base_b))])
    col = n.mix_rgb(n.math("MULTIPLY", streak.outputs["Fac"], 0.18), base.outputs[0], hex_rgb(blush), "OVERLAY")
    # lenticels: small pale dots
    vor = n.new("ShaderNodeTexVoronoi", in_Scale=78.0, feature="F1")
    n.link(tc.outputs["Object"], vor.inputs["Vector"])
    dots = n.math("LESS_THAN", vor.outputs["Distance"], 0.075)
    col = n.mix_rgb(n.math("MULTIPLY", dots, 0.6), col, hex_rgb("#d6e8a0"))
    n.link(col, bsdf.inputs["Base Color"])
    set_inputs(bsdf, {
        "Roughness": 0.34, "Subsurface Weight": 0.14, "Subsurface Radius": (0.45, 0.6, 0.25),
        "Subsurface Scale": 0.08, "Coat Weight": 0.45, "Coat Roughness": 0.19, "Specular IOR Level": 0.45,
    })
    rough = n.new("ShaderNodeTexNoise", in_Scale=9.0, in_Detail=3.0)
    n.link(tc.outputs["Object"], rough.inputs["Vector"])
    rmap = n.new("ShaderNodeMapRange", in_From__Min=0.3, in_From__Max=0.7, in_To__Min=0.36, in_To__Max=0.52)
    n.link(rough.outputs["Fac"], rmap.inputs[0])
    n.link(rmap.outputs[0], bsdf.inputs["Roughness"])
    # micro bump: pores + lenticel bumps
    pores = n.new("ShaderNodeTexNoise", in_Scale=180.0, in_Detail=4.0)
    n.link(tc.outputs["Object"], pores.inputs["Vector"])
    h = n.math("ADD", n.math("MULTIPLY", pores.outputs["Fac"], 0.5), n.math("MULTIPLY", dots, 0.35))
    bump = n.new("ShaderNodeBump", in_Strength=0.08, in_Distance=0.02)
    n.link(h, bump.inputs["Height"])
    n.link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_apple_flesh(name="apple_flesh", R=1.0, cut_axis="Z"):
    """Freshly cut apple: cream flesh with SSS, glistening, five-carpel star core and the ring of
    vascular bundles, computed in the cut plane (object space, plane perpendicular to cut_axis)."""
    m = material(name)
    n = NT(m)
    bsdf = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    n.link(tc.outputs["Object"], sep.inputs[0])
    x, y = sep.outputs["X"], sep.outputs["Y"]
    r = n.math("DIVIDE", n.math("SQRT", n.math("ADD", n.math("MULTIPLY", x, x), n.math("MULTIPLY", y, y))), R)
    phi = n.math("ARCTAN2", y, x)
    # 5-fold fold of the angle into one wedge, centred on 0
    w5 = 2 * math.pi / 5
    pf = n.math("SUBTRACT", n.math("FLOORED_MODULO", n.math("ADD", phi, w5 / 2), w5), w5 / 2)
    u = n.math("MULTIPLY", r, n.math("COSINE", pf))
    v = n.math("MULTIPLY", r, n.math("SINE", pf))
    # carpel cavity: ellipse centred at u=0.2
    du = n.math("DIVIDE", n.math("SUBTRACT", u, 0.2), 0.085)
    dv = n.math("DIVIDE", v, 0.034)
    ell = n.math("SQRT", n.math("ADD", n.math("MULTIPLY", du, du), n.math("MULTIPLY", dv, dv)))
    cav = n.new("ShaderNodeMapRange", in_From__Min=0.85, in_From__Max=1.0, in_To__Min=1.0, in_To__Max=0.0)
    n.link(ell, cav.inputs[0])
    cavity = cav.outputs[0]
    # star-shaped core boundary: r_core = 0.31 + 0.055*cos(5*phi)
    rcore = n.math("ADD", 0.31, n.math("MULTIPLY", n.math("COSINE", n.math("MULTIPLY", phi, 5.0)), 0.055))
    edge = n.new("ShaderNodeMapRange", in_From__Min=-0.045, in_From__Max=0.045, in_To__Min=1.0, in_To__Max=0.0)
    n.link(n.math("SUBTRACT", r, rcore), edge.inputs[0])
    core = edge.outputs[0]
    # thin darker core line along the star boundary
    line = n.new("ShaderNodeMapRange", in_From__Min=0.0, in_From__Max=0.03, in_To__Min=1.0, in_To__Max=0.0)
    n.link(n.math("ABSOLUTE", n.math("SUBTRACT", r, rcore)), line.inputs[0])
    # 10 vascular bundles on a ring
    w10 = 2 * math.pi / 10
    pf10 = n.math("SUBTRACT", n.math("FLOORED_MODULO", n.math("ADD", phi, w10 / 2), w10), w10 / 2)
    bu = n.math("SUBTRACT", n.math("MULTIPLY", r, n.math("COSINE", pf10)), 0.47)
    bv = n.math("MULTIPLY", r, n.math("SINE", pf10))
    bd = n.math("SQRT", n.math("ADD", n.math("MULTIPLY", bu, bu), n.math("MULTIPLY", bv, bv)))
    bundle = n.new("ShaderNodeMapRange", in_From__Min=0.008, in_From__Max=0.02, in_To__Min=1.0, in_To__Max=0.0)
    n.link(bd, bundle.inputs[0])
    # flesh cells
    cells = n.new("ShaderNodeTexVoronoi", in_Scale=230.0)
    n.link(tc.outputs["Object"], cells.inputs["Vector"])
    cell_edge = n.new("ShaderNodeMapRange", in_From__Min=0.0, in_From__Max=0.35, in_To__Min=1.0, in_To__Max=0.0)
    n.link(cells.outputs["Distance"], cell_edge.inputs[0])
    # colour: greener toward the skin, creamier mid, translucent yellow core
    radial = n.ramp(r, [(0.0, hex_rgb("#d9cc94")), (0.36, hex_rgb("#e0d9ae")), (0.8, hex_rgb("#dcdfae")), (0.96, hex_rgb("#c4d886")), (1.0, hex_rgb("#93bd44"))])
    col = n.mix_rgb(n.math("MULTIPLY", core, 0.28), radial.outputs[0], hex_rgb("#e6d595"))
    col = n.mix_rgb(n.math("MULTIPLY", line.outputs[0], 0.22), col, hex_rgb("#cdb877"))
    col = n.mix_rgb(n.math("MULTIPLY", bundle.outputs[0], 0.5), col, hex_rgb("#bfd08a"))
    col = n.mix_rgb(n.math("MULTIPLY", cavity, 0.75), col, hex_rgb("#b89a5e"))
    n.link(col, bsdf.inputs["Base Color"])
    set_inputs(bsdf, {
        "Roughness": 0.3, "Subsurface Weight": 0.5, "Subsurface Radius": (1.0, 0.9, 0.55),
        "Subsurface Scale": 0.12, "Coat Weight": 0.65, "Coat Roughness": 0.04, "Specular IOR Level": 0.5,
    })
    # juice: the wet coat is broken up, not a uniform varnish
    wet = n.new("ShaderNodeTexNoise", in_Scale=18.0, in_Detail=5.0)
    n.link(tc.outputs["Object"], wet.inputs["Vector"])
    wmap = n.new("ShaderNodeMapRange", in_From__Min=0.35, in_From__Max=0.65, in_To__Min=0.02, in_To__Max=0.22)
    n.link(wet.outputs["Fac"], wmap.inputs[0])
    n.link(wmap.outputs[0], bsdf.inputs["Coat Roughness"])
    h = n.math("ADD", n.math("MULTIPLY", cell_edge.outputs[0], 0.3), n.math("MULTIPLY", cavity, -0.6))
    bump = n.new("ShaderNodeBump", in_Strength=0.45, in_Distance=0.01)
    n.link(h, bump.inputs["Height"])
    n.link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_simple(name, color, rough=0.4, **extra):
    m = material(name)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hex_rgb(color) if isinstance(color, str) else color
    b.inputs["Roughness"].default_value = rough
    for k, v in extra.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m


def mat_water_drop(name="water_drop"):
    """Clear water drop; transparent to shadow rays so the surface beneath it stays lit."""
    m = material(name)
    n = NT(m)
    b = n.principled()
    set_inputs(b, {"Base Color": (1, 1, 1, 1), "Roughness": 0.0, "IOR": 1.333, "Transmission Weight": 1.0})
    lp = n.new("ShaderNodeLightPath")
    tr = n.new("ShaderNodeBsdfTransparent")
    mix = n.new("ShaderNodeMixShader")
    n.link(lp.outputs["Is Shadow Ray"], mix.inputs[0])
    n.link(b.outputs[0], mix.inputs[1])
    n.link(tr.outputs[0], mix.inputs[2])
    n.link(mix.outputs[0], n.output().inputs["Surface"])
    return m


def mat_water(name="water", absorb=(0.9, 0.97, 0.98, 1), density=0.04, shadow_pass=True):
    """Water body: clear dielectric surface + absorption volume. With shadow_pass the surface is
    transparent to shadow rays, so lights outside the water still light what is inside it
    (path tracing cannot otherwise find light through a refractive interface)."""
    m = material(name)
    n = NT(m)
    b = n.principled()
    set_inputs(b, {"Base Color": (1, 1, 1, 1), "Roughness": 0.0, "IOR": 1.333, "Transmission Weight": 1.0})
    out = n.output()
    if shadow_pass:
        lp = n.new("ShaderNodeLightPath")
        tr = n.new("ShaderNodeBsdfTransparent")
        mix = n.new("ShaderNodeMixShader")
        n.link(lp.outputs["Is Shadow Ray"], mix.inputs[0])
        n.link(b.outputs[0], mix.inputs[1])
        n.link(tr.outputs[0], mix.inputs[2])
        n.link(mix.outputs[0], out.inputs["Surface"])
    vol = n.new("ShaderNodeVolumeAbsorption")
    vol.inputs["Color"].default_value = absorb
    vol.inputs["Density"].default_value = density
    n.link(vol.outputs[0], out.inputs["Volume"])
    m["absorb_node"] = vol.name
    return m


def mat_bubble(name="bubble"):
    """Air pocket inside water: relative IOR 1/1.333 gives the silvery total-internal-reflection rim."""
    m = material(name)
    b = m.node_tree.nodes["Principled BSDF"]
    set_inputs(b, {"Base Color": (1, 1, 1, 1), "Roughness": 0.0, "IOR": 1 / 1.333, "Transmission Weight": 1.0})
    return m


def mat_amber(name="amber", color="#f2b35a", absorb=(0.93, 0.5, 0.1, 1), density=1.4):
    """Apple cider vinegar: clear amber liquid; colour deepens with thickness (absorption)."""
    m = material(name)
    n = NT(m)
    b = n.principled()
    set_inputs(b, {"Base Color": hex_rgb(color), "Roughness": 0.0, "IOR": 1.345, "Transmission Weight": 1.0})
    vol = n.new("ShaderNodeVolumeAbsorption")
    vol.inputs["Color"].default_value = absorb
    vol.inputs["Density"].default_value = density
    n.link(vol.outputs[0], n.output().inputs["Volume"])
    return m


def tablet_shader(n, speck="#9fbf4a", scale=1.0, bsdf=None):
    """Pressed effervescent powder: cream base, flavour speckles, granular micro-relief.
    Returns (bsdf, color socket) inside node-tree builder n (on `bsdf`, default the material's own)."""
    b = bsdf or n.principled()
    tc = n.new("ShaderNodeTexCoord")
    vec = tc.outputs["Object"]
    tone = n.new("ShaderNodeTexNoise", in_Scale=6.0 * scale, in_Detail=5.0)
    n.link(vec, tone.inputs["Vector"])
    base = n.ramp(tone.outputs["Fac"], [(0.3, hex_rgb("#d6cfbb")), (0.7, hex_rgb("#e8e3d4"))])
    sp1 = n.new("ShaderNodeTexVoronoi", in_Scale=24.0 * scale, in_Randomness=1.0)
    n.link(vec, sp1.inputs["Vector"])
    speck1 = n.math("LESS_THAN", sp1.outputs["Distance"], 0.16)
    sp2 = n.new("ShaderNodeTexVoronoi", in_Scale=90.0 * scale, in_Randomness=1.0)
    n.link(vec, sp2.inputs["Vector"])
    speck2 = n.math("LESS_THAN", sp2.outputs["Distance"], 0.09)
    col = n.mix_rgb(n.math("MULTIPLY", speck1, 0.95), base.outputs[0], hex_rgb(speck))
    col = n.mix_rgb(n.math("MULTIPLY", speck2, 0.5), col, hex_rgb("#d6c9a3"))
    n.link(col, b.inputs["Base Color"])
    set_inputs(b, {"Roughness": 0.78, "Subsurface Weight": 0.3, "Subsurface Radius": (0.5, 0.45, 0.35),
                   "Subsurface Scale": 0.03, "Specular IOR Level": 0.35})
    grain = n.new("ShaderNodeTexNoise", in_Scale=420.0 * scale, in_Detail=6.0, in_Roughness=0.7)
    n.link(vec, grain.inputs["Vector"])
    pits = n.new("ShaderNodeTexVoronoi", in_Scale=160.0 * scale)
    n.link(vec, pits.inputs["Vector"])
    pit = n.new("ShaderNodeMapRange", in_From__Min=0.0, in_From__Max=0.18, in_To__Min=-1.0, in_To__Max=0.0)
    n.link(pits.outputs["Distance"], pit.inputs[0])
    h = n.math("ADD", grain.outputs["Fac"], n.math("MULTIPLY", pit.outputs[0], 0.35))
    h = n.math("ADD", h, n.math("MULTIPLY", speck1, 0.2))
    bump = n.new("ShaderNodeBump", in_Strength=0.32, in_Distance=0.004)
    n.link(h, bump.inputs["Height"])
    n.link(bump.outputs["Normal"], b.inputs["Normal"])
    return b, col


def mat_tablet(name="tablet", speck="#9fbf4a"):
    m = material(name)
    tablet_shader(NT(m), speck)
    return m


def tablet_mesh(name="tablet", R=0.5, H=0.17, bevel=0.045, seg=160):
    """Pressed effervescent tablet: flat faces, rounded bevel, slight face crown."""
    prof = [(0.0, -H / 2 + 0.004)]
    for i in range(1, 7):
        prof.append((R * 0.92 * i / 6, -H / 2 + 0.004 * (1 - (i / 6) ** 2)))
    for i in range(9):
        a = i / 8 * (math.pi / 2)
        prof.append((R - bevel + math.sin(a) * bevel, -H / 2 + bevel - math.cos(a) * bevel))
    for i in range(9):
        a = i / 8 * (math.pi / 2)
        prof.append((R - bevel + math.cos(a) * bevel, H / 2 - bevel + math.sin(a) * bevel))
    for i in range(6, 0, -1):
        prof.append((R * 0.92 * i / 6, H / 2 - 0.004 * (1 - (i / 6) ** 2)))
    prof.append((0.0, H / 2 - 0.004))
    verts, faces = lathe_grid(np.array(prof), seg)
    o = mesh_from(name, verts, faces)
    weld_poles(o)
    return o


# ------------------------------------------------------------------------------------------
# point clouds (bubbles) - Cycles renders points natively as spheres
# ------------------------------------------------------------------------------------------
def point_cloud_object(name, material_):
    """A mesh of loose vertices + 'radius' attribute, converted to a point cloud by geometry
    nodes at render time. Update with set_points()."""
    me = bpy.data.meshes.new(name)
    obj = link(bpy.data.objects.new(name, me))
    me.attributes.new("radius", "FLOAT", "POINT")
    gn = bpy.data.node_groups.new(name + "_gn", "GeometryNodeTree")
    gn.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    gn.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    gi = gn.nodes.new("NodeGroupInput")
    go = gn.nodes.new("NodeGroupOutput")
    m2p = gn.nodes.new("GeometryNodeMeshToPoints")
    attr = gn.nodes.new("GeometryNodeInputNamedAttribute")
    attr.data_type = "FLOAT"
    attr.inputs["Name"].default_value = "radius"
    setm = gn.nodes.new("GeometryNodeSetMaterial")
    setm.inputs["Material"].default_value = material_
    gn.links.new(gi.outputs[0], m2p.inputs["Mesh"])
    gn.links.new(attr.outputs[0], m2p.inputs["Radius"])
    gn.links.new(m2p.outputs[0], setm.inputs["Geometry"])
    gn.links.new(setm.outputs[0], go.inputs[0])
    mod = obj.modifiers.new("points", "NODES")
    mod.node_group = gn
    obj.data.materials.append(material_)
    return obj


def set_points(obj, positions, radii):
    me = obj.data
    me.clear_geometry()
    n = len(positions)
    if n == 0:
        return
    me.vertices.add(n)
    me.vertices.foreach_set("co", np.asarray(positions, dtype=np.float32).ravel())
    if "radius" not in me.attributes:
        me.attributes.new("radius", "FLOAT", "POINT")
    me.attributes["radius"].data.foreach_set("value", np.asarray(radii, dtype=np.float32))
    me.update()


# ------------------------------------------------------------------------------------------
# apple model
# ------------------------------------------------------------------------------------------
def _apple_profile(n=2.15, top=0.92, bottom=0.84, steps=72):
    """(r, z) from the calyx (bottom pole) to the stem (top pole): a near-ellipse (superellipse
    exponent n) widest just above the middle, with a sculpted stem cavity and calyx dimple."""
    pts = []
    for i in range(steps + 1):
        ph = math.pi * i / steps
        sn, cs = math.sin(ph), math.cos(ph)
        r = abs(sn) ** (2 / n)
        z = -math.copysign(abs(cs) ** (2 / n), cs) * (bottom if cs > 0 else top)
        z += 0.05 * r * r  # widest slightly above the middle
        if z > 0 and r < 0.36:  # stem cavity
            z -= 0.34 * (1 - (r / 0.36) ** 2) ** 1.6
        if z < 0 and r < 0.28:  # calyx dimple
            z += 0.14 * (1 - (r / 0.28) ** 2) ** 1.6
        pts.append((round(r, 4), round(z, 4)))
    return pts


APPLE_PROFILE = _apple_profile()


def apple_radius_fn(seed=3):
    rnd = random.Random(seed)
    ph = [rnd.uniform(0, 6.28) for _ in range(4)]

    def f(t, z, r):
        lobes = 1 + 0.028 * math.cos(5 * t + ph[0]) * max(0.0, -z + 0.3) / 1.2
        asym = 1 + 0.022 * math.sin(t + ph[1]) + 0.012 * math.sin(2 * t + ph[2]) * z
        return r * lobes * asym
    return f


def apple_profile(n=90):
    return catmull(APPLE_PROFILE, n)


def apple_part(name, zmin=-2.0, zmax=2.0, segments=144, seed=3, flesh=None, skin=None):
    """Whole apple, or the part between two horizontal cut planes (with flat cut caps that carry
    the flesh material and crisp edges). Returns the object; material 0 = skin, 1 = flesh."""
    prof = apple_profile()
    rf = apple_radius_fn(seed)
    # outer skin: keep profile points between the planes, inserting exact cut points
    pts = []
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        if zmin <= z0 <= zmax:
            pts.append((r0, z0))
        # exact cut points, in curve order (a thin slice can cross both planes in one segment)
        cuts = []
        for zc in (zmin, zmax):
            if (z0 - zc) * (z1 - zc) < 0:
                t = (zc - z0) / (z1 - z0)
                cuts.append((t, (r0 + (r1 - r0) * t, zc)))
        pts += [p for _, p in sorted(cuts)]
    if zmin <= prof[-1][1] <= zmax:
        pts.append(tuple(prof[-1]))
    verts, faces = lathe_grid(np.array(pts), segments, rf)
    nprof = len(pts)
    verts = list(map(tuple, verts))
    faces = list(faces)
    mat_idx = [0] * len(faces)
    sharp = []
    th = np.linspace(0, 2 * math.pi, segments, endpoint=False)
    for zc, row, up in ((zmin, 0, -1), (zmax, nprof - 1, 1)):
        if not (pts[row][1] == zc):
            continue
        # cap: concentric rings from the rim to the centre (flat, at z = zc)
        rim_r = [math.hypot(verts[row * segments + j][0], verts[row * segments + j][1]) for j in range(segments)]
        rings = 10
        base = len(verts)
        for k in range(1, rings):
            s = 1 - k / rings
            for j, t in enumerate(th):
                verts.append((rim_r[j] * s * math.cos(t), rim_r[j] * s * math.sin(t), zc))
        centre = len(verts)
        verts.append((0.0, 0.0, zc))
        ring_index = [row * segments] + [base + (k - 1) * segments for k in range(1, rings)]
        for k in range(rings - 1):
            a0, b0 = ring_index[k], ring_index[k + 1]
            for j in range(segments):
                j1 = (j + 1) % segments
                f = (a0 + j, a0 + j1, b0 + j1, b0 + j)
                faces.append(f if up > 0 else f[::-1])
                mat_idx.append(1)
        last = ring_index[-1]
        for j in range(segments):
            j1 = (j + 1) % segments
            f = (last + j, last + j1, centre)
            faces.append(f if up > 0 else f[::-1])
            mat_idx.append(1)
        sharp.append(row)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set("material_index", mat_idx)  # before welding: indices survive it
    me.update()
    obj = link(bpy.data.objects.new(name, me))
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        mats = {f.material_index for f in e.link_faces}
        if len(mats) > 1:
            e.smooth = False
    bm.to_mesh(me)
    bm.free()
    obj.data.materials.append(skin or mat_apple_skin())
    obj.data.materials.append(flesh or mat_apple_flesh())
    return obj


def apple_stem(parent, mat=None):
    """Woody stem: a tapered tube along a gentle curve rising out of the stem cavity."""
    pts = [Vector((0, 0, 0.5)), Vector((0.01, 0.0, 0.75)), Vector((0.05, 0.02, 0.98)), Vector((0.11, 0.035, 1.12))]
    curve = bpy.data.curves.new("stem", "CURVE")
    curve.dimensions = "3D"
    sp = curve.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    for i, bp in enumerate(sp.bezier_points):
        bp.radius = 1.25 - 0.45 * i / (len(pts) - 1)
    curve.bevel_depth = 0.034
    curve.bevel_resolution = 6
    curve.resolution_u = 16
    curve.use_fill_caps = True
    o = link(bpy.data.objects.new("stem", curve))
    o.parent = parent
    o.data.materials.append(mat or mat_stem())
    return o


def mat_stem():
    m = material("stem")
    n = NT(m)
    b = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise", in_Scale=40.0, in_Detail=6.0)
    n.link(tc.outputs["Object"], nz.inputs["Vector"])
    col = n.ramp(nz.outputs["Fac"], [(0.3, hex_rgb("#4a3420")), (0.7, hex_rgb("#7a6a3a"))])
    n.link(col.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.7
    return m


def droplets_on(obj, count=140, seed=7, rmin=0.008, rmax=0.042, zrange=(-0.9, 0.9), mat=None, normal_min_z=-0.4):
    """Scatter water droplets (flattened, slightly elongated domes) over the skin faces of obj.
    Returns one object holding every droplet, parented to obj."""
    rnd = random.Random(seed)
    me = obj.data
    me.calc_loop_triangles()
    tris = [t for t in me.loop_triangles if t.material_index == 0]
    areas = np.array([t.area for t in tris])
    cdf = np.cumsum(areas) / areas.sum()
    sphere_v, sphere_f = _unit_dome(12, 7)
    verts, faces = [], []
    placed = 0
    tries = 0
    while placed < count and tries < count * 20:
        tries += 1
        t = tris[int(np.searchsorted(cdf, rnd.random()))]
        a, b, c = (Vector(me.vertices[i].co) for i in t.vertices)
        u, v = rnd.random(), rnd.random()
        if u + v > 1:
            u, v = 1 - u, 1 - v
        p = a + (b - a) * u + (c - a) * v
        nrm = Vector(t.normal)
        if not (zrange[0] < p.z < zrange[1]) or nrm.z < normal_min_z:
            continue
        r = rmin + (rmax - rmin) * (rnd.random() ** 2.2)
        # tangent frame: x along "downhill" so a few drops sag
        down = (Vector((0, 0, -1)) - nrm * (-nrm.z)).normalized() if abs(nrm.z) < 0.99 else Vector((1, 0, 0))
        side = nrm.cross(down).normalized()
        sag = 1.0 + (rnd.random() ** 3) * 0.9
        h = 0.42 + rnd.random() * 0.12
        base = len(verts)
        for (x, y, z) in sphere_v:
            q = p + down * (x * r * sag) + side * (y * r) + nrm * (z * r * h - r * 0.04)
            verts.append(tuple(q))
        faces += [tuple(base + i for i in f) for f in sphere_f]
        placed += 1
    d = mesh_from(obj.name + "_drops", verts, faces)
    d.parent = obj
    d.data.materials.append(mat or mat_water_drop())
    return d


def _unit_dome(seg=12, rings=6):
    """Upper hemisphere (z >= 0) + flat base, radius 1."""
    verts = [(0, 0, 1.0)]
    for i in range(1, rings + 1):
        a = i / rings * (math.pi / 2)
        for j in range(seg):
            t = j / seg * 2 * math.pi
            verts.append((math.sin(a) * math.cos(t), math.sin(a) * math.sin(t), math.cos(a)))
    faces = []
    for j in range(seg):
        faces.append((0, 1 + j, 1 + (j + 1) % seg))
    for i in range(rings - 1):
        for j in range(seg):
            a = 1 + i * seg + j
            b = 1 + i * seg + (j + 1) % seg
            c = 1 + (i + 1) * seg + (j + 1) % seg
            d = 1 + (i + 1) * seg + j
            faces.append((a, d, c, b))
    centre = len(verts)
    verts.append((0, 0, 0))
    last = 1 + (rings - 1) * seg
    for j in range(seg):
        faces.append((last + (j + 1) % seg, last + j, centre))
    return verts, faces


def seeds_on_cap(parent, zc, up, mat=None, R=1.0, count=5, seed=11, skip=0.15):
    """Apple seeds lying in the five carpels of a cut face (half embedded in the flesh)."""
    rnd = random.Random(seed)
    m = mat or mat_simple("seed", "#4a2a14", 0.28, Coat_Weight=0.6, Coat_Roughness=0.1)
    out = []
    for k in range(count):
        if rnd.random() < skip:
            continue
        phi = k * 2 * math.pi / 5
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1.0)
        s = bpy.context.object
        s.name = f"seed{k}"
        s.scale = (0.075 * R, 0.034 * R, 0.03 * R)
        s.rotation_euler = (0, 0, phi + rnd.uniform(-0.08, 0.08))
        s.location = (0.2 * R * math.cos(phi), 0.2 * R * math.sin(phi), zc - up * 0.008)
        bpy.ops.object.shade_smooth()
        s.data.materials.append(m)
        s.parent = parent
        out.append(s)
    return out


def droplets_split(src, ranges, count=160, seed=7, rmin=0.008, rmax=0.042, margin=0.05, mat=None):
    """Sample droplets once on the whole apple `src`, then build one droplet mesh per z-range
    [(zmin, zmax, parent), ...] so the drops travel with the cut parts. Drops too close to a cut
    plane are dropped. Returns the created objects."""
    rnd = random.Random(seed)
    me = src.data
    me.calc_loop_triangles()
    tris = [t for t in me.loop_triangles if t.material_index == 0]
    areas = np.array([t.area for t in tris])
    cdf = np.cumsum(areas) / areas.sum()
    dome_v, dome_f = _unit_dome(12, 7)
    buckets = [([], []) for _ in ranges]
    mat = mat or mat_water_drop()
    placed = tries = 0
    while placed < count and tries < count * 30:
        tries += 1
        t = tris[int(np.searchsorted(cdf, rnd.random()))]
        a, b, c = (Vector(me.vertices[i].co) for i in t.vertices)
        u, v = rnd.random(), rnd.random()
        if u + v > 1:
            u, v = 1 - u, 1 - v
        p = a + (b - a) * u + (c - a) * v
        nrm = Vector(t.normal)
        if nrm.z < -0.35 or p.z > 0.7:
            continue
        k = next((i for i, (z0, z1, _) in enumerate(ranges) if z0 + margin < p.z < z1 - margin), None)
        if k is None:
            continue
        r = rmin + (rmax - rmin) * (rnd.random() ** 2.2)
        down = (Vector((0, 0, -1)) - nrm * (-nrm.z)).normalized() if abs(nrm.z) < 0.99 else Vector((1, 0, 0))
        side = nrm.cross(down).normalized()
        sag = 1.0 + (rnd.random() ** 3) * 0.9
        h = 0.42 + rnd.random() * 0.12
        verts, faces = buckets[k]
        base = len(verts)
        for (x, y, z) in dome_v:
            verts.append(tuple(p + down * (x * r * sag) + side * (y * r) + nrm * (z * r * h - r * 0.04)))
        faces += [tuple(base + i for i in f) for f in dome_f]
        placed += 1
    out = []
    for (z0, z1, parent), (verts, faces) in zip(ranges, buckets):
        if not verts:
            out.append(None)
            continue
        d = mesh_from(f"drops_{parent.name}", verts, faces)
        d.data.materials.append(mat)
        d.parent = parent
        d.matrix_parent_inverse = parent.matrix_world.inverted()
        out.append(d)
    return out


def mat_apple_flesh_real(name="apple_flesh_real", R=1.0):
    """Photographic cut-apple flesh (v2): irregular, noise-warped core instead of a clean star,
    radial fibres, soft translucent carpel hollows, juice-broken wet coat, restrained contrast."""
    m = material(name)
    n = NT(m)
    bsdf = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    vec = tc.outputs["Object"]
    sep = n.new("ShaderNodeSeparateXYZ")
    n.link(vec, sep.inputs[0])
    x, y = sep.outputs["X"], sep.outputs["Y"]
    warp = n.new("ShaderNodeTexNoise", in_Scale=3.2, in_Detail=4.0)
    n.link(vec, warp.inputs["Vector"])
    wv = n.math("SUBTRACT", warp.outputs["Fac"], 0.5)
    r0 = n.math("DIVIDE", n.math("SQRT", n.math("ADD", n.math("MULTIPLY", x, x), n.math("MULTIPLY", y, y))), R)
    # organic irregularity grows away from the core (the seeds sit exactly in their hollows)
    wk = n.math("MULTIPLY", wv, n.math("MINIMUM", 1.0, n.math("MULTIPLY", r0, 2.2)))
    r = n.math("ADD", r0, n.math("MULTIPLY", wk, 0.03))
    phi = n.math("ADD", n.math("ARCTAN2", y, x), n.math("MULTIPLY", wk, 0.18))
    w5 = 2 * math.pi / 5
    pf = n.math("SUBTRACT", n.math("FLOORED_MODULO", n.math("ADD", phi, w5 / 2), w5), w5 / 2)
    u = n.math("MULTIPLY", r, n.math("COSINE", pf))
    v = n.math("MULTIPLY", r, n.math("SINE", pf))
    du = n.math("DIVIDE", n.math("SUBTRACT", u, 0.19), 0.09)
    dv = n.math("DIVIDE", v, 0.04)
    ell = n.math("SQRT", n.math("ADD", n.math("MULTIPLY", du, du), n.math("MULTIPLY", dv, dv)))
    cav = n.new("ShaderNodeMapRange", in_From__Min=0.6, in_From__Max=1.15, in_To__Min=1.0, in_To__Max=0.0, interpolation_type="SMOOTHSTEP")
    n.link(ell, cav.inputs[0])
    rcore = n.math("ADD", 0.3, n.math("MULTIPLY", n.math("COSINE", n.math("MULTIPLY", phi, 5.0)), 0.045))
    core = n.new("ShaderNodeMapRange", in_From__Min=-0.08, in_From__Max=0.08, in_To__Min=1.0, in_To__Max=0.0, interpolation_type="SMOOTHSTEP")
    n.link(n.math("SUBTRACT", r, rcore), core.inputs[0])
    # radial fibres: noise sampled in polar space, stretched along the radius
    pol = n.new("ShaderNodeCombineXYZ")
    n.link(n.math("MULTIPLY", r, 4.0), pol.inputs[0])
    n.link(n.math("MULTIPLY", phi, 26.0), pol.inputs[1])
    fib = n.new("ShaderNodeTexNoise", in_Scale=1.0, in_Detail=6.0, in_Roughness=0.7)
    n.link(pol.outputs[0], fib.inputs["Vector"])
    cells = n.new("ShaderNodeTexVoronoi", in_Scale=260.0)
    n.link(vec, cells.inputs["Vector"])
    radial = n.ramp(r, [(0.0, hex_rgb("#d8c98f")), (0.34, hex_rgb("#e3dcb4")), (0.78, hex_rgb("#e4e2bb")), (0.95, hex_rgb("#cfdc9a")), (1.0, hex_rgb("#8fb646"))])
    col = n.mix_rgb(n.math("MULTIPLY", n.math("SUBTRACT", fib.outputs["Fac"], 0.45), 0.35), radial.outputs[0], hex_rgb("#f3ecc8"), "OVERLAY")
    col = n.mix_rgb(n.math("MULTIPLY", core.outputs[0], 0.3), col, hex_rgb("#d9c784"))
    col = n.mix_rgb(n.math("MULTIPLY", cav.outputs[0], 0.55), col, hex_rgb("#7e6136"))
    # the faint ring of vascular bundles, about half way out
    ring = n.new("ShaderNodeMapRange", in_From__Min=0.0, in_From__Max=0.03, in_To__Min=1.0, in_To__Max=0.0, interpolation_type="SMOOTHSTEP")
    n.link(n.math("ABSOLUTE", n.math("SUBTRACT", r, 0.5)), ring.inputs[0])
    col = n.mix_rgb(n.math("MULTIPLY", ring.outputs[0], 0.22), col, hex_rgb("#b9c27c"))
    n.link(col, bsdf.inputs["Base Color"])
    set_inputs(bsdf, {"Roughness": 0.38, "Subsurface Weight": 0.45, "Subsurface Radius": (1.0, 0.92, 0.6),
                      "Subsurface Scale": 0.09, "Coat Weight": 0.8, "Specular IOR Level": 0.5})
    wet = n.new("ShaderNodeTexNoise", in_Scale=14.0, in_Detail=6.0)
    n.link(vec, wet.inputs["Vector"])
    wmap = n.new("ShaderNodeMapRange", in_From__Min=0.38, in_From__Max=0.62, in_To__Min=0.015, in_To__Max=0.3)
    n.link(wet.outputs["Fac"], wmap.inputs[0])
    n.link(wmap.outputs[0], bsdf.inputs["Coat Roughness"])
    cell_edge = n.new("ShaderNodeMapRange", in_From__Min=0.0, in_From__Max=0.4, in_To__Min=1.0, in_To__Max=0.0)
    n.link(cells.outputs["Distance"], cell_edge.inputs[0])
    h = n.math("ADD", n.math("MULTIPLY", cell_edge.outputs[0], 0.35), n.math("MULTIPLY", fib.outputs["Fac"], 0.3))
    h = n.math("ADD", h, n.math("MULTIPLY", cav.outputs[0], -0.9))
    bump = n.new("ShaderNodeBump", in_Strength=0.75, in_Distance=0.015)
    n.link(h, bump.inputs["Height"])
    n.link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    # wet sparkle: the juice film catches light cell by cell (separate, finer coat normal)
    sparkle = n.new("ShaderNodeTexVoronoi", in_Scale=520.0)
    n.link(vec, sparkle.inputs["Vector"])
    cbump = n.new("ShaderNodeBump", in_Strength=0.6, in_Distance=0.006)
    n.link(sparkle.outputs["Distance"], cbump.inputs["Height"])
    n.link(cbump.outputs["Normal"], bsdf.inputs["Coat Normal"])
    return m


def beads_on_cap(parent, zc, up, count=60, seed=31, rmax_face=0.86, mat=None):
    """Juice beads on a freshly cut face (small flattened domes)."""
    rnd = random.Random(seed)
    dome_v, dome_f = _unit_dome(10, 5)
    verts, faces = [], []
    for _ in range(count):
        rr = rmax_face * math.sqrt(rnd.random())
        a = rnd.uniform(0, 2 * math.pi)
        r = 0.01 + 0.035 * rnd.random() ** 2.2
        h = 0.4 + 0.2 * rnd.random()
        cx, cy = rr * math.cos(a), rr * math.sin(a)
        base = len(verts)
        for (vx, vy, vz) in dome_v:
            verts.append((cx + vx * r, cy + vy * r * (0.8 + 0.4 * rnd.random()), zc + up * (vz * r * h - 0.001)))
        faces += [tuple(base + i for i in (f if up > 0 else f[::-1])) for f in dome_f]
    d = mesh_from(f"beads_{parent.name}", verts, faces)
    d.data.materials.append(mat or mat_water_drop())
    d.parent = parent
    return d
