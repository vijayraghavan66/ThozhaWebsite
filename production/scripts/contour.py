"""CONTOUR — Thozha's original intelligence sculpture.

A stack of 46 bevelled ceramic plates. Every plate carries two outlines with identical topology:
  basis : a smooth river-stone section (the dormant seed)
  head  : a horizontal section through an original, non-portrait human head (brow, nose, lips, chin
          are modelled from a parametric profile — no scanned or third-party anatomy is used)
The browser blends the outlines (glTF morph target) and moves the plates (lift / turn / bloom),
so the sculpture can be a stone, a presence, and an opened field of thought.

A Bezier-keyed camera rig (camera + animated look-at empty) is authored here and baked to
production/cameras/contour-path.json, sampled every frame, so the browser plays Blender's curves.

Run: Blender -b -P production/scripts/contour.py -- [--render] [--export]
"""
import bpy, bmesh, sys, os, math, json
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'models', 'contour')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

N_PLATES, N_PTS = 46, 160
H = 1.50            # head height (m): monumental, roughly 6x life size
T = 0.020           # plate thickness
GAP = H / N_PLATES  # plate pitch in the head state

def g(x, mu, s):    # gaussian bump
    return math.exp(-((x - mu) / s) ** 2)

def head_r(h, th):
    """Radius of the head section at normalised height h (0 neck base .. 1 crown), angle th.
    th = -pi/2 faces the viewer (-Y in Blender)."""
    # skull / jaw envelope
    if h < 0.16:   a, b = 0.105, 0.12                                  # neck
    else:
        k = (h - 0.16) / 0.84
        a = 0.15 + 0.135 * math.sin(min(1, k * 1.25) * math.pi * 0.5) * math.sqrt(max(0, 1 - max(0, k - 0.62) ** 2 / 0.145))
        b = 0.17 + 0.17 * math.sin(min(1, k * 1.15) * math.pi * 0.5) * math.sqrt(max(0, 1 - max(0, k - 0.60) ** 2 / 0.16))
        a, b = max(a, 0.012), max(b, 0.012)
    # elliptical base, slightly fuller at the back of the skull
    c, s = math.cos(th), math.sin(th)
    back = 1 + 0.10 * max(0, s) * g(h, 0.62, 0.22)
    r = 1 / math.sqrt((c / a) ** 2 + (s / (b * back)) ** 2)
    front = max(0, -s) ** 6                                            # concentrated at the face
    side = g(abs(th + math.pi / 2), 0.42, 0.13)                         # eye sockets, off-axis
    r += 1.9*front * (0.060 * g(h, 0.47, 0.055)                            # nose
                  + 0.026 * g(h, 0.635, 0.04)                          # brow ridge
                  + 0.018 * g(h, 0.355, 0.022)                         # upper lip
                  + 0.012 * g(h, 0.31, 0.02)                           # lower lip
                  + 0.030 * g(h, 0.24, 0.035))                         # chin
    r -= front * 0.012 * g(h, 0.285, 0.012)                            # mouth line
    r -= side * 0.055 * g(h, 0.56, 0.04)                               # eye socket
    r += g(abs(th + math.pi / 2), 0.95, 0.18) * 0.012 * g(h, 0.30, 0.08)  # cheek / jaw plane
    if h < 0.16: r -= front * 0.0
    return r

def stone_r(h, th):
    """Dormant seed: a flattened river stone, sections of an oblate ellipsoid."""
    k = (h - 0.5) * 2
    w = math.sqrt(max(0.004, 1 - k * k))
    a, b = 0.36 * w, 0.29 * w
    c, s = math.cos(th), math.sin(th)
    return 1 / math.sqrt((c / a) ** 2 + (s / b) ** 2) + 0.004

