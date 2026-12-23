"""Second clean-up of the baked room light. Run after `build_apartment.py -- bake export`:

    blender -b blender/apartment.blend --python blender/smooth_light.py

Open Image Denoise works on the flat light map, where hundreds of small surfaces sit side by side, and
takes their grain for texture. This pass knows where every texel is in the room: light is only blended
between points that are close together on the same flat surface, and sharp sun edges are kept.
Reads the denoised map the bake leaves in the temp folder; writes the PNG source and the web JPEG.
"""
import os
import tempfile
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LIGHT_RANGE = 3.0  # same as build_apartment.py and Residences.tsx
started = time.time()

src = bpy.data.images.load(os.path.join(tempfile.gettempdir(), 'vg_light_clean.exr'))
src.colorspace_settings.name = 'Non-Color'
N = src.size[0]


def read(img):
    a = np.empty(N * N * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(N, N, 4)[..., :3].copy()


light = read(src)
bpy.data.images.remove(src)

# Where is each texel, and which way does it face?
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 1
scene.cycles.use_denoising = False
lit = [bpy.data.objects[n] for n in ('Lower', 'Upper', 'Core')]
bpy.ops.object.select_all(action='DESELECT')
for o in lit:
    o.hide_set(False)
    o.select_set(True)
    o.data.uv_layers.active = o.data.uv_layers['Light']
bpy.context.view_layer.objects.active = lit[0]
target = bpy.data.images.new('Where', N, N, alpha=False, float_buffer=True)
target.colorspace_settings.name = 'Non-Color'
for m in {s.material for o in lit for s in o.material_slots if s.material}:
    t = m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = target
    for n in m.node_tree.nodes:
        n.select = False
    t.select = True
    m.node_tree.nodes.active = t
bpy.ops.object.bake(type='POSITION', margin=3, use_clear=True)
pos = read(target)
bpy.ops.object.bake(type='NORMAL', normal_space='OBJECT', margin=3, use_clear=True)
nor = read(target) * 2 - 1
used = np.abs(pos).sum(-1) > 1e-6
# Bumps from the material are in here too: flatten towards the main axis they are closest to when nearly aligned.
nor /= np.maximum(np.linalg.norm(nor, axis=-1, keepdims=True), 1e-6)
print('WHERE', round(time.time() - started), 's, used', round(float(used.mean()), 3), flush=True)

K = np.array([1, 4, 6, 4, 1], np.float32) / 16
before = light.copy()


def shift(a, dy, dx):
    return np.roll(a, (dy, dx), (0, 1))


for step, tolerance in ((1, 1.1), (2, 0.8), (4, 0.6), (2, 0.5), (1, 0.5)):
    lum = np.log(light.mean(-1) + 0.02)
    total = light * (K[2] * K[2])
    weight = np.full((N, N), K[2] * K[2], np.float32)
    reach = 2 * (0.09 * step) ** 2
    for j in range(-2, 3):
        for i in range(-2, 3):
            if i == 0 and j == 0:
                continue
            dy, dx = j * step, i * step
            dp = shift(pos, dy, dx) - pos
            w = np.exp(-(dp ** 2).sum(-1) / reach)
            w *= np.abs((dp * nor).sum(-1)) < 0.03
            w *= np.clip((shift(nor, dy, dx) * nor).sum(-1), 0, 1) ** 4
            w *= np.exp(-np.abs(shift(lum, dy, dx) - lum) / tolerance)
            w *= shift(used, dy, dx) * (K[j + 2] * K[i + 2])
            total += shift(light, dy, dx) * w[..., None]
            weight += w
    light = np.where(used[..., None], total / weight[..., None], light)
    print('PASS', step, round(time.time() - started), 's', flush=True)

grain = lambda a: float(np.abs(a[:, 1:] - a[:, :-1])[used[:, 1:] & used[:, :-1]].mean())
print('GRAIN before/after', round(grain(before), 4), round(grain(light), 4), 'mean', round(float(before[used].mean()), 4), round(float(light[used].mean()), 4))

v = np.clip(light / LIGHT_RANGE, 0, 1)
enc = np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(np.maximum(v, 1e-8), 1 / 2.4) - 0.055)
out = bpy.data.images.new('LightOut', N, N, alpha=False)
out.pixels.foreach_set(np.concatenate([enc, np.ones((N, N, 1))], -1).astype(np.float32).ravel())
for path, fmt in ((os.path.join(HERE, 'textures', 'apartment_light.png'), 'PNG'), (os.path.join(ROOT, 'public', 'models', 'apartment_light.jpg'), 'JPEG')):
    out.file_format = fmt
    out.filepath_raw = path
    out.save(quality=92)
print('SMOOTHED', round(time.time() - started), 's')
