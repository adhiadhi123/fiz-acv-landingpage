"""
Section 04 - "Beyond the Label": photoreal ingredient turntables for the interactive WebGL stage.

Each object is rendered as a 24-angle turntable (alpha, 384 px) that the page plays back as a
sprite sheet while the object orbits the FIZ tube, so it turns like a real 3D object at a
fraction of the cost of real-time shading. Plus one underwater bubble (on black, for additive
blending in the GPU particle system).

  apple        whole green apple with droplets         (Apple Cider Vinegar)
  apple-half   cut half: flesh, star core, seeds       (Apple Cider Vinegar)
  amber        a drop of amber vinegar                 (Apple Cider Vinegar)
  strawberry   strawberry                              (Fruit Flavours - flavour inspiration)
  orange       orange wheel                            (Fruit Flavours - flavour inspiration)
  blueberry    blueberry with bloom                    (Fruit Flavours - flavour inspiration)
  tablet       effervescent tablet                     (Effervescent Formula)
  bubble       single air bubble in water, 1 frame     (Effervescent Formula)

    blender -b --factory-startup --python production/blender/ingredient_sprites.py -- [--only apple,tablet] [--samples 64]
"""
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fizlib as L  # noqa: E402

args = L.cli(lambda p: p.add_argument("--only", default=""))
FRAMES = 24
SIZE = 384
rnd = random.Random(3)


def studio(scene, warm_env=False):
    world = scene.world.node_tree
    bg = world.nodes["Background"]
    if warm_env:  # only seen through refraction (film is transparent)
        grad = world.nodes.new("ShaderNodeTexGradient")
        tc = world.nodes.new("ShaderNodeTexCoord")
        mp = world.nodes.new("ShaderNodeMapping")
        mp.inputs["Rotation"].default_value = (0, math.radians(90), 0)
        world.links.new(tc.outputs["Generated"], mp.inputs[0])
        world.links.new(mp.outputs[0], grad.inputs[0])
        ramp = world.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (0.05, 0.02, 0.005, 1)
        ramp.color_ramp.elements[1].color = (1.0, 0.62, 0.22, 1)
        world.links.new(grad.outputs[0], ramp.inputs[0])
        world.links.new(ramp.outputs[0], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 1.2
    else:
        bg.inputs["Color"].default_value = (0.02, 0.02, 0.02, 1)
    ls = [
        L.area("key", (-4.5, -4.5, 4.0), (0, 0, 0), (3.0, 3.0), 700, shape="DISK"),
        L.area("rimL", (-4.0, 3.5, 1.0), (0, 0, 0), (0.8, 5.0), 600),
        L.area("rimR", (4.2, 3.2, 1.5), (0, 0, 0), (0.8, 5.0), 700),
        L.area("fill", (4.0, -4.0, -1.0), (0, 0, 0), (3.0, 3.0), 140, shape="DISK"),
        L.area("top", (0.0, 0.0, 5.0), (0, 0, 0), (2.0, 2.0), 220, shape="DISK"),
    ]
    for li in ls:
        li.visible_camera = False
    return ls


def camera(dist=6.2, lens=85, elev=12):
    cam = L.camera("cam", lens=lens, fstop=8.0)
    cam.data.dof.use_dof = False
    e = math.radians(elev)
    L.place_camera(cam, (0, -dist * math.cos(e), dist * math.sin(e)), (0, 0, 0))
    return cam


def turntable(name, root, tilt=(0.3, 0.0), frames=FRAMES, scene=None, tumble=False):
    """tumble=False: spin about the object's own axis; True: tilt first, then turn about the
    vertical (shows faces and edges of flat objects in turn)."""
    out = os.path.join(L.RENDERS, "sprites", name)
    os.makedirs(out, exist_ok=True)
    root.rotation_mode = "XYZ" if tumble else "ZXY"
    for f in L.parse_frames(args.frames, frames):
        path = os.path.join(out, f"{f:04d}.png")
        if os.path.exists(path) and not args.force:
            continue
        root.rotation_euler = (tilt[0], tilt[1], 2 * math.pi * f / frames)
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
    print(f"[FIZ] sprite {name} done", flush=True)


def setup(samples=64, warm_env=False):
    s = L.reset(res=(SIZE, SIZE), samples=args.samples or samples, transparent=True)
    s.cycles.film_transparent_glass = False
    studio(s, warm_env)
    return s


# ------------------------------------------------------------------------------------------
def build_apple():
    s = setup()
    root = L.empty("root")
    a = L.apple_part("apple", -2, 2)
    a.parent = root
    a.location = (0, 0, -0.1)
    L.apple_stem(a)
    L.droplets_on(a, count=120, seed=17, rmax=0.045)
    camera(6.4)
    turntable("apple", root, (0.18, 0.0), scene=s)


def build_apple_half():
    s = setup()
    root = L.empty("root")
    half = L.apple_part("half", -2, 0.06)
    half.parent = root
    half.location = (0, 0, 0.3)
    L.seeds_on_cap(half, 0.06, 1, seed=4)
    camera(5.6)
    # tilted so the cut face shows for most of the turn
    turntable("apple-half", root, (1.05, 0.0), scene=s, tumble=True)


def build_amber():
    s = setup(80, warm_env=True)
    s.cycles.transmission_bounces = 12
    root = L.empty("root")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=1.0)
    d = bpy.context.object
    bpy.ops.object.shade_smooth()
    d.parent = root
    d.scale = (0.85, 0.85, 1.05)
    # a falling-drop silhouette: pinch the top
    for v in d.data.vertices:
        z = v.co.z
        if z > 0:
            k = 1 - 0.55 * z ** 2.2
            v.co.x *= k
            v.co.y *= k
            v.co.z *= 1 + 0.35 * z ** 3
    d.data.materials.append(L.mat_amber("amber", color="#fff3dc", absorb=(0.985, 0.74, 0.22, 1), density=1.6))
    camera(6.0)
    turntable("amber", root, (0.05, 0.0), scene=s)


