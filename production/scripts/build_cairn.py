# THOZHA — "Cairn". Builds the hero scene from CC0 Poly Haven scans.
# Thozha (Tamil: companion) is a cairn: stones balanced by someone who went ahead to show the way.
# Usage: Blender -b -P build_cairn.py -- [--render] [--samples N] [--export]
import bpy, sys, os, math
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'production', 'sources')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RENDER = '--render' in argv
EXPORT = '--export' in argv
SAMPLES = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 64
TAG = argv[argv.index('--tag') + 1] if '--tag' in argv else 'v'
RES = int(argv[argv.index('--res') + 1]) if '--res' in argv else 1600

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

def imp(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name, name + '.gltf'))
    objs = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    o = objs[0]
    for p in [x for x in bpy.data.objects if x not in before and x.type != 'MESH']:
        bpy.data.objects.remove(p)
    o.parent = None
    return o

def bounds(o):
    bpy.context.view_layer.update()
    cs = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return Vector([min(c[i] for c in cs) for i in range(3)]), Vector([max(c[i] for c in cs) for i in range(3)])

# ---- The cairn: seven stones, widest at the base, each one rotated so its flattest face rests.
STACK = [
    ('namaqualand_boulder_03', 0.62, 12, (0.00, 0.00)),
    ('namaqualand_boulder_04', 0.40, -28, (0.04, -0.02)),
    ('namaqualand_boulder_05', 0.70, 61, (-0.03, 0.03)),
    ('namaqualand_boulder_05', 0.55, -8, (0.02, 0.01)),
    ('namaqualand_boulder_06', 0.55, 40, (-0.02, -0.01)),
    ('namaqualand_boulder_05', 0.36, 115, (0.01, 0.02)),
    ('namaqualand_boulder_06', 0.30, -70, (0.00, 0.00)),
]
z = 0.0
stones = []
for i, (name, s, rot, (dx, dy)) in enumerate(STACK):
    o = imp(name)
    o.name = f'stone_{i}'
    o.scale = (s, s, s)
    o.rotation_euler = (0, 0, math.radians(rot))
    bpy.context.view_layer.update()
    lo, hi = bounds(o)
    c = (lo + hi) / 2
    o.location += Vector((dx - c.x, dy - c.y, z - lo.z - 0.015 * (i > 0)))
    lo, hi = bounds(o)
    z = hi.z
    stones.append(o)
print('cairn height', round(z, 3))

# ---- Terrain: subdivided plane with the scanned dry ground, true displacement in Cycles.
bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 0, 0))
ground = bpy.context.active_object; ground.name = 'ground'
bpy.ops.object.modifier_add(type='SUBSURF'); ground.modifiers[0].subdivision_type = 'SIMPLE'
ground.modifiers[0].levels = 6; ground.modifiers[0].render_levels = 8
gm = bpy.data.materials.new('dry_ground'); gm.use_nodes = True
nt = gm.node_tree; N = nt.nodes; L = nt.links
bsdf = N['Principled BSDF']
tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (40, 40, 40)
L.new(tc.outputs['UV'], mp.inputs['Vector'])
def tex(kind, cs):
    import glob
    p = glob.glob(os.path.join(SRC, 'dry_ground_rocks', f'dry_ground_rocks_{kind}.*'))[0]
    t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p); t.image.colorspace_settings.name = cs
    L.new(mp.outputs['Vector'], t.inputs['Vector']); return t
