"""Hero study: CC0 MakeHuman body → bust sculpture with surface-flow filaments, studio lighting, authored cameras.
Run:  blender -b --factory-startup -P production/scripts/hero.py -- <treatment> [samples]
Treatments: titanium | fiber | obsidian.  Writes production/renders/hero-<treatment>-<shot>.png,
production/blender/hero.blend and production/cameras/hero-cameras.json.
"""
import bpy, bmesh, sys, json, math, os
from mathutils import Vector
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
TREAT=args[0] if args else 'fiber'; SAMPLES=int(args[1]) if len(args)>1 else 96
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene

# ── Body: import, keep the skin group, crop to a bust, smooth ────────────────
bpy.ops.wm.obj_import(filepath=os.path.join(ROOT,'tools/source/makehuman-base.obj'),use_split_groups=True)
body=None
for o in list(bpy.context.scene.objects):
    if o.name.startswith('body') and body is None: body=o
    else: bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active=body; body.select_set(True)
bm=bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<0 and False],context='VERTS')
bm.to_mesh(body.data); bm.free()
# MakeHuman OBJ is Y-up in decimetres; the importer converts to Z-up. Bust crop: keep above mid-chest.
zs=[ (body.matrix_world@v.co).z for v in body.data.vertices ]; top=max(zs); low=min(zs); H=top-low
cut=top-H*0.30
bm=bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm,geom=[v for v in bm.verts if (body.matrix_world@v.co).z<cut],context='VERTS')
bm.to_mesh(body.data); bm.free()
body.data.shade_smooth()
sub=body.modifiers.new('sub','SUBSURF'); sub.levels=1; sub.render_levels=2
s=1.0/H*1.8*3.3; body.scale=(s,s,s); bpy.ops.object.transform_apply(scale=True)
bb=[body.matrix_world@Vector(c) for c in body.bound_box]; cz=min(v.z for v in bb); cx=sum(v.x for v in bb)/8; cy=sum(v.y for v in bb)/8
body.location=(-cx,-cy,-cz); bpy.ops.object.transform_apply(location=True)
bb=[Vector(c) for c in body.bound_box]; HEAD=max(v.z for v in bb)

def mat(name,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    for key,val in k.items():
        if key in b.inputs: b.inputs[key].default_value=val
    return m,b

# ── Materials ──────────────────────────────────────────────────────────────
if TREAT=='titanium':
    m,b=mat('titanium',**{'Base Color':(.62,.63,.66,1),'Metallic':1.0,'Roughness':.28,'Anisotropic':.6})
    nt=m.node_tree; n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=900; n.inputs['Detail'].default_value=2
    mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,40); tc=nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Object'],mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'],n.inputs['Vector'])
    bump=nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.08; nt.links.new(n.outputs['Fac'],bump.inputs['Height']); nt.links.new(bump.outputs['Normal'],b.inputs['Normal'])
    body.data.materials.append(m)
elif TREAT=='obsidian':
    m,b=mat('obsidian',**{'Base Color':(.012,.012,.014,1),'Roughness':.06,'Coat Weight':1.0,'Coat Roughness':.02,'IOR':1.5})
    body.data.materials.append(m)
else:  # fiber: satin graphite core + combed silver fibres growing along the surface
    m,b=mat('core',**{'Base Color':(.025,.026,.03,1),'Roughness':.42,'Metallic':.4,'Coat Weight':.5,'Coat Roughness':.15})
    body.data.materials.append(m)
    # Hair-curve fibres, combed downward along the surface tangent (Geometry Nodes curves)
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True)
    bpy.ops.object.curves_empty_hair_add(); hair=bpy.context.object
    gn=hair.modifiers.new('fibres','NODES'); tree=bpy.data.node_groups.new('fibres','GeometryNodeTree'); gn.node_group=tree
    tree.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); tree.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    N=tree.nodes; L=tree.links
    inp=N.new('NodeGroupInput'); out=N.new('NodeGroupOutput')
    info=N.new('GeometryNodeObjectInfo'); info.inputs['Object'].default_value=body; info.transform_space='RELATIVE'
    dist=N.new('GeometryNodeDistributePointsOnFaces'); dist.distribute_method='POISSON'; dist.inputs['Density Max'].default_value=9000; dist.inputs['Distance Min'].default_value=.006
    L.new(info.outputs['Geometry'],dist.inputs['Mesh'])
    # each point → a short polyline following (down × normal) tangent, lifted slightly off the surface
    line=N.new('GeometryNodeCurvePrimitiveLine'); line.mode='DIRECTION'
    line.inputs['Direction'].default_value=(0,0,-1); line.inputs['Length'].default_value=.07
    res=N.new('GeometryNodeResampleCurve'); res.inputs['Count'].default_value=6; L.new(line.outputs['Curve'],res.inputs['Curve'])
    rot=N.new('FunctionNodeAlignRotationToVector'); rot.axis='Z'; L.new(dist.outputs['Normal'],rot.inputs['Vector'])
    inst=N.new('GeometryNodeInstanceOnPoints'); L.new(dist.outputs['Points'],inst.inputs['Points']); L.new(res.outputs['Curve'],inst.inputs['Instance'])
    rnd=N.new('FunctionNodeRandomValue'); rnd.data_type='FLOAT_VECTOR'; rnd.inputs['Min'].default_value=(.6,.6,.4); rnd.inputs['Max'].default_value=(1.2,1.2,1.4)
    L.new(rnd.outputs['Value'],inst.inputs['Scale'])
    real=N.new('GeometryNodeRealizeInstances'); L.new(inst.outputs['Instances'],real.inputs['Geometry'])
    # push fibre tips outward along the body normal → combed, lifted strands that read as surface flow
    sp=N.new('GeometryNodeSplineParameter'); prox=N.new('GeometryNodeProximity'); L.new(info.outputs['Geometry'],prox.inputs['Target'])
    pos=N.new('GeometryNodeInputPosition'); sub_=N.new('ShaderNodeVectorMath'); sub_.operation='SUBTRACT'
    L.new(pos.outputs['Position'],sub_.inputs[0]); L.new(prox.outputs['Position'],sub_.inputs[1])
    nrm=N.new('ShaderNodeVectorMath'); nrm.operation='NORMALIZE'; L.new(sub_.outputs['Vector'],nrm.inputs[0])
    sc_=N.new('ShaderNodeVectorMath'); sc_.operation='SCALE'; L.new(nrm.outputs['Vector'],sc_.inputs[0])
    mul=N.new('ShaderNodeMath'); mul.operation='MULTIPLY'; mul.inputs[1].default_value=.012; L.new(sp.outputs['Factor'],mul.inputs[0]); L.new(mul.outputs['Value'],sc_.inputs['Scale'])
    setp=N.new('GeometryNodeSetPosition'); L.new(real.outputs['Geometry'],setp.inputs['Geometry']); L.new(sc_.outputs['Vector'],setp.inputs['Offset'])
    rad=N.new('GeometryNodeSetCurveRadius'); rad.inputs['Radius'].default_value=.00055; L.new(setp.outputs['Geometry'],rad.inputs['Curve'])
    fm,fb=mat('fibre',**{'Base Color':(.86,.87,.9,1),'Metallic':1.0,'Roughness':.18,'Anisotropic':.8})
    setm=N.new('GeometryNodeSetMaterial'); setm.inputs['Material'].default_value=fm; L.new(rad.outputs['Curve'],setm.inputs['Geometry'])
    join=N.new('GeometryNodeJoinGeometry'); L.new(setm.outputs['Geometry'],join.inputs['Geometry'])
    L.new(join.outputs['Geometry'],out.inputs['Geometry'])
    hair.data.materials.append(fm)