def build_strawberry():
    s = setup()
    root = L.empty("root")
    prof = L.catmull([(0.0, -1.0), (0.1, -0.95), (0.28, -0.75), (0.44, -0.45), (0.56, -0.12), (0.62, 0.15),
                      (0.6, 0.38), (0.5, 0.52), (0.3, 0.6), (0.0, 0.6)], 70)
    rf = lambda t, z, r: r * (1 + 0.035 * math.sin(3 * t + 0.4) * (0.6 - z) + 0.02 * math.sin(7 * t))
    verts, faces = L.lathe_grid(prof, 120, rf)
    berry = L.mesh_from("berry", verts, faces)
    L.weld_poles(berry)
    berry.parent = root
    m = L.material("strawberry")
    n = L.NT(m)
    b = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    n.link(tc.outputs["Object"], sep.inputs[0])
    zmap = n.math("ADD", n.math("MULTIPLY", sep.outputs["Z"], 0.6), 0.55)
    zc = n.ramp(zmap, [(0.0, L.hex_rgb("#6e0810")), (0.45, L.hex_rgb("#a80f1a")), (0.82, L.hex_rgb("#c81e24")), (0.94, L.hex_rgb("#e0603e"))])
    vor = n.new("ShaderNodeTexVoronoi", in_Scale=14.0)
    n.link(tc.outputs["Object"], vor.inputs["Vector"])
    pit = n.new("ShaderNodeMapRange", in_From__Min=0.0, in_From__Max=0.22, in_To__Min=-1.0, in_To__Max=0.0)
    n.link(vor.outputs["Distance"], pit.inputs[0])
    n.link(zc.outputs[0], b.inputs["Base Color"])
    L.set_inputs(b, {"Roughness": 0.3, "Subsurface Weight": 0.35, "Subsurface Radius": (1.0, 0.25, 0.2),
                     "Subsurface Scale": 0.1, "Coat Weight": 0.6, "Coat Roughness": 0.1})
    bump = n.new("ShaderNodeBump", in_Strength=0.5)
    n.link(pit.outputs[0], bump.inputs["Height"])
    n.link(bump.outputs["Normal"], b.inputs["Normal"])
    berry.data.materials.append(m)
    # achenes on a golden-angle spiral
    seed_m = L.mat_simple("achene", "#d8c055", 0.35, Coat_Weight=0.5)
    me = berry.data
    golden = math.pi * (3 - math.sqrt(5))
    sv, sf = [], []
    dome_v, dome_f = L._unit_dome(8, 4)
    N = 190
    for i in range(N):
        z = -0.88 + 1.38 * (i + 0.5) / N
        if z > 0.5:
            continue
        rr = float(L.np.interp(z, [p[1] for p in prof], [p[0] for p in prof]))
        t = i * golden
        rr = rf(t, z, rr)
        p = Vector((rr * math.cos(t), rr * math.sin(t), z))
        nrm = Vector((math.cos(t), math.sin(t), 0.35 - z * 0.3)).normalized()
        up = Vector((0, 0, 1))
        side = nrm.cross(up).normalized()
        fwd = side.cross(nrm).normalized()
        base = len(sv)
        for (x, y, zz) in dome_v:
            q = p + fwd * (x * 0.032) + side * (y * 0.02) + nrm * (zz * 0.014 - 0.006)
            sv.append(tuple(q))
        sf += [tuple(base + k for k in f) for f in dome_f]
    ach = L.mesh_from("achenes", sv, sf)
    ach.data.materials.append(seed_m)
    ach.parent = root
    # calyx: sepals radiating from the top
    sepal_m = L.mat_simple("sepal", "#3f7a1e", 0.45, Subsurface_Weight=0.2)
    for k in range(8):
        a = k / 8 * 2 * math.pi + rnd.uniform(-0.1, 0.1)
        verts, faces = [], []
        nu, nv = 4, 10
        length, width = rnd.uniform(0.42, 0.55), 0.13
        for j in range(nv + 1):
            v = j / nv
            w = width * math.sin(math.pi * min(1, v * 1.05)) ** 0.8
            for i2 in range(nu + 1):
                u = i2 / nu * 2 - 1
                verts.append((u * w, 0.06 + v * length, 0.63 + 0.05 * v - 0.16 * v * v + 0.03 * abs(u)))
        for j in range(nv):
            for i2 in range(nu):
                q = j * (nu + 1) + i2
                faces.append((q, q + 1, q + nu + 2, q + nu + 1))
        sep_o = L.mesh_from(f"sepal{k}", verts, faces)
        sep_o.data.materials.append(sepal_m)
        sep_o.rotation_euler = (0, 0, a - math.pi / 2)
        sep_o.parent = root
        sol = sep_o.modifiers.new("solid", "SOLIDIFY")
        sol.thickness = 0.012
    st = L.apple_stem(root, L.mat_simple("sstem", "#4f7d2a", 0.5))
    st.scale = (0.7, 0.7, 0.45)
    st.location = (0, 0, 0.36)
    camera(5.4)
    turntable("strawberry", root, (0.42, 0.0), scene=s)


