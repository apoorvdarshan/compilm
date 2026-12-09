# Render settings: Cycles on the Apple GPU, AgX colour, motion blur, lens bloom; volumes for the haze.
import bpy

RES = (1920, 818)  # 2.35:1


def gpu():
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    bpy.context.scene.cycles.device = 'GPU'


def setup(samples=20, percent=100):
    sc = bpy.context.scene
    for ob in bpy.data.objects:
        if ob.type == 'LIGHT':
            ob.visible_camera = False      # lights never show up as glowing shapes on camera
            ob.visible_transmission = False
            ob.visible_glossy = ob.data.type != 'AREA'
    r = sc.render
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y = RES
    r.resolution_percentage = percent
    r.fps = 24
    r.use_motion_blur = True
    r.motion_blur_shutter = 0.5
    r.use_persistent_data = True
    r.film_transparent = False
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.color_depth = '8'
    vs = sc.view_settings
    vs.view_transform = 'AgX'
    try:
        vs.look = 'AgX - High Contrast'
    except Exception:
        pass
    vs.exposure = 0.0
    c = sc.cycles
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.06
    c.adaptive_min_samples = 8
    sc.render.compositor_device = 'GPU'
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_use_gpu = True
    c.max_bounces = 8
    c.diffuse_bounces = 3
    c.glossy_bounces = 4
    c.transmission_bounces = 8
    c.transparent_max_bounces = 8
    c.volume_bounces = 0
    c.volume_step_rate = 4.0
    c.volume_preview_step_rate = 4.0
    c.sample_clamp_direct = 0.0
    c.sample_clamp_indirect = 6.0
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = 1.0
    c.use_light_tree = True
    compositor(sc)


def compositor(sc):
    ng = bpy.data.node_groups.new('post', 'CompositorNodeTree')
    sc.compositing_node_group = ng
    ng.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    rl = ng.nodes.new('CompositorNodeRLayers')
    gl = ng.nodes.new('CompositorNodeGlare')
    for key, val in (('Type', 'Bloom'), ('Quality', 'High'), ('Threshold', 1.0), ('Strength', 0.35), ('Size', 0.6), ('Saturation', 1.0)):
        try:
            gl.inputs[key].default_value = val
        except Exception as e:
            try:
                gl.inputs[key].default_value = val.upper() if isinstance(val, str) else val
            except Exception as e2:
                print('glare input', key, 'not set:', e2)
    out = ng.nodes.new('NodeGroupOutput')
    ng.links.new(rl.outputs['Image'], gl.inputs['Image'])
    ng.links.new(gl.outputs['Image'], out.inputs[0])
    sc.render.use_compositing = True
