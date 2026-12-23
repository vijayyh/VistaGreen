"""
Turns photographed CC0 materials from Poly Haven (polyhaven.com, public domain) into the
colours and sizes this project uses.

  blender -b --factory-startup --python blender/prepare_textures.py -- <folder with the downloads>

Interior maps go to blender/textures/ (they end up inside apartment.glb),
outdoor maps and the sunset sky to public/textures/.
"""
import os
import sys

import bpy
import numpy as np

SRC = sys.argv[sys.argv.index('--') + 1]
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'textures')
PUB = os.path.join(HERE, '..', 'public', 'textures')
os.makedirs(TEX, exist_ok=True)
os.makedirs(PUB, exist_ok=True)


def load(name, ext='jpg'):
    im = bpy.data.images.load(os.path.join(SRC, name + '.' + ext))
    w, h = im.size
    px = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(px)
    bpy.data.images.remove(im)
    a = px.reshape(h, w, 4)[..., :3].copy()
    if h != w and ext == 'jpg':  # stretch to a square (still tiles)
        y = np.arange(w) * h / w
        i, k = y.astype(int), (y % 1)[:, None, None].astype(np.float32)
        a = a[i] * (1 - k) + a[(i + 1) % h] * k
    return a


def shrink(a, n):
    while a.shape[0] > n:
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    return a


def save(folder, name, a, quality=85):
    h, w, _ = a.shape
    im = bpy.data.images.new(name, w, h)
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = np.clip(a, 0, 1)
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = os.path.join(folder, name + '.jpg')
    im.file_format = 'JPEG'
    im.save(quality=quality)
    print('TEX', name, w, h, os.path.getsize(im.filepath_raw) // 1024, 'KB', flush=True)


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def flatten(a):
    """Removes large light/dark drift so repeats don't show."""
    n = a.shape[0]
    f = np.fft.fftfreq(n)
    blur = np.exp(-(np.add.outer(f * f, f * f)) * (n / 5) ** 2 * 20)
    low = np.fft.ifft2(np.fft.fft2(a.mean(-1)) * blur).real.astype(np.float32)
    return a * (a.mean() / np.maximum(low, 0.02))[..., None]


def tint(a, colour, contrast=1.0, hue=0.0):
    """Photo detail on a chosen colour. hue: how much of the photo's own colour variation stays."""
    a = flatten(a)
    lum = a.mean(-1, keepdims=True)
    detail = 1 + (lum / lum.mean() - 1) * contrast
    own = (a / np.maximum(lum, 0.02)) / (a.mean((0, 1)) / a.mean())
    return hexrgb(colour) * detail * (1 + (own - 1) * hue)


# ---- interior
save(TEX, 'photo_oak', shrink(tint(load('herringbone_parquet_diffuse'), '#8f6f4e', 1.15, 0.6), 1024))
save(TEX, 'photo_oak_n', shrink(load('herringbone_parquet_nor_gl'), 1024), 88)
save(TEX, 'photo_walnut', shrink(tint(load('black_walnut_veneer_01_diffuse'), '#694731', 1.7, 0.9), 1024))
save(TEX, 'photo_stone', shrink(tint(load('marble_01_diffuse'), '#cbbda6', 1.1, 0.8), 1024))
save(TEX, 'photo_stone_n', shrink(load('marble_01_nor_gl'), 512), 88)
ao = np.repeat(load('wool_boucle_arm')[..., :1], 3, -1)
save(TEX, 'photo_boucle', shrink(tint(ao, '#e0d6c6', 1.1), 512))
save(TEX, 'photo_boucle_n', shrink(load('wool_boucle_nor_gl'), 512), 88)
save(TEX, 'photo_rug', shrink(tint(ao, '#c4b69e', 1.5), 512))
save(TEX, 'photo_linen', shrink(tint(load('rough_linen_diffuse'), '#d8ccba', 1.5), 512))
save(TEX, 'photo_linen_n', shrink(load('rough_linen_nor_gl'), 512), 88)
save(TEX, 'photo_velvet', shrink(tint(load('velour_velvet_diffuse'), '#55694f', 1.5), 512))
save(TEX, 'photo_leather', shrink(tint(load('brown_leather_diffuse'), '#8d5631', 1.3, 0.6), 512))
save(TEX, 'photo_leather_n', shrink(load('brown_leather_nor_gl'), 512), 88)
save(TEX, 'photo_plaster', shrink(tint(load('white_plaster_02_diffuse'), '#e4dbcd', 0.5), 512))
save(TEX, 'photo_plaster_n', shrink(load('white_plaster_02_nor_gl'), 512), 88)

# ---- outdoors
save(PUB, 'grass', shrink(tint(load('leafy_grass_diffuse'), '#66763f', 1.15, 0.75), 1024), 80)
save(PUB, 'grass_n', shrink(load('leafy_grass_nor_gl'), 512), 82)
save(PUB, 'asphalt', shrink(tint(load('asphalt_02_diffuse'), '#5b5a57', 1.0), 512), 82)
save(PUB, 'asphalt_n', shrink(load('asphalt_02_nor_gl'), 512), 82)
save(PUB, 'paving', shrink(tint(load('concrete_pavers_diffuse'), '#b1a797', 0.9, 0.5), 1024), 80)
save(PUB, 'paving_n', shrink(load('concrete_pavers_nor_gl'), 512), 82)
save(PUB, 'concrete', shrink(tint(load('concrete_wall_006_diffuse'), '#bfb8ac', 0.7, 0.3), 512), 82)

# The lobby shares the home's stone and timber.
for a, b in (('photo_stone', 'stone'), ('photo_walnut', 'timber')):
    with open(os.path.join(TEX, a + '.jpg'), 'rb') as src, open(os.path.join(PUB, b + '.jpg'), 'wb') as dst:
        dst.write(src.read())

# ---- sky: upper half (plus a little below the horizon), brightness kept up to 8x in a square-root curve.
sky = load('qwantani_sunset_puresky', 'hdr')
h = sky.shape[0]
sky = sky[h // 2 - 64:]
lum = sky.mean(-1, keepdims=True)
sky = sky * np.minimum(1, 8 / np.maximum(lum, 1e-3))  # the website draws its own sun
print('SKY horizon', sky[60:90].mean((0, 1)), 'zenith', sky[-60:].mean((0, 1)))
save(PUB, 'sky', np.sqrt(np.clip(sky, 0, 8) / 8), 90)
print('TEXTURES DONE')
