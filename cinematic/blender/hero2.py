"""THOZHA hero v2 - 'The Aperture Listens' (macro optical assembly). Cycles/OptiX. CC0 assets: Poly Haven HDRI/microscope/circuit_board, ambientCG Metal009/Metal038/MetalPlates017A."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bpy
random.seed(33)
HERE = os.path.dirname(os.path.abspath(__file__)); AS = os.path.join(HERE, 'assets')
reset(); s = bpy.context.scene
FAST = '--fast' in args()

def pbr(name, folder, scale=1.0, tint=None, rough_mul=1.0, nstr=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; l = nt.links; b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3
    l.new(tc.outputs['Object'], mp.inputs[0])
    def img(suf, cs):
        t = n.new('ShaderNodeTexImage'); t.projection = 'BOX'; t.projection_blend = 0.25
        t.image = bpy.data.images.load(os.path.join(AS, folder, f'{folder}_2K-JPG_{suf}.jpg')); t.image.colorspace_settings.name = cs
        l.new(mp.outputs[0], t.inputs[0]); return t
    c = img('Color', 'sRGB'); r = img('Roughness', 'Non-Color'); nm = img('NormalGL', 'Non-Color')
    col = c.outputs[0]
    if tint:
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
        l.new(col, mx.inputs[6]); mx.inputs[7].default_value = hexc(tint); col = mx.outputs[2]
    l.new(col, b.inputs['Base Color'])
    mr = n.new('ShaderNodeMath'); mr.operation = 'MULTIPLY'; mr.inputs[1].default_value = rough_mul; l.new(r.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], b.inputs['Roughness'])
    nn = n.new('ShaderNodeNormalMap'); nn.inputs['Strength'].default_value = nstr; l.new(nm.outputs[0], nn.inputs['Color']); l.new(nn.outputs[0], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = 1.0
    return m

BRUSH = pbr('brush', 'Metal009', 2.2, '#b9bcc2', 0.55, 0.35)        # brushed titanium (leaves, housing)
DARKM = pbr('darkm', 'Metal009', 2.8, '#4d5058', 0.7, 0.35)         # darker anodised
PLATE = pbr('plate', 'MetalPlates017A', 0.5, '#23262c', 1.3, 0.5)    # hall wall plating
BLUED = mat('blued', '#1c2540', 1.0, 0.22)                           # heat-blued screw/pin steel
GRA = mat('gra', '#24272c', 0.9, 0.3, aniso=0.5)
CER = mat('cer', '#e6e1d8', 0.0, 0.28, coat=0.8)
CARB = mat('carb', '#0c0d10', 0.5, 0.22, coat=1.0)
ENGR = mat('engr', '#0d0e11', 0.6, 0.45)
HOT = mat('hot', '#fff0d8', 0.0, 0.5, emit='#ffb36b', es=500)
COIL = mat('coil', '#ffd9a8', 0.0, 0.5, emit='#ffb056', es=90)
TIPS = mat('tips', '#ffb36b', 0.0, 0.5, emit='#ff9a45', es=16)
IVORY = mat('ivory', '#e8e4dc', 0.0, 0.5, emit='#e8e4dc', es=4.0)
IVORYD = mat('ivoryd', '#e8e4dc', 0.0, 0.5, emit='#e8e4dc', es=1.4)
PRAC_C = mat('pracc', '#c9d6e2', 0.0, 0.5, emit='#a9c4e6', es=14)
PRAC_W = mat('pracw', '#ffd0a0', 0.0, 0.5, emit='#ffb070', es=14)

fl = bpy.data.materials.new('floor'); fl.use_nodes = True; fb = fl.node_tree.nodes['Principled BSDF']
fb.inputs['Base Color'].default_value = hexc('#090a0c'); fb.inputs['Metallic'].default_value = 0.0
nz = fl.node_tree.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.8; nz.inputs['Detail'].default_value = 6
cr = fl.node_tree.nodes.new('ShaderNodeMapRange'); cr.inputs['To Min'].default_value = 0.03; cr.inputs['To Max'].default_value = 0.22; cr.inputs['From Min'].default_value = 0.35; cr.inputs['From Max'].default_value = 0.75
fl.node_tree.links.new(nz.outputs[0], cr.inputs[0]); fl.node_tree.links.new(cr.outputs[0], fb.inputs['Roughness'])
fb.inputs['Coat Weight'].default_value = 0.5; fb.inputs['Coat Roughness'].default_value = 0.02

# world: dim cool HDRI + faint haze
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; wn = w.node_tree.nodes; wl = w.node_tree.links; wn.clear()
env = wn.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.join(AS, 'blue_photo_studio_2k.hdr'))
mc = wn.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.blend_type = 'MULTIPLY'; mc.inputs[0].default_value = 1; mc.inputs[7].default_value = hexc('#7f93aa')
bg = wn.new('ShaderNodeBackground'); bg.inputs[1].default_value = 0.12; wo = wn.new('ShaderNodeOutputWorld')
vs = wn.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = 0.010; vs.inputs['Anisotropy'].default_value = 0.6; vs.inputs['Color'].default_value = hexc('#aab6c6')
wl.new(env.outputs[0], mc.inputs[6]); wl.new(mc.outputs[2], bg.inputs[0]); wl.new(bg.outputs[0], wo.inputs[0]); wl.new(vs.outputs[0], wo.inputs['Volume'])

# ---------- geometry frame: iris axis along Y, back plate at WALL; depth t toward camera ----------
WALL = 12.0; IX, IZ = 1.7, 2.7
def Y(t): return WALL - t
def P(r, a, t): return (IX + r * math.cos(a), Y(t), IZ + r * math.sin(a))

# hall
box((0, 6, -0.05), (60, 60, 0.1), fl, 0)
box((0, WALL + 0.3, 3.5), (40, 0.6, 9), PLATE, 0.02)
for sx in (-1, 1):
    box((sx * 8.5, 6, 3.5), (0.5, 40, 9), PLATE, 0.02)
box((0, 6, 7.6), (24, 40, 0.4), mat('ceil', '#101215', 0.5, 0.5), 0)
for j in range(0, 14): box((0, -4 + j * 3, 7.1), (17, 0.35, 0.5), DARKM, 0.04)
rr = random.Random(5)
for k in range(46):   # out-of-focus practical lights: cool and warm points of interest across the hall
    side = rr.choice((-1, 1)); y = rr.uniform(6, 11.5); z = rr.uniform(0.6, 6.4)
    m = PRAC_C if rr.random() < 0.65 else PRAC_W
    box((side * 8.1, y, z), (0.05, rr.uniform(0.25, 0.9), 0.07), m, 0.0)
for k in range(10): box((rr.uniform(-6, 5), WALL - 0.04, rr.uniform(0.3, 1.2)), (rr.uniform(0.4, 1.4), 0.02, 0.04), PRAC_C if k % 3 else PRAC_W, 0.0)

# drum housing: 8 machined segments, engraved graduated scale on the front face
R_IN, R_OUT, DEPTH = 1.9, 2.5, 2.7
mid = (R_IN + R_OUT) / 2; seg = 2 * mid * math.tan(math.pi / 8) * 1.04
for k in range(8):
    a = k * math.pi / 4 + math.pi / 8
    px, py, pz = IX + mid * math.cos(a), Y(DEPTH / 2), IZ + mid * math.sin(a)
    box((px, py, pz), (seg, DEPTH, R_OUT - R_IN), BRUSH if k % 2 else DARKM, 0.05, rot=(0, -(a + math.pi / 2), 0))
    # bolt heads on the front face
    for q in (-0.35, 0.35):
        bx = px + (-math.sin(a)) * seg * q; bz = pz + math.cos(a) * seg * q
        cyl((bx, Y(DEPTH) - 0.02, bz), 0.055, 0.05, BLUED, rot=(math.pi / 2, 0, 0), v=20, bv=0.008)
        box((bx, Y(DEPTH) - 0.05, bz), (0.07, 0.01, 0.014), ENGR, 0.0, rot=(0, -(a * 1.7), 0))
for i in range(90):   # graduated scale engraved around the lip
    a = i * math.pi * 2 / 90; long_ = i % 10 == 0; mid_ = i % 5 == 0
    L = 0.16 if long_ else (0.1 if mid_ else 0.055)
    r = R_IN + 0.12 + L / 2
    box((IX + r * math.cos(a), Y(DEPTH) - 0.012, IZ + r * math.sin(a)), (0.012, 0.01, L), ENGR, 0.0, rot=(0, -(a + math.pi / 2) + math.pi / 2, 0))
for i, t in enumerate(['0', '10', '20', '30', '40', '50', '60', '70']):
    a = math.pi / 2 - i * math.pi / 4; r = R_OUT - 0.14
    text(t, (IX + r * math.cos(a), Y(DEPTH) - 0.02, IZ + r * math.sin(a) - 0.03), 0.07, ENGR, rot=(math.pi / 2, 0, 0), extrude=0.003)
box((IX, WALL - 0.02, IZ), (5.6, 0.04, 5.6), mat('lining', '#07080a', 0.4, 0.5), 0)   # dark back plate inside the drum

# thick iris leaf: one machined part, pivot pin with slot, engraved groove, bevelled edges
def leaf(t, a0, a1, r_out, r_in, m, th, d, groove=True, pin=True):
    v = [P(r_out, a0, t), P(r_out, a1, t), P(r_in, a1 + d, t), P(r_in, a0 + d, t)]
    me = bpy.data.meshes.new('leaf'); me.from_pydata(v, [], [[0, 1, 2, 3]]); me.update()
    o = bpy.data.objects.new('leaf', me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    sm = o.modifiers.new('s', 'SOLIDIFY'); sm.thickness = th; sm.offset = 0
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = th * 0.28; bv.segments = 3; bv.limit_method = 'ANGLE'
    for p in me.polygons: p.use_smooth = True
    c = [sum(p[i] for p in v) / 4 for i in range(3)]
    if pin:
        pxx = v[0][0] * 0.35 + c[0] * 0.65; pzz = v[0][2] * 0.35 + c[2] * 0.65
        cyl((pxx, v[0][1] - th * 0.55, pzz), 0.06, th * 0.5, BLUED, rot=(math.pi / 2, 0, 0), v=24, bv=0.01)
        box((pxx, v[0][1] - th * 0.82, pzz), (0.085, 0.01, 0.014), ENGR, 0.0)
    if groove:   # machined groove parallel to the inner edge
        e0 = (v[3][0] * 0.82 + v[0][0] * 0.18, v[3][1] - th * 0.5, v[3][2] * 0.82 + v[0][2] * 0.18)
        e1 = (v[2][0] * 0.82 + v[1][0] * 0.18, v[2][1] - th * 0.5, v[2][2] * 0.82 + v[1][2] * 0.18)
        link(e0, e1, 0.012, ENGR, 0.0, taper=0.4)
    return o

def iris(t, N, r_out, r_in, rot, m, th, over=1.45, skew=0.92):
    sp = 2 * math.pi / N
    for i in range(N):
        a0 = rot + i * sp; leaf(t - (0.02 if i % 2 else 0), a0, a0 + sp * over, r_out, r_in, m, th, sp * skew)

iris(2.3, 9, 2.2, 1.02, 0.2, BRUSH, 0.1)                    # front iris, ~45% open
for t, rin, N, rot, m in [(1.75, 0.86, 9, 0.55, DARKM), (1.35, 0.66, 9, 1.0, GRA), (1.0, 0.46, 8, 0.1, DARKM)]:
    iris(t, N, 2.0, rin, rot, m, 0.07)

# three-element lens stack held in a black barrel with 12 clamp tabs
for t, r, th in [(2.52, 0.86, 0.10), (2.38, 0.8, 0.12), (2.22, 0.72, 0.14)]:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, location=(IX, Y(t), IZ))
    el = bpy.context.object; el.scale = (r, th, r); bpy.ops.object.shade_smooth()
    gm = bpy.data.materials.new('glass'); gm.use_nodes = True; gb = gm.node_tree.nodes['Principled BSDF']
    gb.inputs['Base Color'].default_value = hexc('#eef3ff'); gb.inputs['Roughness'].default_value = 0.0; gb.inputs['Transmission Weight'].default_value = 1.0; gb.inputs['IOR'].default_value = 1.72
    gb.inputs['Coat Weight'].default_value = 0.25; gb.inputs['Coat Tint'].default_value = hexc('#c9b8ff'); gb.inputs['Coat Roughness'].default_value = 0.0
    el.data.materials.append(gm)
for k in range(12):
    a = k * math.pi / 6
    box((IX + 0.93 * math.cos(a), Y(2.4), IZ + 0.93 * math.sin(a)), (0.2, 0.34, 0.07), BLUED, 0.014, rot=(0, -(a + math.pi / 2), 0))

# emitter stack, collar and filaments (the AI's attention)
EY = 0.3
cyl((IX, Y(EY), IZ), 0.2, 0.22, CER, rot=(math.pi / 2, 0, 0), v=48, bv=0.02)
tt = EY + 0.15
for i, (r, h) in enumerate([(0.24, 0.1), (0.21, 0.09), (0.19, 0.09), (0.17, 0.07)]):
    cyl((IX, Y(tt), IZ), r, h, CER if i != 1 else GRA, rot=(math.pi / 2, 0, 0), v=48, bv=0.01); tt += h + 0.012
    if i == 1: cyl((IX, Y(tt - 0.04), IZ), 0.19, 0.012, HOT, rot=(math.pi / 2, 0, 0), v=48, bv=0.0)
cu = bpy.data.curves.new('fil', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.0032; cu.bevel_resolution = 2
for k in range(200):
    a = random.uniform(0, 2 * math.pi); r1 = random.uniform(0.2, 0.46); ln = random.uniform(0.25, 0.6)
    sp_ = cu.splines.new('POLY'); sp_.points.add(6)
    for j in range(7):
        tq = j / 6; rr_ = 0.1 + (r1 - 0.1) * tq ** 1.4; aa = a + 0.5 * tq * (1 if k % 2 else -1)
        sp_.points[j].co = (IX + rr_ * math.cos(aa), Y(tt + ln * tq), IZ + rr_ * math.sin(aa), 1)
fo = bpy.data.objects.new('filaments', cu); bpy.context.collection.objects.link(fo); fo.data.materials.append(TIPS)
cc = bpy.data.curves.new('coil', 'CURVE'); cc.dimensions = '3D'; cc.bevel_depth = 0.011; cc.bevel_resolution = 4
cs = cc.splines.new('POLY'); NP = 260; cs.points.add(NP - 1)
for j in range(NP):
    u = j / (NP - 1); ang = u * math.pi * 2 * 14
    cs.points[j].co = (IX + 0.085 * math.cos(ang), Y(tt + 0.02 + u * 0.55), IZ + 0.085 * math.sin(ang), 1)
co = bpy.data.objects.new('coil', cc); bpy.context.collection.objects.link(co); co.data.materials.append(COIL)
bpy.ops.object.light_add(type='POINT', location=(IX, Y(tt + 0.2), IZ)); pl = bpy.context.object; pl.data.energy = 3500; pl.data.color = hexc('#ffb36b')[:3]; pl.data.shadow_soft_size = 0.05

# ---------- diegetic interface ----------
for k in range(64):   # voice-amplitude crown around the top of the drum, floating in front of it
    a = math.radians(28 + 124 * k / 63); r = R_OUT + 0.55
    amp = 0.1 + 0.5 * abs(math.sin(k * 0.52) * math.cos(k * 0.17)) * math.sin(math.pi * k / 63) ** 0.7
    L = amp; rc = r + L / 2
    box((IX + rc * math.cos(a), Y(DEPTH + 0.55), IZ + rc * math.sin(a)), (0.016, 0.012, L), IVORY if k % 6 else PRAC_W, 0.0, rot=(0, -(a + math.pi / 2) + math.pi / 2, 0))
text('LISTENING', (IX, Y(DEPTH + 0.55), IZ + R_OUT + 1.45), 0.085, IVORYD, align='CENTER')
text('Tamil · English', (IX, Y(DEPTH + 0.55), IZ + R_OUT + 1.28), 0.055, IVORYD, align='CENTER')
# transcript on the wall, left of the drum: timestamp column + text, one rule
for i, (ts, t) in enumerate([('14:02:31', 'open the CAD file from yesterday'), ('14:02:34', 'and tile it beside the drawings'), ('14:02:38', 'then draft the parts list_')]):
    z = 3.55 - i * 0.2
    text(ts, (-2.55, WALL - 0.02, z), 0.06, IVORYD, align='LEFT'); text(t, (-2.05, WALL - 0.02, z), 0.07, IVORY if i == 2 else IVORYD, align='LEFT')
box((-0.9, WALL - 0.02, 3.78), (3.3, 0.01, 0.006), IVORYD, 0.0)

# foreground bench with CC0 microscope + circuit board, soft in the lens
box((-3.0, 7.4, 0.84), (3.0, 1.4, 0.1), CARB, 0.012)
for sx in (-1, 1):
    for sy in (-1, 1): box((-3.0 + sx * 1.4, 7.4 + sy * 0.6, 0.4), (0.12, 0.12, 0.8), DARKM, 0.01)
def load(name, loc, rot, scale):
    bpy.ops.import_scene.gltf(filepath=os.path.join(AS, name, f'{name}.gltf'))
    objs = list(bpy.context.selected_objects); root = bpy.data.objects.new(name + '_r', None); bpy.context.collection.objects.link(root)
    for o in objs:
        if o.parent is None: o.parent = root
    root.location = loc; root.rotation_euler = rot; root.scale = (scale,) * 3
try:
    load('industrial_microscope', (-3.6, 7.5, 0.89), (0, 0, math.radians(30)), 1.0)
    load('circuit_board', (-2.3, 7.2, 0.9), (0, 0, math.radians(-14)), 1.6)
except Exception as e: print('ASSET IMPORT FAILED', e)

# ---------- lighting: narrow warm key on the leaf edges, cool rim, near-zero fill ----------
spot((-5.5, 5.2, 6.2), (IX - 0.2, Y(DEPTH), IZ + 0.2), 110000, 0.36, 0.5, '#f6efe3')
area((8.5, WALL - 3.5, 5.5), (IX, Y(2.2), IZ), 3.5, 9000, '#9db8d9', sy=6)
area((IX, Y(5), 7.0), (IX, Y(1), IZ - 0.5), 4, 900, '#b7c6dc')

camera((-3.2, -0.8, 1.9), (IX - 0.1, Y(1.8), IZ + 0.1), 40, dof=(IX, Y(2.3), IZ), fstop=2.0)

# compositor: fog-glow bloom on the hot core only (threshold above everything else)
try:
    tree = bpy.data.node_groups.new('comp', 'CompositorNodeTree'); tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    rl = tree.nodes.new('CompositorNodeRLayers'); gl = tree.nodes.new('CompositorNodeGlare'); go = tree.nodes.new('NodeGroupOutput')
    gl.inputs['Type'].default_value = 'Fog Glow'; gl.inputs['Quality'].default_value = 'High'; gl.inputs['Threshold'].default_value = 2.5; gl.inputs['Strength'].default_value = 0.55; gl.inputs['Size'].default_value = 0.55
    tree.links.new(rl.outputs['Image'], gl.inputs['Image']); tree.links.new(gl.outputs['Image'], go.inputs[0]); s.compositing_node_group = tree
except Exception as e: print('COMPOSITOR SKIPPED', e)

s.cycles.volume_bounces = 2; s.cycles.max_bounces = 10; s.cycles.transmission_bounces = 8; s.cycles.glossy_bounces = 6; s.cycles.sample_clamp_indirect = 8
out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True)
render(os.path.join(out, 'HERO2_fast.png' if FAST else 'HERO2.png'), 960 if FAST else 1920, 540 if FAST else 1080, 48 if FAST else 384)
