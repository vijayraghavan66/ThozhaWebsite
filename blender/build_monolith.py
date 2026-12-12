"""Thozha 'Companion' monolith v2 — procedural Blender build.
blender -b --python blender/build_monolith.py -- <out_dir> [--render]
Metres. Three twisted-lobed 120deg sectors form one tapered column on a titanium plinth."""
import bpy, bmesh, math, sys, os
from mathutils import Vector
args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
out = args[0] if args else "."; DO_RENDER = "--render" in args
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
TAU = math.tau
H = 1.0; Z0 = 0.04; R0 = 0.155; TAPER = 0.24; LOBE = 0.075; TWIST = math.radians(52)
CORE_R = 0.020; GAP = 0.0004; TILT = 0.05
NU, NV = 60, 240
def Rr(th, h):
    base = R0*(1-TAPER*h**1.4)
    return base*(1+LOBE*math.cos(3*(th - TWIST*h)))*(1 - (0.09*((h-0.97)/0.03)**2 if h > 0.97 else 0))
def band(h, th):  # milled sensor band on sector 0 (centre 60deg, h .70)
    def ss(a, b, x): t = min(1, max(0, (x-a)/(b-a))); return t*t*(3-2*t)
    hv = ss(0.0, 0.004, 0.036-abs(h-0.70)); av = ss(0, 0.05, math.radians(34)-abs(th-math.radians(60)))
    return hv*av
def Zof(th, h): return Z0 + h*(H + TILT*math.cos(th - math.radians(250)))
def surf(th, h, extra=0.0):
    r = Rr(th, h) - 0.0035*band(h, th) + extra
    return Vector((r*math.cos(th), r*math.sin(th), Zof(th, h)))

def mat(name, col, rough, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    for k, v in kw.items():
        if k in b.inputs: b.inputs[k].default_value = v
    return m
def lin(h): h = h.lstrip("#"); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]; return tuple(((x/12.92) if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c)
M = {
 "Ceramic": mat("Ceramic", lin("E9ECF1"), 0.28, 0.0, **{"Coat Weight": 0.7, "Coat Roughness": 0.08, "Sheen Weight": 0.2}),
 "Inner": mat("Inner", lin("14181F"), 0.5, 0.2),
 "Satin": mat("Satin", lin("AEB6C2"), 0.22, 0.0, **{"Coat Weight": 0.5, "Coat Roughness": 0.1}),
 "Graphite": mat("Graphite", lin("1A1F27"), 0.24, 0.0, **{"Coat Weight": 0.8, "Coat Roughness": 0.06}),
 "Titanium": mat("Titanium", lin("7C838D"), 0.34, 1.0),
 "Obsidian": mat("Obsidian", lin("07090D"), 0.12, 0.0, **{"Coat Weight": 1.0}),
 "Eye": mat("Eye", lin("E6EEFF"), 0.3, 0.0, **{"Emission Color": (*lin("E6EEFF"), 1), "Emission Strength": 6.0}),
 "Core": mat("Core", lin("DCE6FF"), 0.3, 0.0, **{"Emission Color": (*lin("DCE6FF"), 1), "Emission Strength": 3.0}),
 "Signal": mat("Signal", lin("E5374F"), 0.3, 0.0, **{"Emission Color": (*lin("E5374F"), 1), "Emission Strength": 4.0}),
 "LidarGlass": mat("LidarGlass", lin("05070A"), 0.05, 0.0, **{"Coat Weight": 1.0}),
 "Hole": mat("Hole", lin("040507"), 0.9, 0.0),
}
def bm_to_obj(bm, name, mats, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(name, me); o.location = loc; sc.collection.objects.link(o); return o
def smooth(o, ang=35):
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang))
    except Exception: bpy.ops.object.shade_smooth()
    o.select_set(False)
