"""Render settings: Cycles on the CPU, emission only.  Nothing here needs a graphics card or a display."""
import bpy

WIDTH, HEIGHT, FPS = 1920, 818, 24


def setup(scene, samples=24, percent=100):
    r = scene.render
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, HEIGHT, percent
    r.fps = FPS
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.color_depth = '8'
    r.image_settings.compression = 30
    r.film_transparent = False
    r.use_motion_blur = False
    r.threads_mode = 'AUTO'
    r.use_persistent_data = False
    c = scene.cycles
    c.device = 'CPU'                    # the same code path on Linux and on the Mac
    c.samples = samples                 # only anti-aliasing: the shading itself has no noise
    c.use_adaptive_sampling = False
    c.use_denoising = False
    c.max_bounces = 0
    c.diffuse_bounces = c.glossy_bounces = c.transmission_bounces = c.volume_bounces = 0
    c.transparent_max_bounces = 64      # the ink hulls are see-through from outside
    c.caustics_reflective = c.caustics_refractive = False
    c.seed = 0
    c.use_animated_seed = False         # the same sample pattern on every frame: edges cannot shimmer
    c.pixel_filter_type = 'BLACKMAN_HARRIS'
    c.filter_width = 1.5
    c.use_light_tree = False
    scene.view_settings.view_transform = 'Standard'   # flat tones stay exactly the values we emit
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0
    scene.display_settings.display_device = 'sRGB'
    if scene.world is None:
        scene.world = bpy.data.worlds.new('void')
    w = scene.world
    if w.node_tree is None:
        w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    if bg is not None:
        bg.inputs['Color'].default_value = (0.0, 0.0, 0.0, 1.0)
        bg.inputs['Strength'].default_value = 0.0
