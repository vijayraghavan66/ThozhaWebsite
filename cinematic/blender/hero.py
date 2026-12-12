"""THOZHA hero concept - 'The Aperture Listens'. One 1920x1080 Cycles render.
Assets: Poly Haven (CC0) HDRI + microscope + circuit board; ambientCG (CC0) Metal009/Metal038/MetalPlates017A PBR sets. Everything else modelled here."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from common import *
import bpy
random.seed(21)
HERE = os.path.dirname(os.path.abspath(__file__)); AS = os.path.join(HERE, 'assets')
reset()
s = bpy.context.scene

# ---------- PBR from ambientCG (box projection, no UVs needed) ----------
def pbr(name, folder, scale=1.0, tint=None, rough_mul=1.0, metal=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; l = nt.links; b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3
    l.new(tc.outputs['Object'], mp.inputs[0])
    def img(suffix, cs):
        t = n.new('ShaderNodeTexImage'); t.projection = 'BOX'; t.projection_blend = 0.2
        t.image = bpy.data.images.load(os.path.join(AS, folder, f'{folder}_2K-JPG_{suffix}.jpg')); t.image.colorspace_settings.name = cs
        l.new(mp.outputs[0], t.inputs[0]); return t
    c = img('Color', 'sRGB'); r = img('Roughness', 'Non-Color'); nm = img('NormalGL', 'Non-Color')
    col = c.outputs[0]
    if tint:
        mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1.0
        l.new(col, mix.inputs[6]); mix.inputs[7].default_value = hexc(tint); col = mix.outputs[2]
    l.new(col, b.inputs['Base Color'])
    if rough_mul != 1.0:
        mr = n.new('ShaderNodeMath'); mr.operation = 'MULTIPLY'; mr.inputs[1].default_value = rough_mul; l.new(r.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], b.inputs['Roughness'])
    else: l.new(r.outputs[0], b.inputs['Roughness'])
    nn = n.new('ShaderNodeNormalMap'); nn.inputs['Strength'].default_value = 0.6; l.new(nm.outputs[0], nn.inputs['Color']); l.new(nn.outputs[0], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = 1.0 if metal is None else metal
    return m

TI = pbr('ti', 'Metal009', 1.6, '#8e939c', 1.0)            # brushed titanium
TI2 = pbr('ti2', 'Metal038', 1.2, '#b4b8c0', 1.0)           # darker machined
PLATE = pbr('plate', 'MetalPlates017A', 0.45, '#30343b', 1.25)  # hall wall plating
GRA = mat('gra', '#2b2e33', 0.9, 0.34, aniso=0.5)
CER = mat('cer', '#e8e4dc', 0.0, 0.3, coat=0.6)
CERW = mat('cerw', '#d9d4ca', 0.0, 0.55)
CARB = mat('carb', '#0d0e11', 0.5, 0.25, coat=1.0)
WARM = mat('warm', '#ffb36b', 0.0, 0.5, emit='#ffa04d', es=5)
HOT = mat('hot', '#fff0d8', 0.0, 0.5, emit='#ffb36b', es=260)
TIPS = mat('tips', '#ffb36b', 0.0, 0.5, emit='#ff9a45', es=22)
IVORY = mat('ivory', '#e8e4dc', 0.0, 0.5, emit='#e8e4dc', es=0.9)
IVORYD = mat('ivoryd', '#e8e4dc', 0.0, 0.5, emit='#e8e4dc', es=1.1)
ENGR = mat('engr', '#4a4e56', 1.0, 0.3)
RIM = mat('rim', '#c9d6e2', 0.0, 0.5, emit='#c9d6e2', es=3)

# obsidian floor with smudge-driven roughness
fl = bpy.data.materials.new('floor'); fl.use_nodes = True; fb = fl.node_tree.nodes['Principled BSDF']
fb.inputs['Base Color'].default_value = hexc('#0b0c0e'); fb.inputs['Metallic'].default_value = 0.0
nz = fl.node_tree.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 6
cr = fl.node_tree.nodes.new('ShaderNodeMapRange'); cr.inputs['To Min'].default_value = 0.035; cr.inputs['To Max'].default_value = 0.26; cr.inputs['From Min'].default_value = 0.35; cr.inputs['From Max'].default_value = 0.75
fl.node_tree.links.new(nz.outputs[0], cr.inputs[0]); fl.node_tree.links.new(cr.outputs[0], fb.inputs['Roughness'])
fb.inputs['Coat Weight'].default_value = 0.4; fb.inputs['Coat Roughness'].default_value = 0.02

# ---------- world: Poly Haven HDRI, low, cool ----------
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; wn = w.node_tree.nodes; wl = w.node_tree.links; wn.clear()
env = wn.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.join(AS, 'blue_photo_studio_2k.hdr'))
mixc = wn.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mixc.blend_type = 'MULTIPLY'; mixc.inputs[0].default_value = 1; mixc.inputs[7].default_value = hexc('#8fa3b5')
bg = wn.new('ShaderNodeBackground'); bg.inputs[1].default_value = 0.22; wo = wn.new('ShaderNodeOutputWorld')
wl.new(env.outputs[0], mixc.inputs[6]); wl.new(mixc.outputs[2], bg.inputs[0]); wl.new(bg.outputs[0], wo.inputs[0])
vs = wn.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = 0.012; vs.inputs['Anisotropy'].default_value = 0.55; vs.inputs['Color'].default_value = hexc('#aab6c6')
wl.new(vs.outputs[0], wo.inputs['Volume'])

RIBM = mat('ribm', '#3a3e46', 0.3, 0.4, coat=0.5)
# ---------- hall ----------
WALL_Y = 15.0
box((0, 6, -0.05), (60, 60, 0.1), FLOOR := fl, 0)
HOLE = 2.0  # half-size of the square opening that houses the iris
IX, IZ = 2.4, 1.7       # iris centre (right third, eye height)
def slab(x0, x1, z0, z1, y=WALL_Y, d=0.5, m=PLATE):
    box(((x0 + x1) / 2, y, (z0 + z1) / 2), (x1 - x0, d, z1 - z0), m, 0.02)
slab(-30, IX - HOLE, 0, 8); slab(IX + HOLE, 30, 0, 8)
slab(IX - HOLE, IX + HOLE, IZ + HOLE, 8); slab(IX - HOLE, IX + HOLE, 0, IZ - HOLE)
box((IX, WALL_Y + 6, 3), (14, 0.5, 8), mat('cav', '#050607', 0.2, 0.6), 0)   # deep cavity behind the iris
for i in range(-40, 41):   # ceramic ribs on the back wall (skip the opening)
    x = i * 0.5
    if abs(x - IX) < HOLE + 0.2 or i % 2: continue
    box((x, WALL_Y - 0.33, 3.0), (0.09, 0.2, 6.0), RIBM if i % 3 else GRA, 0.02)
for sx in (-1, 1):   # side walls with plate panels and ribs, running forward to camera
    slab(-0, 0, 0, 0)
    box((sx * 9.5, 6, 3.5), (0.4, 40, 8), PLATE, 0.02)
    for j in range(0, 36, 2):
        box((sx * 9.2, -8 + j * 1.2, 3.0), (0.1, 0.1, 6.0), RIBM if j % 2 else GRA, 0.02)
    box((sx * 9.0, 6, 5.6), (0.3, 40, 0.18), RIM, 0.0)       # cool cable-tray light strip
    box((sx * 8.9, 6, 4.6), (0.4, 40, 0.28), CARB, 0.03)     # cable tray
box((0, 6, 7.2), (22, 40, 0.3), mat('ceil', '#15171b', 0.5, 0.5), 0)
for j in range(0, 14):   # ceiling gantry
    box((0, -4 + j * 3, 6.7), (19, 0.35, 0.55), TI2, 0.04)
for sx in (-1, 1): box((sx * 6.5, 6, 6.3), (0.5, 40, 0.5), TI2, 0.04)

# ---------- the iris vault (hero) ----------
def P(r, a, y): return (IX + r * math.cos(a), y, IZ + r * math.sin(a))
def leaf(y, a0, a1, r_out, r_in, m, th, d, inset=None, bolts=0):
    v = [P(r_out, a0, y), P(r_out, a1, y), P(r_in, a1 + d, y), P(r_in, a0 + d, y)]
    o = mesh_from('leaf', v, [[0, 1, 2, 3]], m, solid=-th, bv=th * 0.22)
    c = [sum(p[i] for p in v) / 4 for i in range(3)]
    if inset:
        wv = [(c[0] + (p[0] - c[0]) * 0.78, y + th * 0.9, c[2] + (p[2] - c[2]) * 0.78) for p in v]
        mesh_from('inset', wv, [[0, 1, 2, 3]], inset, solid=-0.012, bv=0.004)
    for k in range(bolts):
        t = (k + 0.5) / bolts; bx = v[0][0] * (1 - t) + v[1][0] * t; bz = v[0][2] * (1 - t) + v[1][2] * t
        bx = c[0] + (bx - c[0]) * 0.93; bz = c[2] + (bz - c[2]) * 0.93
        cyl((bx, y + th * 1.0, bz), 0.018, 0.012, GRA, rot=(math.pi / 2, 0, 0), v=12, bv=0.003)
    return o

N_IRIS = 11
span = 2 * math.pi / N_IRIS
for i in range(N_IRIS):   # front iris: brushed titanium, ~40% open
    a0 = i * span
    leaf(WALL_Y - 0.33 - (0.012 if i % 2 else 0), a0, a0 + span * 1.45, 2.0, 1.0, TI, 0.05, span * 0.92, GRA, bolts=3)
# machined housing frame (8 bevelled bars + corner blocks)
for k in range(4):
    a = k * math.pi / 2
    bx, bz = (IX + math.cos(a) * (HOLE + 0.05), IZ + math.sin(a) * (HOLE + 0.05))
    horiz = abs(math.cos(a)) < 0.5
    box((bx, WALL_Y - 0.38, bz), ((2 * HOLE + 0.5) if horiz else 0.3, 0.18, 0.3 if horiz else (2 * HOLE + 0.5)), TI2, 0.03)
for sx in (-1, 1):
    for sz in (-1, 1):
        box((IX + sx * (HOLE + 0.05), WALL_Y - 0.44, IZ + sz * (HOLE + 0.05)), (0.38, 0.12, 0.38), GRA, 0.04)
text('THOZHA', (IX - HOLE + 0.42, WALL_Y - 0.5, IZ - HOLE + 0.1), 0.085, ENGR, align='LEFT', extrude=0.004)
text('112 ms', (IX + HOLE - 0.3, WALL_Y - 0.5, IZ - HOLE + 0.1), 0.075, IVORYD, align='RIGHT')
# three graphite focusing layers, each stopped at a different aperture (narrowing = attention)
for L, (yy, rin, N, rot) in enumerate([(WALL_Y + 0.6, 0.86, 9, 0.3), (WALL_Y + 1.2, 0.68, 9, 0.75), (WALL_Y + 1.8, 0.5, 8, 0.2)]):
    sp = 2 * math.pi / N
    for i in range(N):
        a0 = rot + i * sp
        leaf(yy, a0, a0 + sp * 1.4, 1.5 - 0.2 * L, rin, GRA if L != 1 else TI2, 0.04, sp * 0.9, TI2, bolts=2)
# filament bundle: ~220 tungsten filaments fanning from a ceramic collar, warm at the tips
cu = bpy.data.curves.new('fil', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.0028; cu.bevel_resolution = 2
FY = WALL_Y + 2.35
for k in range(220):
    a = random.uniform(0, 2 * math.pi); r0 = 0.1; r1 = random.uniform(0.22, 0.55); ln = random.uniform(0.35, 0.8)
    sp_ = cu.splines.new('POLY'); sp_.points.add(6)
    for j in range(7):
        t = j / 6; rr = r0 + (r1 - r0) * t ** 1.4; aa = a + 0.5 * t * (1 if k % 2 else -1)
        x, z = IX + rr * math.cos(aa), IZ + rr * math.sin(aa)
        sp_.points[j].co = (x, FY - ln * t * 1.0, z, 1)
fo = bpy.data.objects.new('filaments', cu); bpy.context.collection.objects.link(fo); fo.data.materials.append(TIPS)
# ceramic collar + layered emitter stack with one incandescent seam
cyl((IX, FY + 0.05, IZ), 0.19, 0.22, CER, rot=(math.pi / 2, 0, 0), v=48, bv=0.02)
yy = FY + 0.2
for i, (r, h) in enumerate([(0.22, 0.12), (0.2, 0.1), (0.18, 0.1), (0.16, 0.08), (0.14, 0.08)]):
    cyl((IX, yy, IZ), r, h, CER if i != 2 else GRA, rot=(math.pi / 2, 0, 0), v=48, bv=0.01); yy += h + (0.012 if i != 2 else 0)
    if i == 2: cyl((IX, yy - 0.04, IZ), 0.172, 0.014, HOT, rot=(math.pi / 2, 0, 0), v=48, bv=0.0)   # the one hot seam
# sapphire meniscus lens in front, faint violet coating
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, location=(IX, WALL_Y + 0.15, IZ))
lens = bpy.context.object; lens.scale = (0.58, 0.09, 0.58); bpy.ops.object.shade_smooth()
gm = bpy.data.materials.new('sapphire'); gm.use_nodes = True; gb = gm.node_tree.nodes['Principled BSDF']
gb.inputs['Base Color'].default_value = hexc('#dfe8ff'); gb.inputs['Roughness'].default_value = 0.0; gb.inputs['Transmission Weight'].default_value = 1.0; gb.inputs['IOR'].default_value = 1.77
gb.inputs['Coat Weight'].default_value = 0.35; gb.inputs['Coat Tint'].default_value = hexc('#d4ccff'); gb.inputs['Coat Roughness'].default_value = 0.0
lens.data.materials.append(gm)
box((IX, WALL_Y + 0.15, IZ), (0.0, 0.0, 0.0), TI, 0)  # (placeholder no-op)
# lens retaining ring made of 12 machined clamps (not a plain ring)
for k in range(12):
    a = k * math.pi / 6
    box((IX + 0.8 * math.cos(a), WALL_Y + 0.12, IZ + 0.8 * math.sin(a)), (0.2, 0.1, 0.08), TI2, 0.012, rot=(0, -a, 0))

# ---------- assembly arms + foreground bench ----------
def arm(base, joints, w=0.2):
    prev = Vector(base)
    box(tuple(prev + Vector((0, 0, 0.1))), (0.7, 0.7, 0.2), GRA, 0.04)
    for i, j in enumerate(joints):
        j = Vector(j); link(prev, j, w * (1 - 0.12 * i), [CERW, TI2, CERW][i % 3], 0.03)
        d = j - prev
        for off in (-0.012, 0.012):
            box(tuple((prev + j) / 2 + Vector((0, 0, off * 0)) ), (w * 0.16, w * 1.05, d.length * 0.55), GRA, 0.01) if False else None
        cyl(tuple(j), w * 0.62, w * 1.15, GRA, rot=(0, math.pi / 2, 0), v=32, bv=0.012)
        cyl(tuple(j), w * 0.38, w * 1.3, TI, rot=(0, math.pi / 2, 0), v=24, bv=0.008)
        prev = j
    return prev
tip1 = arm((-5.5, 12.6, 0.0), [(-5.3, 12.7, 1.5), (-3.0, 13.6, 2.9), (-0.3, 14.2, 2.2)])
tip2 = arm((8.0, 12.4, 0.0), [(7.8, 12.6, 1.6), (6.2, 13.8, 3.0), (4.6, 14.3, 2.5)])
# the arm on the left is seating a spare leaf with etched spec text
box((-0.15, 14.3, 2.05), (0.5, 0.025, 0.28), TI, 0.006, rot=(0, 0.25, 0))
text('LEAF 07 · 0.02 mm', (-0.15, 14.27, 2.07), 0.045, ENGR, rot=(math.pi / 2, 0.25, 0), extrude=0.002)
# foreground carbon bench (soft), with real CC0 props: Poly Haven microscope + circuit board
box((-2.3, 8.2, 0.82), (2.8, 1.3, 0.1), CARB, 0.012)
for sx in (-1, 1):
    for sy in (-1, 1): box((-2.3 + sx * 1.3, 8.2 + sy * 0.55, 0.38), (0.12, 0.12, 0.76), TI2, 0.01)
def load(name, loc, rot, scale):
    bpy.ops.import_scene.gltf(filepath=os.path.join(AS, name, f'{name}.gltf'))
    objs = [o for o in bpy.context.selected_objects]
    root = bpy.data.objects.new(name + '_root', None); bpy.context.collection.objects.link(root)
    for o in objs:
        if o.parent is None: o.parent = root
    root.location = loc; root.rotation_euler = rot; root.scale = (scale,) * 3
    return root
try:
    load('industrial_microscope', (-3.0, 8.3, 0.87), (0, 0, math.radians(35)), 1.0)
    load('circuit_board', (-1.6, 8.0, 0.88), (0, 0, math.radians(-12)), 1.6)
except Exception as e: print('ASSET IMPORT FAILED', e)
box((-1.0, 8.4, 0.9), (0.5, 0.35, 0.05), TI, 0.006)
box((-1.0, 8.4, 0.93), (0.2, 0.2, 0.018), CER, 0.005)   # the spare iris leaf resting on the bench
text('LEAF 08', (-1.0, 8.23, 0.915), 0.03, ENGR, rot=(0, 0, 0), extrude=0.001)

# ---------- diegetic interface ----------
for k in range(46):
    if k % 2: continue   # floor tick arc (140 deg) in front of the iris, ticks rise with voice amplitude
    a = math.radians(20 + 140 * k / 45); r = 4.6
    amp = 0.12 + 0.55 * abs(math.sin(k * 0.55) * math.cos(k * 0.19)) * (0.4 + 0.6 * math.sin(math.pi * k / 45))
    cx, cy = IX + r * math.cos(a) - 0.0, 10.2 + r * 0.45 * -math.sin(a) + 3.2
    box((cx - 0.0, cy, 0.004), (0.022, amp * 0.28, 0.004), IVORY if k % 5 else WARM, 0.0, rot=(0, 0, a - math.pi / 2 + 0.0))
text('LISTENING', (IX - 0.0, 9.9, 0.006), 0.11, IVORYD, rot=(0, 0, 0), align='CENTER')
# transcript plane left of the iris at lens height (frameless)
for i, t in enumerate(['open the CAD file from yesterday', 'and tile it next to the drawings', 'then draft the parts li']):
    text(t, (-2.0, 14.55, 2.55 - i * 0.2), 0.075, IVORY if i == 2 else IVORYD, align='LEFT')

# ---------- lights ----------
bpy.ops.object.light_add(type='POINT', location=(IX, FY + 0.45, IZ)); pl = bpy.context.object; pl.data.energy = 1400; pl.data.color = hexc('#ffb36b')[:3]; pl.data.shadow_soft_size = 0.08
spot((-4.5, 6.0, 4.6), (IX, WALL_Y - 0.4, IZ), 42000, 0.42, 0.55, '#f2eee6')
area((-6, 4, 7), (IX - 1, WALL_Y, 1.8), 6, 3600, '#f2eee6')                   # key, high left, raking
area((7, 18, 4), (IX, WALL_Y - 3, 2), 3, 520, '#c9d6e2', sy=6)               # thin back-right rim
area((IX, WALL_Y - 4, 6.5), (IX, WALL_Y, 1.5), 4, 380, '#aeb9c8')            # soft top fill on the vault

# ---------- camera ----------
camera((-1.2, 5.4, 1.2), (1.5, WALL_Y, 1.8), 38, dof=(IX, WALL_Y + 0.1, IZ), fstop=2.8)
cam = s.camera; cam.rotation_euler.z -= 0.0

s.cycles.volume_bounces = 2; s.cycles.max_bounces = 10; s.cycles.transmission_bounces = 8; s.cycles.glossy_bounces = 6
s.cycles.sample_clamp_indirect = 8
out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True)
fast = '--fast' in args()
render(os.path.join(out, 'HERO_fast.png' if fast else 'HERO.png'), 960 if fast else 1920, 540 if fast else 1080, 48 if fast else 320)