d = tex('Diffuse', 'sRGB'); r = tex('Rough', 'Non-Color'); n = tex('nor_gl', 'Non-Color'); h = tex('Displacement', 'Non-Color')
hue = N.new('ShaderNodeHueSaturation'); hue.inputs['Saturation'].default_value = 0.85; hue.inputs['Value'].default_value = 0.9
L.new(d.outputs['Color'], hue.inputs['Color']); L.new(hue.outputs['Color'], bsdf.inputs['Base Color'])
L.new(r.outputs['Color'], bsdf.inputs['Roughness'])
nm = N.new('ShaderNodeNormalMap'); L.new(n.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
dp = N.new('ShaderNodeDisplacement'); dp.inputs['Scale'].default_value = 0.06
L.new(h.outputs['Color'], dp.inputs['Height']); L.new(dp.outputs['Displacement'], N['Material Output'].inputs['Displacement'])
gm.displacement_method = 'BOTH'
ground.data.materials.append(gm)

# ---- Scatter: small scanned stones around the base, and the cliff as the far valley wall.
import random
random.seed(7)
pebble = imp('namaqualand_rocks_01'); pebble.name = 'pebble_src'
for k in range(0):
    p = pebble.copy(); bpy.context.collection.objects.link(p)
    a = random.uniform(0, math.tau); rr = random.uniform(0.7, 3.2) ** 1.2
    s = random.uniform(0.6, 2.2)
    p.location = (math.cos(a) * rr if math.sin(a) > -0.2 else math.cos(a) * rr * 0.5, math.sin(a) * rr, -0.01); p.scale = (s, s, s)
    p.rotation_euler = (0, 0, random.uniform(0, math.tau)); p.name = f'pebble_{k}'
bpy.data.objects.remove(pebble)
for k, (name, s, loc, rot) in enumerate([
    ('namaqualand_boulder_04', 0.9, (-3.4, 3.2, 0), 20), ('namaqualand_boulder_02', 1.1, (4.2, 4.0, 0), -40),
    ('namaqualand_boulder_03', 0.7, (5.0, 2.0, 0), 80)]):
    o = imp(name); o.name = f'outcrop_{k}'; o.scale = (s, s, s); o.location = loc; o.rotation_euler = (0, 0, math.radians(rot))
for k, (loc, rot, s) in enumerate([((-8, 60, -0.5), 8, 3.2), ((34, 66, -0.5), -26, 3.4), ((-44, 46, -0.5), 34, 3.0)]):
    o = imp('namaqualand_cliff_02'); o.name = f'cliff_{k}'; o.location = loc; o.rotation_euler = (0, 0, math.radians(rot)); o.scale = (s, s, s)

# ---- World: real dusk sky, plus a low warm sun and thin haze for depth.
w = bpy.data.worlds.new('dusk'); scn.world = w; w.use_nodes = True
env = w.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(os.path.join(SRC, 'kiara_9_dusk_4k.hdr'))
bg = w.node_tree.nodes['Background']; bg.inputs['Strength'].default_value = 0.55
w.node_tree.links.new(env.outputs['Color'], bg.inputs['Color'])
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 6.0; sun.color = (1.0, 0.72, 0.48); sun.angle = math.radians(1.8)
so = bpy.data.objects.new('sun', sun); bpy.context.collection.objects.link(so)
so.rotation_euler = (math.radians(84), 0, math.radians(-112))
rim = bpy.data.lights.new('rim', 'AREA'); rim.energy = 120; rim.size = 3; rim.color = (0.62, 0.72, 1.0)
ro = bpy.data.objects.new('rim', rim); bpy.context.collection.objects.link(ro); ro.location = (-2.5, 3.5, 2.6)
ro.rotation_euler = (Vector((0, 0, 1.0)) - ro.location).to_track_quat('-Z', 'Y').to_euler()

# ---- Cameras (authored here, exported to the site).
def cam(name, loc, target, lens):
    c = bpy.data.cameras.new(name); c.lens = lens; c.sensor_width = 36
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
H = z
hero = cam('cam_hero', (2.6, -8.2, 1.0), (0.2, 0, H * 0.5), 38)
cam('cam_detail', (1.4, -3.2, H * 0.8), (0, 0, H * 0.75), 85)
cam('cam_wide', (7.5, -14.0, 2.6), (0, 3, H * 0.45), 30)
cam('cam_low', (-2.2, -4.2, 0.25), (0, 0, H * 0.6), 28)
scn.camera = hero

vol = bpy.data.materials.new('haze'); vol.use_nodes = True
vn = vol.node_tree.nodes; vn.remove(vn['Principled BSDF'])
pv = vn.new('ShaderNodeVolumePrincipled'); pv.inputs['Density'].default_value = 0.0012; pv.inputs['Color'].default_value = (0.95, 0.78, 0.68, 1)
vol.node_tree.links.new(pv.outputs[0], vn['Material Output'].inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=150, location=(0, 40, 30)); hz = bpy.context.active_object; hz.name = 'haze'; hz.data.materials.append(vol)
hz.visible_shadow = False
scn.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for dv in prefs.devices: dv.use = True
    scn.cycles.device = 'GPU'
except Exception as e:
    print('metal unavailable', e)
scn.cycles.samples = SAMPLES; scn.cycles.use_denoising = True
scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Medium High Contrast'
scn.render.resolution_x = RES; scn.render.resolution_y = int(RES * 0.625)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'production', 'blender', 'cairn.blend'))

if RENDER:
    out = os.path.join(ROOT, 'production', 'renders'); os.makedirs(out, exist_ok=True)
    for c in [o for o in bpy.data.objects if o.name.startswith('cam_')]:
        scn.camera = c
        scn.render.filepath = os.path.join(out, f'cairn_{TAG}_{c.name}.png')
        bpy.ops.render.render(write_still=True)

if EXPORT:
    # Web asset: the cairn stones only (individually named, for physics), 1k textures, Draco off (meshopt later).
    bpy.ops.object.select_all(action='DESELECT')
    for o in stones: o.select_set(True)
    for o in bpy.data.objects:
        if o.name.startswith('outcrop_') or o.name.startswith('cliff_'): o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'public', 'models', 'cairn.glb'), use_selection=True,
                              export_format='GLB', export_image_format='JPEG', export_jpeg_quality=86,
                              export_cameras=False, export_apply=True)
    import json
    cams = {}
    for c in [o for o in bpy.data.objects if o.name.startswith('cam_')]:
        m = c.matrix_world; p = m.translation; q = m.to_quaternion()
        # Blender Z-up -> three Y-up: (x, z, -y); quaternion (w, x, z, -y)
        cams[c.name] = {'pos': [p.x, p.z, -p.y], 'quat': [q.x, q.z, -q.y, q.w], 'lens': c.data.lens, 'sensor': c.data.sensor_width}
    json.dump({'cameras': cams, 'height': H}, open(os.path.join(ROOT, 'public', 'models', 'cairn-cameras.json'), 'w'), indent=1)
    print('exported')
