"""
FIZ(TM) master tube - Blender production script (Cycles)
========================================================
STATUS: written for this project but NOT executed - Blender is not installed on the build
machine. Run it on a workstation with Blender 4.x:

    blender --background --python production/blender/fiz_tube_production.py -- \
        --project "C:/path/to/FIZ-PROJECT" --flavours all --stills --turntable --glb

What it does
  1. builds the master tube with the SAME measured proportions as the real-time model
     (src/components/three/tubeGeometry.ts): body r=0.5, label 4.02, knurled cap, rounded base
  2. seamless cylindrical UVs (u=0.5 front, seam hidden at the back) for the label
  3. physically based materials: glossy printed label over PP plastic (clearcoat), satin
     white cap, using the reconstructed 2048px wraps in public/assets/textures/
  4. a studio: large softbox key, soft fill, two strip rims, overhead, dark seamless sweep,
     optional HDRI for reflections, contact shadow catcher
  5. renders: hero stills (3/4 + front) and a 72-frame turntable per flavour (Cycles, denoised)
  6. exports an optimised GLB per flavour (Draco optional) to public/assets/models/

Units: 1 Blender unit = 1 scene unit (body diameter). Real pack is ~29 mm diameter; scale
the root empty by 0.029 for metric renders if needed.
"""
import argparse
import math
import os
import sys

import bpy
import bmesh

FLAVOURS = ["apple", "green-apple", "lemon-ginger", "orange", "strawberry",
            "blueberry", "mixed-berry", "pineapple", "watermelon", "grape"]
ACCENTS = {"apple": "#E32D38", "green-apple": "#B6F536", "lemon-ginger": "#FFD335", "orange": "#FF7918",
           "strawberry": "#FF4868", "blueberry": "#6659E8", "mixed-berry": "#D92183", "pineapple": "#FFBE24",
           "watermelon": "#FF5260", "grape": "#A44DCC"}

# --- measured geometry (keep in sync with tubeGeometry.ts) ---------------------------------
R = 0.5
LABEL_BOTTOM, LABEL_TOP = -2.2, 1.82
CAP_PROFILE = [  # (radius, height) bottom -> top
    (0.501, 1.795), (0.526, 1.8), (0.532, 1.81), (0.533, 1.83), (0.533, 1.965), (0.529, 1.976),
    (0.521, 1.982), (0.521, 1.994), (0.538, 2.0), (0.548, 2.012), (0.548, 2.168), (0.545, 2.18),
    (0.551, 2.19), (0.545, 2.2), (0.551, 2.21), (0.547, 2.222), (0.538, 2.238), (0.522, 2.248),
    (0.49, 2.2525), (0.3, 2.252), (0.12, 2.2505), (0.0, 2.25),
]
BASE_PROFILE = [(0.0, -2.238), (0.3, -2.242), (0.43, -2.25), (0.475, -2.247), (0.494, -2.236),
                (0.5, -2.222), (0.5, -2.195)]
KNURL_RIBS, KNURL_Y = 96, (2.014, 2.166)


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--project", default=os.getcwd())
    p.add_argument("--flavours", default="green-apple")
    p.add_argument("--stills", action="store_true")
    p.add_argument("--turntable", action="store_true")
    p.add_argument("--glb", action="store_true")
    p.add_argument("--samples", type=int, default=384)
    p.add_argument("--res", type=int, default=2048)
    p.add_argument("--hdri", default="", help="optional studio HDRI for reflections")
    return p.parse_args(argv)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "GPU"
    s.cycles.use_denoising = True
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Base Contrast"
    return s