# ── Stage: infinite graphite cyclorama, softboxes, rim, negative fill ──────────
bpy.ops.mesh.primitive_plane_add(size=40,location=(0,0,0)); floor=bpy.context.object
fl,_=mat('floor',**{'Base Color':(.018,.018,.02,1),'Roughness':.32,'Metallic':0}); floor.data.materials.append(fl)
w=sc.world or bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs['Color'].default_value=(.002,.002,.0025,1)
def area(name,loc,size,energy,color=(1,1,1),aim=(0,0,1.0),shape='RECTANGLE',sy=None):
    bpy.ops.object.light_add(type='AREA',location=loc); l=bpy.context.object; l.name=name
    l.data.shape=shape; l.data.size=size; l.data.size_y=sy or size; l.data.energy=energy; l.data.color=color
    d=Vector(aim)-Vector(loc); l.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); return l
Z=HEAD
area('key',(-1.6,-1.9,Z+.9),1.6,260,(1,.985,.97),(0,0,Z-.25),sy=.5)          # large soft strip, high camera-left
area('rim_r',(1.45,1.1,Z+.2),.25,180,(.9,.93,1),(0,0,Z-.2),sy=1.8)           # hard rim, back right — the silhouette line
area('rim_l',(-1.3,1.4,Z-.4),.2,70,(.95,.95,1),(0,0,Z-.5),sy=1.4)
area('card',(1.6,-1.4,Z-.6),1.0,14,(1,1,1),(0,0,Z-.4))                       # reflection card, low fill
bpy.ops.mesh.primitive_plane_add(size=2,location=(-2.1,-.4,Z-.4),rotation=(0,math.radians(90),0)) # negative fill flag
neg=bpy.context.object; nm,_=mat('flag',**{'Base Color':(0,0,0,1),'Roughness':1}); neg.data.materials.append(nm); neg.visible_camera=False

# ── Cameras (focal lengths authored, exported for the browser) ─────────────────
cams={}
def cam(name,loc,aim,lens,fstop=None,focus=None):
    bpy.ops.object.camera_add(location=loc); c=bpy.context.object; c.name=name; c.data.lens=lens; c.data.sensor_width=36
    d=Vector(aim)-Vector(loc); c.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
    if fstop: c.data.dof.use_dof=True; c.data.dof.aperture_fstop=fstop; c.data.dof.focus_distance=focus or d.length
    cams[name]={'lens':lens,'position':list(loc),'target':list(aim),'fstop':fstop}
    return c
cam('presence_35',(0.0,-4.2,Z-.55),(0,0,Z-.45),35)
cam('portrait_85',(-.55,-2.25,Z-.12),(0,0,Z-.14),85,2.0)
cam('profile_50',(1.9,-.55,Z-.1),(0,0,Z-.18),50,2.8)
cam('shoulder_macro_100',(.55,-.8,Z-.45),(.24,0,Z-.56),100,1.8)

# ── Render ────────────────────────────────────────────────────────────────
r=sc.render; r.engine='CYCLES'; r.resolution_x=1600; r.resolution_y=1000
p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
for d in p.devices: d.use=True
sc.cycles.device='GPU'; sc.cycles.samples=SAMPLES; sc.cycles.use_denoising=True
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.2
os.makedirs(os.path.join(ROOT,'production/renders'),exist_ok=True)
for name in cams:
    sc.camera=bpy.data.objects[name]; r.filepath=os.path.join(ROOT,f'production/renders/hero-{TREAT}-{name}.png'); bpy.ops.render.render(write_still=True); print('RENDERED',r.filepath)
json.dump({'unit':'metre','head':HEAD,'cameras':cams},open(os.path.join(ROOT,'production/cameras/hero-cameras.json'),'w'),indent=1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,f'production/blender/hero-{TREAT}.blend'))