def bevel(o, w, seg=3, ang=35):
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    b = o.modifiers.new("bv", 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(ang)
    bpy.ops.object.modifier_apply(modifier="bv"); o.select_set(False)

def build_sector(k):
    t0 = k*TAU/3 + GAP/R0; t1 = (k+1)*TAU/3 - GAP/R0
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new()
    def V(p): return bm.verts.new(p)
    grid = [[V(surf(t0 + (t1-t0)*i/NU, j/NV)) for j in range(NV+1)] for i in range(NU+1)]
    def face(vs, mi):
        try: f = bm.faces.new(vs); f.material_index = mi; return f
        except ValueError: return None
    for i in range(NU):
        for j in range(NV):
            f = face([grid[i][j], grid[i+1][j], grid[i+1][j+1], grid[i][j+1]], 0)
    # inner arc (concave hollow for the light-blade core) – same z law
    inner = [[V(Vector((CORE_R*math.cos(t0+(t1-t0)*i/NU), CORE_R*math.sin(t0+(t1-t0)*i/NU), Zof(t0+(t1-t0)*i/NU, j/NV)))) for j in range(NV+1)] for i in range(NU+1)]
    for i in range(NU):
        for j in range(NV):
            face([inner[i][j+1], inner[i+1][j+1], inner[i+1][j], inner[i][j]], 1)
    # walls at t0 and t1
    for th, ii, flip in ((t0, 0, False), (t1, NU, True)):
        for j in range(NV):
            a, b, c, d = inner[ii][j], grid[ii][j], grid[ii][j+1], inner[ii][j+1]
            face([a, d, c, b] if flip else [a, b, c, d], 1)
    # top and bottom caps (ring strips between inner arc and outer)
    for j, flip, mi in ((NV, False, 0), (0, True, 1)):
        for i in range(NU):
            a, b, c, d = inner[i][j], inner[i+1][j], grid[i+1][j], grid[i][j]
            face([a, b, c, d] if not flip else [d, c, b, a], mi)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        for l in f.loops: l[uvl].uv = ((l.vert.co.x/0.4)+.5, (l.vert.co.z/1.1))
    o = bm_to_obj(bm, f"Sector{k}", [[M["Ceramic"], M["Satin"], M["Graphite"]][k], M["Inner"]]); bevel(o, 0.0014, 3, 40); smooth(o, 40); return o
secs = [build_sector(k) for k in range(3)]

# ---- sensor band details on sector 0: eye slit + lidar pair
def on_band(th_off, h, w, hgt, mat_, name, lift=0.0004):
    th = math.radians(60) + th_off; c = surf(th, h, lift)
    n = Vector((math.cos(th), math.sin(th), 0)); tvec = Vector((-math.sin(th), math.cos(th), 0))
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(0.0012, w, hgt), verts=bm.verts)
    for v in bm.verts: v.co = c + n*v.co.x + tvec*v.co.y + Vector((0, 0, v.co.z))
    o = bm_to_obj(bm, name, [mat_]); bevel(o, 0.0004, 2, 50); return o
eye = on_band(0, 0.70, 0.105, 0.0052, M["Eye"], "Eye")
bms = []
for s, nm in ((-1, "LidarA"), (1, "LidarB")):
    th = math.radians(60) + s*math.radians(21); c = surf(th, 0.70, 0.0003); n = Vector((math.cos(th), math.sin(th), 0))
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=0.0072, radius2=0.0072, depth=0.0016)
    rot = n.to_track_quat('Z', 'Y').to_matrix().to_4x4(); bmesh.ops.transform(bm, matrix=rot, verts=bm.verts); bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    o = bm_to_obj(bm, nm, [M["LidarGlass"]]); bevel(o, 0.0003, 2, 40); smooth(o)
# ---- perforation grille on sector 1 (centre 180deg): hole inserts denser toward centre
bm = bmesh.new(); uvl = bm.loops.layers.uv.new(); cnt = 0
def hole(th, h, r):
    p = surf(th, h, 0.00015); n = Vector((math.cos(th), math.sin(th), 0))
    verts = []
    for s in range(14):
        a = TAU*s/14; v = Vector((r*math.cos(a), r*math.sin(a), 0)); v = n.to_track_quat('Z', 'Y').to_matrix()@v + p; verts.append(bm.verts.new(v))
    ctr = bm.verts.new(p - n*0.0006); 
    for s in range(14):
        bm.faces.new([verts[s], verts[(s+1) % 14], ctr])
rows = 26
for jr in range(rows):
    h = 0.16 + 0.40*jr/(rows-1)
    for ic in range(-40, 41):
        th = math.radians(60) + ic*math.radians(1.2) + (math.radians(0.6) if jr % 2 else 0)
        dx = (th-math.radians(60))/math.radians(27); dy = (h-0.36)/0.20; d = math.hypot(dx, dy)
        if d < 1.0:
            hole(th, h, 0.0024*(1-0.62*d**1.6)); cnt += 1
o = bm_to_obj(bm, "Perf", [M["Hole"]]); smooth(o, 80)
print("PERF_HOLES", cnt)