def lathe(name, profile, segments=384, knurl=False):
    """Revolve a (r, y) profile around Z (Blender up) into a mesh, with optional knurl ribs."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for j in range(segments):
        th = 2 * math.pi * j / segments
        ring = []
        for (r, y) in profile:
            rr = r
            if knurl and KNURL_Y[0] < y < KNURL_Y[1]:
                rib = (0.5 + 0.5 * math.cos(th * KNURL_RIBS)) ** 0.7
                rr = r * (1 + (rib - 0.55) * 0.018)
            ring.append(bm.verts.new((rr * math.sin(th), -rr * math.cos(th), y)))
        rings.append(ring)
    for j in range(segments):
        a, b = rings[j], rings[(j + 1) % segments]
        for i in range(len(profile) - 1):
            try:
                bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
            except ValueError:
                pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def label_cylinder():
    """Open cylinder with seamless UVs: u = 0.5 at the front (-Y in Blender = camera side)."""
    seg = 256
    mesh = bpy.data.meshes.new("label")
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    top, bot = [], []
    for j in range(seg + 1):  # duplicate seam column for clean UVs
        u = j / seg
        th = math.pi + 2 * math.pi * u  # u=0 back, u=0.5 front
        x, y = R * math.sin(th), -R * math.cos(th)
        bot.append(bm.verts.new((x, y, LABEL_BOTTOM)))
        top.append(bm.verts.new((x, y, LABEL_TOP)))
    for j in range(seg):
        f = bm.faces.new((bot[j], bot[j + 1], top[j + 1], top[j]))
        for loop, (u, v) in zip(f.loops, ((j / seg, 0), ((j + 1) / seg, 0), ((j + 1) / seg, 1), (j / seg, 1))):
            loop[uv].uv = (u, v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("label", mesh)
    bpy.context.collection.objects.link(obj)
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def mat_label(tex_path):
    m = bpy.data.materials.new("FIZ_label")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    img = nt.nodes.new("ShaderNodeTexImage")
    img.image = bpy.data.images.load(tex_path)
    img.image.colorspace_settings.name = "sRGB"
    img.interpolation = "Cubic"
    nt.links.new(img.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.36
    bsdf.inputs["Coat Weight"].default_value = 0.65
    bsdf.inputs["Coat Roughness"].default_value = 0.12
    bsdf.inputs["Specular IOR Level"].default_value = 0.5
    # subtle orange-peel micro-variation on the print
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 900
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.025
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Coat Normal"])
    return m


def mat_plastic(name, rough=0.4):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.97, 0.97, 0.955, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Subsurface Weight"].default_value = 0.08  # PP plastic translucency
    bsdf.inputs["Subsurface Radius"].default_value = (0.4, 0.4, 0.35)
    bsdf.inputs["Coat Weight"].default_value = 0.3
    return m


def build_tube(tex_path):
    root = bpy.data.objects.new("FIZ_tube", None)
    bpy.context.collection.objects.link(root)
    label = label_cylinder()
    cap = lathe("cap", CAP_PROFILE, 384, knurl=True)
    base = lathe("base", BASE_PROFILE, 160)
    label.data.materials.append(mat_label(tex_path))
    cap.data.materials.append(mat_plastic("FIZ_cap", 0.38))
    base.data.materials.append(mat_plastic("FIZ_base", 0.35))
    for o in (label, cap, base):
        o.parent = root
        bev = o.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
        bev.keep_sharp = True
    return root


def area_light(name, loc, rot, size, energy, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = "RECTANGLE"
    d.size, d.size_y = size
    d.energy = energy
    d.color = color
    o = bpy.data.objects.new(name, d)
    o.location, o.rotation_euler = loc, rot
    bpy.context.collection.objects.link(o)
    return o


def studio(scene, accent, hdri=""):
    world = bpy.data.worlds.new("studio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    if hdri and os.path.exists(hdri):
        env = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(hdri)
        world.node_tree.links.new(env.outputs["Color"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 0.35
    else:
        bg.inputs["Color"].default_value = (0.004, 0.006, 0.008, 1)
    # key softbox (front-left), strip highlight, fill, accent + white rims, overhead
    area_light("key", (-4.5, -5.0, 2.2), (math.radians(80), 0, math.radians(-42)), (5, 7), 2400)
    area_light("strip", (-2.6, -6.5, 0.6), (math.radians(90), 0, math.radians(-22)), (0.9, 11), 900)
    area_light("fill", (6, -4, 0), (math.radians(90), 0, math.radians(56)), (4, 6), 260, (0.92, 0.95, 1))
    area_light("rim_accent", (-5, 3.5, 0.5), (math.radians(90), 0, math.radians(-125)), (0.8, 9), 1400, hex_rgb(accent)[:3])
    area_light("rim_white", (5, 3.5, 0.5), (math.radians(90), 0, math.radians(125)), (0.7, 9), 1100)
    area_light("top", (0, -1, 7), (0, 0, 0), (3.5, 3.5), 600)
    # seamless dark sweep + shadow catcher
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -2.25))
    floor = bpy.context.object
    floor.is_shadow_catcher = True


def camera(scene, name, loc, look=(0, 0, 0), lens=85):
    cam = bpy.data.cameras.new(name)
    cam.lens = lens
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 5.6
    o = bpy.data.objects.new(name, cam)
    bpy.context.collection.objects.link(o)
    o.location = loc
    target = bpy.data.objects.new(name + "_target", None)
    bpy.context.collection.objects.link(target)
    target.location = look
    c = o.constraints.new("TRACK_TO")
    c.target = target
    c.track_axis, c.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"
    cam.dof.focus_object = target
    scene.camera = o
    return o


def main():
    a = args()
    ids = FLAVOURS if a.flavours == "all" else a.flavours.split(",")
    out_render = os.path.join(a.project, "production", "renders")
    out_models = os.path.join(a.project, "public", "assets", "models")
    os.makedirs(out_render, exist_ok=True)
    os.makedirs(out_models, exist_ok=True)
    for fid in ids:
        scene = reset_scene()
        scene.cycles.samples = a.samples
        scene.render.resolution_x = a.res
        scene.render.resolution_y = int(a.res * 1.25)
        scene.render.film_transparent = True
        tex = os.path.join(a.project, "public", "assets", "textures", f"label-{fid}.webp")
        root = build_tube(tex)
        studio(scene, ACCENTS[fid], a.hdri)
        camera(scene, "cam_hero", (3.2, -14.5, 1.2), (0, 0, 0.1), 85)
        if a.stills:
            for ang, tag in ((0, "front"), (-28, "three-quarter"), (90, "side"), (180, "back")):
                root.rotation_euler[2] = math.radians(ang)
                scene.render.filepath = os.path.join(out_render, f"{fid}-{tag}.png")
                bpy.ops.render.render(write_still=True)
        if a.turntable:
            scene.frame_start, scene.frame_end = 1, 72
            root.rotation_euler[2] = 0
            root.keyframe_insert("rotation_euler", index=2, frame=1)
            root.rotation_euler[2] = math.radians(360)
            root.keyframe_insert("rotation_euler", index=2, frame=73)
            for fc in root.animation_data.action.fcurves:
                for k in fc.keyframe_points:
                    k.interpolation = "LINEAR"
            scene.render.filepath = os.path.join(out_render, f"{fid}-turntable-")
            scene.render.image_settings.file_format = "PNG"
            bpy.ops.render.render(animation=True)
        if a.glb:
            root.rotation_euler[2] = 0
            bpy.ops.object.select_all(action="DESELECT")
            for o in root.children:
                o.select_set(True)
            bpy.ops.export_scene.gltf(
                filepath=os.path.join(out_models, f"fiz-{fid}.glb"), use_selection=True,
                export_format="GLB", export_image_format="WEBP", export_draco_mesh_compression_enable=True,
                export_yup=True,
            )
        print(f"[FIZ] done: {fid}")


if __name__ == "__main__":
    main()
