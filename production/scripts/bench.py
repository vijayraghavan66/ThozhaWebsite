import bpy, time, sys
p=bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type='METAL'; p.get_devices()
print('DEVICES',[(d.name,d.type) for d in p.devices])
for d in p.devices: d.use=True
bpy.ops.wm.read_factory_settings(use_empty=True) if False else None
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=512; sc.render.resolution_x=1280; sc.render.resolution_y=800
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32)
bpy.ops.object.light_add(type='AREA',location=(2,-2,3)); bpy.context.object.data.energy=500
bpy.ops.object.camera_add(location=(0,-5,1),rotation=(1.4,0,0)); sc.camera=bpy.context.object
sc.render.filepath='/tmp/bench.png'
for dev in ('CPU','GPU'):
    sc.cycles.device=dev; t=time.time(); bpy.ops.render.render(write_still=True); print('BENCH',dev,round(time.time()-t,2),'s')
