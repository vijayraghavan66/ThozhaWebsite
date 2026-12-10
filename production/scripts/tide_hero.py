"""Tide hero: CC0 Poly Haven bust on coastal rocks at dusk.
Builds the scene, renders Cycles previews and exports optimized GLBs for the browser.
Run: Blender -b -P production/scripts/tide_hero.py -- [--render] [--export]
"""
import bpy, sys, os, math, json
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PH = os.path.join(ROOT, 'production', 'models', 'polyhaven')
OUT = os.path.join(ROOT, 'public', 'models', 'hero')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def load(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(PH, name, name + '.gltf'))
    objs = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o

def dims(o):
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    hi = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    return lo, hi

def decimate(o, target):
    n = len(o.data.polygons)
    if n > target:
        m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = target / n
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='dec')
    return len(o.data.polygons)

# --- assets, normalized to metres -------------------------------------------------
bust = load('marble_bust_01')
lo, hi = dims(bust); s = 0.62 / (hi.z - lo.z)          # bust 62 cm tall
bust.scale = (s, s, s); bpy.ops.object.transform_apply(scale=True)
lo, hi = dims(bust); bust.location -= Vector(((lo.x+hi.x)/2, (lo.y+hi.y)/2, lo.z))

rock = load('coast_rocks_02')
decimate(rock, 60000)
lo, hi = dims(rock); s = 2.4 / max(hi.x - lo.x, hi.y - lo.y)
rock.scale = (s, s, s); bpy.ops.object.transform_apply(scale=True)
lo, hi = dims(rock); rock.location -= Vector(((lo.x+hi.x)/2, (lo.y+hi.y)/2, hi.z))
rock.location.z += 0.0                                    # rock top at z=0, bust sits on it
bust.location.z = -0.03

cliff = load('coastal_cliff_01')
decimate(cliff, 50000)
lo, hi = dims(cliff); s = 22 / max(hi.x - lo.x, hi.y - lo.y)
cliff.scale = (s, s, s); bpy.ops.object.transform_apply(scale=True)
lo, hi = dims(cliff); cliff.location -= Vector(((lo.x+hi.x)/2, (lo.y+hi.y)/2, lo.z))
cliff.location += Vector((-9.0, 16.0, -2.5)); cliff.rotation_euler.z = math.radians(-20)

# --- water ------------------------------------------------------------------------
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -0.10))
water = bpy.context.object; water.name = 'water'
wm = bpy.data.materials.new('water'); wm.use_nodes = True
b = wm.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.004, 0.012, 0.018, 1)
b.inputs['Roughness'].default_value = 0.06
nt = wm.node_tree
wave = nt.nodes.new('ShaderNodeTexWave'); wave.inputs['Scale'].default_value = 1.2
wave.inputs['Distortion'].default_value = 6
bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.08
nt.links.new(wave.outputs['Fac'], bump.inputs['Height'])
nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
water.data.materials.append(wm)

# --- bust material: keep scanned marble albedo, add warm subsurface + clearcoat --
for m in bust.data.materials:
    p = m.node_tree.nodes.get('Principled BSDF')
    if p:
        p.inputs['Subsurface Weight'].default_value = 0.35
        p.inputs['Subsurface Radius'].default_value = (0.9, 0.55, 0.35)
        p.inputs['Subsurface Scale'].default_value = 0.012
        p.inputs['Coat Weight'].default_value = 0.15

# --- world + light ---------------------------------------------------------------
w = bpy.data.worlds.new('dusk'); scene.world = w; w.use_nodes = True
env = w.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(os.path.join(PH, 'belfast_sunset_1k.hdr'))
mp = w.node_tree.nodes.new('ShaderNodeMapping'); tc = w.node_tree.nodes.new('ShaderNodeTexCoord')
mp.inputs['Rotation'].default_value[2] = math.radians(200)
w.node_tree.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
w.node_tree.links.new(mp.outputs['Vector'], env.inputs['Vector'])
bg = w.node_tree.nodes['Background']; bg.inputs['Strength'].default_value = 0.8
w.node_tree.links.new(env.outputs['Color'], bg.inputs['Color'])

def area(name, loc, energy, color, size):
    bpy.ops.object.light_add(type='AREA', location=loc)
    l = bpy.context.object; l.name = name; l.data.energy = energy
    l.data.color = color; l.data.size = size
    l.rotation_euler = (Vector((0, 0, 0.35)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return l
area('sun_key', (2.2, -1.2, 1.2), 160, (1.0, 0.62, 0.36), 0.6)   # low warm sun, camera-right
area('sky_fill', (-2.5, -1.5, 2.0), 40, (0.35, 0.55, 0.85), 3.0)  # cool sky fill
area('rim', (-0.6, 1.6, 1.0), 120, (1.0, 0.78, 0.6), 0.4)         # back rim

# --- cameras (exported to browser) -----------------------------------------------
look = Vector((0, 0, 0.38))
cams = {'wide_28': ((1.3, -3.2, 0.32), 28, Vector((0.0, 0, 0.42))),
        'portrait_85': ((0.55, -1.75, 0.46), 85, look),
        'profile_50': ((1.45, -0.55, 0.42), 50, look)}
camdata = {}
for name, (loc, fl, tgt) in cams.items():
    cd = bpy.data.cameras.new(name); cd.lens = fl; cd.sensor_width = 36
    co = bpy.data.objects.new(name, cd); scene.collection.objects.link(co)
    co.location = loc; co.rotation_euler = (tgt - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    vfov = 2 * math.degrees(math.atan(18 / fl * 9 / 16))
    # Blender Z-up -> three.js Y-up: (x, z, -y)
    camdata[name] = {'position': [loc[0], loc[2], -loc[1]], 'target': [tgt.x, tgt.z, -tgt.y],
                     'focal_mm': fl, 'vfov_deg': round(vfov, 3)}
json.dump(camdata, open(os.path.join(ROOT, 'production', 'cameras', 'tide-hero.json'), 'w'), indent=2)

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 96; scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'production', 'blender', 'tide-hero.blend'))

if '--render' in argv:
    for name in cams:
        scene.camera = bpy.data.objects[name]
        scene.render.filepath = os.path.join(ROOT, 'production', 'renders', f'tide-{name}.png')
        bpy.ops.render.render(write_still=True)

if '--export' in argv:
    os.makedirs(OUT, exist_ok=True)
    for o in (bust, rock, cliff):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, o.name + '.glb'), use_selection=True,
            export_format='GLB', export_image_format='JPEG', export_jpeg_quality=82,
            export_apply=True, export_yup=True)
    print('POLYS', {o.name: len(o.data.polygons) for o in (bust, rock, cliff)})
