"""Cinematic Realism — Stage 1 art-direction studies.
Three fundamentally different colour/environment/material directions around the CC0 MakeHuman body,
normalised to real-world scale (1.75 m standing), with cameras derived from the measured head position.

Run:  blender -b --factory-startup -P production/scripts/directions.py -- <tidal|atrium|fluid> [samples] [width]
Writes production/renders/dir-<name>-<shot>.png, production/blender/dir-<name>.blend,
production/cameras/dir-<name>.json
"""
import bpy, bmesh, sys, json, math, os
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DIR = args[0] if args else 'tidal'
SAMPLES = int(args[1]) if len(args) > 1 else 64
WIDTH = int(args[2]) if len(args) > 2 else 1280
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ── Body at true scale ────────────────────────────────────────────────────────
bpy.ops.wm.obj_import(filepath=os.path.join(ROOT, 'tools/source/makehuman-base.obj'), use_split_groups=True)
body = None
for o in list(sc.objects):
    if o.name.startswith('body') and body is None: body = o
    else: bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = body; body.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
zs = [v.co.z for v in body.data.vertices]; H = max(zs) - min(zs)
s = 1.75 / H; body.scale = (s, s, s); bpy.ops.object.transform_apply(scale=True)
bb = [Vector(c) for c in body.bound_box]
body.location = (-sum(v.x for v in bb) / 8, -sum(v.y for v in bb) / 8, -min(v.z for v in bb))
bpy.ops.object.transform_apply(location=True)
body.data.shade_smooth()
sm = body.modifiers.new('sub', 'SUBSURF'); sm.levels = 1; sm.render_levels = 2
TOP = max(v.co.z for v in body.data.vertices)
EYE = TOP - 0.115            # eye line ≈ 11.5 cm below crown for a 1.75 m adult
CHEST = TOP - 0.42

