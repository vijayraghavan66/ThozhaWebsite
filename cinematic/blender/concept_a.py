"""Concept A - PERSONAL INTELLIGENCE: 'The Aperture'. A vault of overlapping machined iris leaves around a vertical lens of light."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from common import *
shot = (args() or ['hero'])[0]
random.seed(7)
reset()
world('#070b12', '#010203', 0.35)

TI = mat('ti', '#a3a9b4', 1.0, 0.27, aniso=0.6)
CER = mat('cer', '#0f1218', 0.15, 0.16, coat=1.0)
GRA = mat('gra', '#2a2f39', 0.9, 0.38, aniso=0.4)
BRZ = mat('brz', '#b08a4e', 1.0, 0.3)
AMB = mat('amb', '#ffb35c', 0.0, 0.5, emit='#ffa447', es=9)
ICE = mat('ice', '#bfe4ff', 0.0, 0.5, emit='#8fd0ff', es=7)
CORE = mat('core', '#fff4dc', 0.0, 0.4, emit='#fff0d0', es=38)
FLOOR = mat('floor', '#07090d', 0.0, 0.08, coat=1.0)

def P(r,a,y): return (r*math.cos(a), y, r*math.sin(a))
def leaf(y, a0, a1, r_out, r_in, m, th, d, inset=None):
    v=[P(r_out,a0,y),P(r_out,a1,y),P(r_in,a1+d,y),P(r_in,a0+d,y)]
    o=mesh_from('leaf',v,[[0,1,2,3]],m,solid=th,bv=0.012)
    if inset:
        c=[sum(p[i] for p in v)/4 for i in range(3)]
        w=[(c[0]+(p[0]-c[0])*0.74,y-0.045,c[2]+(p[2]-c[2])*0.74) for p in v]
        mesh_from('inset',w,[[0,1,2,3]],inset,solid=0.05,bv=0.008)
    return o

LAYERS = 6
for k in range(LAYERS):
    y = k * 1.5
    N = 12; rot = k * 0.31
    r_out = 11.0 - 0.9 * k; r_in = 2.6 - 0.35 * k
    m = [TI, CER, GRA][k % 3]; ins = [GRA, TI, CER][k % 3]
    span = 2 * math.pi / N
    for i in range(N):
        a0 = rot + i * span
        leaf(y + (0.04 if i % 2 else 0.0), a0, a0 + span * 1.35, r_out, r_in, m, 0.08, span * 0.95, ins)
        if (i + k) % 4 == 0:
            a = a0 + span * 0.95 + 0.02; r = r_in * 1.0
            box(P(r, a, y + 0.07), (0.05, 0.02, 0.3), AMB, 0.004).rotation_euler = (0, -a - 0.0, 0)
        if k % 2 == 0:
            a = a0 + span * 0.5; r = r_out * 0.62
            cyl(P(r, a, y + 0.1), 0.09, 0.08, BRZ, rot=(math.pi / 2, 0, 0), v=24, bv=0.012)

# the lens of light: a tall lens-shaped body (not a sphere), set in a machined cradle
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, location=(0, LAYERS * 1.5 + 0.8, 0))
core = bpy.context.object; core.scale = (0.32, 0.14, 1.7); assign(core, CORE); bpy.ops.object.shade_smooth()
for s in (-1, 1):
    box((s * 0.55, LAYERS * 1.5 + 0.6, 0), (0.12, 0.3, 3.4), GRA, 0.02)
box((0, LAYERS * 1.5 + 1.6, 0), (40, 0.4, 40), CER, 0.02)  # back wall behind the lens
area((0, LAYERS * 1.5 + 0.2, 0), (0, -9, 0), 1.2, 4200, '#ffe9c4', sy=4.0)  # raking light down the tunnel

# spatial interface floating in front of the vault: voice waveform + readout (thin emissive geometry)
W = 72
for i in range(W):
    x = -3.6 + 7.2 * i / (W - 1); env = math.exp(-((x) / 2.2) ** 2)
    h = 0.05 + 0.9 * env * abs(math.sin(i * 0.55) * math.cos(i * 0.21)) + 0.04 * random.random()
    box((x, -3.2, -2.0), (0.035, 0.012, h), ICE, 0.004)
box((0, -3.2, -2.0), (7.8, 0.01, 0.012), ICE, 0.002)
text('LISTENING', (-3.9, -3.2, -1.25), 0.16, ICE, align='LEFT')
text('தமிழ் · English · हिन्दी', (3.9, -3.2, -1.25), 0.16, ICE, align='RIGHT')
for s in (-1, 1):
    box((s * 3.9, -3.2, -2.0), (0.012, 0.01, 0.55), ICE, 0.002)

# floor + key lighting
box((0, 4, -3.4), (30, 40, 0.1), FLOOR, 0.0)
area((-5, -8, 7), (0, 3, 0), 9, 2400, '#cfe0ff')
area((6, -2, 3), (0, 4, 0), 3, 600, '#ffd9a0')

cams = {
    'hero':   dict(loc=(0, -10.5, 0.15), tgt=(0, 9, 0.1), lens=32, dof=(0, 4, 0), fs=5.6),
    'detail': dict(loc=(1.8, 2.5, 0.6), tgt=(0, 10.3, 0), lens=45, dof=(0, 9, 0), fs=3.2),
    'wide':   dict(loc=(8, -11, 4.2), tgt=(0, 3, 0), lens=26, dof=(0, 3, 0), fs=8.0),
}[shot]
camera(cams['loc'], cams['tgt'], cams['lens'], cams['dof'], cams['fs'])
out = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(out, exist_ok=True)
hero = shot == 'hero'
render(os.path.join(out, f'A_{shot}.png'), 1920 if hero else 1280, 1080 if hero else 720, 128 if hero else 64)
