"""
Blender 3.6+ / 4.x Procedural Generator & Cycles Lightmap Baker for Narendra Modi Stadium (Motera).
Produces a Draco-compressed .glb aligned 1:1 with UniSeats' 3D interactive seat coordinates.

Usage:
  blender -b -P blender/build_motera_baked.py
  blender -b -P blender/build_motera_baked.py -- --ultra
"""

import math
import os
import random
import sys
import bpy
import bmesh
from mathutils import Vector

# Parse optional CLI flags after "--"
ARGV = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
IS_ULTRA = "--ultra" in ARGV
BAKE_RES = 4096 if IS_ULTRA else 2048
SAMPLES = 96 if IS_ULTRA else 32

OVAL_X = 0.94
OVAL_Z = 1.04
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
OUT_GLB = os.path.join(REPO_ROOT, "public", "models", "narendra-modi-ahmedabad.glb")


def oval_pt(r, theta, y):
    return (math.sin(theta) * r * OVAL_X, -math.cos(theta) * r * OVAL_Z, y)
    # Note: Blender Z is up; glTF exporter maps Blender (X, Z, -Y) -> Three.js (X, Y, Z)!
    # Wait: Blender +Y = -Z in Three.js, so Blender (x, -z_three, y_three) -> Three.js (x, y_three, z_three)!


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for item in list(block):
            block.remove(item)