def mat(name, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for key, val in k.items():
        if key in b.inputs: b.inputs[key].default_value = val
    return m, b

def emissive(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*color, 1); e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface']); return m

def area(loc, aim, size, energy, color, sy=None, shape='RECTANGLE'):
    bpy.ops.object.light_add(type='AREA', location=loc); l = bpy.context.object
    l.data.shape = shape; l.data.size = size; l.data.size_y = sy or size; l.data.energy = energy; l.data.color = color
    l.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return l

def sun(rot, energy, color, angle=1.5):
    bpy.ops.object.light_add(type='SUN', rotation=[math.radians(a) for a in rot]); l = bpy.context.object
    l.data.energy = energy; l.data.color = color; l.data.angle = math.radians(angle); return l

def box(loc, dim, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=[math.radians(a) for a in rot]); o = bpy.context.object
    o.scale = (dim[0] / 2, dim[1] / 2, dim[2] / 2); bpy.ops.object.transform_apply(scale=True)
    bv = o.modifiers.new('bevel', 'BEVEL'); bv.width = 0.012; bv.segments = 3
    o.data.materials.append(m); return o

def world(color, strength=1.0, volume=None):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (*color, 1); bg.inputs['Strength'].default_value = strength
    if volume:
        v = w.node_tree.nodes.new('ShaderNodeVolumePrincipled')
        v.inputs['Color'].default_value = (*volume[0], 1); v.inputs['Density'].default_value = volume[1]
        v.inputs['Anisotropy'].default_value = volume[2]
        w.node_tree.links.new(v.outputs[0], w.node_tree.nodes['World Output'].inputs['Volume'])

def fibres(target, density, length, radius, m, lift=0.004):
    """Surface-combed curves: tangent follows the body's vertical flow projected onto the surface."""
    bpy.ops.object.select_all(action='DESELECT'); target.select_set(True); bpy.context.view_layer.objects.active = target
    bpy.ops.object.curves_empty_hair_add(); hair = bpy.context.object
    tree = bpy.data.node_groups.new('fibres', 'GeometryNodeTree'); hair.modifiers.new('f', 'NODES').node_group = tree
    tree.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    tree.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = tree.nodes, tree.links
    out = N.new('NodeGroupOutput')
    info = N.new('GeometryNodeObjectInfo'); info.inputs['Object'].default_value = target; info.transform_space = 'RELATIVE'
    dist = N.new('GeometryNodeDistributePointsOnFaces'); dist.distribute_method = 'POISSON'
    dist.inputs['Density Max'].default_value = density; dist.inputs['Distance Min'].default_value = 0.003
    L.new(info.outputs['Geometry'], dist.inputs['Mesh'])
    # tangent = normalize(up - (up·n) n)  → strands lie ON the surface, following the body's long axis
    up = N.new('FunctionNodeInputVector'); up.vector = (0, 0, 1)
    dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
    L.new(up.outputs[0], dot.inputs[0]); L.new(dist.outputs['Normal'], dot.inputs[1])
    proj = N.new('ShaderNodeVectorMath'); proj.operation = 'SCALE'
    L.new(dist.outputs['Normal'], proj.inputs[0]); L.new(dot.outputs['Value'], proj.inputs['Scale'])
    tan = N.new('ShaderNodeVectorMath'); tan.operation = 'SUBTRACT'; L.new(up.outputs[0], tan.inputs[0]); L.new(proj.outputs[0], tan.inputs[1])
    tn = N.new('ShaderNodeVectorMath'); tn.operation = 'NORMALIZE'; L.new(tan.outputs[0], tn.inputs[0])
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'SCALE'; ln.inputs['Scale'].default_value = length
    L.new(tn.outputs[0], ln.inputs[0])
    lift_v = N.new('ShaderNodeVectorMath'); lift_v.operation = 'SCALE'; lift_v.inputs['Scale'].default_value = lift
    L.new(dist.outputs['Normal'], lift_v.inputs[0])
    pos = N.new('GeometryNodeInputPosition')
    start = N.new('ShaderNodeVectorMath'); start.operation = 'ADD'; L.new(pos.outputs[0], start.inputs[0]); L.new(lift_v.outputs[0], start.inputs[1])
    end = N.new('ShaderNodeVectorMath'); end.operation = 'ADD'; L.new(start.outputs[0], end.inputs[0]); L.new(ln.outputs[0], end.inputs[1])
    # points → 2-point curves by building each line at its own position
    line = N.new('GeometryNodeCurvePrimitiveLine')
    inst = N.new('GeometryNodeInstanceOnPoints'); L.new(dist.outputs['Points'], inst.inputs['Points']); L.new(line.outputs[0], inst.inputs['Instance'])
    store_s = N.new('GeometryNodeStoreNamedAttribute'); store_s.data_type = 'FLOAT_VECTOR'; store_s.inputs['Name'].default_value = 's'
    store_e = N.new('GeometryNodeStoreNamedAttribute'); store_e.data_type = 'FLOAT_VECTOR'; store_e.inputs['Name'].default_value = 'e'
    store_s.domain = 'INSTANCE'; store_e.domain = 'INSTANCE'
    L.new(inst.outputs[0], store_s.inputs['Geometry']); L.new(start.outputs[0], store_s.inputs['Value'])
    L.new(store_s.outputs[0], store_e.inputs['Geometry']); L.new(end.outputs[0], store_e.inputs['Value'])
    real = N.new('GeometryNodeRealizeInstances'); L.new(store_e.outputs[0], real.inputs['Geometry'])
    res = N.new('GeometryNodeResampleCurve'); res.inputs['Count'].default_value = 5; L.new(real.outputs[0], res.inputs['Curve'])
    sp = N.new('GeometryNodeSplineParameter')
    ga = N.new('GeometryNodeInputNamedAttribute'); ga.data_type = 'FLOAT_VECTOR'; ga.inputs['Name'].default_value = 's'
    gb = N.new('GeometryNodeInputNamedAttribute'); gb.data_type = 'FLOAT_VECTOR'; gb.inputs['Name'].default_value = 'e'
    mix = N.new('ShaderNodeMix'); mix.data_type = 'VECTOR'
    L.new(sp.outputs['Factor'], mix.inputs['Factor']); L.new(ga.outputs['Attribute'], mix.inputs['A']); L.new(gb.outputs['Attribute'], mix.inputs['B'])
    setp = N.new('GeometryNodeSetPosition'); L.new(res.outputs[0], setp.inputs['Geometry']); L.new(mix.outputs['Result'], setp.inputs['Position'])
    rad = N.new('GeometryNodeSetCurveRadius'); rad.inputs['Radius'].default_value = radius; L.new(setp.outputs[0], rad.inputs['Curve'])
    setm = N.new('GeometryNodeSetMaterial'); setm.inputs['Material'].default_value = m; L.new(rad.outputs[0], setm.inputs['Geometry'])
    L.new(setm.outputs[0], out.inputs['Geometry']); hair.data.materials.append(m)
    return hair

# ── Directions ────────────────────────────────────────────────────────────────
if DIR == 'tidal':
    # A — Living optical intelligence. Deep ocean dusk; a warm low sun rakes through a slot in a curved
    # basalt wall; the figure is optical glass with internal amber fibres; floor is still water.
    m, _ = mat('glass', **{'Base Color': (.78, .9, .95, 1), 'Roughness': .08, 'Transmission Weight': 1.0, 'IOR': 1.46,
                           'Coat Weight': .6, 'Coat Roughness': .03})
    body.data.materials.append(m)
    fibres(body, 14000, 0.03, 0.0003, emissive('fibre', (1.0, .62, .28), 0.9), lift=-0.004)  # inside the glass
    world((.006, .018, .035), 1.0, ((.35, .55, .75), .018, .35))
    wm, _ = mat('water', **{'Base Color': (.01, .03, .045, 1), 'Roughness': .04, 'IOR': 1.33, 'Coat Weight': .3})
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(wm)
    basalt, _ = mat('basalt', **{'Base Color': (.035, .045, .055, 1), 'Roughness': .62})
    for i in range(-7, 8):  # curved colonnade of basalt slabs with one open slot behind the figure
        if i == 0: continue
        a = math.radians(i * 9); r = 6.5
        box((math.sin(a) * r, math.cos(a) * r, 2.6), (1.05, .35, 5.2), basalt, (0, 0, -i * 9))
    sun((84, 0, 180), 1.2, (1.0, .63, .36), 0.8)                                  # low warm sun through slot
    area((0, 5.6, 1.3), (0, 0, 1.2), 1.0, 260, (1.0, .6, .32), sy=4.0)          # sunlit slot as backlight
    area((-2.4, -2.2, EYE + .9), (0, 0, EYE - .2), 2.0, 220, (.55, .75, 1.0))     # cool sky fill
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 6.6, 2.4), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object; o.scale = (1.0, 5, 1); o.data.materials.append(emissive('slot', (1, .66, .4), 2.5))
    EXPOSURE, LOOK = 0.0, 'AgX - Medium High Contrast'