# ---- light-blade core (thin, inside hollow)
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(0.0035, 0.016, H-0.03), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, Z0+H/2), verts=bm.verts)
core = bm_to_obj(bm, "Core", [M["Core"]]); bevel(core, 0.0008, 2, 40)

# ---- plinth: brushed titanium, 40mm, chamfers, inset groove, signal dot
bm = bmesh.new(); prof = [(0, 0), (0.27, 0), (0.27, 0.034), (0.262, 0.040), (0.215, 0.040), (0.212, 0.0378), (0.2, 0.0378), (0.197, 0.040), (0, 0.040)]
vs = [bm.verts.new((r, 0, z)) for r, z in prof]
for i in range(len(vs)): bm.edges.new((vs[i], vs[(i+1) % len(vs)]))
bmesh.ops.spin(bm, geom=list(bm.verts)+list(bm.edges), angle=TAU, steps=192, axis=(0, 0, 1), cent=(0, 0, 0), use_merge=True)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
pl = bm_to_obj(bm, "Plinth", [M["Titanium"]]); bevel(pl, 0.0012, 3, 50); smooth(pl, 40)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.0045, radius2=0.0045, depth=0.002)
bmesh.ops.transform(bm, matrix=Vector((0, -1, 0)).to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, -0.2705, 0.017), verts=bm.verts)
dot = bm_to_obj(bm, "SignalDot", [M["Signal"]])

# ---- export
tris = sum(len(p.vertices)-2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons); print("TRIS", tris)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(out, "monolith.glb"), export_format='GLB', export_apply=True, export_yup=True, export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "monolith.blend"))

# ---- reference render on the NVIDIA GPU (Cycles/CUDA)
if DO_RENDER:
    for k, dz in enumerate((0.0, 0.075, 0.15)): bpy.data.objects[f'Sector{k}'].location.z += dz
    for nm, dz in (('Eye', 0.0), ('LidarA', 0.0), ('LidarB', 0.0), ('Perf', 0.0)): bpy.data.objects[nm].location.z += 0.0
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for dt in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = dt; prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == dt]
            if gpus:
                for d in prefs.devices: d.use = (d.type == dt)
                print("GPU_DEVICES", dt, [d.name for d in gpus]); break
        except Exception as e: print("dev err", dt, e)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 64; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [l.name for l in []] else 'None'
    # floor: obsidian, wide, slightly rough
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=2, y_segments=2, size=20)
    fl = bm_to_obj(bm, "Floor", [mat("FloorObs", lin("0A0D12"), 0.09, 0.0, **{"Coat Weight": 0.6, "Coat Roughness": 0.05})])
    w = bpy.data.worlds.new("W"); w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (*lin("05070B"), 1); bg.inputs[1].default_value = 0.04; sc.world = w
    sv = w.node_tree.nodes.new("ShaderNodeVolumeScatter"); sv.inputs["Density"].default_value = 0.0035; sv.inputs["Anisotropy"].default_value = 0.4; sv.inputs["Color"].default_value = (*lin("AEBBD6"), 1)
    w.node_tree.links.new(sv.outputs[0], w.node_tree.nodes["World Output"].inputs["Volume"])
    def area(n, loc, size, e, col, tgt=(0, 0, 0.5)):
        l = bpy.data.lights.new(n, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = e; l.color = col
        o = bpy.data.objects.new(n, l); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
    area("key", (-0.4, 3.6, 2.6), (2.2, 0.9), 520, (0.86, 0.90, 0.97))
    area("rimL", (-2.4, -1.3, 1.1), (0.14, 4.0), 900, (0.70, 0.80, 1.0))
    area("rimR", (2.9, -0.4, 1.1), (0.14, 4.0), 700, (0.95, 0.96, 0.99))
    area("top", (0, 0.2, 4.6), (0.25, 5.0), 160, (1, 1, 1))
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")); sc.collection.objects.link(cam); cam.data.lens = 38; cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 3.2; cam.data.dof.aperture_fstop = 5.6
    cam.location = (1.35, 2.35, 0.52); cam.rotation_euler = (Vector((0, 0, 0.62))-cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam
    sc.render.filepath = os.path.join(out, "ref_monolith_01.png"); bpy.ops.render.render(write_still=True)
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
    cam.location = (0.42, 0.78, 0.72); cam.data.lens = 50; cam.data.dof.focus_distance = 0.95
    cam.rotation_euler = (Vector((0.06, 0.1, 0.78))-cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out, "ref_monolith_02_eye.png"); bpy.ops.render.render(write_still=True)
print("DONE")
