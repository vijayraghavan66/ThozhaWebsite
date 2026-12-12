"""Shared Blender helpers for the Thozha concept phase (reference renders only; not shipped geometry)."""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, Euler

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'OPTIX'
    except Exception:
        p.compute_device_type = 'CUDA'
    p.get_devices()
    for d in p.devices:
        d.use = d.type != 'CPU'
    s.cycles.device = 'GPU'
    s.cycles.use_denoising = True
    try: s.cycles.denoiser = 'OPENIMAGEDENOISE' if False else 'OPTIX'
    except Exception: pass
    s.view_settings.view_transform = 'AgX'
    return s

def hexc(h, a=1.0):
    h = h.lstrip('#'); return (*(pow(int(h[i:i+2], 16) / 255, 2.2) for i in (0, 2, 4)), a)

_mats = {}
def mat(name, color='#888888', metal=0.0, rough=0.4, coat=0.0, emit=None, es=0.0, aniso=0.0, alpha=1.0):
    if name in _mats: return _mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexc(color)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.05
    if aniso: b.inputs['Anisotropic'].default_value = aniso
    if emit:
        b.inputs['Emission Color'].default_value = hexc(emit); b.inputs['Emission Strength'].default_value = es
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    _mats[name] = m; return m

def assign(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o

def bevel(o, w=0.01, seg=2):
    md = o.modifiers.new('bv', 'BEVEL'); md.width = w; md.segments = seg; md.limit_method = 'ANGLE'; return o

def box(loc, size, m, bv=0.01, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    o = bpy.context.object; o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    assign(o, m); bevel(o, bv); bpy.ops.object.shade_smooth(); return o

def cyl(loc, r, h, m, rot=(0, 0, 0), v=48, bv=0.005):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.object; assign(o, m); bevel(o, bv); bpy.ops.object.shade_smooth(); return o

def link(p0, p1, w, m, bv=0.01, taper=1.0):
    """Beveled strut between two points."""
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length
    bpy.ops.mesh.primitive_cube_add(location=(p0 + p1) / 2)
    o = bpy.context.object; o.scale = (w / 2, w / 2 * taper, L / 2)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    bpy.ops.object.transform_apply(scale=True)
    assign(o, m); bevel(o, bv); bpy.ops.object.shade_smooth(); return o

def mesh_from(name, verts, faces, m, solid=0.0, bv=0.0):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    if solid:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = solid; md.offset = 0
    if bv: bevel(o, bv)
    assign(o, m)
    for p in me.polygons: p.use_smooth = True
    return o

def text(s, loc, size, m, rot=(math.pi / 2, 0, 0), align='CENTER', extrude=0.0):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    o = bpy.context.object; o.data.body = s; o.data.size = size; o.data.align_x = align; o.data.extrude = extrude
    assign(o, m); return o

def area(loc, target, size, energy, color='#ffffff', shape='RECTANGLE', sy=None):
    bpy.ops.object.light_add(type='AREA', location=loc)
    l = bpy.context.object; l.data.energy = energy; l.data.color = hexc(color)[:3]; l.data.size = size
    if sy: l.data.shape = 'RECTANGLE'; l.data.size_y = sy
    d = Vector(target) - Vector(loc); l.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return l

def spot(loc, target, energy, angle=0.6, blend=0.7, color='#ffffff'):
    bpy.ops.object.light_add(type='SPOT', location=loc)
    l = bpy.context.object; l.data.energy = energy; l.data.spot_size = angle; l.data.spot_blend = blend; l.data.color = hexc(color)[:3]
    d = Vector(target) - Vector(loc); l.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return l

def world(top='#0a0f18', bottom='#020305', strength=1.0):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
    n = w.node_tree.nodes; l = w.node_tree.links; n.clear()
    tc = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); ramp = n.new('ShaderNodeValToRGB')
    bg = n.new('ShaderNodeBackground'); out = n.new('ShaderNodeOutputWorld')
    l.new(tc.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs['Z'], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = hexc(bottom); ramp.color_ramp.elements[1].color = hexc(top)
    l.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength; l.new(bg.outputs[0], out.inputs[0])

def camera(loc, target, lens=40, dof=None, fstop=2.0):
    bpy.ops.object.camera_add(location=loc); c = bpy.context.object
    d = Vector(target) - Vector(loc); c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = lens; bpy.context.scene.camera = c
    if dof:
        c.data.dof.use_dof = True; c.data.dof.focus_distance = (Vector(dof) - Vector(loc)).length; c.data.dof.aperture_fstop = fstop
    return c

def render(path, w=1920, h=1080, samples=96):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True
    s.render.image_settings.file_format = 'PNG'; s.render.filepath = path
    bpy.ops.render.render(write_still=True)

def args():
    a = sys.argv; return a[a.index('--') + 1:] if '--' in a else []