def build_orange():
    s = setup()
    root = L.empty("root")
    R, T = 1.0, 0.2
    prof = [(0.0, -T / 2), (R * 0.985, -T / 2), (R, -T / 2 + 0.02), (R, T / 2 - 0.02), (R * 0.985, T / 2), (0.0, T / 2)]
    verts, faces = L.lathe_grid(prof, 160)
    wheel = L.mesh_from("wheel", verts, faces)
    L.weld_poles(wheel)
    wheel.parent = root
    # face material: segments, membranes, pith ring, peel - all from polar coordinates
    m = L.material("orange_face")
    n = L.NT(m)
    b = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    n.link(tc.outputs["Object"], sep.inputs[0])
    x, y = sep.outputs["X"], sep.outputs["Y"]
    r = n.math("SQRT", n.math("ADD", n.math("MULTIPLY", x, x), n.math("MULTIPLY", y, y)))
    phi = n.math("ARCTAN2", y, x)
    w = 2 * math.pi / 11
    wob = n.new("ShaderNodeTexNoise", in_Scale=3.0, in_Detail=3.0)
    n.link(tc.outputs["Object"], wob.inputs["Vector"])
    phi_w = n.math("ADD", phi, n.math("MULTIPLY", n.math("SUBTRACT", wob.outputs["Fac"], 0.5), 0.12))
    pf = n.math("ABSOLUTE", n.math("SUBTRACT", n.math("FLOORED_MODULO", phi_w, w), w / 2))
    memb_d = n.math("MULTIPLY", n.math("SUBTRACT", w / 2, pf), r)  # distance to membrane
    memb = n.new("ShaderNodeMapRange", in_From__Min=0.0, in_From__Max=0.013, in_To__Min=0.85, in_To__Max=0.0)
    n.link(memb_d, memb.inputs[0])
    centre = n.new("ShaderNodeMapRange", in_From__Min=0.06, in_From__Max=0.1, in_To__Min=1.0, in_To__Max=0.0)
    n.link(r, centre.inputs[0])
    pith = n.new("ShaderNodeMapRange", in_From__Min=0.885, in_From__Max=0.9, in_To__Min=0.0, in_To__Max=1.0)
    n.link(r, pith.inputs[0])
    peel = n.new("ShaderNodeMapRange", in_From__Min=0.93, in_From__Max=0.945, in_To__Min=0.0, in_To__Max=1.0)
    n.link(r, peel.inputs[0])
    # juice vesicles: voronoi stretched radially (polar coordinates)
    comb = n.new("ShaderNodeCombineXYZ")
    n.link(n.math("MULTIPLY", r, 26.0), comb.inputs[0])
    n.link(n.math("MULTIPLY", phi, 9.0), comb.inputs[1])
    ves = n.new("ShaderNodeTexVoronoi", in_Scale=1.0)
    n.link(comb.outputs[0], ves.inputs["Vector"])
    vcol = n.ramp(ves.outputs["Distance"], [(0.0, L.hex_rgb("#ffa21c")), (0.5, L.hex_rgb("#f2780a")), (1.0, L.hex_rgb("#c94f04"))])
    col = n.mix_rgb(n.math("MAXIMUM", memb.outputs[0], centre.outputs[0]), vcol.outputs[0], L.hex_rgb("#f4c27c"))
    col = n.mix_rgb(pith.outputs[0], col, L.hex_rgb("#f1d9a8"))
    col = n.mix_rgb(peel.outputs[0], col, L.hex_rgb("#f07a10"))
    n.link(col, b.inputs["Base Color"])
    L.set_inputs(b, {"Roughness": 0.3, "Subsurface Weight": 0.7, "Subsurface Radius": (1.0, 0.55, 0.15),
                     "Subsurface Scale": 0.12, "Coat Weight": 0.3, "Coat Roughness": 0.22})
    h = n.math("ADD", n.math("MULTIPLY", ves.outputs["Distance"], 0.5), n.math("MULTIPLY", memb.outputs[0], 0.6))
    bump = n.new("ShaderNodeBump", in_Strength=0.4)
    n.link(h, bump.inputs["Height"])
    n.link(bump.outputs["Normal"], b.inputs["Normal"])
    wheel.data.materials.append(m)
    peel_m = L.material("peel")
    n = L.NT(peel_m)
    b = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    pores = n.new("ShaderNodeTexVoronoi", in_Scale=60.0)
    n.link(tc.outputs["Object"], pores.inputs["Vector"])
    n.link(n.ramp(pores.outputs["Distance"], [(0.0, L.hex_rgb("#e86a08")), (1.0, L.hex_rgb("#ff8f1f"))]).outputs[0], b.inputs["Base Color"])
    L.set_inputs(b, {"Roughness": 0.4, "Coat Weight": 0.4, "Coat Roughness": 0.2})
    bump = n.new("ShaderNodeBump", in_Strength=0.5)
    n.link(pores.outputs["Distance"], bump.inputs["Height"])
    n.link(bump.outputs["Normal"], b.inputs["Normal"])
    wheel.data.materials.append(peel_m)
    for poly in wheel.data.polygons:
        if abs(poly.normal.z) < 0.5:
            poly.material_index = 1
    camera(5.6)
    turntable("orange", root, (1.15, 0.0), scene=s, tumble=True)


