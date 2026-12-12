"""Refine the licensed anatomical scan without merging separate anatomical pieces.
Run: blender -b --python-exit-code 1 --python blender/refine_brain.py -- public/models/brain.glb public/models/brain-refined.glb
Optionally pass a third output path for the editable .blend file.
"""
import sys
from pathlib import Path
import bpy
import bmesh

source, target, *editable = map(lambda p: Path(p).resolve(), sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if not meshes:
    raise RuntimeError('The scan contains no mesh objects')
for obj in meshes:
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    tolerance = max(obj.dimensions) * 0.0002
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=tolerance)
    bmesh.ops.dissolve_degenerate(bm, edges=list(bm.edges), dist=tolerance * 0.1)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    # Freeze boundaries so the scan's separate anatomical regions keep their silhouettes.
    mod = obj.modifiers.new('Preserve folds · relax scan noise', 'CORRECTIVE_SMOOTH')
    mod.factor = 0.42
    mod.iterations = 2
    mod.use_pin_boundary = True
    for poly in obj.data.polygons:
        poly.use_smooth = True
    print(f'{obj.name}: {len(obj.data.vertices)} vertices, {len(obj.data.polygons)} faces')
if editable:
    bpy.ops.wm.save_as_mainfile(filepath=str(editable[0]))
bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB', export_apply=True,
                         export_texcoords=False, export_materials='NONE', export_normals=True)
print(f'Refined {len(meshes)} parts into {target}')
