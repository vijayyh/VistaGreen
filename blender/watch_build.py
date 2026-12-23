"""
Watch the apartment being built, in a normal Blender window:

  blender blender/apartment.blend --python blender/watch_build.py

Press Space to pause or replay. Nothing is saved.
"""
import math

import bpy
from mathutils import Euler, Vector

FRAMES = 420


def setup():
    win = bpy.context.window_manager.windows[0]
    scene = bpy.context.scene
    average = {'Oak': (.56, .37, .2), 'Stone': (.7, .65, .56), 'Marble': (.8, .77, .72), 'Walnut': (.25, .12, .055), 'Linen': (.75, .69, .6), 'Sage': (.21, .28, .19), 'Rug': (.68, .6, .48)}
    for m in bpy.data.materials:
        key = m.name.replace('VGI_', '')
        node = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
        c = average.get(key) or (tuple(node.inputs['Base Color'].default_value)[:3] if node else (.8, .8, .8))
        m.diffuse_color = (*c, 1)
        m.roughness = 0.7
    for name in ('Upper', 'Glass', 'ShellTop'):
        if name in bpy.data.objects:
            bpy.data.objects[name].hide_set(True)
    for col in bpy.data.collections:
        if col.name == 'Lights':
            for o in col.objects:
                o.hide_set(True)
    low = bpy.data.objects['Lower']
    b = low.modifiers.new('Watch', 'BUILD')
    b.frame_start, b.frame_duration = 1, FRAMES
    if 'Plants' in bpy.data.objects:
        p = bpy.data.objects['Plants'].modifiers.new('Watch', 'BUILD')
        p.frame_start, p.frame_duration = FRAMES, 30
    scene.frame_start, scene.frame_end = 1, FRAMES + 120
    scene.render.fps = 24
    scene.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT')
    for area in win.screen.areas:
        if area.type != 'VIEW_3D':
            continue
        sp = area.spaces.active
        sp.shading.type = 'SOLID'
        sp.shading.light = 'STUDIO'
        sp.shading.color_type = 'TEXTURE'
        sp.shading.show_cavity = True
        sp.shading.show_shadows = True
        sp.overlay.show_overlays = False
        sp.clip_start = 0.05
        r = sp.region_3d
        r.view_perspective = 'PERSP'
        r.view_location = Vector((-4.35, -9.2, 0.5))
        r.view_rotation = Euler((math.radians(42), 0, math.radians(-12))).to_quaternion()
        r.view_distance = 24
    with bpy.context.temp_override(window=win):
        bpy.ops.screen.animation_play()
    return None


bpy.app.timers.register(setup, first_interval=1.5)
