"""Concept C - TECHNOLOGY IN MOTION: 'The Assembly'. An original companion device mid-assembly: machined layers exploded along an axis, gears, actuators, a board, a ceramic shell opening."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from common import *
shot = (args() or ['hero'])[0]
random.seed(5)
reset()
world('#0d1626', '#020409', 0.5)

CER = mat('cer', '#e8eaee', 0.0, 0.16, coat=1.0)
TI = mat('ti', '#9ea5b1', 1.0, 0.25, aniso=0.7)
INK = mat('ink', '#0a1020', 0.4, 0.22, coat=0.8)
GLD = mat('gld', '#d2a54f', 1.0, 0.2)
PCB = mat('pcb', '#0b2a2a', 0.2, 0.3, coat=0.5)
ORG = mat('org', '#ff6a2b', 0.0, 0.4, emit='#ff5a1e', es=14)
ICE = mat('ice', '#cfe8ff', 0.0, 0.5, emit='#a8d6ff', es=6)
FLOOR = mat('floor', '#080b12', 0.0, 0.1, coat=1.0)

AX = (0, 0)
def disc(z, r, h, m, v=64, bv=0.012): return cyl((0, 0, z), r, h, m, v=v, bv=bv)
def gear(z, r, teeth, m, h=0.1, cx=0, cy=0):
    cyl((cx, cy, z), r * 0.9, h, m, v=64, bv=0.01)
    for i in range(teeth):
        a = i * 2 * math.pi / teeth
        box((cx + r * 0.98 * math.cos(a), cy + r * 0.98 * math.sin(a), z), (r * 0.16, r * 0.11, h), m, 0.006, rot=(0, 0, a))
    cyl((cx, cy, z + h * 0.55), r * 0.35, h * 0.5, GLD, v=32)
    for i in range(6):
        a = i * math.pi / 3 + 0.3
        cyl((cx + r * 0.6 * math.cos(a), cy + r * 0.6 * math.sin(a), z), r * 0.12, h * 1.3, INK, v=24, bv=0.004)

box((0, 0, -0.06), (60, 60, 0.12), FLOOR, 0)
# L0 base plate with perforation array
disc(0.2, 1.9, 0.18, TI, v=8, bv=0.03)
for i in range(7):
    for j in range(7):
        x, y = (i - 3) * 0.3, (j - 3) * 0.3
        if x * x + y * y < 1.3: cyl((x, y, 0.3), 0.045, 0.03, INK, v=16, bv=0.002)
# L1 battery cells in a machined tray
disc(1.1, 1.75, 0.14, INK, v=8, bv=0.02)
for i in range(-3, 4):
    for j in range(-2, 3):
        if abs(i) + abs(j) * 0.6 < 3.4: cyl((i * 0.36, j * 0.36, 1.35), 0.15, 0.34, [CER, TI][(i + j) % 2], v=32, bv=0.012)
# L2 board with traces and chips
disc(2.2, 1.7, 0.06, PCB, v=8, bv=0.01)
for k in range(26):
    x, y = random.uniform(-1.3, 1.3), random.uniform(-1.3, 1.3)
    if x * x + y * y < 2.0: box((x, y, 2.28), (random.uniform(.1, .34), random.uniform(.1, .3), 0.07), INK if k % 3 else GLD, 0.006)
for k in range(20):
    a = k * 0.314; box((1.2 * math.cos(a) * 0.9, 1.2 * math.sin(a) * 0.9, 2.25), (0.5, 0.012, 0.012), ORG if k % 5 == 0 else GLD, 0.002, rot=(0, 0, a + 0.4))
# L3 actuator gear train
gear(3.2, 1.0, 20, TI);
for sx, sy, r, t in [(1.25, 0.35, 0.5, 12), (-1.1, -0.65, 0.62, 14), (0.1, 1.35, 0.42, 10)]:
    g = gear(3.2, r, t, CER, 0.1);
# shift smaller gears: re-create at offsets
# L4 sensor module: three lens barrels in a block
box((0, 0, 4.3), (1.6, 1.2, 0.5), INK, 0.05)
for i, x in enumerate((-0.45, 0, 0.45)):
    cyl((x, -0.62, 4.3), 0.2 - 0.03 * (i == 1), 0.2, TI, rot=(math.pi / 2, 0, 0), v=40, bv=0.012)
    cyl((x, -0.74, 4.3), 0.12, 0.06, mat('lens', '#05070b', 0.0, 0.02, coat=1.0), rot=(math.pi / 2, 0, 0), v=40, bv=0.004)
# L5 ceramic clamshell: two machined half-shells standing open either side of the stack
for s_ in (-1, 1):
    n = 10
    for i in range(n):
        a0 = -math.pi / 2 + math.pi * i / n; a1 = -math.pi / 2 + math.pi * (i + 1) / n
        P = lambda a, z: (s_ * (3.9 + 1.5 * math.cos(a)), 1.5 * math.sin(a), z)
        mesh_from('sh', [P(a0, 0.6), P(a1, 0.6), P(a1, 6.6), P(a0, 6.6)], [[0, 1, 2, 3]], CER, solid=0.07, bv=0.012)
    for z in (0.6, 6.6, 3.6):
        mesh_from('rib', [(s_ * (1.5 + 1.9 * math.cos(-math.pi / 2 + math.pi * i / 10)) , 1.9 * math.sin(-math.pi / 2 + math.pi * i / 10), z) for i in range(11)] + [(s_ * 1.5, 0, z)], [list(range(12))], TI, solid=0.03, bv=0.006) if False else None
    box((s_ * 3.9, 0, 3.6), (0.05, 0.05, 6.0), ORG, 0.004)   # hinge seam of light
# exploded alignment guides (hairline) + annotation leaders
for a in (0, 1.57, 3.14, 4.71):
    cyl((1.5 * math.cos(a + 0.78), 1.5 * math.sin(a + 0.78), 3.6), 0.012, 7.2, ICE, v=8, bv=0)
labels = [('CHASSIS', 0.25), ('POWER', 1.35), ('MIND', 2.25), ('ACTUATION', 3.3), ('SENSES', 4.3), ('SHELL', 6.0)]
for t, z in labels:
    box((2.5, 0, z), (1.0, 0.012, 0.012), ICE, 0.002); text(t, (3.1, 0, z + 0.07), 0.13, ICE, rot=(math.pi / 2, 0, -math.pi / 2 + math.pi / 2), align='LEFT')

area((-4, -6, 9), (0, 0, 3.5), 8, 1700, '#d6e6ff')
area((6, -3, 4), (0, 0, 3), 4, 900, '#ffd9b8')
area((0, 6, 8), (0, 0, 3), 5, 1100, '#8fb6ff')
spot((0, -2, 12), (0, 0, 3), 2600, 0.5, 0.7, '#fff3e4')

cams = {
    'hero':   dict(loc=(3.5, -14, 4.6), tgt=(0, 0, 3.3), lens=36, dof=(0, 0, 3.4), fs=5.0),
    'detail': dict(loc=(2.6, -3.2, 3.9), tgt=(0, 0, 3.2), lens=55, dof=(0, 0, 3.2), fs=2.4),
    'wide':   dict(loc=(13, -15, 4.0), tgt=(0, 0, 3.4), lens=30, dof=(0, 0, 3.4), fs=8.0),
}[shot]
camera(cams['loc'], cams['tgt'], cams['lens'], cams['dof'], cams['fs'])
out = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(out, exist_ok=True)
hero = shot == 'hero'
render(os.path.join(out, f'C_{shot}.png'), 1920 if hero else 1280, 1080 if hero else 720, 128 if hero else 64)
