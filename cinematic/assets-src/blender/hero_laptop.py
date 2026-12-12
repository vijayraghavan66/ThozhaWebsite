# Hero shot: real MacBook on a Poly Haven metal desk, painted-concrete floor,
# studio HDRI + low key light. Renders Cycles reference and exports the set GLB.
# blender -b -P assets-src/blender/hero_laptop.py -- <out_png> <out_glb>
import bpy, sys, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
OUT_PNG, OUT_GLB = argv[0], argv[1]
PH = 'assets-src/polyhaven/'

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def bbox(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type == 'MESH' for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi

def imp(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]

# Desk
desk = imp(PH + 'metal_office_desk/metal_office_desk_1k.gltf')
bpy.context.view_layer.update()
dlo, dhi = bbox(desk)
top = dhi.z

# Laptop, scaled to a real 13" footprint (~0.30 m wide)
lap = imp('public/models/laptop.glb')
roots = [o for o in lap if o.parent is None]
bpy.context.view_layer.update()
llo, lhi = bbox(lap)
s = 0.304 / max(lhi.x - llo.x, lhi.y - llo.y)
for r in roots:
    r.scale *= s
bpy.context.view_layer.update()
llo, lhi = bbox(lap)
off = Vector(((dlo.x + dhi.x) / 2 - (llo.x + lhi.x) / 2 + 0.1,
              (dlo.y + dhi.y) / 2 - (llo.y + lhi.y) / 2,
              top - llo.z))
for r in roots:
    r.location += off
    r.rotation_euler.z += math.radians(-18)

# Open the lid: jump to the last frame of the model's own hinge animation
# The clip opens (1-125), holds open (125-200), then closes again (200-325),
# so the last frame is closed. Hold the open pose.
sc.frame_set(160)
bpy.context.view_layer.update()

# Re-ground using only the lowest real mesh vertices (bound boxes of
# animated parts were lifting the laptop off the desk)
zmin = min((o.matrix_world @ v.co).z for o in lap if o.type == 'MESH' for v in o.data.vertices)
for r in roots:
    r.location.z += top - zmin + 0.0005

# Darken the desk so the key light can't blow it out to white
for o in desk:
    for slot in getattr(o, 'material_slots', []):
        mt = slot.material
        if mt and mt.use_nodes:
            b = mt.node_tree.nodes.get('Principled BSDF')
            if b:
                tint = mt.node_tree.nodes.new('ShaderNodeMix'); tint.data_type = 'RGBA'
                tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1.0
                tint.inputs['B'].default_value = (0.22, 0.23, 0.25, 1)
                src = b.inputs['Base Color'].links
                if src:
                    mt.node_tree.links.new(src[0].from_socket, tint.inputs['A'])
                    mt.node_tree.links.new(tint.outputs['Result'], b.inputs['Base Color'])

# Screen: replace the author's embedded image with the exported Thozha HUD (emissive)
import os
hud_path = os.path.abspath('assets-src/blender/hud_screen.png')
for o in lap:
    for slot in getattr(o, 'material_slots', []):
        mt = slot.material
        if mt and mt.name.startswith('Material.002') and mt.use_nodes:
            # screen quad is coplanar with the bezel (z-fighting tore the HUD diagonally): lift it off the bezel
            nrm = o.data.polygons[0].normal.copy()
            for v in o.data.vertices: v.co += nrm * 0.004
            nt2 = mt.node_tree
            for nd in list(nt2.nodes):
                if nd.type != 'OUTPUT_MATERIAL': nt2.nodes.remove(nd)
            ti = nt2.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(hud_path)
            em = nt2.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 1.6
            nt2.links.new(ti.outputs['Color'], em.inputs['Color'])
            # the scan's screen UVs run top-to-bottom (glTF convention); flip V so the HUD reads upright
            uvn = nt2.nodes.new('ShaderNodeTexCoord'); mpn = nt2.nodes.new('ShaderNodeMapping')
            mpn.inputs['Scale'].default_value = (1, -1, 1); mpn.inputs['Location'].default_value = (0, 1, 0)
            nt2.links.new(uvn.outputs['UV'], mpn.inputs['Vector']); nt2.links.new(mpn.outputs['Vector'], ti.inputs['Vector'])
            nt2.links.new(em.outputs['Emission'], nt2.nodes['Material Output'].inputs['Surface'])

# Desk top: raise roughness so the key light reads as a soft sheen, not a white streak
for o in desk:
    for slot in getattr(o, 'material_slots', []):
        mt = slot.material
        b = mt.node_tree.nodes.get('Principled BSDF') if mt and mt.use_nodes else None
        if b:
            rl = b.inputs['Roughness'].links
            if rl:
                mr = mt.node_tree.nodes.new('ShaderNodeMapRange')
                mr.inputs['To Min'].default_value = 0.55; mr.inputs['To Max'].default_value = 0.9
                mt.node_tree.links.new(rl[0].from_socket, mr.inputs['Value'])
                mt.node_tree.links.new(mr.outputs['Result'], b.inputs['Roughness'])
            else:
                b.inputs['Roughness'].default_value = max(0.6, b.inputs['Roughness'].default_value)

# Back set: dark lab wall with recessed light strips + volumetric haze for depth
bpy.ops.mesh.primitive_plane_add(size=8, location=(off.x - 1.6, off.y + 2.2, dlo.z + 4), rotation=(math.radians(90), 0, math.radians(-18)))
wall = bpy.context.active_object
wm = bpy.data.materials.new('wall'); wm.use_nodes = True
wm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.02, 0.022, 0.026, 1)
wm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.7
wall.data.materials.append(wm)
sm = bpy.data.materials.new('strip'); sm.use_nodes = True
sb = sm.node_tree.nodes['Principled BSDF']
sb.inputs['Emission Color'].default_value = (0.35, 0.65, 1.0, 1); sb.inputs['Emission Strength'].default_value = 6
for i in range(5):
    bpy.ops.mesh.primitive_cube_add(size=1)
    st = bpy.context.active_object
    st.scale = (0.02, 0.02, 1.6)
    st.rotation_euler.z = math.radians(-18)
    st.location = wall.location + Vector((math.cos(math.radians(-18)) * (i - 2) * 0.9, math.sin(math.radians(-18)) * (i - 2) * 0.9 - 0.05, -2.6))
    st.data.materials.append(sm)
