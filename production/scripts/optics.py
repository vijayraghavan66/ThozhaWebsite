"""The Listening Chamber. Blender -b -t 8 -P production/scripts/optics.py -- [--render]."""
import bpy, math, json, os, sys
from mathutils import Vector
from bpy_extras.anim_utils import action_get_channelbag_for_slot
from pathlib import Path
R=Path(__file__).resolve().parents[2]; out=R/'public/models/optics'; out.mkdir(parents=True,exist_ok=True)
evidence=R/'artifacts/optics'; evidence.mkdir(parents=True,exist_ok=True)
(R/'production/blender').mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene

def mat(name,c,rough=.5,metal=0,tr=0):
 m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); m.use_nodes=True
 n=m.node_tree.nodes['Principled BSDF']; n.inputs['Base Color'].default_value=(*c,1); n.inputs['Roughness'].default_value=rough; n.inputs['Metallic'].default_value=metal; n.inputs['Transmission Weight'].default_value=tr; n.inputs['IOR'].default_value=1.47
 return m
stone=mat('Limestone',(.52,.36,.215),.76); plaster=mat('Sandstone',(.32,.177,.085),.72); basalt=mat('Basalt',(.033,.063,.057),.72); gold=mat('Satin bronze',(.48,.244,.072),.31,.82); glass=mat('Optical glass',(.72,.95,.89),.08,0,1); steel=mat('Core',(.11,.33,.28),.24,.85); pool=mat('Reference water',(.021,.094,.080),.12,.65)
scene_objects=[]
def register(o,name,m):
 o.name=name; o.data.materials.append(m); scene_objects.append(o); return o

def box(name,loc,dimensions,m,b=.05):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.dimensions=dimensions; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if b:
  mod=o.modifiers.new('Rounded masonry arris','BEVEL'); mod.width=b; mod.segments=3
  normal=o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL'); normal.keep_sharp=True
 return register(o,name,m)

def arch(name,y,rad,z,width,depth,m):
 vs=[]; fs=[]; N=64
 for i in range(N+1):
  t=math.pi*i/N
  for r,dy in [(rad,-depth/2),(rad+width,-depth/2),(rad+width,depth/2),(rad,depth/2)]: vs.append((r*math.cos(t),y+dy,z+r*math.sin(t)))
 for i in range(N):
  for j in range(4): fs.append((4*i+j,4*i+(j+1)%4,4*(i+1)+(j+1)%4,4*(i+1)+j))
 fs.extend([(3,2,1,0),(N*4,N*4+1,N*4+2,N*4+3)])
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs); me.update(); o=bpy.data.objects.new(name,me); s.collection.objects.link(o); register(o,name,m)
 mod=o.modifiers.new('Rounded voussoirs','BEVEL');mod.width=.045;mod.segments=3
 o.modifiers.new('Stone normals','WEIGHTED_NORMAL')

# A tidal observatory: massive barrel sections, a narrow flooded nave and stepped walkways.
box('Tidal basin bed',(0,2,-.40),(9,31,.50),basalt)
for side in (-1,1):
 for j in range(12):
  box('Flagstone', (side*3.75,-9+j*2.02,.02),(1.64,1.98,.4), stone if j%3 else plaster,.036)
 for j in range(7):
  y=-7+j*2.95
  box('Pier ashlar',(side*3.72,y,1.31),(1.04,1.02,2.65),stone)
  box('Pier plinth',(side*3.72,y,.31),(1.34,1.27,.22),basalt)
  box('Pier impost',(side*3.72,y,2.70),(1.22,1.19,.22),plaster)
  if j in (1,3,5): box('Wall screen',(side*4.38,y+1.14,1.23),(.38,1.72,2.5),plaster)
for j in range(7):
 y=-7+j*2.95
 arch('Barrel rib',y,3.30,2.71,.82,.74,stone)
 arch('Bronze reveal',y-.394,3.34,2.71,.041,.035,gold)
for j in range(6):
 y=-5.5+j*2.95
 arch('Barrel infill',y,3.94,2.71,.25,2.08,plaster)
for j in range(4): box('Horizon steps',(0,9.4+j*.64,-.06+j*.135),(5.8,.65,.32),stone,.035)
# Low plinths anchor both pieces to the architecture.
for y,r in [(0,1.28),(6.25,1.38)]:
 for radius,level,depth,m in [(r+.19,.09,.27,basalt),(r,.27,.17,stone),(r*.88,.37,.095,gold)]:
  bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=radius,depth=depth,location=(0,y,level)); o=register(bpy.context.object,'Turned foundation',m); mod=o.modifiers.new('Machined lip','BEVEL');mod.width=.035;mod.segments=4; o.modifiers.new('Corner normals','WEIGHTED_NORMAL')

# Closed, asymmetric optical shell. Three interwoven sweeps, each with its own phase.
def sweep(name,y,z,phase,r,tube,m,lobes=3):
 vs=[]; fs=[]; N=192; M=28
 for i in range(N):
  t=2*math.pi*i/N; wave=math.sin(lobes*t+phase); radial=r+wave*.23; yaw=.33*math.sin(t+phase)
  cx=math.cos(t)*radial; cz=math.sin(t)*radial; cy=.49*math.cos(lobes*t+phase)+.15*math.cos(t+phase)
  for j in range(M):
   a=2*math.pi*j/M+yaw; w=tube*(.77+.23*math.cos(2*t-phase)); k=math.cos(a)*w
   vs.append((cx+k*math.cos(t),y+cy+math.sin(a)*w*.87,z+cz+k*math.sin(t)))
 for i in range(N):
  for j in range(M): fs.append((i*M+j,i*M+(j+1)%M,((i+1)%N)*M+(j+1)%M,((i+1)%N)*M+j))
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update()
 # The face convention above is checked against the radial surface direction.
 import bmesh
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
 for p in me.polygons:p.use_smooth=True
 o=bpy.data.objects.new(name,me);s.collection.objects.link(o);register(o,name,m);return o