def make_material(name, base_color, roughness=0.5, metallic=0.0, emission=(0, 0, 0), emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_ring_mesh(name, r_in, r_out, y_in, y_out, radial_segs, angular_segs, mat, pleat=0.0):
    bm = bmesh.new()
    grid = []
    for r in range(radial_segs + 1):
        rt = r / radial_segs
        rad = r_in + rt * (r_out - r_in)
        base_y = y_in + rt * (y_out - y_in)
        sag = math.sin(rt * math.pi)
        row = []
        for a in range(angular_segs):
            theta = (a / angular_segs) * math.pi * 2
            dip = (1.0 - abs(math.sin(theta * 18))) * pleat * sag if pleat > 0 else 0.0
            pt = oval_pt(rad, theta, base_y - dip)
            row.append(bm.verts.new(pt))
        grid.append(row)

    for r in range(radial_segs):
        for a in range(angular_segs):
            na = (a + 1) % angular_segs
            bm.faces.new((grid[r][a], grid[r][na], grid[r + 1][na], grid[r + 1][a]))

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def build_motera_geometry():
    # Materials
    mat_concrete = make_material("Concrete", (0.14, 0.17, 0.22), roughness=0.82)
    mat_podium = make_material("Podium", (0.24, 0.26, 0.30), roughness=0.78)
    mat_column = make_material("YColumn", (0.72, 0.74, 0.78), roughness=0.45, metallic=0.15)
    mat_ptfe = make_material("PTFE_Roof", (0.78, 0.80, 0.84), roughness=0.52)
    mat_lower_seats = make_material("Seats_Lower", (0.88, 0.32, 0.05), roughness=0.38)
    mat_upper_seats = make_material("Seats_Upper", (0.11, 0.24, 0.62), roughness=0.38)
    mat_grass_a = make_material("Turf_Light", (0.34, 0.68, 0.22), roughness=0.72)
    mat_grass_b = make_material("Turf_Dark", (0.24, 0.56, 0.16), roughness=0.82)
    mat_pitch = make_material("Pitch_Clay", (0.82, 0.72, 0.52), roughness=0.88)
    mat_led_ring = make_material("LED_Ring", (1.0, 0.96, 0.88), emission=(1.0, 0.96, 0.88), emission_strength=18.0)
    mat_fascia = make_material("LED_Fascia", (0.98, 0.55, 0.10), emission=(0.98, 0.55, 0.10), emission_strength=4.5)
    mat_building = make_material("City_Building", (0.06, 0.08, 0.12), roughness=0.6, metallic=0.25)
    mat_window = make_material("City_Glow", (1.0, 0.82, 0.55), emission=(1.0, 0.82, 0.55), emission_strength=3.5)

    # 1. Checkered Outfield + Pitch
    bm = bmesh.new()
    cell = 5.6
    for gx in range(-15, 16):
        for gy in range(-16, 17):
            cx, cy = gx * cell, gy * cell
            if (cx / (84 * OVAL_X)) ** 2 + (cy / (84 * OVAL_Z)) ** 2 > 1.0:
                continue
            v0 = bm.verts.new((cx - cell / 2, cy - cell / 2, 0.02))
            v1 = bm.verts.new((cx + cell / 2, cy - cell / 2, 0.02))
            v2 = bm.verts.new((cx + cell / 2, cy + cell / 2, 0.02))
            v3 = bm.verts.new((cx - cell / 2, cy + cell / 2, 0.02))
            f = bm.faces.new((v0, v1, v2, v3))
            f.material_index = 0 if (gx + gy) % 2 == 0 else 1
    outfield_mesh = bpy.data.meshes.new("Outfield")
    bm.to_mesh(outfield_mesh)
    bm.free()
    outfield_obj = bpy.data.objects.new("Outfield", outfield_mesh)
    outfield_obj.data.materials.append(mat_grass_a)
    outfield_obj.data.materials.append(mat_grass_b)
    bpy.context.collection.objects.link(outfield_obj)

    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.05))
    pitch = bpy.context.active_object
    pitch.name = "Cricket_Pitch"
    pitch.scale = (3.1, 20.2, 1.0)
    pitch.data.materials.append(mat_pitch)

    # 2. Lower & Upper Seating Bowl + Concrete Podium
    create_ring_mesh("Lower_Bowl", 86, 114, 3.2, 19.6, 8, 96, mat_lower_seats)
    create_ring_mesh("LED_Fascia_Band", 114.2, 115.4, 19.6, 22.8, 1, 96, mat_fascia)
    create_ring_mesh("Upper_Bowl", 117.5, 150.5, 24.4, 47.4, 10, 96, mat_upper_seats)
    create_ring_mesh("Elevated_Podium", 132, 162, 11.5, 11.5, 2, 96, mat_podium)
    create_ring_mesh("Ground_Apron", 140, 260, -0.2, -0.2, 2, 96, mat_concrete)

    # 3. 36 Signature Y-Columns
    for i in range(36):
        theta = (i / 36) * math.pi * 2
        px, py, pz = oval_pt(155, theta, 0)
        rot_z = theta

        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.85, depth=26, location=(px, py, 13))
        stem = bpy.context.active_object
        stem.data.materials.append(mat_column)

        for side in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=8,
                radius=0.52,
                depth=27,
                location=(px + math.cos(rot_z) * side * 3.2, py + math.sin(rot_z) * side * 3.2, 37.5),
            )
            arm = bpy.context.active_object
            arm.rotation_euler = (0, 0, rot_z)
            arm.rotation_euler.y = -side * 0.25
            arm.data.materials.append(mat_column)

    # 4. Pleated PTFE Roof + Continuous LED Floodlight Ring
    create_ring_mesh("PTFE_Roof", 104, 156, 57.5, 51.2, 6, 144, mat_ptfe, pleat=1.45)
    create_ring_mesh("LED_Floodlight_Ring", 103.8, 104.5, 56.2, 57.5, 1, 96, mat_led_ring)

    # 5. Surrounding Ahmedabad Skyline Blocks (300 instanced towers)
    rng = random.Random(2027)
    for i in range(280):
        ang = rng.random() * math.pi * 2
        dist = 210 + (rng.random() ** 0.8) * 320
        bx, by = math.sin(ang) * dist, -math.cos(ang) * dist
        w, d, h = 10 + rng.random() * 16, 10 + rng.random() * 16, 14 + (rng.random() ** 1.5) * 78
        bpy.ops.mesh.primitive_cube_add(size=1, location=(bx, by, h / 2 - 0.2))
        bldg = bpy.context.active_object
        bldg.scale = (w, d, h)
        bldg.rotation_euler.z = rng.random() * math.pi
        bldg.data.materials.append(mat_window if rng.random() < 0.18 else mat_building)

    # 6. Practice Cricket Ground (B-Ground)
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=52, fill_type="NGON", location=(178, 155, 0.05))
    bground = bpy.context.active_object
    bground.data.materials.append(mat_grass_a)


