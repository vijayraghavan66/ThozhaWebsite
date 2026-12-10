"""Thozha face: crop the CC0 MakeHuman base to head/neck/upper shoulders, smooth, export GLB (glTF Y-up, face toward +Z).
Run: ~/Applications/Blender.app/Contents/MacOS/Blender -b -P production/scripts/build_face.py"""
import bpy, bmesh, os
from mathutils import Vector
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=os.path.join(root, "production/models/makehuman-base.obj"),
                      forward_axis='Y', up_axis='Z', use_split_groups=True)  # keep raw axes
body = next(o for o in bpy.data.objects if o.name.lower().startswith("body"))
for o in list(bpy.data.objects):
    if o is not body: bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = body; body.select_set(True)
me = body.data
# raw OBJ: x width, y height, z depth (face toward +z). Blender wants z up, -y = forward for glTF +Z.
for v in me.vertices:
    x, y, z = v.co; v.co = Vector((x, -z, y))
top = max(v.co.z for v in me.vertices); cut = top - 3.0
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < cut], context='VERTS')
for v in bm.verts:  # taper shoulders into a soft bust
    t = max(0.0, (cut + 1.6 - v.co.z) / 1.6)
    v.co.x *= 1 - 0.55 * t
bm.to_mesh(me); bm.free()
bpy.ops.object.shade_smooth()
mod = body.modifiers.new("sub", 'SUBSURF'); mod.levels = 1
bpy.ops.object.modifier_apply(modifier="sub")
bb = [Vector(c) for c in body.bound_box]
c = sum(bb, Vector()) / 8
s = 2.4 / (max(b.z for b in bb) - min(b.z for b in bb))
for v in me.vertices: v.co = (v.co - c) * s
body.name = "ThozhaFace"
bpy.ops.export_scene.gltf(filepath=os.path.join(root, "public/models/face.glb"), export_format='GLB',
                          export_apply=True, export_normals=True, export_materials='NONE')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, "production/blender/thozha-face.blend"))
print("OK", len(me.vertices))