def plate_mesh(name, fn, h):
    """Bevelled extrusion of a closed outline. Same vertex order for every fn (morph-compatible)."""
    bm = bmesh.new()
    rings = []
    # 4 rings: bottom inner chamfer, bottom outer, top outer, top inner chamfer
    for z, inset in ((-T / 2, 0.006), (-T / 2 + 0.006, 0), (T / 2 - 0.006, 0), (T / 2, 0.006)):
        ring = []
        for i in range(N_PTS):
            th = -math.pi / 2 + 2 * math.pi * i / N_PTS
            r = max(0.01, fn(h, th) - inset)
            ring.append(bm.verts.new((r * math.cos(th), r * math.sin(th), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(N_PTS):
            j = (i + 1) % N_PTS
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[3])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return me

ceramic = bpy.data.materials.new('ceramic'); ceramic.use_nodes = True
p = ceramic.node_tree.nodes['Principled BSDF']
p.inputs['Base Color'].default_value = (0.80, 0.74, 0.68, 1)
p.inputs['Roughness'].default_value = 0.34
p.inputs['Subsurface Weight'].default_value = 0.25
p.inputs['Coat Weight'].default_value = 0.4; p.inputs['Coat Roughness'].default_value = 0.12

plates = []
for i in range(N_PLATES):
    h = (i + 0.5) / N_PLATES
    me = plate_mesh(f'plate_{i:02d}', stone_r, h)
    o = bpy.data.objects.new(f'plate_{i:02d}', me); scene.collection.objects.link(o)
    o.location = (0, 0, h * H)
    me.materials.append(ceramic)
    # morph target "head": copy coordinates from a head-outline twin with identical topology
    o.shape_key_add(name='Basis')
    kb = o.shape_key_add(name='head')
    twin = plate_mesh('tmp', head_r, h)
    assert len(twin.vertices) == len(me.vertices)
    for v, tv in zip(kb.data, twin.vertices): v.co = tv.co
    bpy.data.meshes.remove(twin)
    for kb2 in o.data.shape_keys.key_blocks: pass
    o.data.shape_keys.key_blocks['head'].value = 1.0
    plates.append(o)

# --- water + dusk world (preview render only; the browser builds its own) -------------
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.35))
wmat = bpy.data.materials.new('water'); wmat.use_nodes = True
wb = wmat.node_tree.nodes['Principled BSDF']
wb.inputs['Base Color'].default_value = (0.01, 0.02, 0.03, 1); wb.inputs['Roughness'].default_value = 0.04
bpy.context.object.data.materials.append(wmat)
w = bpy.data.worlds.new('dusk'); scene.world = w; w.use_nodes = True
env = w.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(os.path.join(ROOT, 'production', 'models', 'polyhaven', 'belfast_sunset_1k.hdr'))
mp = w.node_tree.nodes.new('ShaderNodeMapping'); tc = w.node_tree.nodes.new('ShaderNodeTexCoord')
mp.inputs['Rotation'].default_value[2] = math.radians(200)
w.node_tree.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
w.node_tree.links.new(mp.outputs['Vector'], env.inputs['Vector'])
w.node_tree.links.new(env.outputs['Color'], w.node_tree.nodes['Background'].inputs['Color'])
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
bpy.ops.object.light_add(type='AREA', location=(3.2, -2.4, 1.6))
key = bpy.context.object; key.data.energy = 900; key.data.size = 1.2; key.data.color = (1, .62, .38)
key.rotation_euler = (Vector((0, 0, .8)) - key.location).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.light_add(type='AREA', location=(-1.5, 2.6, 2.4))
rim = bpy.context.object; rim.data.energy = 700; rim.data.size = 0.6; rim.data.color = (.75, .85, 1)
rim.rotation_euler = (Vector((0, 0, .9)) - rim.location).to_track_quat('-Z', 'Y').to_euler()