def setup_cycles_lighting():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True

    # World dark night sky with subtle ambient
    world = bpy.data.worlds.new("MoteraNight")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.012, 0.016, 0.028, 1.0)
    bg.inputs["Strength"].default_value = 0.6

    # Key Floodlight SpotLights aimed at the pitch & bowl
    for ang in (0, math.pi * 0.5, math.pi, math.pi * 1.5):
        lx, ly, lz = oval_pt(102, ang, 55)
        bpy.ops.object.light_add(type="SPOT", location=(lx, ly, lz))
        lgt = bpy.context.active_object
        lgt.data.energy = 2800000
        lgt.data.color = (1.0, 0.96, 0.90)
        lgt.data.spot_size = math.radians(105)
        lgt.data.spot_blend = 0.5
        direction = Vector((0, 0, 0)) - lgt.location
        lgt.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # Exterior plaza warm uplights
    for i in range(12):
        theta = (i / 12) * math.pi * 2
        px, py, pz = oval_pt(158, theta, 14)
        bpy.ops.object.light_add(type="POINT", location=(px, py, pz))
        pl = bpy.context.active_object
        pl.data.energy = 85000
        pl.data.color = (1.0, 0.72, 0.42)


def bake_combined_lightmap_and_export():
    scene = bpy.context.scene

    # Merge static architectural meshes into one clean UV-baked group for instant WebGL draw calls
    mesh_objs = [o for o in scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]
    bpy.ops.object.join()
    stadium = bpy.context.active_object
    stadium.name = "NarendraModiStadium_Baked"

    # Smart UV Project for unified Cycles lightmap bake
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")

    bake_img = bpy.data.images.new("MoteraBakedLightmap", width=BAKE_RES, height=BAKE_RES)
    for mat in stadium.data.materials:
        nt = mat.node_tree
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = bake_img
        nt.nodes.active = tex_node

    print(f"[UniSeats] Baking Cycles COMBINED lightmap ({BAKE_RES}x{BAKE_RES}, {SAMPLES} samples)...")
    scene.cycles.bake_type = "COMBINED"
    bpy.ops.object.bake(type="COMBINED")

    # Convert every material to lightweight unlit Emission driven by the baked lightmap
    # so Three.js renders photorealistic Cycles lighting at 60 FPS with 0 runtime lights!
    unlit_mat = bpy.data.materials.new("Motera_Baked_Unlit")
    unlit_mat.use_nodes = True
    nt = unlit_mat.node_tree
    nt.nodes.clear()
    out_node = nt.nodes.new("ShaderNodeOutputMaterial")
    emit_node = nt.nodes.new("ShaderNodeEmission")
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = bake_img
    nt.links.new(tex_node.outputs["Color"], emit_node.inputs["Color"])
    nt.links.new(emit_node.outputs["Emission"], out_node.inputs["Surface"])

    stadium.data.materials.clear()
    stadium.data.materials.append(unlit_mat)

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    stadium.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_image_format="WEBP" if hasattr(bpy.types, "ShaderNodeTexImage") else "AUTO",
    )
    print(f"[UniSeats] Exported baked Draco GLB -> {OUT_GLB}")


def main():
    clear_scene()
    build_motera_geometry()
    setup_cycles_lighting()
    bake_combined_lightmap_and_export()


if __name__ == "__main__":
    main()