def build_blueberry():
    s = setup()
    root = L.empty("root")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=1.0)
    bb = bpy.context.object
    bpy.ops.object.shade_smooth()
    bb.parent = root
    for v in bb.data.vertices:
        p = v.co
        p.z *= 0.86
        rz = math.hypot(p.x, p.y)
        if p.z > 0.68:  # crown: a five-pointed crater
            t = math.atan2(p.y, p.x)
            crater = (p.z - 0.68) / 0.18
            p.z -= 0.16 * crater * (0.6 + 0.4 * math.cos(5 * t))
    m = L.material("blueberry")
    n = L.NT(m)
    b = n.principled()
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise", in_Scale=5.0, in_Detail=6.0)
    n.link(tc.outputs["Object"], nz.inputs["Vector"])
    col = n.ramp(nz.outputs["Fac"], [(0.3, L.hex_rgb("#262a52")), (0.6, L.hex_rgb("#323a66")), (0.85, L.hex_rgb("#46557e"))])
    n.link(col.outputs[0], b.inputs["Base Color"])
    L.set_inputs(b, {"Roughness": 0.5, "Sheen Weight": 0.8, "Sheen Roughness": 0.35, "Sheen Tint": (0.7, 0.78, 0.95, 1),
                     "Subsurface Weight": 0.15, "Subsurface Radius": (0.4, 0.2, 0.6), "Subsurface Scale": 0.05})
    bump = n.new("ShaderNodeBump", in_Strength=0.15)
    n.link(nz.outputs["Fac"], bump.inputs["Height"])
    n.link(bump.outputs["Normal"], b.inputs["Normal"])
    bb.data.materials.append(m)
    camera(5.0)
    turntable("blueberry", root, (0.5, 0.0), scene=s)


