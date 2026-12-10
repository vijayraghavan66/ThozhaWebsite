"""Build Thozha's editable hero sculpture and optimized glTF asset in Blender."""
from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Euler, Vector


ROOT = Path(__file__).resolve().parents[1]
BLEND_PATH = ROOT / "production" / "blender" / "thozha-orbit.blend"
GLB_PATH = ROOT / "public" / "models" / "orbit.glb"


def material(name, color, metallic, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat


def ring(name, radii, phase, tilt, mat):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 2
    curve.bevel_depth = 0.085
    curve.bevel_resolution = 5
    spline = curve.splines.new("POLY")
    segments = 192
    spline.points.add(segments - 1)
    rotation = Euler(tilt, "XYZ").to_matrix()
    for i, point in enumerate(spline.points):
        angle = 2 * pi * i / segments
        wave = 1 + 0.075 * sin(angle * 3 + phase) + 0.028 * cos(angle * 5 - phase)
        position = Vector((radii[0] * cos(angle) * wave,
                           0.12 * sin(angle * 2 + phase),
                           radii[1] * sin(angle) * wave))
        position = rotation @ position
        point.co = (*position, 1)
    spline.use_cyclic_u = True
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    obj.name = name
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def pearl(name, location, radius, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=radius, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def main():
    BLEND_PATH.parent.mkdir(parents=True, exist_ok=True)
    GLB_PATH.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (bpy.data.materials, bpy.data.curves, bpy.data.meshes):
        for datablock in list(collection):
            if datablock.users == 0:
                collection.remove(datablock)

    forest = material("01 · deep forest enamel", (0.025, 0.11, 0.065), 0.24, 0.26)
    persimmon = material("02 · persimmon lacquer", (0.46, 0.075, 0.025), 0.12, 0.28)
    brass = material("03 · brushed warm brass", (0.48, 0.28, 0.045), 0.62, 0.24)
    honey = material("04 · honeyed ceramic", (0.72, 0.38, 0.095), 0.12, 0.23)

    ring("Orbit · forest", (1.05, 0.79), 0.2, (0.52, -0.15, 0.38), forest)
    ring("Orbit · persimmon", (0.91, 0.72), 2.1, (1.12, 0.2, -0.62), persimmon)
    ring("Orbit · brass", (0.98, 0.65), 4.0, (0.18, 0.9, 0.78), brass)
    pearl("Heart · polished ceramic", (0, 0.04, 0), 0.33, honey)
    pearl("Satellite · brass", (0.93, 0.32, 0.25), 0.105, brass)
    pearl("Satellite · enamel", (-0.94, -0.28, -0.15), 0.075, forest)

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH))
    bpy.ops.export_scene.gltf(
        filepath=str(GLB_PATH),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
    )
    print(f"Saved editable Blender scene: {BLEND_PATH}")
    print(f"Exported hero model: {GLB_PATH}")


if __name__ == "__main__":
    main()
