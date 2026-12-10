"""Original hard-surface studio set. Run Blender in background with this script."""
from pathlib import Path
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
assets = root / 'public/models/cinema'
assets.mkdir(parents=True, exist_ok=True)
(root/'production/blender').mkdir(parents=True, exist_ok=True)
(root/'artifacts/cinema').mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat(name, rgb, metal=0, rough=.45):
    m=bpy.data.materials.new(name); m.diffuse_color=(*rgb,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Metallic'].default_value=metal; p.inputs['Roughness'].default_value=rough
    return m

walnut=mat('Smoked oak',(.20,.093,.046),0,.46)
champagne=mat('Bead-blasted bronze',(.32,.23,.13),.69,.31)
stone=mat('Petrol enamel',(.032,.112,.134),.12,.35)
plaster=mat('Marine plaster',(.075,.18,.20),0,.68)
ink=mat('Anodized frame',(.038,.046,.052),.57,.31)
paper=mat('Warm cellulose',(.72,.60,.42),0,.68)
cloth=mat('Woven slate',(.096,.19,.23),0,.85)

def block(name, xyz, dims, material, r=.03):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz); o=bpy.context.object; o.name=name;o.dimensions=dims
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material);bev=o.modifiers.new('Machined radii','BEVEL');bev.width=r;bev.segments=3
    o.modifiers.new('Weighted highlights','WEIGHTED_NORMAL')
    return o

block('Desk / solid oak top',(0,-.10,.94),(5.8,2.1,.13),walnut,.06)
for x in (-2.43,2.43): block('Desk / powder coated leg',(x,-.10,.45),(.16,1.55,.88),stone,.06)
block('Display / radiused aluminum enclosure',(0,.43,2.25),(4.55,.24,2.4),ink,.09)
block('Display / bronze sole',(0,.43,1.03),(1.12,.54,.06),champagne,.019)
block('Display / cantilever',(0,.49,1.33),(.36,.19,.60),ink,.06)
block('Keyboard housing',(0,-.69,1.045),(1.88,.56,.068),ink,.022)
for i in range(14):
    for j in range(3): block('Ceramic key',((i-6.5)*.12,-.85+j*.15,1.092),(.101,.109,.036),cloth if (i+j)%5 else paper,.012)
for i in range(5):
    block('Reference folio',(-2.15,.08,.99+i*.064),(.65,1.07,.068),[cloth,paper,stone][i%3],.017).rotation_euler.z=.08*i
block('Wall / mineral plaster',(0,5,3.0),(18,.24,6.2),plaster,.03)
for i in range(23): block('Wall / oak acoustic fin',((i-11)*.42,4.74,3.06),(.21,.28,6.12),walnut,.017)
block('Ceiling / light baffle',(0,2.7,5.8),(16,5.7,.16),stone,.10)
block('Side wall / blue enamel',(7.9,.50,3.),(.20,8.5,6.2),stone,.07)
block('Floor',(0,0,-.1),(24,23,.19),plaster)

bpy.ops.export_scene.gltf(filepath=str(assets/'studio.glb'),export_format='GLB',export_apply=True)

def aim(o,p): o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,xyz,watts,color,size,p):
    light=bpy.data.lights.new(name,'AREA');light.energy=watts;light.color=color;light.shape='DISK';light.size=size
    o=bpy.data.objects.new(name,light);scene.collection.objects.link(o);o.location=xyz;aim(o,p)
area('Warm key',(-4,-4,7),1650,(1,.73,.45),5,(0,0,1))
area('Broad blue skylight',(4,1,6),2100,(.5,.72,1),4,(0,1,1))
scene.world=bpy.data.worlds.new('Blue hour');scene.world.use_nodes=True;scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.11,.17,.29,1)
bpy.ops.object.camera_add(location=(4.6,-9.7,3.7));cam=bpy.context.object;aim(cam,(0,.2,1.85));cam.data.lens=41;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=1200;scene.render.resolution_y=760;scene.render.resolution_percentage=100
scene.render.filepath=str(root/'artifacts/cinema/workspace-cycles.jpg');scene.render.image_settings.file_format='JPEG'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'production/blender/cinema-workspace.blend'))
bpy.ops.render.render(write_still=True)