vol = bpy.data.materials.new('haze'); vol.use_nodes = True
vn = vol.node_tree; vn.nodes.remove(vn.nodes['Principled BSDF'])
pv = vn.nodes.new('ShaderNodeVolumePrincipled'); pv.inputs['Density'].default_value = 0.035
vn.links.new(pv.outputs['Volume'], vn.nodes['Material Output'].inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=7, location=(off.x, off.y, dlo.z + 3.4))
haze = bpy.context.active_object; haze.data.materials.append(vol); haze.display_type = 'BOUNDS'

# Floor with Poly Haven painted concrete
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, dlo.z))
floor = bpy.context.active_object
floor.name = 'floor'
m = bpy.data.materials.new('concrete'); m.use_nodes = True
nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
mp.inputs['Scale'].default_value = (4, 4, 4)
nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
def tex(name, cs):
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(bpy.path.abspath('//') + PH + f'concrete_floor_painted/textures/concrete_floor_painted_{name}_1k.jpg' if False else
                                   __import__('os').path.abspath(PH + f'concrete_floor_painted/textures/concrete_floor_painted_{name}_1k.jpg'))
    t.image.colorspace_settings.name = cs
    nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
    return t
d = tex('diff', 'sRGB'); r_ = tex('rough', 'Non-Color'); n = tex('nor_gl', 'Non-Color')
mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
mix.inputs['Factor'].default_value = 0.85; mix.inputs['B'].default_value = (0.09, 0.1, 0.12, 1)
nt.links.new(d.outputs['Color'], mix.inputs['A'])
nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
nt.links.new(r_.outputs['Color'], bsdf.inputs['Roughness'])
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs['Color'], nm.inputs['Color'])
nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
floor.data.materials.append(m)

# World: dim studio HDRI for reflections only
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
env = w.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(__import__('os').path.abspath(PH + 'studio_small_08/studio_small_08_2k.hdr'))
bg = w.node_tree.nodes['Background']; bg.inputs['Strength'].default_value = 0.12
w.node_tree.links.new(env.outputs['Color'], bg.inputs['Color'])

# Lighting: warm low key, cool rim, overhead soft fill
def area(name, loc, energy, color, size):
    L = bpy.data.lights.new(name, 'AREA'); L.energy = energy; L.color = color; L.size = size
    o = bpy.data.objects.new(name, L); sc.collection.objects.link(o); o.location = loc
    tgt = Vector((off.x, off.y, top))
    o.rotation_euler = (tgt - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area('key', (1.6, -1.2, top + 1.4), 90, (1.0, 0.86, 0.72), 2.2)
area('rim', (-1.2, 1.6, top + 0.9), 140, (0.45, 0.7, 1.0), 0.8)
area('fill', (0, 0, top + 2.6), 10, (0.8, 0.85, 1.0), 2.5)
bg.inputs['Strength'].default_value = 0.04

# Camera: 50mm, low three-quarter, slight down-tilt
cd = bpy.data.cameras.new('cam'); cd.lens = 50
cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.8
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = Vector((off.x - 0.05, off.y, top + 0.1))
cam.location = tgt + Vector((0.75, -0.95, 0.22))
cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cd.dof.focus_distance = (tgt - cam.location).length

sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'; prefs.get_devices()
    for dv in prefs.devices: dv.use = True
    sc.cycles.device = 'GPU'
except Exception as e:
    print('GPU unavailable:', e)
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.filepath = __import__('os').path.abspath(OUT_PNG)
bpy.ops.render.render(write_still=True)

# Export set (desk + floor) for the browser; laptop stays its own animated GLB
bpy.ops.object.select_all(action='DESELECT')
for o in desk + [floor]: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=__import__('os').path.abspath(OUT_GLB), use_selection=True,
                          export_format='GLB', export_image_format='JPEG', export_jpeg_quality=85)
print('HERO_OK laptop_offset', tuple(round(v, 4) for v in off), 'scale', round(s, 5), 'desk_top', round(top, 4))
