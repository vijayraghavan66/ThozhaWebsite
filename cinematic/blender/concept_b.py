"""Concept B - FUTURE WORKSHOP: 'The Atelier'. Original lab hall: four ceiling-hung articulated arms assemble a device on a cradle; a wall of tool drawers; floating work panes."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from common import *
shot = (args() or ['hero'])[0]
random.seed(11)
reset()
world('#0b0d12', '#020203', 0.25)

AL = mat('al', '#b9bec6', 1.0, 0.33, aniso=0.7)
DK = mat('dk', '#15181e', 0.6, 0.3, coat=0.6)
WH = mat('wh', '#d9dce1', 0.0, 0.22, coat=1.0)
RED = mat('red', '#c8321e', 0.2, 0.28, coat=1.0)
GLD = mat('gld', '#c59a4a', 1.0, 0.26)
WARM = mat('warm', '#ffd9a8', 0.0, 0.5, emit='#ffc98a', es=14)
HOLO = mat('holo', '#cfeaff', 0.0, 0.5, emit='#9fd8ff', es=5)
ORG = mat('org', '#ff7a3d', 0.0, 0.5, emit='#ff6a2a', es=12)
FLOOR = mat('floor', '#0b0c10', 0.0, 0.06, coat=1.0)
WALL = mat('wall', '#171a21', 0.4, 0.5)

# hall shell
box((0, 0, -0.05), (40, 40, 0.1), FLOOR, 0)
box((0, 14, 5), (40, 0.4, 12), WALL, 0)
box((-14, 2, 5), (0.4, 30, 12), WALL, 0); box((14, 2, 5), (0.4, 30, 12), WALL, 0)
box((0, 2, 10.5), (30, 30, 0.4), WALL, 0)
for i in range(7):  # ceiling light blades
    box((-9 + i * 3, 2, 10.2), (0.35, 22, 0.1), WARM, 0.01)
for i in range(11):  # floor inlay seams
    box((-10 + i * 2, 2, 0.002), (0.025, 26, 0.004), HOLO, 0)

# wall of tool drawers (back wall): machined cabinet grid with warm edge-lit handles
for cx in range(-5, 6):
    for cz in range(0, 4):
        w = 1.1; h = 0.78; x = cx * 1.2; z = 0.7 + cz * 0.88
        box((x, 13.55, z), (w, 0.12, h), [DK, AL][(cx + cz) % 2 if cz == 3 else 0], 0.012)
        box((x, 13.47, z + h * 0.32), (w * 0.5, 0.03, 0.025), WARM if (cx * 3 + cz) % 4 else ORG, 0.004)
# tool silhouettes standing on a workbench at left and right
for s in (-1, 1):
    box((s * 9, 9, 0.55), (3.4, 1.2, 1.1), DK, 0.02); box((s * 9, 9, 1.12), (3.5, 1.3, 0.06), AL, 0.01)
    for j in range(5):
        box((s * 9 + (j - 2) * 0.55, 9, 1.55), (0.09, 0.09, 0.8 + 0.12 * j), [AL, RED, GLD][j % 3], 0.01)

# the cradle: machined plinth with a device under assembly (open, layered, not a sphere)
cyl((0, 6, 0.12), 2.1, 0.24, DK, v=64, bv=0.03)
cyl((0, 6, 0.3), 1.7, 0.12, AL, v=64, bv=0.02)
for i in range(12):
    a = i * math.pi / 6; box((1.95 * math.cos(a), 6 + 1.95 * math.sin(a), 0.3), (0.09, 0.4, 0.07), WARM, 0.01, rot=(0, 0, a + math.pi / 2))
def device(z0):
    # a faceted hexagonal companion unit hovering in layers, shells opened for assembly
    layers = [(0.9, 0.12, DK), (0.82, 0.16, WH), (0.78, 0.07, AL), (0.7, 0.2, DK), (0.82, 0.16, WH), (0.9, 0.12, RED)]
    z = z0
    for i, (r, h, m) in enumerate(layers):
        cyl((0, 6, z), r*1.7, h*1.7, m, v=6, bv=0.04); z += (h + 0.12 + 0.07 * i)*1.7
    for i in range(6):
        a = i * math.pi / 3; cyl((1.0 * math.cos(a), 6 + 1.0 * math.sin(a), z0 + 1.6), 0.04, 2.6, HOLO, v=12, bv=0.0)  # alignment beams
    cyl((0, 6, z0 + 1.6), 0.2, 1.0, ORG, v=24, bv=0.01)  # live core
device(0.8)

# articulated arms hung from ceiling rails: base -> 3 links, joints machined, tool tip near the device
def arm(bx, by, pts, w=0.34):
    prev = Vector((bx, by, 10.0))
    cyl(tuple(prev), 0.45, 0.35, DK, v=40, bv=0.03)
    pts = [Vector(p) for p in pts]
    for i, p in enumerate(pts):
        link(prev, p, w * (1 - 0.15 * i), [WH, AL, WH][i % 3], 0.04)
        d = (p - prev); cyl(tuple(p), 0.2 * (1 - 0.1 * i), 0.38, GLD if i == 0 else DK, rot=(0, math.pi / 2, 0) if abs(d.x) < abs(d.y) else (math.pi / 2, 0, 0), v=32, bv=0.015)
        prev = p
    box(tuple(prev - Vector((0, 0, 0.18))), (0.12, 0.12, 0.34), ORG, 0.01)
arm(-4.5, 5, [(-4.8, 5.4, 7.6), (-2.6, 5.7, 5.3), (-1.6, 5.4, 3.7)])
arm(4.5, 5, [(4.8, 5.4, 7.6), (2.7, 5.5, 5.6), (1.6, 5.4, 3.5)])
arm(-3, 9, [(-3.3, 8.6, 7.3), (-1.8, 7.5, 4.6), (-1.2, 6.8, 3.3)], 0.3)
arm(3, 9, [(3.3, 8.6, 7.3), (1.9, 7.6, 4.2), (1.2, 6.8, 3.2)], 0.3)

# work panes (spatial interface): thin emissive frames carrying task rows, hanging in the hall
def pane(loc, w, h, rot, title, rows):
    box(loc, (w, 0.02, h), mat('pane', '#0d1218', 0.0, 0.2, alpha=1.0), 0.004, rot=rot)
    for t in (-1, 1):
        box((loc[0] + t * w / 2 * math.cos(rot[2]), loc[1] + t * w / 2 * math.sin(rot[2]), loc[2]), (0.02, 0.025, h), HOLO, 0.002, rot=rot)
    for t in (-1, 1):
        box((loc[0], loc[1], loc[2] + t * h / 2), (w, 0.025, 0.02), HOLO, 0.002, rot=rot)
    text(title, (loc[0] - w / 2 * math.cos(rot[2]) + 0.12, loc[1] - 0.03, loc[2] + h / 2 - 0.22), 0.13, HOLO, rot=(math.pi / 2, 0, rot[2]), align='LEFT')
    for i, r in enumerate(rows):
        z = loc[2] + h / 2 - 0.55 - i * 0.34
        text(r, (loc[0] - w / 2 * math.cos(rot[2]) + 0.12, loc[1] - 0.03, z), 0.1, WARM if i % 2 else HOLO, rot=(math.pi / 2, 0, rot[2]), align='LEFT')
        box((loc[0] + w / 2 * 0.78 * math.cos(rot[2]), loc[1], z + 0.04), (0.4 * (1 - 0.18 * i), 0.012, 0.035), ORG if i == 0 else HOLO, 0.002, rot=rot)
pane((-6.2, 3.2, 3.4), 3.0, 2.0, (0, 0, 0.35), 'WORKSHOP', ['Open CAD + viewer', 'Tile windows on right', 'Draft parts list', 'Research: bearings'])
pane((6.2, 3.0, 3.1), 2.6, 1.7, (0, 0, -0.35), 'MEMORY', ['Prefers metric', 'Workshop opens at 9', 'Owner: Tamil, English'])

# lighting
area((0, 6, 9.8), (0, 6, 1), 6, 3500, '#fff1dc')
area((-9, -2, 5), (0, 6, 2), 5, 1300, '#cfe0ff')
spot((0, -1, 8), (0, 6, 2.0), 5200, 0.35, 0.6, '#fff6ea')
spot((0, 6, 9.8), (0, 6, 1.5), 6000, 0.28, 0.5, '#ffe2bd')

cams = {
    'hero':   dict(loc=(0, -5.5, 1.7), tgt=(0, 7, 2.6), lens=28, dof=(0, 6, 2), fs=6.0),
    'detail': dict(loc=(2.4, 1.6, 2.2), tgt=(0, 6, 2.0), lens=40, dof=(0, 6, 2), fs=2.8),
    'wide':   dict(loc=(-10, -4, 7), tgt=(0, 7, 3), lens=22, dof=(0, 7, 3), fs=8.0),
}[shot]
camera(cams['loc'], cams['tgt'], cams['lens'], cams['dof'], cams['fs'])
out = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(out, exist_ok=True)
hero = shot == 'hero'
render(os.path.join(out, f'B_{shot}.png'), 1920 if hero else 1280, 1080 if hero else 720, 128 if hero else 64)
