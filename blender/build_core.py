"""Thozha 'Threshold' instrument — procedural Blender build. Run:
blender -b --python blender/build_core.py -- <out_dir>
Units: metres. Core parts are centred on their own origin, placed at CORE_Z."""
import bpy, bmesh, math, sys, os
from mathutils import Vector
out = sys.argv[sys.argv.index("--")+1] if "--" in sys.argv else "."
os.makedirs(out, exist_ok=True)
CORE_Z = 0.15
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, col, rough, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    for k, v in kw.items():
        if k in b.inputs: b.inputs[k].default_value = v
    return m
def hx(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(((x/12.92) if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c)
M = {
 "Titanium": mat("Titanium", hx("8E8A84"), .38, 1),
 "Ceramic": mat("Ceramic", hx("E9E1D3"), .22, 0, **{"Coat Weight": .6}),
 "Brass": mat("Brass", hx("C8973F"), .30, 1),
 "Silicone": mat("Silicone", hx("2A2420"), .70, 0),
 "Glass": mat("Glass", hx("FFFFFF"), .04, 0, **{"Transmission Weight": 1.0, "IOR": 1.5}),
 "Iris": mat("Iris", hx("E3A33B"), .4, 0, **{"Emission Color": (*hx("E3A33B"), 1), "Emission Strength": 3.0}),
 "Slate": mat("Slate", hx("2B2723"), .85, 0),
 "Enamel": mat("Enamel", hx("C2412D"), .30, 0, **{"Coat Weight": 1.0}),
}
def finish(o, m, bevel=None, smooth=True):
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    if bevel:
        bv = o.modifiers.new("Bevel", 'BEVEL'); bv.width = bevel[0]; bv.segments = bevel[1]; bv.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier="Bevel")
    if smooth:
        try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
        except Exception: bpy.ops.object.shade_smooth()
    o.data.materials.clear(); o.data.materials.append(m)
    o.select_set(False)
    return o
def newobj(name, me, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.location = loc; return o
def box(name, sx, sy, sz, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bm.to_mesh(me); bm.free(); return newobj(name, me, loc)
def cyl(name, r, h, seg=32, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=h)
    bm.to_mesh(me); bm.free(); o = newobj(name, me, loc); o.rotation_euler = rot; return o
def lathe(name, pts, steps=160, loc=(0, 0, 0)):
    """pts = [(r,z)] closed profile spun about Z."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in pts]
    for i in range(len(vs)): bm.edges.new((vs[i], vs[(i+1) % len(vs)]))
    bmesh.ops.spin(bm, geom=list(bm.verts)+list(bm.edges), angle=math.tau, steps=steps, axis=(0, 0, 1), cent=(0, 0, 0), use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free(); return newobj(name, me, loc)
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; o.select_set(False); return o
def boolean_cut(target, cutter):
    bpy.context.view_layer.objects.active = target
    b = target.modifiers.new("cut", 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = cutter; b.solver = 'EXACT'
    bpy.ops.object.modifier_apply(modifier="cut"); bpy.data.objects.remove(cutter, do_unlink=True)

# ---------- Plinth: 360x360x30 mm, 13x13 sockets (24 mm pitch, 1.5 mm deep) + groove
pl = box("Plinth", .36, .36, .03)
cutters = []
for i in range(13):
    for j in range(13):
        c = cyl("c", .0042, .003, 20, ((i-6)*.024, (j-6)*.024, .015))
        cutters.append(c)
cut = join(cutters, "Sockets")
bpy.context.view_layer.objects.active = pl
finish(pl, M["Slate"], (.003, 4))
boolean_cut(pl, cut)
pl.data.materials.clear(); pl.data.materials.append(M["Slate"])
gr = box("g", .344, .344, .002, (0, 0, .0155))
inner = box("gi", .328, .328, .004, (0, 0, .0155))
boolean_cut(gr, inner); boolean_cut(pl, gr)
try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
except Exception: pass

# ---------- Stud (instanced x169 in three.js), domed brass, sits in socket
st = lathe("Stud", [(0, 0), (.0040, 0), (.0040, .0078), (.0034, .0090), (.0018, .0096), (0, .0098)], 24, (0, 0, .0135))
finish(st, M["Brass"])

# ---------- Yoke: two square posts + base feet
posts = []
for sx in (-1, 1):
    p = box("post", .008, .008, CORE_Z+.015-.015, (sx*.112, 0, (CORE_Z+.015+.015)/2))
    foot = box("foot", .022, .022, .004, (sx*.112, 0, .017))
    posts += [p, foot]
    cap = cyl("cap", .006, .003, 24, (sx*.112, 0, CORE_Z+.0165)); posts.append(cap)
yk = join(posts, "Yoke"); finish(yk, M["Titanium"], (.001, 3))

# ---------- Outer ring (dial): rect 10x7 mm @ r=93 mm, 12 detent notches, 60 ticks, pip
outer = lathe("OuterRing", [(.088, -.0035), (.098, -.0035), (.098, .0035), (.088, .0035)], 192)
finish(outer, M["Titanium"], (.0008, 3))
ncut = [box("n", .0045, .0030, .0030, (math.cos(a)*.098, math.sin(a)*.098, .0035)) for a in [k*math.tau/12 for k in range(12)]]
for o, k in zip(ncut, range(12)): o.rotation_euler = (0, 0, k*math.tau/12)
boolean_cut(outer, join(ncut, "notches"))
ticks = []
for k in range(60):
    a = k*math.tau/60; L = .0034 if k % 5 == 0 else .0022
    t = box("t", L, .00035, .00025, (math.cos(a)*(.0935), math.sin(a)*(.0935), .00362)); t.rotation_euler = (0, 0, a); ticks.append(t)
tk = join(ticks, "Ticks"); finish(tk, M["Brass"], None, False)
pip = cyl("Pip", .0022, .0010, 20, (.0935, 0, .0039)); finish(pip, M["Enamel"], (.0003, 2))
outer_all = join([outer, tk, pip], "OuterRing")
outer_all.data.materials.clear()
for k in ("Titanium", "Brass", "Enamel"): outer_all.data.materials.append(M[k])
# assign materials by original object: rebuild by loop
# (faces from tk -> slot1, pip -> slot2, ring -> slot0): classify by bounding radius/height
for p_ in outer_all.data.polygons:
    c = p_.center; r = math.hypot(c.x, c.y)
    if abs(c.x-.0935) < .0030 and abs(c.y) < .0030 and c.z > .0033 and c.z < .0050: p_.material_index = 2
    elif c.z > .0035 and c.z < .0040 and .0905 < r < .0965 and p_.area < 1e-5: p_.material_index = 1
outer_all.location = (0, 0, CORE_Z)

# ---------- Middle ring: ceramic torus r=72mm, tube 2.25mm + 3 brass dots
me = bpy.data.meshes.new("MiddleRing"); bm = bmesh.new()
bmesh.ops.create_circle(bm, segments=1, radius=.0001)
bm.clear()
R, r_ = .072, .00225
seg, tub = 192, 16
for i in range(seg):
    for j in range(tub):
        a, b = i*math.tau/seg, j*math.tau/tub
        bm.verts.new(((R+r_*math.cos(b))*math.cos(a), (R+r_*math.cos(b))*math.sin(a), r_*math.sin(b)))
bm.verts.ensure_lookup_table()
for i in range(seg):
    for j in range(tub):
        a, b = i*tub+j, i*tub+(j+1) % tub
        c, d = ((i+1) % seg)*tub+(j+1) % tub, ((i+1) % seg)*tub+j
        bm.faces.new((bm.verts[a], bm.verts[b], bm.verts[c], bm.verts[d]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
mid = newobj("MiddleRing", me); finish(mid, M["Ceramic"])
dots = [cyl("d", .0016, .0010, 16, (math.cos(a)*R, math.sin(a)*R, r_+.0002)) for a in (math.radians(20), math.radians(140), math.radians(260))]
dj = join(dots, "Dots"); finish(dj, M["Brass"], (.0003, 2))
mid_all = join([mid, dj], "MiddleRing"); mid_all.data.materials.clear()
mid_all.data.materials.append(M["Ceramic"]); mid_all.data.materials.append(M["Brass"])
for p_ in mid_all.data.polygons:
    if p_.center.z > r_*.9 and p_.area < 5e-6 and abs(math.hypot(p_.center.x, p_.center.y)-R) < .003 and p_.center.z > .0021: p_.material_index = 1
mid_all.location = (0, 0, CORE_Z)

# ---------- Inner ring: 6x9 mm @ r=54 mm, knurled outer face
inner_ring = lathe("InnerRing", [(.051, -.0045), (.057, -.0045), (.057, .0045), (.051, .0045)], 192)
bm = bmesh.new(); bm.from_mesh(inner_ring.data)
for v in bm.verts:
    if v.co.xy.length > .0565:
        ang = math.atan2(v.co.y, v.co.x); k = int(round((ang % math.tau)/(math.tau/96)))
        d = .00035 if k % 2 == 0 else -.00035
        n = v.co.xy.normalized(); v.co.x += n.x*d; v.co.y += n.y*d
bm.to_mesh(inner_ring.data); bm.free()
finish(inner_ring, M["Brass"], None, False); inner_ring.location = (0, 0, CORE_Z)

# ---------- Gimbal pins
def pin(name, axis, r0, r1, rad, mt):
    L = r1-r0; mid = (r0+r1)/2
    out_ = []
    for s in (-1, 1):
        rot = (0, math.pi/2, 0) if axis == 'x' else (math.pi/2, 0, 0)
        loc = (s*mid, 0, 0) if axis == 'x' else (0, s*mid, 0)
        out_.append(cyl("p", rad, L, 20, loc, rot))
    o = join(out_, name)
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR'); o.select_set(False)
    finish(o, mt, (.0003, 2)); o.location = (0, 0, CORE_Z); return o
pin("PinsOuter", 'x', .098, .112-.003, .0030, M["Titanium"])
pin("PinsMiddle", 'y', .0743, .088, .0024, M["Titanium"])
pin("PinsInner", 'x', .057, .0698, .0020, M["Brass"])

# ---------- Membrane: dished disc with polar grid (64 rings x 96 segs) for vertex deformation
me = bpy.data.meshes.new("Membrane"); bm = bmesh.new()
RR, NR, NS = .046, 64, 96
bm.verts.new((0, 0, -.003))
for i in range(1, NR+1):
    r = RR*i/NR
    for j in range(NS):
        a = j*math.tau/NS
        bm.verts.new((r*math.cos(a), r*math.sin(a), -.003*(1-(r/RR)**2)))
bm.verts.ensure_lookup_table()
for j in range(NS): bm.faces.new((bm.verts[0], bm.verts[1+j], bm.verts[1+(j+1) % NS]))
for i in range(1, NR):
    for j in range(NS):
        a = 1+(i-1)*NS+j; b = 1+(i-1)*NS+(j+1) % NS; c = 1+i*NS+(j+1) % NS; d = 1+i*NS+j
        bm.faces.new((bm.verts[a], bm.verts[d], bm.verts[c], bm.verts[b]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
uv = bm.loops.layers.uv.new()
for f in bm.faces:
    for l in f.loops: l[uv].uv = (l.vert.co.x/(2*RR)+.5, l.vert.co.y/(2*RR)+.5)
bm.to_mesh(me); bm.free()
mem = newobj("Membrane", me, (0, 0, CORE_Z)); finish(mem, M["Silicone"])

# ---------- Lens: glass dome in brass bezel, iris disc behind
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=.013)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-6], context='VERTS')
me = bpy.data.meshes.new("LensGlass"); bm.to_mesh(me); bm.free()
lens = newobj("LensGlass", me, (0, 0, CORE_Z+.0005)); finish(lens, M["Glass"])
bez = lathe("LensBezel", [(.0128, 0), (.0152, 0), (.0152, .0046), (.0140, .0056), (.0128, .0042)], 64, (0, 0, CORE_Z-.0005))
finish(bez, M["Brass"], (.0004, 2))
iris = cyl("Iris", .0042, .0004, 32, (0, 0, CORE_Z+.0012)); finish(iris, M["Iris"], None, False)

# force plinth material (booleans leave cutter faces on slot 0 without material)
pl.data.materials.clear(); pl.data.materials.append(M["Slate"])
for p_ in pl.data.polygons: p_.material_index = 0
# ---------- Export + reference render
bpy.ops.object.select_all(action='SELECT')
n_tris = 0
for o in bpy.data.objects:
    if o.type == 'MESH': n_tris += sum(len(p.vertices)-2 for p in o.data.polygons)
print("TRIS", n_tris)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, "threshold.glb"), export_format='GLB',
                          export_apply=True, export_cameras=False, export_lights=False, export_yup=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "threshold.blend"))
# render-only: 169 studs (instanced in three.js at runtime, so not exported here)
for i in range(13):
    for j in range(13):
        o = bpy.data.objects.new("s", st.data); o.location = ((i-6)*.024, (j-6)*.024, .0135); sc.collection.objects.link(o)
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")); sc.collection.objects.link(cam)
cam.data.lens = 50; cam.location = (.47, -.55, .45)
d = Vector((0, 0, .11))-cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam
def light(n, kind, loc, e, col, size):
    l = bpy.data.lights.new(n, kind); l.energy = e; l.color = col
    if kind == 'AREA': l.size = size
    o = bpy.data.objects.new(n, l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, .1))-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light("key", 'AREA', (-.5, -.4, .6), 90, (1, .82, .6), .5)
light("rim", 'AREA', (.5, .5, .4), 50, (.7, .8, 1), .4)
light("fill", 'AREA', (0, -.2, -.05), 8, (1, .7, .35), .5)
w = bpy.data.worlds.new("W"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.03, .025, .02, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = .6; sc.world = w
for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try: sc.render.engine = eng; break
    except Exception: pass
sc.render.resolution_x, sc.render.resolution_y = 1400, 900
sc.render.filepath = os.path.join(out, "ref_01.png"); bpy.ops.render.render(write_still=True)
print("DONE")