# --- authored camera choreography ---------------------------------------------------
# beat frames: 0 seed (wide, low)  70 rise  150 presence (3/4 portrait)  210 profile  320 bloom (pull-out)
BEATS = [0, 70, 150, 210, 320]
KEYS = [  # frame, camera position (Blender Z-up), look-at, focal length
    (0,   (2.6, -7.8, 0.05),  (0, 0, 0.25),  24),
    (35,  (1.9, -6.2, 0.30),  (0, 0, 0.45),  28),
    (70,  (1.1, -5.0, 0.75),  (0, 0, 0.75),  35),
    (115, (2.5, -5.4, 1.0), (0, 0, 0.8),  45),
    (150, (3.3, -4.4, 1.05),(0.0, 0, 0.8), 55),
    (180, (4.4, -3.0, 1.0),  (0, 0, 0.8),  55),
    (210, (5.1, -0.9, 0.95),(0, 0, 0.8),  55),
    (260, (2.9, -3.6, 1.6),   (0, 0, 1.0),   45),
    (320, (1.6, -6.4, 1.25),  (0, 0, 1.05),  32),
]
cd = bpy.data.cameras.new('cam'); cd.sensor_width = 36; cd.sensor_fit = 'HORIZONTAL'
cam = bpy.data.objects.new('cam', cd); scene.collection.objects.link(cam); scene.camera = cam
aim = bpy.data.objects.new('aim', None); scene.collection.objects.link(aim)
con = cam.constraints.new('TRACK_TO'); con.target = aim; con.track_axis = 'TRACK_NEGATIVE_Z'; con.up_axis = 'UP_Y'
for f, loc, tgt, fl in KEYS:
    cam.location = loc; cam.keyframe_insert('location', frame=f)
    aim.location = tgt; aim.keyframe_insert('location', frame=f)
    cd.lens = fl; cd.keyframe_insert('lens', frame=f)
for ob in (cam, aim, cd):
    ad = ob.animation_data
    for fc in ad.action.fcurves if hasattr(ad.action, 'fcurves') else []:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
scene.frame_start, scene.frame_end = 0, BEATS[-1]

samples = []
for f in range(0, BEATS[-1] + 1):
    scene.frame_set(f)
    l, t = cam.matrix_world.translation, aim.matrix_world.translation
    vfov = 2 * math.degrees(math.atan(18 / cd.lens * 9 / 16))
    samples.append([round(l.x, 4), round(l.z, 4), round(-l.y, 4), round(t.x, 4), round(t.z, 4), round(-t.y, 4), round(vfov, 3)])
path = {'fps': 24, 'beats': BEATS, 'format': 'px py pz tx ty tz vfov (three.js Y-up)', 'samples': samples,
        'plates': N_PLATES, 'height': H, 'pitch': GAP}
os.makedirs(os.path.join(ROOT, 'production', 'cameras'), exist_ok=True)
json.dump(path, open(os.path.join(ROOT, 'production', 'cameras', 'contour-path.json'), 'w'))

scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'
scene.cycles.samples = 24; scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 960, 540
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'production', 'blender', 'contour.blend'))

if '--render' in argv:
    for f in (0, 150, 210):
        scene.frame_set(f)
        for o in plates:  # stone at the seed beat, head elsewhere
            o.data.shape_keys.key_blocks['head'].value = 0.0 if f == 0 else 1.0
        scene.render.filepath = os.path.join(ROOT, 'production', 'renders', f'contour-f{f:03d}.png')
        bpy.ops.render.render(write_still=True)

if '--export' in argv:
    os.makedirs(OUT, exist_ok=True)
    for o in plates: o.data.shape_keys.key_blocks['head'].value = 0.0
    bpy.ops.object.select_all(action='DESELECT')
    for o in plates: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'contour.glb'), use_selection=True, export_format='GLB',
                              export_morph=True, export_morph_normal=True, export_apply=False, export_yup=True,
                              export_materials='NONE', export_animations=False)
    import shutil
    shutil.copy(os.path.join(ROOT, 'production', 'cameras', 'contour-path.json'), os.path.join(OUT, 'path.json'))
    print('EXPORTED', N_PLATES, 'plates', len(plates[0].data.vertices), 'verts each')