def build_tablet():
    s = setup()
    root = L.empty("root")
    t = L.tablet_mesh("tablet", R=1.0, H=0.34)
    t.data.materials.append(L.mat_tablet("tablet", speck="#86ad35"))
    t.parent = root
    L.set_inputs(t.data.materials[0].node_tree.nodes["Principled BSDF"], {})
    # rescale the speckle pattern for R = 1
    for node in t.data.materials[0].node_tree.nodes:
        if node.type in ("TEX_VORONOI", "TEX_NOISE"):
            node.inputs["Scale"].default_value *= 0.55
    camera(6.0)
    turntable("tablet", root, (1.2, 0.0), scene=s, tumble=True)


def build_bubble():
    s = L.reset(res=(256, 256), samples=args.samples or 128, transparent=False)
    s.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0, 0, 0, 1)
    # a water volume around a camera, an air bubble inside it, environment lights
    bpy.ops.mesh.primitive_cube_add(size=20)
    w = bpy.context.object
    w.data.materials.append(L.mat_water("water", density=0.0001, shadow_pass=True))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=1.0)
    bub = bpy.context.object
    bpy.ops.object.shade_smooth()
    bub.data.materials.append(L.mat_bubble())
    # a soft gradient dome inside the water: what the bubble reflects and refracts
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=8.5)
    dome = bpy.context.object
    bpy.ops.object.shade_smooth()
    dome.visible_camera = False
    dm = L.material("dome")
    n = L.NT(dm)
    n.nodes.remove(n.principled())
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    n.link(tc.outputs["Normal"], sep.inputs[0])
    lv = n.new("ShaderNodeMapRange", in_From__Min=-0.2, in_From__Max=1.0, in_To__Min=0.0, in_To__Max=1.0)
    n.link(sep.outputs["Z"], lv.inputs[0])
    em = n.new("ShaderNodeEmission", in_Color=(0.85, 0.95, 0.92, 1))
    n.link(n.math("MULTIPLY", n.math("POWER", lv.outputs[0], 2.0), 1.4), em.inputs["Strength"])
    n.link(em.outputs[0], n.output().inputs["Surface"])
    dome.data.materials.append(dm)
    for li in (L.area("k1", (-3, -2.5, 4), (0, 0, 0), (1.2, 1.2), 300, shape="DISK"),
               L.area("k2", (3.5, 1.5, 1.5), (0, 0, 0), (0.5, 0.5), 160, shape="DISK")):
        li.visible_camera = False
    cam = L.camera("cam", lens=100)
    cam.data.dof.use_dof = False
    L.place_camera(cam, (0, -6.2, 0), (0, 0, 0))
    out = os.path.join(L.RENDERS, "sprites", "bubble")
    os.makedirs(out, exist_ok=True)
    s.render.filepath = os.path.join(out, "0000.png")
    bpy.ops.render.render(write_still=True)
    print("[FIZ] sprite bubble done", flush=True)


BUILDERS = {
    "apple": build_apple, "apple-half": build_apple_half, "amber": build_amber, "strawberry": build_strawberry,
    "orange": build_orange, "blueberry": build_blueberry, "tablet": build_tablet, "bubble": build_bubble,
}
if __name__ == "__main__":  # importable by ingredient_plates.py, which reuses the builders
    only = [x for x in args.only.split(",") if x] or list(BUILDERS)
    for name in only:
        BUILDERS[name]()
