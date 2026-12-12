"""Thozha 'Listening Field' blade — one precisely modelled ceramic fin, instanced thousands of times in-browser.
blender -b --python blender/build_blade.py -- <out_dir> [--render]
Unit blade: height 1.0, base width 0.060, tip chisel; chamfered rhombic section; 7 height segments so it can bend on the GPU."""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector
args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
out = args[0] if args else "."; DO_RENDER = "--render" in args
os.makedirs(out, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def lin(h): h = h.lstrip("#"); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]; return tuple(((x/12.92) if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c)
def mat(name, col, rough, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    for k, v in kw.items():
        if k in b.inputs: b.inputs[k].default_value = v
    return m
CER = mat("Ceramic", lin("E8EBF0"), 0.22, 0.0, **{"Coat Weight": 0.8, "Coat Roughness": 0.06})
SEG = 6
def width(h): return 0.030*(1-0.80*h**1.25)            # half-width tapers to a fine blade
def thick(h): return 0.0085*(1-0.55*h)                  # half-thickness
bm = bmesh.new(); rings = []
for j in range(SEG+1):
    h = j/SEG; w, t = width(h), thick(h)
    # chamfered rhombus section (8 verts): gives crisp edge highlights
    pts = [(-w, 0), (-w*0.55, t), (w*0.55, t), (w, 0), (w*0.55, -t), (-w*0.55, -t)]
    rings.append([bm.verts.new((x, y, h)) for x, y in pts])
n = len(rings[0])
for j in range(SEG):
    for i in range(n): bm.faces.new([rings[j][i], rings[j][(i+1) % n], rings[j+1][(i+1) % n], rings[j+1][i]])
bm.faces.new(list(reversed(rings[0])))
tipc = bm.verts.new((0, 0, 1.012))
for i in range(n): bm.faces.new([rings[SEG][i], tipc, rings[SEG][(i+1) % n]]) if False else None
bm.faces.new(rings[SEG])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
uvl = bm.loops.layers.uv.new()
for f in bm.faces:
    for l in f.loops: l[uvl].uv = (l.vert.co.x*8+.5, l.vert.co.z)
me = bpy.data.meshes.new("Blade"); bm.to_mesh(me); bm.free(); me.materials.append(CER)
ob = bpy.data.objects.new("Blade", me); sc.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
b = ob.modifiers.new("bv", 'BEVEL'); b.width = 0.0014; b.segments = 1; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(25); bpy.ops.object.modifier_apply(modifier="bv")
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50)); ob.select_set(False)
print("BLADE_TRIS", sum(len(p.vertices)-2 for p in me.polygons))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(out, "blade.glb"), export_format='GLB', export_apply=True, export_yup=True, use_selection=True)
if DO_RENDER:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for dt in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = dt; prefs.get_devices(); g = [d for d in prefs.devices if d.type == dt]
            if g:
                for d in prefs.devices: d.use = d.type == dt
                print("GPU_DEVICES", dt, [d.name for d in g]); break
        except Exception as e: print("dev err", e)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900; sc.view_settings.view_transform = 'AgX'
    random.seed(7); N = 0
    bpy.data.objects.remove(ob, do_unlink=True)
    base = ob  # removed; rebuild linked-dup source
    src = bpy.data.objects.new("B", me); sc.collection.objects.link(src)
    cx, cy = 0.0, 0.0  # "pointer" focus: blades near it lean toward it and part
    for gx in range(-60, 61):
        for gy in range(-40, 36):
            x = gx*0.105 + random.uniform(-.04, .04); y = gy*0.105 + random.uniform(-.04, .04)
            d = math.hypot(x-cx, y-cy)
            if d < 0.22: continue
            o = bpy.data.objects.new("b", me); sc.collection.objects.link(o)
            h = 0.55 + 0.35*random.random() + 0.25*math.exp(-d*0.5)
            o.scale = (1, 1, h); o.location = (x, y, 0)
            lean = 0.55*math.exp(-(d/1.6)**2)
            az = math.atan2(cy-y, cx-x)
            o.rotation_euler = (math.sin(az)*lean*-1, math.cos(az)*lean, az + math.pi/2 + random.uniform(-.2, .2))
            N += 1
    print("BLADES", N)
    def A(nm, loc, sz, e, col, tgt=(0, 0, 0.2)):
        l = bpy.data.lights.new(nm, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sz; l.energy = e; l.color = col
        o = bpy.data.objects.new(nm, l); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    A("key", (-2.5, -4.5, 3.4), (2.5, 1.0), 900, (0.85, 0.9, 1.0)); A("rim", (3.6, 3.2, 1.2), (0.2, 5), 1300, (0.7, 0.8, 1.0)); A("rim2", (-4, 3, 1.4), (0.2, 5), 700, (1, 1, 1))
    w = bpy.data.worlds.new("W"); w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (*lin("06080C"), 1); bg.inputs[1].default_value = 0.03; sc.world = w
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=40); fm = bpy.data.meshes.new("F"); bm.to_mesh(fm); fm.materials.append(mat("Floor", lin("07090D"), 0.12, 0.0, **{"Coat Weight": 1.0, "Coat Roughness": 0.04}))
    sc.collection.objects.link(bpy.data.objects.new("Floor", fm))
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")); sc.collection.objects.link(cam); cam.data.lens = 28; cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 6.4; cam.data.dof.aperture_fstop = 6.3
    cam.location = (1.2, -6.2, 0.75); cam.rotation_euler = (Vector((0, 0.5, 0.42))-cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam
    sc.render.filepath = os.path.join(out, "ref_field_01.png"); bpy.ops.render.render(write_still=True)
print("DONE")
