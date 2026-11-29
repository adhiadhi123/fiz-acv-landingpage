"""
Section 04 - "Beyond the Label" (v2): portrait macro plates, one per ingredient, shown in the
arched window beside the product. Reuses the ingredient models from ingredient_sprites.py.

  acv.png     an apple half, cut face catching the light, a drop of golden vinegar above it
  fruit.png   strawberries, an orange wheel and blueberries on dark stone (flavour inspiration)
  (the effervescence plate is rendered from moment_dive.py at a portrait resolution:
   moment_dive.py -- --res 960x1248 --lens 42 --frames 84 --out plates-eff)

    blender -b --factory-startup --python production/blender/ingredient_plates.py -- [--only acv,fruit] [--scale 0.5]
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fizlib as L  # noqa: E402
import ingredient_sprites as S  # noqa: E402  (builders only; its render loop is guarded)

args = S.args
W, H = 960, 1248
captured = {}


# the sprite builders call setup() / camera() / turntable(); here they only build into this scene
def _setup(samples=64, warm_env=False):
    return bpy.context.scene


def _turntable(name, root, tilt=(0.3, 0.0), frames=24, scene=None, tumble=False):
    captured["root"] = root


S.setup = _setup
S.camera = lambda *a, **k: None
S.turntable = _turntable


def build(fn):
    fn()
    root = captured.pop("root")
    root.rotation_mode = "XYZ"
    return root


def base(samples=224):
    s = L.reset(res=(W, H), samples=args.samples or samples, scale=args.scale, look="AgX - Medium High Contrast")
    s.cycles.transmission_bounces = 12
    # dark stone surface with a soft, blurred reflection
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    floor = bpy.context.object
    m = L.material("stone")
    n = L.NT(m)
    b = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise", in_Scale=3.0, in_Detail=8.0, in_Roughness=0.6)
    n.link(tc.outputs["Object"], nz.inputs["Vector"])
    n.link(n.ramp(nz.outputs["Fac"], [(0.3, L.hex_rgb("#0b0b0b")), (0.7, L.hex_rgb("#1a1a19"))]).outputs[0], b.inputs["Base Color"])
    rmap = n.new("ShaderNodeMapRange", in_To__Min=0.22, in_To__Max=0.42)
    n.link(nz.outputs["Fac"], rmap.inputs[0])
    n.link(rmap.outputs[0], b.inputs["Roughness"])
    floor.data.materials.append(m)
    return s


def backdrop(color, strength, z=3.0, y=14.0):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y, z), rotation=(math.radians(90), 0, 0))
    p = bpy.context.object
    p.scale = (30, 20, 1)
    m = L.material("glow")
    n = L.NT(m)
    n.nodes.remove(n.principled())
    tc = n.new("ShaderNodeTexCoord")
    g = n.new("ShaderNodeTexGradient", gradient_type="SPHERICAL")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (-1.2, -1.0, 0)
    mp.inputs["Scale"].default_value = (2.4, 2.0, 1)
    n.link(tc.outputs["Generated"], mp.inputs[0])
    n.link(mp.outputs[0], g.inputs[0])
    em = n.new("ShaderNodeEmission", in_Color=color, in_Strength=strength)
    mix = n.mix_rgb(n.math("POWER", g.outputs["Fac"], 2.0), (0, 0, 0, 1), color)
    n.link(mix, em.inputs["Color"])
    n.link(em.outputs[0], n.output().inputs["Surface"])
    p.data.materials.append(m)
    return p


def lights(warm=False):
    k = (1.0, 0.86, 0.66) if warm else (1.0, 0.98, 0.95)
    out = [
        L.area("key", (-4.5, -2.5, 5.0), (0, 0.4, 0.6), (3.0, 3.0), 650, k, shape="DISK"),
        L.area("rim", (3.8, 4.5, 2.6), (0, 0.4, 0.6), (1.0, 5.0), 900, (1.0, 0.7, 0.32) if warm else (0.95, 0.98, 1.0), shape="ELLIPSE"),
        L.area("fill", (4.5, -5.0, 1.0), (0, 0.4, 0.6), (4.0, 4.0), 70, (0.95, 0.97, 1.0), shape="DISK"),
    ]
    for li in out:
        li.visible_camera = False
    return out


def camera(target, dist=9.5, elev=9, lens=85, focus=None, fstop=0.18):
    cam = L.camera("cam", lens=lens, fstop=fstop)
    cam.data.dof.aperture_blades = 0
    e = math.radians(elev)
    t = Vector(target)
    loc = t + Vector((0.0, -dist * math.cos(e), dist * math.sin(e)))
    L.place_camera(cam, loc, target, focus=(Vector(focus or target) - loc).length)
    return cam


def render(name, s):
    out = os.path.join(L.RENDERS, "plates")
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, f"{name}.png")
    if os.path.exists(path) and not args.force:
        return
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"[FIZ] plate {name} written", flush=True)


def plate_acv():
    s = base()
    half = build(S.build_apple_half)
    for ch in half.children:  # photographic flesh on the cut face
        if ch.type == "MESH" and len(ch.data.materials) > 1:
            ch.data.materials[1] = L.mat_apple_flesh_real()
    half.location = (0.05, 0.2, 0.66)
    half.scale = (1.2, 1.2, 1.2)
    half.rotation_euler = (math.radians(16), math.radians(6), math.radians(30))
    drop = build(S.build_amber)
    drop.location = (0.35, 0.8, 2.75)
    drop.scale = (0.3, 0.3, 0.3)
    backdrop((1.0, 0.56, 0.16, 1), 0.85, z=2.6)
    lights(warm=True)
    camera((0.15, 0.4, 1.55), dist=10.0, elev=9, focus=(0.05, -0.1, 1.2), fstop=0.2)
    render("acv", s)


def plate_fruit():
    s = base()
    berry = build(S.build_strawberry)
    berry.location = (0.35, -0.55, 0.6)
    berry.rotation_euler = (math.radians(84), 0, math.radians(35))
    berry2 = build(S.build_strawberry)
    berry2.location = (-1.3, 1.3, 0.55)
    berry2.rotation_euler = (math.radians(78), 0, math.radians(-120))
    berry2.scale = (0.9, 0.9, 0.9)
    orange = build(S.build_orange)
    orange.location = (-0.55, 0.75, 1.12)
    orange.rotation_euler = (math.radians(78), 0, math.radians(-14))
    orange.scale = (1.1, 1.1, 1.1)
    for i, (x, y) in enumerate(((1.25, -0.2), (1.6, 0.35), (0.95, 0.55), (-0.6, -0.95))):
        bb = build(S.build_blueberry)
        bb.location = (x, y, 0.3)
        bb.scale = (0.34, 0.34, 0.34)
        bb.rotation_euler = (0.2 * i, 0.4, i * 1.3)
    backdrop((0.2, 0.19, 0.18, 1), 0.55, z=3.0)
    lights(warm=False)
    camera((0.1, 0.3, 1.0), dist=9.6, elev=13, focus=(0.35, -0.55, 0.7), fstop=0.16)
    render("fruit", s)


PLATES = {"acv": plate_acv, "fruit": plate_fruit}
only = [x for x in args.only.split(",") if x] or list(PLATES)
for name in only:
    PLATES[name]()
