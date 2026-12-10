"""Thozha studio scene — reproducible Blender build.

Run:  ~/Applications/Blender.app/Contents/MacOS/Blender --background --python production/scripts/build_scene.py
Outputs: production/blender/thozha-studio.blend, public/models/studio.glb

Geometry only: materials are authored in the browser (MeshPhysicalMaterial) so
transmission, dispersion and pointer deformation stay live. Object names are the
contract with src/scene.ts.
"""
import bpy, bmesh, math, os
from mathutils import Vector, noise

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def finish(obj, subsurf=0, bevel=0.0, smooth=True):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    if bevel:
        m = obj.modifiers.new("bevel", "BEVEL"); m.width = bevel; m.segments = 4; m.limit_method = "ANGLE"
    if subsurf:
        m = obj.modifiers.new("sub", "SUBSURF"); m.levels = subsurf; m.render_levels = subsurf
    if smooth:
        bpy.ops.object.shade_smooth()
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    obj.select_set(False)
    return obj


# 1. The Thozha form: an asymmetric glass pebble — thick lens, slightly
#    tilted, with a soft equatorial waist. High subdivision so the browser can
#    displace it smoothly under the pointer.
bpy.ops.mesh.primitive_uv_sphere_add(segments=160, ring_count=96, radius=1.0)
form = bpy.context.active_object; form.name = "ThozhaForm"
for v in form.data.vertices:
    p = v.co.copy()
    p.z *= 0.62                               # lens thickness
    w = 1.0 - 0.06 * math.exp(-(p.z * 4) ** 2)  # waist
    p.x *= w * 1.04; p.y *= w
    n = noise.noise(p * 1.3) * 0.035          # hand-made irregularity
    v.co = p * (1.0 + n)
form.rotation_euler = (math.radians(-14), math.radians(9), 0)
form.location = (0, 0, 1.55)
finish(form)

# 2. Three satellites (subagents) — smaller sibling pebbles.
for i in range(3):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=0.28)
    s = bpy.context.active_object; s.name = f"Agent{i}"
    for v in s.data.vertices:
        v.co.z *= 0.7
        v.co *= 1.0 + noise.noise(v.co * 4 + Vector((i, 0, 0))) * 0.05
    s.location = (0, 0, 1.55)
    finish(s)

# 3. Stepped travertine plinth.
for i, (r, h, z) in enumerate([(1.9, 0.18, 0.09), (1.55, 0.22, 0.29), (1.25, 0.2, 0.5)]):
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=h, location=(0, 0, z))
    finish(bpy.context.active_object, bevel=0.025, smooth=True).name = f"Plinth{i}"

# 4. Architecture: a deep arched wall with a pool floor.
bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30)
me = bpy.data.meshes.new("Floor"); bm.to_mesh(me); bm.free()
floor = bpy.data.objects.new("Floor", me); scene.collection.objects.link(floor)

for k, x in enumerate([-7.5, -2.5, 2.5, 7.5]):
    # piers between arches
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -9, 5))
    p = bpy.context.active_object; p.scale = (1.1, 1.4, 10)
    bpy.ops.object.transform_apply(scale=True)
    finish(p, bevel=0.04, smooth=False).name = f"Pier{k}"
for k, x in enumerate([-5, 0, 5]):
    bpy.ops.mesh.primitive_torus_add(major_radius=1.95, minor_radius=0.55, major_segments=96,
                                     minor_segments=24, location=(x, -9, 6.6), rotation=(math.radians(90), 0, 0))
    a = bpy.context.active_object
    bpy.ops.object.mode_set(mode="EDIT"); bm = bmesh.from_edit_mesh(a.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.05 * 0 and False], context="VERTS")
    bmesh.update_edit_mesh(a.data); bpy.ops.object.mode_set(mode="OBJECT")
    finish(a).name = f"Arch{k}"
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -10.2, 8))
wall = bpy.context.active_object; wall.scale = (24, 0.6, 16)
bpy.ops.object.transform_apply(scale=True); wall.name = "BackWall"

# Pool rim inset into floor.
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 4.5, 0.06))
rim = bpy.context.active_object; rim.scale = (12, 5, 0.12)
bpy.ops.object.transform_apply(scale=True)
finish(rim, bevel=0.03, smooth=False).name = "PoolRim"

os.makedirs(os.path.join(ROOT, "production/blender"), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "production/blender/thozha-studio.blend"))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, "public/models/studio.glb"),
                          export_format="GLB", export_yup=True, export_apply=True,
                          export_materials="NONE", export_normals=True)
print("EXPORTED", [o.name for o in scene.objects])