opt=sweep('Lens',0,1.94,.1,1.27,.37,glass)
# A baked equal-topology shape: the aperture breathes open, the section twists.
opt.shape_key_add(name='Basis'); k=opt.shape_key_add(name='Aperture')
for v,p in zip(k.data,opt.data.vertices):
 x,y,z=p.co; a=math.atan2(z-1.94,x); f=1+.22+.10*math.cos(2*a); v.co=(x*f,y*.68+.16*math.cos(a*2),1.94+(z-1.94)*f)
for i in range(3): sweep(f'Voice_{i}',6.25,2.03,i*2.094,1.00+i*.11,.036+i*.008,gold if i==0 else steel,2)

# Reference-only lighting, physical water and HDR. Browser takes the same camera and geometry.
world=bpy.data.worlds.new('Belfast sky');s.world=world;world.use_nodes=True
nt=world.node_tree; env=nt.nodes.new('ShaderNodeTexEnvironment');env.image=bpy.data.images.load(str(R/'public/models/hero/belfast_sunset_1k.hdr'));nt.links.new(env.outputs['Color'],nt.nodes['Background'].inputs['Color']);nt.nodes['Background'].inputs['Strength'].default_value=.47

def area(name,p,t,energy,col,size):
 d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.color=col;d.shape='DISK';d.size=size;o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
area('Champagne from west',(3.85,-4,4.9),(0,1,0),1800,(1,.68,.37),3.4)
area('Sky through nave',(-3.6,2,4.8),(0,0,1.5),1000,(.37,.72,.95),4.5)
area('End of nave',(0,11,4.1),(0,5,1.8),2000,(1,.76,.44),4.0)
# Author position, aim and focal tracks; save samples in Y-up receiver frame.
keys=[(0,(-2.18,-8.9,1.62),(.45,.5,1.85),29),(48,(-1.70,-7.75,1.68),(.17,.12,1.9),32),(96,(-.99,-6.1,1.8),(.05,.15,1.94),36), (138,(-.57,-4.2,1.81),(0,.6,1.97),37),(190,(-.21,-2.0,1.94),(0,3.7,1.99),35),(234,(.02,-.60,2.00),(0,6.25,2.02),31),(273,(.10,.65,2.02),(-.25,6.25,2.05),31),(320,(.09,1.38,2.03),(-.70,6.20,2.07),30),(372,(.19,2.03,2.12),(-.85,6.25,2.18),27)]
cd=bpy.data.cameras.new('Production camera');cd.sensor_fit='HORIZONTAL';cam=bpy.data.objects.new('Production camera',cd);s.collection.objects.link(cam);s.camera=cam
aim=bpy.data.objects.new('Dolly aim',None);s.collection.objects.link(aim);con=cam.constraints.new('TRACK_TO');con.target=aim;con.track_axis='TRACK_NEGATIVE_Z';con.up_axis='UP_Y'
for f,p,t,fl in keys:
 cam.location=p;aim.location=t;cd.lens=fl
 cam.keyframe_insert('location',frame=f);aim.keyframe_insert('location',frame=f);cd.keyframe_insert('lens',frame=f)
for ob in (cam,aim,cd):
 ad=ob.animation_data
 for fc in action_get_channelbag_for_slot(ad.action,ad.action_slot).fcurves:
  for p in fc.keyframe_points: p.interpolation='BEZIER';p.handle_left_type=p.handle_right_type='AUTO_CLAMPED'
for f,v in [(0,0),(96,.12),(190,.53),(252,1),(372,.7)]: k.value=v;k.keyframe_insert('value',frame=f)
beats=[0,96,234,372]; s.frame_start=0;s.frame_end=372;s.render.fps=24
samples=[]
for f in range(373):
 s.frame_set(f);p=cam.matrix_world.translation;t=aim.matrix_world.translation
 samples.append([round(x,5) for x in (p.x,p.z,-p.y,t.x,t.z,-t.y,cd.lens,k.value)])
(out/'shot.json').write_text(json.dumps(dict(fps=24,beats=beats,samples=samples),separators=(',',':'))+'\n')
s.frame_set(0); bpy.ops.object.select_all(action='DESELECT')
for ob in scene_objects: ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'chamber.glb'),use_selection=True,export_animations=False,export_apply=True)
box('Reference-only plane',(0,1,.005),(6,29,.012),pool,0)
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=40;s.cycles.use_denoising=True
s.render.resolution_x=1280;s.render.resolution_y=720;s.render.resolution_percentage=100
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=str(R/'production/blender/listening-chamber.blend'))
if '--render' in sys.argv:
 for i,f in enumerate([0,96,206,372]):
  s.frame_set(f);s.render.filepath=str(evidence/f'cycles-{i}.png');bpy.ops.render.render(write_still=True)
