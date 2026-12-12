"""THOZHA hero v3 - 'It listens'. A suspended ceramic+titanium instrument with one vertical slit of warm light; the user's voice arrives as ribbons of light, the answer leaves as warm lines.
Cycles/OptiX. CC0: Poly Haven HDRI/microscope/circuit_board, ambientCG Metal009."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bpy, bmesh
random.seed(9)
HERE = os.path.dirname(os.path.abspath(__file__)); AS = os.path.join(HERE, 'assets')
reset(); s = bpy.context.scene
FAST = '--fast' in args()

def pbr(name, folder, scale, tint, rough_mul, nstr=0.35):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; l = nt.links; b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; l.new(tc.outputs['Object'], mp.inputs[0])
    def img(suf, cs):
        t = n.new('ShaderNodeTexImage'); t.projection = 'BOX'; t.projection_blend = 0.3
        t.image = bpy.data.images.load(os.path.join(AS, folder, f'{folder}_2K-JPG_{suf}.jpg')); t.image.colorspace_settings.name = cs; l.new(mp.outputs[0], t.inputs[0]); return t
    c = img('Color', 'sRGB'); r = img('Roughness', 'Non-Color'); nm = img('NormalGL', 'Non-Color')
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; l.new(c.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = hexc(tint); l.new(mx.outputs[2], b.inputs['Base Color'])
    mr = n.new('ShaderNodeMath'); mr.operation = 'MULTIPLY'; mr.inputs[1].default_value = rough_mul; l.new(r.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], b.inputs['Roughness'])
    nn = n.new('ShaderNodeNormalMap'); nn.inputs['Strength'].default_value = nstr; l.new(nm.outputs[0], nn.inputs['Color']); l.new(nn.outputs[0], b.inputs['Normal']); b.inputs['Metallic'].default_value = 1.0
    return m

TI = pbr('ti', 'Metal009', 3.0, '#c6c9cf', 0.45)
TID = pbr('tid', 'Metal009', 3.0, '#5a5e66', 0.6)
CER = mat('cer', '#181a20', 0.0, 0.34, coat=0.6)               # glazed ceramic
LINING = mat('lining', '#15171b', 0.8, 0.35)
HOT = mat('hot', '#fff1dc', 0.0, 0.5, emit='#ffb36b', es=420)
COIL = mat('coil', '#ffd9a8', 0.0, 0.5, emit='#ffb056', es=80)
IVORY = mat('ivory', '#efe9de', 0.0, 0.5, emit='#efe9de', es=3.4)
IVORYD = mat('ivoryd', '#efe9de', 0.0, 0.5, emit='#efe9de', es=1.3)
PRAC_C = mat('pracc', '#c9d6e2', 0.0, 0.5, emit='#a9c4e6', es=22)
PRAC_W = mat('pracw', '#ffd0a0', 0.0, 0.5, emit='#ffb070', es=22)
CARB = mat('carb', '#0c0d10', 0.5, 0.22, coat=1.0)

def ribbon_mat(name, col, lo, hi, axis=0, flip=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = hexc(col)
    tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); mr = n.new('ShaderNodeMapRange')
    l.new(tc.outputs['Generated'], sp.inputs[0]); l.new(sp.outputs[axis], mr.inputs[0])
    mr.inputs['From Min'].default_value = 1.0 if flip else 0.0; mr.inputs['From Max'].default_value = 0.0 if flip else 1.0; mr.inputs['To Min'].default_value = lo; mr.inputs['To Max'].default_value = hi
    l.new(mr.outputs[0], b.inputs['Emission Strength']); return m
VOICE = ribbon_mat('voice', '#efe9de', 0.05, 3.2, 0, False)   # brightens toward the instrument (curve spans x left->right)
REPLY = ribbon_mat('reply', '#ffb36b', 3.5, 0.08, 0, False)

fl = bpy.data.materials.new('floor'); fl.use_nodes = True; fb = fl.node_tree.nodes['Principled BSDF']
fb.inputs['Base Color'].default_value = hexc('#08090b'); fb.inputs['Metallic'].default_value = 0.0
nz = fl.node_tree.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.4; nz.inputs['Detail'].default_value = 6
cr = fl.node_tree.nodes.new('ShaderNodeMapRange'); cr.inputs['To Min'].default_value = 0.025; cr.inputs['To Max'].default_value = 0.2; cr.inputs['From Min'].default_value = 0.35; cr.inputs['From Max'].default_value = 0.75
fl.node_tree.links.new(nz.outputs[0], cr.inputs[0]); fl.node_tree.links.new(cr.outputs[0], fb.inputs['Roughness']); fb.inputs['Coat Weight'].default_value = 0.6; fb.inputs['Coat Roughness'].default_value = 0.02

w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; wn = w.node_tree.nodes; wl = w.node_tree.links; wn.clear()
env = wn.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.join(AS, 'blue_photo_studio_2k.hdr'))
mc = wn.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.blend_type = 'MULTIPLY'; mc.inputs[0].default_value = 1; mc.inputs[7].default_value = hexc('#6f84a0')
bg = wn.new('ShaderNodeBackground'); bg.inputs[1].default_value = 0.02; wo = wn.new('ShaderNodeOutputWorld')
vs = wn.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = 0.0021; vs.inputs['Anisotropy'].default_value = 0.6; vs.inputs['Color'].default_value = hexc('#aab6c6')
wl.new(env.outputs[0], mc.inputs[6]); wl.new(mc.outputs[2], bg.inputs[0]); wl.new(bg.outputs[0], wo.inputs[0]); wl.new(vs.outputs[0], wo.inputs['Volume'])

BX, BY, BZ = 0.0, 8.0, 2.05
# ---------- hall: wet floor + colonnade receding into depth, architectural light slits ----------
box((0, 10, -0.05), (80, 80, 0.1), fl, 0)
box((0, 40, 4), (80, 0.5, 14), mat('wallf', '#08090b', 0.2, 0.6), 0)
box((0, 14, 9.5), (80, 60, 0.4), mat('ceil', '#08090b', 0.4, 0.6), 0)
SLITC = mat('slitc', '#c9d6e2', 0.0, 0.5, emit='#a9c4e6', es=1.1)
SLITW = mat('slitw', '#ffd0a0', 0.0, 0.5, emit='#ffb070', es=1.1)
PIL = mat('pil', '#14161a', 0.3, 0.45, coat=0.4)
for k in range(7):
    for sx in (-1, 1):
        y = 6 + k * 4.2; x = sx * (6.6 + 0.15 * k)
        box((x, y, 4.5), (0.9, 0.9, 9.0), PIL, 0.03)
        box((x - sx * 0.46, y - 0.3 if False else y, 4.5), (0.04, 0.5, 8.4), SLITC if k % 3 else SLITW, 0.0)
for k in range(9): box((0, 6 + k * 3.4, 9.0), (7.5, 0.5, 0.25), PIL, 0.02); box((0, 6 + k * 3.4 + 0.27, 8.9), (5.0, 0.04, 0.03), PRAC_C, 0.0)
box((0, 39.5, 3.5), (3.2, 0.05, 5.0), mat('portal', '#cfe0ff', 0.0, 0.5, emit='#a9c4e6', es=0.9), 0)   # distant lit portal at the end of the hall

# ---------- the instrument: a tall rounded-slab monolith, hovering ----------
H = 1.5
SX, SY, NEXP = 0.5, 0.36, 3.6
def sq(a): return (abs(math.cos(a)) ** NEXP + abs(math.sin(a)) ** NEXP) ** (-1.0 / NEXP)
def prof(y):
    u = y / H; return 0.5 * (1 - 0.05 * u * u) * (1.0 - 0.08 * max(0.0, u - 0.7) / 0.3)
def shell(a0, a1, y0, y1, dr, m, th, N=44, M=96):
    bm = bmesh.new(); grid = []
    for i in range(N + 1):
        y = y0 + (y1 - y0) * i / N; r0 = prof(y) + dr; row = []
        for j in range(M + 1):
            a = a0 + (a1 - a0) * j / M; q = sq(a) * r0
            row.append(bm.verts.new((BX + q * math.cos(a) * SX * 2, BY + q * math.sin(a) * SY * 2, BZ + y)))
        grid.append(row)
    for i in range(N):
        for j in range(M): bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    me = bpy.data.meshes.new('shell'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('shell', me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    sm = o.modifiers.new('s', 'SOLIDIFY'); sm.thickness = th; sm.offset = -1 if dr >= 0 else 1
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = th * 0.3; bv.segments = 3; bv.limit_method = 'ANGLE'
    for p in me.polygons: p.use_smooth = True
    return o
FACE = -math.pi / 2
D0 = 0.07
shell(FACE + D0, FACE + 2 * math.pi - D0, -1.38, 1.38, 0.0, CER, 0.04)
shell(FACE + D0 * 1.6, FACE + 2 * math.pi - D0 * 1.6, -1.34, 1.34, -0.04, LINING, 0.02)
for y0, y1 in [(-0.62, -0.58), (0.0, 0.035), (0.62, 0.66)]:      # titanium seams standing proud of the ceramic
    shell(FACE + D0, FACE + 2 * math.pi - D0, y0, y1, 0.012, TI, 0.014)
for sgn in (-1, 1):   # chamfered titanium end blocks (no stacked discs)
    zc = BZ + sgn * 1.42
    box((BX, BY, zc), (0.98, 0.68, 0.1), TI, 0.03)
    box((BX, BY, zc + sgn * 0.09), (0.7, 0.5, 0.08), TID, 0.02)
for sx in (-1, 1):   # two suspension cables
    link((BX + sx * 0.28, BY, BZ + 1.52), (BX + sx * 0.28, BY, 9.3), 0.012, TID, 0.002)
box((BX, BY - 0.1, BZ), (0.012, 0.04, 2.5), HOT, 0.0)
cc = bpy.data.curves.new('coil', 'CURVE'); cc.dimensions = '3D'; cc.bevel_depth = 0.004; cc.bevel_resolution = 3
cs = cc.splines.new('POLY'); NP = 1400; cs.points.add(NP - 1)
for j in range(NP):
    u = j / (NP - 1); ang = u * math.pi * 2 * 140
    cs.points[j].co = (BX + 0.028 * math.cos(ang), BY - 0.1 + 0.028 * math.sin(ang), BZ - 1.2 + u * 2.4, 1)
co = bpy.data.objects.new('coil', cc); bpy.context.collection.objects.link(co); co.data.materials.append(COIL)
for z in (-0.9, -0.45, 0.0, 0.45, 0.9): box((BX, BY - 0.02, BZ + z), (0.22, 0.05, 0.02), TI, 0.004)
bpy.ops.object.light_add(type='POINT', location=(BX, BY - 0.45, BZ)); pl = bpy.context.object; pl.data.energy = 3200; pl.data.color = hexc('#ffb36b')[:3]; pl.data.shadow_soft_size = 0.04
area((BX, BY - 0.3, 0.12), (BX, BY - 0.3, 0.0), 1.6, 260, '#ffb36b')   # warm pool on the wet floor beneath it

# ---------- voice becomes light: ribbons in (left), warm response lines out (right), fine particles ----------
def ribbon(p0, p1, amp, freq, phase, mat_, bevel=0.0018, n=180, lift=0.0):
    cu = bpy.data.curves.new('rb', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = bevel; cu.bevel_resolution = 1
    sp = cu.splines.new('POLY'); sp.points.add(n - 1)
    for j in range(n):
        u = j / (n - 1); env_ = math.sin(math.pi * u) ** 0.8 * (1 - 0.6 * u)
        x = p0[0] + (p1[0] - p0[0]) * u
        y = p0[1] + (p1[1] - p0[1]) * u + amp * 0.8 * math.sin(freq * u * 6.28 + phase + 1.3) * env_
        z = p0[2] + (p1[2] - p0[2]) * u + amp * math.sin(freq * u * 6.28 + phase) * env_ + lift * math.sin(math.pi * u)
        sp.points[j].co = (x, y, z, 1)
    o = bpy.data.objects.new('rb', cu); bpy.context.collection.objects.link(o); o.data.materials.append(mat_); return o
NR = 11
for k in range(NR):
    t = k / (NR - 1); z0 = BZ + (t - 0.5) * 3.2 + random.uniform(-0.15, 0.15)
    ribbon((-4.6, BY - 1.0 + random.uniform(-0.5, 0.5), z0), (BX - 0.04, BY - 0.62, BZ + (t - 0.5) * 2.3), 0.12 + 0.3 * math.sin(math.pi * t), 2.4 + 2.5 * random.random(), random.uniform(0, 6.28), VOICE)
for k in range(9):
    t = k / 8
    ribbon((BX + 0.04, BY - 0.62, BZ + (t - 0.5) * 2.1), (4.0, BY - 1.0 + random.uniform(-0.4, 0.4), BZ + 0.5 + (t - 0.5) * 2.0), 0.12 + 0.18 * random.random(), 2.2, random.uniform(0, 6), REPLY, bevel=0.0016, lift=0.5)
# readable transcript hanging in the haze at the right, no slab
for i, (ts, tx, big) in enumerate([('14:02:31', 'open the CAD file from yesterday', 0), ('14:02:34', 'and tile it beside the drawings', 0), ('14:02:38', 'then draft the parts list', 1)]):
    z = 0.9 - i * 0.17
    text(ts, (1.0, BY, z), 0.065, IVORYD, align='LEFT'); text(tx, (1.55, BY, z), 0.1, IVORY if big else IVORYD, align='LEFT')
text('Thozha is listening', (1.0, BY, 1.25), 0.08, mat('warmtxt', '#ffb36b', 0.0, 0.5, emit='#ffb36b', es=3.5), align='LEFT')
box((2.2, BY, 1.17), (2.4, 0.01, 0.005), IVORYD, 0.0)
text('Done. Drawings tiled, parts list open.', (1.55, BY, 0.18), 0.1, mat('ans', '#ffb36b', 0.0, 0.5, emit='#ffb36b', es=3.0), align='LEFT')

# ---------- light: narrow cool key grazing the ceramic, cool rim behind, warm core as the heart ----------
spot((-5.0, 2.5, 8.5), (BX, BY, BZ + 0.3), 52000, 0.26, 0.6, '#eef2fa')
area((5.0, 15.0, 6.5), (BX, BY, BZ), 2.5, 5000, '#a9c4e6', sy=5)
area((0, 3.0, 0.4), (BX, BY, BZ), 3, 400, '#ffd9b0')

camera((-1.9, 0.2, 0.85), (BX + 0.9, BY, BZ - 0.25), 31, dof=(BX, BY - 0.5, BZ), fstop=2.0)

try:
    tree = bpy.data.node_groups.new('comp', 'CompositorNodeTree'); tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    rl = tree.nodes.new('CompositorNodeRLayers'); gl = tree.nodes.new('CompositorNodeGlare'); go = tree.nodes.new('NodeGroupOutput')
    gl.inputs['Type'].default_value = 'Fog Glow'; gl.inputs['Quality'].default_value = 'High'; gl.inputs['Threshold'].default_value = 3.0; gl.inputs['Strength'].default_value = 0.5; gl.inputs['Size'].default_value = 0.5
    tree.links.new(rl.outputs['Image'], gl.inputs['Image']); tree.links.new(gl.outputs['Image'], go.inputs[0]); s.compositing_node_group = tree
except Exception as e: print('COMPOSITOR SKIPPED', e)
s.cycles.volume_bounces = 2; s.cycles.max_bounces = 10; s.cycles.transmission_bounces = 6; s.cycles.glossy_bounces = 6; s.cycles.sample_clamp_indirect = 8
out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True)
render(os.path.join(out, 'HERO4_fast.png' if FAST else 'HERO4.png'), 960 if FAST else 1920, 540 if FAST else 1080, 48 if FAST else 384)