elif DIR == 'atrium':
    # B — Cinematic synthetic presence. A warm travertine atrium in late morning; volumetric sunbeam;
    # the figure is satin ceramic with anisotropic titanium seams; teal glass panels for colour contrast.
    cer, _ = mat('ceramic', **{'Base Color': (.86, .82, .76, 1), 'Roughness': .34, 'Coat Weight': .35, 'Coat Roughness': .2,
                               'Subsurface Weight': .25, 'Subsurface Radius': (.3, .2, .15)})
    body.data.materials.append(cer)
    ti, _ = mat('titanium', **{'Base Color': (.72, .66, .58, 1), 'Metallic': 1.0, 'Roughness': .22, 'Anisotropic': .7})
    fibres(body, 5000, 0.09, 0.0007, ti, lift=0.0015)
    world((.45, .55, .65), .35, ((1, .92, .82), .012, .6))
    trav, _ = mat('travertine', **{'Base Color': (.62, .55, .45, 1), 'Roughness': .55})
    nt = trav.node_tree; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 40; n.inputs['Detail'].default_value = 8
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .15
    nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(trav)
    for x in (-3.2, 3.2):
        for y in range(-2, 5):
            box((x, y * 2.2, 3.5), (.7, .7, 7.0), trav)
    box((0, 9.5, 3.5), (12, .5, 7), trav)
    box((0, 4, 7.2), (7.2, 18, .4), trav)                                          # ceiling
    bpy.ops.object.select_all(action='DESELECT')
    tg, _ = mat('tealglass', **{'Base Color': (.25, .7, .68, 1), 'Roughness': .05, 'Transmission Weight': 1, 'IOR': 1.5})
    for y in (2.2, 6.6): box((-1.6, y, 1.4), (.04, 1.6, 2.8), tg)
    # skylight slot in the ceiling → sun beam through the volume
    sun((-38, 24, 18), 9.0, (1.0, .9, .74), 0.6)
    area((-.6, -2.4, EYE + .6), (0, 0, EYE), 1.4, 120, (1, .93, .85))
    area((1.8, 1.4, EYE + .2), (0, 0, EYE - .1), .3, 90, (.6, .9, .95), sy=1.5)  # teal-reflected rim
    EXPOSURE, LOOK = -0.2, 'AgX - Base Contrast'

else:
    # C — Fluid digital consciousness. Dusk over a black liquid pool; the figure is iridescent liquid
    # metal (thin-film) rising out of the surface; magenta-amber horizon, cool overhead.
    lm, lb = mat('liquid', **{'Base Color': (.9, .9, .92, 1), 'Metallic': 1.0, 'Roughness': .06,
                              'Thin Film Thickness': 520.0, 'Thin Film IOR': 1.45})
    body.data.materials.append(lm)
    d = body.modifiers.new('ripple', 'DISPLACE'); tx = bpy.data.textures.new('r', 'CLOUDS'); tx.noise_scale = .12
    d.texture = tx; d.strength = .006
    world((.02, .015, .03), 1.0, ((.8, .55, .7), .01, .2))
    pool, _ = mat('pool', **{'Base Color': (.004, .004, .006, 1), 'Roughness': .02, 'Coat Weight': 1, 'Coat Roughness': 0})
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, .35)); p = bpy.context.object; p.data.materials.append(pool)
    w = p.modifiers.new('wave', 'WAVE'); w.height = .012; w.width = .35; w.speed = 0; w.narrowness = 1.6
    sub2 = p.modifiers.new('s', 'SUBSURF'); sub2.levels = 0; sub2.render_levels = 0
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 30, 3), rotation=(math.radians(90), 0, 0))
    h = bpy.context.object; h.scale = (80, 8, 1)
    hm = bpy.data.materials.new('horizon'); hm.use_nodes = True; nt = hm.node_tree
    for nn in list(nt.nodes):
        if nn.type != 'OUTPUT_MATERIAL': nt.nodes.remove(nn)
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['UV'], sep.inputs[0]); nt.links.new(sep.outputs['Y'], ramp.inputs['Fac'])
    ramp.color_ramp.elements[0].color = (1.0, .45, .18, 1); ramp.color_ramp.elements[1].color = (.12, .05, .22, 1)
    ramp.color_ramp.elements[1].position = .55
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 3.5
    nt.links.new(ramp.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    h.data.materials.append(hm)
    area((0, 8, EYE + .3), (0, 0, EYE - .3), 3.0, 900, (1, .55, .35), sy=1.0)    # horizon backlight
    area((-2.2, -2.6, EYE + 1.6), (0, 0, EYE - .2), 2.5, 260, (.55, .6, 1.0))     # cool sky key
    area((2.4, -1.2, EYE - .1), (0, 0, EYE - .2), .4, 160, (1, .4, .75), sy=1.8)  # magenta edge
    EXPOSURE, LOOK = 0.1, 'AgX - Medium High Contrast'

# ── Cameras, derived from the measured eye line (true scale, outside the head) ──
cams = {}
def cam(name, loc, aim, lens, fstop=None):
    bpy.ops.object.camera_add(location=loc); c = bpy.context.object; c.name = name
    c.data.lens = lens; c.data.sensor_width = 36
    dv = Vector(aim) - Vector(loc); c.rotation_euler = dv.to_track_quat('-Z', 'Y').to_euler()
    if fstop: c.data.dof.use_dof = True; c.data.dof.aperture_fstop = fstop; c.data.dof.focus_distance = dv.length
    cams[name] = {'lens': lens, 'position': list(loc), 'target': list(aim), 'fstop': fstop}
cam('establish_28', (1.6, -6.8, 1.15), (0, 0, 1.25), 28)
cam('portrait_85', (-.45, -1.55, EYE + .02), (0, 0, EYE - .04), 85, 2.2)
cam('profile_50', (1.35, -.35, EYE - .05), (0, 0, EYE - .12), 50, 2.8)
cam('hand_100', (.75, -.9, 1.0), (.28, 0, .92), 100, 2.0)

r = sc.render; r.engine = 'CYCLES'; r.resolution_x = WIDTH; r.resolution_y = int(WIDTH * .5625)
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for dv in pr.devices: dv.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.cycles.volume_step_rate = 4; sc.cycles.max_bounces = 8; sc.cycles.transmission_bounces = 8
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = LOOK; sc.view_settings.exposure = EXPOSURE
os.makedirs(os.path.join(ROOT, 'production/renders'), exist_ok=True)
only = args[3].split(',') if len(args) > 3 else list(cams)
for name in only:
    sc.camera = bpy.data.objects[name]
    r.filepath = os.path.join(ROOT, f'production/renders/dir-{DIR}-{name}.png'); bpy.ops.render.render(write_still=True)
    print('RENDERED', r.filepath, flush=True)
json.dump({'unit': 'metre', 'eye': EYE, 'top': TOP, 'cameras': cams},
          open(os.path.join(ROOT, f'production/cameras/dir-{DIR}.json'), 'w'), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, f'production/blender/dir-{DIR}.blend'))
