"""
Vista One: typical residential home, built from code at real scale (1 unit = 1 m).

  blender -b --python blender/build_apartment.py -- [preview] [bake] [export] [stills]

preview  quick renders into the folder given by VG_OUT (default blender/_preview)
bake     bakes daylight + lamps into blender/textures/apartment_light.png
export   writes public/models/apartment.glb and public/models/apartment_light.jpg
stills   renders public/interiors/*.jpg (phone gallery)

Always saves blender/apartment.blend. Never touches vistagreen.blend.

Plan coordinates are tower-local: X east, Y north (three.js z = -Y), Z up from the storey base.
Four of these homes, turned by 90 degrees, fill a 28 x 28 m floor around the lift core.
PLACEHOLDER layout until VistaGreen supplies the architect's plan.
"""
import math
import os
import sys
import tempfile
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TEX = os.path.join(HERE, 'textures')
OUT = os.environ.get('VG_OUT', os.path.join(HERE, '_preview'))
STAGES = set(sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else {'preview'}

CUT = 2.1       # walls are split here: everything above hides in the floor view
CEIL = 3.2      # finished ceiling
STOREY = 4.0
SILL = 1.35     # window sill, matches the tower facade
LIGHT_RANGE = 3.0  # brightest baked value kept in the 8-bit light map
LIGHT_SIZE = int(os.environ.get('VG_LIGHT_SIZE', '2048'))

os.makedirs(TEX, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = np.random.default_rng(7)

# ---------------------------------------------------------------- textures (generated, no downloads)


def smooth_noise(h, w, fy, fx):
    """Tileable value noise with fy x fx cells."""
    g = rng.random((fy, fx))
    y = np.linspace(0, fy, h, endpoint=False)
    x = np.linspace(0, fx, w, endpoint=False)
    yi, xi = y.astype(int), x.astype(int)
    ty, tx = y - yi, x - xi
    ty, tx = (ty * ty * (3 - 2 * ty))[:, None], (tx * tx * (3 - 2 * tx))[None, :]
    a = g[yi][:, xi]
    b = g[yi][:, (xi + 1) % fx]
    c = g[(yi + 1) % fy][:, xi]
    d = g[(yi + 1) % fy][:, (xi + 1) % fx]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def save_image(name, rgb):
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = os.path.join(TEX, name + '.png')
    img.file_format = 'PNG'
    img.save()
    return img


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def tex_wood(name, base, planks, n=1024, joint=0.55, contrast=0.16):
    out = np.zeros((n, n, 3))
    ph = n // planks
    grain = smooth_noise(n, n, 256, 6) * 0.6 + smooth_noise(n, n, 128, 3) * 0.4
    broad = smooth_noise(n, n, 24, 3)
    for p in range(planks):
        rows = slice(p * ph, (p + 1) * ph)
        shift = int(rng.integers(0, n))
        line = np.roll(grain[rows], shift, 1) - 0.5
        wide = np.roll(broad[rows], shift // 2, 1) - 0.5
        ends = sorted([int(rng.integers(0, n)), int(rng.integers(0, n))]) if joint < 1 else [0, 0]
        tone = np.ones(n) * (1 + (rng.random() - 0.5) * contrast)
        tone[ends[0]:ends[1]] = 1 + (rng.random() - 0.5) * contrast
        shade = tone[None, :] * (1 + line * contrast + wide * contrast * 0.8)
        if joint < 1:
            for e in ends:
                shade[:, e:e + 2] *= joint
            shade[:2] *= joint
        out[rows] = base[None, None, :] * shade[..., None]
    return save_image(name, out)


def tex_stone(name, base, vein, tiles, n=1024, amount=0.35):
    warp = smooth_noise(n, n, 6, 6) * 2.2 + smooth_noise(n, n, 16, 16) * 0.7 + smooth_noise(n, n, 48, 48) * 0.2
    # Veins run diagonally and wander, fading in and out (whole cycles, so the image still tiles).
    gy, gx = np.mgrid[0:n, 0:n] / n
    v = np.abs(np.sin((gx + 2 * gy + warp * 0.55) * math.pi))
    v = np.clip(1 - v * 14, 0, 1) ** 1.5 * np.clip(smooth_noise(n, n, 5, 5) * 1.6 - 0.35, 0, 1)
    cloud = (smooth_noise(n, n, 8, 8) - 0.5) * 0.06
    rgb = base[None, None] * (1 + cloud[..., None])
    rgb = rgb * (1 - v[..., None] * amount) + vein[None, None] * v[..., None] * amount
    if tiles:
        s = n // tiles
        for k in range(tiles):
            rgb[k * s:k * s + 3] *= 0.8
            rgb[:, k * s:k * s + 3] *= 0.8
    return save_image(name, rgb)


def tex_weave(name, base, n=512, amount=0.14):
    y, x = np.mgrid[0:n, 0:n]
    w = (np.sin(x * math.pi / 4) * np.sin(y * math.pi / 4)) * 0.5
    cloud = smooth_noise(n, n, 10, 10) - 0.5
    return save_image(name, base[None, None] * (1 + (w * amount + cloud * amount + (rng.random((n, n)) - 0.5) * amount)[..., None]))


def tex_art(name, bg, shapes, n=512):
    y, x = np.mgrid[0:n, 0:n] / n
    rgb = np.ones((n, n, 3)) * bg
    for kind, cx, cy, r, col in shapes:
        if kind == 'disc':
            m = (x - cx) ** 2 + (y - cy) ** 2 < r * r
        elif kind == 'arc':
            d = np.hypot(x - cx, y - cy)
            m = (np.abs(d - r) < 0.025) & (y > cy)
        else:
            m = y < cy + np.sin((x + cx) * 5) * r
        rgb[m] = col
    rgb *= (0.95 + 0.1 * smooth_noise(n, n, 90, 90))[..., None]
    return save_image(name, rgb)


T_MARBLE = tex_stone('marble', hexrgb('#ece8e1'), hexrgb('#8f8a82'), 0, amount=0.6)
T_ART1 = tex_art('art_hills', hexrgb('#efe6d6'), [('disc', .66, .66, .13, hexrgb('#b9824a')), ('hill', .1, .46, .07, hexrgb('#9db29a')), ('hill', .5, .3, .06, hexrgb('#3f5f45')), ('hill', .9, .15, .04, hexrgb('#10211a'))])
T_ART2 = tex_art('art_arc', hexrgb('#e9dfcd'), [('disc', .42, .36, .17, hexrgb('#a97f45')), ('arc', .52, .5, .3, hexrgb('#10211a')), ('disc', .7, .3, .08, hexrgb('#6f8a6c'))])

def tex_marble(name, tiles, n=1536, joint=0.86):
    """White marble: a few long drifting veins, a net of fine ones, soft grey clouds. Tiles seamlessly."""
    gy, gx = np.mgrid[0:n, 0:n] / n
    warp = lambda: smooth_noise(n, n, 5, 5) * 1.3 + smooth_noise(n, n, 14, 14) * 0.45 + smooth_noise(n, n, 40, 40) * 0.13 + smooth_noise(n, n, 110, 110) * 0.04
    rgb = np.ones((n, n, 3)) * np.array([0.945, 0.94, 0.93])
    cloud = smooth_noise(n, n, 4, 4) * 0.6 + smooth_noise(n, n, 11, 11) * 0.4
    rgb *= (1 - 0.07 * np.clip(cloud * 2 - 0.8, 0, 1))[..., None]
    for a, b, sharp, amount, col in ((1, 1, 26, 0.55, (0.55, 0.55, 0.56)), (1, 2, 44, 0.38, (0.62, 0.58, 0.52)), (3, 2, 70, 0.22, (0.6, 0.6, 0.61)), (2, -3, 80, 0.2, (0.6, 0.58, 0.55))):
        v = np.abs(np.sin((a * gx + b * gy + warp() * 0.8) * math.pi))
        line = np.clip(1 - v * sharp, 0, 1) + 0.35 * np.clip(1 - v * sharp * 0.16, 0, 1) ** 2
        k = np.clip(line * np.clip(smooth_noise(n, n, 4, 4) * 2.2 - 0.7, 0, 1), 0, 1) * amount
        rgb = rgb * (1 - k[..., None]) + np.array(col)[None, None] * k[..., None]
    if tiles:
        s = n // tiles
        for k in range(tiles):
            rgb[k * s:k * s + 2] *= joint
            rgb[:, k * s:k * s + 2] *= joint
    return save_image(name, rgb)


def recolour(photo_name, target, keep=0.5, name=None):
    """A photographed surface in another colour: only its light and dark pattern stays, softened by `keep`."""
    im = bpy.data.images.load(os.path.join(TEX, 'photo_' + photo_name + '.jpg'))
    w, h = im.size
    px = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(px)
    lum = px.reshape(h, w, 4)[..., :3].mean(-1)
    bpy.data.images.remove(im)
    pattern = 1 + (lum / lum.mean() - 1) * keep
    return save_image(name or 'pale_' + photo_name, pattern[..., None] * hexrgb(target)[None, None])


# ---------------------------------------------------------------- materials

MATS = {}
TILE = {}


def photo(name, data=False):
    """Surfaces made by blender/prepare_textures.py."""
    im = bpy.data.images.load(os.path.join(TEX, 'photo_' + name + '.jpg'))
    if data:
        im.colorspace_settings.name = 'Non-Color'
    return im


def material(name, color='#ffffff', rough=0.7, metal=0.0, image=None, tile=1.0, emit=0.0, alpha=1.0, normal=None, bump=1.0):
    m = bpy.data.materials.new('VGI_' + name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    lin = [(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in hexrgb(color)]
    b.inputs['Base Color'].default_value = (*lin, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if image:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = image
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if normal:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = normal
        nm = m.node_tree.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = bump
        m.node_tree.links.new(t.outputs['Color'], nm.inputs['Color'])
        m.node_tree.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if emit:
        b.inputs['Emission Color'].default_value = (*lin, 1)
        b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    MATS[name] = m
    TILE[name] = tile
    return m


N_LINEN, N_BOUCLE, N_PLASTER = photo('linen_n', True), photo('boucle_n', True), photo('plaster_n', True)
material('Wall', rough=0.9, image=recolour('plaster', '#f4f1eb', 0.45), tile=2.6, normal=N_PLASTER, bump=0.5)
material('WallSage', '#dcdad3', 0.8)
material('Ceiling', '#f7f4ee', 0.95)
material('Cap', '#3a453f', 0.9)           # cut faces of walls in the floor view
material('Trim', '#f5f2ec', 0.42)
material('Oak', rough=0.08, image=tex_marble('marble_floor', 2), tile=2.4)
material('Ash', rough=0.3, image=recolour('oak', '#d8cebf', 0.55), tile=2.4, normal=photo('oak_n', True), bump=0.6)
material('Stone', rough=0.1, image=bpy.data.images['marble_floor'], tile=2.4)
material('Marble', rough=0.07, image=tex_marble('marble_slab', 0), tile=1.9)
material('Walnut', rough=0.3, image=recolour('walnut', '#d9cdbc', 0.42), tile=1.1)
material('Linen', rough=0.95, image=recolour('linen', '#eae6de', 1.7), tile=0.45, normal=N_LINEN)
# White marble rooms, furnished in deep teal, ink navy and graphite with touches of gold.
material('Teal', rough=0.85, image=recolour('linen', '#2d5355', 3.0, 'teal_weave'), tile=0.5, normal=N_LINEN, bump=1.3)
material('Navy', rough=0.85, image=recolour('boucle', '#343d4a', 1.9, 'navy_boucle'), tile=0.42, normal=N_BOUCLE, bump=1.2)
material('Gold', rough=0.8, image=recolour('boucle', '#a88f62', 1.2, 'gold_knit'), tile=0.2, normal=N_BOUCLE, bump=1.4)
material('Cabinet', '#30393b', 0.3)
material('Boucle', rough=1.0, image=recolour('boucle', '#ebe6dd', 1.3), tile=0.42, normal=N_BOUCLE)
material('Sage', rough=0.75, image=recolour('velvet', '#b4bcb0', 0.7), tile=0.7)
material('Rug', rough=1.0, image=recolour('rug', '#77868a', 0.9), tile=0.7, normal=N_BOUCLE)
material('Curtain', rough=0.95, image=recolour('linen', '#c9c8c2', 0.8, 'curtain_linen'), tile=0.6)
material('White', '#f3f1ec', 0.6)
material('Ceramic', '#fbfaf7', 0.12)
material('Black', '#1b201d', 0.35)
material('Screen', '#0b0e0d', 0.12)
material('Brass', '#c9ab7c', 0.2, 0.95)
material('Steel', '#b9bcb9', 0.28, 0.9)
material('Mirror', '#dfe6e4', 0.04, 1.0)
material('Cognac', rough=0.42, image=recolour('leather', '#272f3c', 0.8), tile=0.7, normal=photo('leather_n', True))
material('Book', '#2c6466', 0.7)
material('Pot', '#3b4648', 0.3)
material('Leaf', rough=0.5, image=recolour('velvet', '#48693f', 2.2, 'leaf'), tile=0.22)
material('Soil', rough=1.0, image=recolour('boucle', '#3a322b', 1.6, 'soil'), tile=0.3)
material('Shade', rough=0.9, image=recolour('linen', '#f3e6d0', 1.6, 'shade_linen'), tile=0.3, emit=1.0)
material('Lamp', '#fff0da', 0.8, emit=2.6)
material('Strip', '#ffe8c8', 0.8, emit=4.0)   # hidden LED strips
material('Art1', rough=0.9, image=T_ART1, tile=0)
material('Art2', rough=0.9, image=T_ART2, tile=0)
material('Window', '#cfe0dd', 0.04, 0.0, alpha=0.14)
material('Shower', '#dcebe8', 0.04, 0.0, alpha=0.22)
# The facade ring reuses the tower's own finishes so the storey matches its neighbours.
with bpy.data.libraries.load(os.path.join(HERE, 'vistagreen.blend'), link=False) as (src, dst):
    dst.materials = ['VGB_Paint', 'VGB_Mullion', 'VGB_GlassDeep']
for key, m in zip(('Paint', 'Mullion', 'Spandrel'), dst.materials):
    m.name = 'VGI_' + key
    MATS[key], TILE[key] = m, 1.0

MAT_INDEX = {n: i for i, n in enumerate(MATS)}

# ---------------------------------------------------------------- geometry helpers

# Lower: visible in the floor view. Upper: above the cut + ceilings.
# Shell / ShellTop: outside skin below / above the sill (lit live by the website's sun).
# Plants, Glass: not light-mapped. Core: lifts and landing in the middle of the floor.
LAYERS = {n: bmesh.new() for n in ('Lower', 'Upper', 'Shell', 'ShellTop', 'Plants', 'Glass', 'Core')}
_tmp = bpy.data.meshes.new('tmp')


def commit(layer, bm, mat, matrix=None):
    for f in bm.faces:
        f.material_index = MAT_INDEX[mat]
    if matrix is not None:
        bm.transform(matrix)
    bm.to_mesh(_tmp)
    bm.free()
    LAYERS[layer].from_mesh(_tmp)


def box(mat, x0, y0, z0, x1, y1, z1, bevel=0.0, rot=0.0, layer='Lower', seg=2):
    """Axis-aligned box, optionally bevelled and turned about its own centre (radians)."""
    x0, x1 = sorted((x0, x1))
    y0, y1 = sorted((y0, y1))
    size = Vector((x1 - x0, y1 - y0, z1 - z0))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.49), segments=seg, profile=0.5, affect='EDGES')
    centre = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    commit(layer, bm, mat, Matrix.Translation(centre) @ Matrix.Rotation(rot, 4, 'Z'))


def cyl(mat, x, y, z0, z1, r, r2=None, n=24, layer='Lower', bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=z1 - z0)
    if bevel:
        rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-5]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=2, profile=0.5, affect='EDGES')
    commit(layer, bm, mat, Matrix.Translation((x, y, (z0 + z1) / 2)))


def ball(mat, x, y, z, r, sz=1.0, layer='Lower', sub=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    commit(layer, bm, mat, Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1)))


def group(x, y, rot):
    """Local frame for furniture: returns box/cyl that place parts relative to (x, y) turned by rot degrees."""
    a = math.radians(rot)
    c, s = math.cos(a), math.sin(a)

    def at(lx, ly):
        return x + lx * c - ly * s, y + lx * s + ly * c

    def b(mat, cx, cy, z0, sx, sy, sz, bevel=0.0, turn=0.0, **k):
        px, py = at(cx, cy)
        box(mat, px - sx / 2, py - sy / 2, z0, px + sx / 2, py + sy / 2, z0 + sz, bevel, a + math.radians(turn), **k)

    def cy_(mat, cx, cy, z0, z1, r, **k):
        px, py = at(cx, cy)
        cyl(mat, px, py, z0, z1, r, **k)

    return b, cy_, at


def wall(axis, at, a, b, openings=(), t=0.12, mat='Wall', layer='Lower', upper='Upper'):
    """Wall along 'x' or 'y' at a fixed coordinate, with full-height-to-CUT openings [(from, to)]."""
    a, b = sorted((a, b))

    def piece(m, p, q, z0, z1, lay, grow=0.0):
        h = t / 2 + grow
        if axis == 'x':
            box(m, p, at - h, z0, q, at + h, z1, layer=lay)
        else:
            box(m, at - h, p, z0, at + h, q, z1, layer=lay)

    p = a
    spans = []
    for o0, o1 in sorted(openings):
        spans.append((p, o0))
        p = o1
    spans.append((p, b))
    for s0, s1 in spans:
        if s1 - s0 < 0.01:
            continue
        piece(mat, s0, s1, 0, CUT - 0.001, layer)
        piece('Cap', s0, s1, CUT - 0.001, CUT, layer)
        if layer == 'Lower':
            piece('Trim', s0, s1, 0.0, 0.11, layer, 0.012)
    if upper:
        piece(mat, a, b, CUT, CEIL + 0.02, upper)
    for o0, o1 in openings:  # door linings
        for e in (o0, o1):
            piece('Walnut', e - 0.03, e + 0.03, 0, CUT, layer, 0.025)


def door_leaf(hx, hy, w, angle, z1=CUT - 0.03):
    """Open door: hinge point, width, angle in degrees."""
    b, c, _ = group(hx, hy, angle)
    b('Walnut', w / 2, 0, 0.01, w, 0.045, z1 - 0.01, 0.004)
    for s in (-1, 1):
        b('Brass', w - 0.09, s * 0.05, 1.0, 0.13, 0.02, 0.02, 0.006)


# ---------------------------------------------------------------- shell of the home

X0, X1, Y0, Y1 = -13.4, 4.7, -13.4, -4.7
SPLIT_X, HALL_Y, BED_Y = -5.0, -6.3, -8.9
COVES = []   # lit ceiling recesses: x0, x1, y0, y1, z
WASH = []    # small downward lights: x, y, z, size x, size y, watts
GLOW = []    # lamps: x, y, z, watts
DOWN = []    # downlights: x, y


def architecture():
    # Floors: oak in the living spaces and bedrooms, stone in hall and bathrooms.
    fz = 0.05
    box('Oak', X0, Y0, 0, SPLIT_X, Y1, fz)
    box('Ash', SPLIT_X, Y0, 0, X1, BED_Y, fz)
    box('Stone', SPLIT_X, HALL_Y, 0, X1, Y1, fz)
    box('Stone', -1.2, BED_Y, 0, 1.2, HALL_Y, fz)
    box('Stone', SPLIT_X, BED_Y, 0, -1.2, HALL_Y, fz)
    box('Stone', 1.2, BED_Y, 0, X1, HALL_Y, fz)

    wall('y', SPLIT_X, Y0, HALL_Y)
    wall('x', HALL_Y, SPLIT_X, X1, [(-1.2, 1.2)])
    wall('x', BED_Y, SPLIT_X, X1, [(-4.62, -3.78), (-1.05, -0.15), (0.15, 1.05)])
    wall('y', 0.0, Y0, BED_Y)
    wall('y', -1.2, BED_Y, HALL_Y)
    wall('y', 1.2, BED_Y, HALL_Y, [(-8.02, -7.18)])
    wall('x', Y1 - 0.06, X0, X1, [(2.9, 3.9)])
    wall('y', X1 - 0.06, Y0, Y1)
    # Lintel strip above the wide opening between hall and living room.
    box('Wall', SPLIT_X - 0.06, HALL_Y, 2.6, SPLIT_X + 0.06, Y1, CEIL, layer='Upper')

    # Entrance door (closed) and open bedroom / bathroom doors.
    box('Walnut', 2.93, Y1 - 0.09, 0.01, 3.87, Y1 - 0.03, CUT - 0.02, 0.004)
    box('Brass', 3.05, Y1 - 0.13, 0.95, 3.08, Y1 - 0.09, 1.35, 0.008)
    door_leaf(-1.02, BED_Y - 0.08, 0.84, 262)
    door_leaf(1.02, BED_Y - 0.08, 0.84, 278)
    door_leaf(-4.6, BED_Y + 0.08, 0.78, 88)
    door_leaf(1.28, -8.0, 0.78, 2)

    # Outer walls: inside face up to the sill, deep window ledge, then glazing.
    for lay, m, z0, z1 in (('Lower', 'Wall', 0, SILL - 0.04), ('Lower', 'Trim', SILL - 0.04, SILL)):
        g = 0.03 if m == 'Trim' else 0
        box(m, -12.6, -13.98, z0, X1, Y0 + g, z1, layer=lay)
        box(m, -13.98, -12.6, z0, X0 + g, Y1, z1, layer=lay)
    # Corner pier and the two structural columns on the long side.
    box('Wall', -13.98, -13.98, 0, -12.58, -12.58, CUT)
    box('Wall', -13.98, -13.98, CUT, -12.58, -12.58, CEIL, layer='Upper')
    for cx in (-4.47, 4.47):
        hi = X1 if cx > 0 else cx + 0.45
        box('Wall', cx - 0.45, -13.9, 0, hi, -12.95, CUT)
        box('Wall', cx - 0.45, -13.9, CUT, hi, -12.95, CEIL, layer='Upper')
    box('Wall', -13.9, -5.15, 0, -12.95, Y1, CUT)
    box('Wall', -13.9, -5.15, CUT, -12.95, Y1, CEIL, layer='Upper')

    # Outside skin: painted band, mullions, dark glass band hiding the ceiling void.
    box('Paint', -14.4, -14.4, 0, X1, -13.985, SILL, layer='Shell')
    box('Paint', -14.4, -13.985, 0, -13.985, Y1, SILL, layer='Shell')
    box('Paint', -14.5, -14.5, SILL - 0.12, X1, -14.13, SILL, layer='Shell')
    box('Paint', -14.5, -14.13, SILL - 0.12, -14.13, Y1, SILL, layer='Shell')
    box('Paint', -14.4, -14.4, SILL, -12.58, -13.985, STOREY, layer='ShellTop')
    box('Paint', -14.4, -13.985, SILL, -13.985, -12.58, STOREY, layer='ShellTop')
    box('Spandrel', -12.58, -14.08, CEIL, X1, -14.0, STOREY, layer='ShellTop')
    box('Spandrel', -14.08, -12.58, CEIL, -14.0, Y1, STOREY, layer='ShellTop')
    k = 0
    while -12.58 + k * 1.5725 < X1:
        p = -12.58 + k * 1.5725
        box('Mullion', p - 0.07, -14.28, SILL, p + 0.07, -13.9, STOREY, layer='ShellTop')
        if p < Y1:
            box('Mullion', -14.28, p - 0.07, SILL, -13.9, p + 0.07, STOREY, layer='ShellTop')
        k += 1
    box('Window', -12.58, -14.04, SILL, X1, -14.02, CEIL, layer='Glass')
    box('Window', -14.04, -12.58, SILL, -14.02, Y1, CEIL, layer='Glass')

    # Dropped ceiling borders with a hidden strip of light washing the ceiling above.
    for x0, x1, y0, y1 in ((X0, SPLIT_X - 0.1, Y0, Y1 - 0.12), (SPLIT_X + 0.06, -0.06, Y0, BED_Y - 0.06), (0.06, X1 - 0.12, Y0, BED_Y - 0.06)):
        w, z = 0.5, CEIL - 0.16
        for a in ((x0, y0, x1, y0 + w), (x0, y1 - w, x1, y1), (x0, y0 + w, x0 + w, y1 - w), (x1 - w, y0 + w, x1, y1 - w)):
            box('Ceiling', a[0], a[1], z, a[2], a[3], z + 0.06, layer='Upper')
        i, j = w - 0.07, w - 0.03
        for a in ((x0 + j, y0 + i, x1 - j, y0 + j), (x0 + j, y1 - j, x1 - j, y1 - i), (x0 + i, y0 + i, x0 + j, y1 - i), (x1 - j, y0 + i, x1 - i, y1 - i)):
            box('Strip', a[0], a[1], z + 0.06, a[2], a[3], z + 0.075, layer='Upper')
        COVES.append((x0 + w, x1 - w, y0 + w, y1 - w, z + 0.09))
    # Panelled lining below the windows, a brass line under the ledge.
    p = -12.55
    while p < X1 - 0.3:
        q = min(p + 0.62, X1 - 0.12)
        if not (-5.2 < q and p < -4.7) and not (-0.62 < p < 0.0) and not (4.0 < q):
            box('Trim', p + 0.012, Y0, 0.13, q - 0.012, Y0 + 0.022, SILL - 0.09, 0.006)
        p += 0.62
    p = -12.55
    while p < Y1 - 0.9:
        box('Trim', X0, p + 0.012, 0.13, X0 + 0.022, p + 0.608, SILL - 0.09, 0.006)
        p += 0.62
    box('Brass', -12.5, Y0, SILL - 0.065, X1 - 0.13, Y0 + 0.026, SILL - 0.05)
    box('Brass', X0, -12.5, SILL - 0.065, X0 + 0.026, Y1 - 0.5, SILL - 0.05)

    # Ceiling with a shadow gap of light along the living room, plus downlights.
    box('Ceiling', -13.98, -13.98, CEIL, X1, Y1, CEIL + 0.05, layer='Upper')
    for x, y in [(-12, -6.9), (-10.2, -6.9), (-8.4, -6.9), (-6.4, -6.9), (-6.4, -9.6), (-6.4, -12.4), (-3.4, -5.5), (-1, -5.5), (1.4, -5.5), (3.4, -5.5), (0, -7.6),
                 (-4.1, -7.6), (-2.3, -7.6), (2.2, -7.6), (4.0, -7.6), (-4, -9.6), (-1.2, -12.4), (1.2, -12.4), (3.6, -9.8)]:
        cyl('Brass', x, y, CEIL - 0.008, CEIL + 0.01, 0.07, layer='Upper', n=24)
        cyl('Lamp', x, y, CEIL - 0.012, CEIL + 0.01, 0.05, layer='Upper', n=24)
        DOWN.append((x, y))


# ---------------------------------------------------------------- upholstery and other soft or turned shapes


def tube(mat, pts, r, closed=True, n=6, layer='Lower'):
    """Round cord along a path: piping, seams, rims, chains."""
    bm = bmesh.new()
    rows, count = [], len(pts)
    for i, p in enumerate(pts):
        p = Vector(p)
        q = Vector(pts[(i + 1) % count] if closed or i + 1 < count else pts[i])
        o = Vector(pts[i - 1] if closed or i else pts[i])
        d = (q - o).normalized()
        side = d.cross(Vector((0, 0, 1)))
        side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
        up = side.cross(d).normalized()
        rows.append([bm.verts.new(p + (side * math.cos(t) + up * math.sin(t)) * r) for t in (k * 2 * math.pi / n for k in range(n))])
    for i in range(count if closed else count - 1):
        a, b = rows[i], rows[(i + 1) % count]
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    commit(layer, bm, mat)


def turned(mat, x, y, profile, n=40, flutes=0, depth=0.0, layer='Lower', stretch=(1, 1), square=2.0):
    """Turned on a lathe: (radius, height) from bottom to top. Flutes or pleats run upwards; square > 2 makes it boxier."""
    bm = bmesh.new()
    n = flutes * 4 if flutes else n
    rows = []
    for r, z in profile:
        row = []
        for i in range(n):
            a = i * 2 * math.pi / n
            ca, sa = math.cos(a), math.sin(a)
            k = (abs(ca) ** square + abs(sa) ** square) ** (-1 / square)
            rr = max(r, 1e-4) * k + (depth * math.cos(a * flutes) if flutes and r > depth * 3 else 0)
            row.append(bm.verts.new((x + ca * rr * stretch[0], y + sa * rr * stretch[1], z)))
        rows.append(row)
    for p, q in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]))
    commit(layer, bm, mat)


def soft(mat, x, y, z0, sx, sy, sz, rot=0.0, puff=0.0, edge=5.0, crease=0.004, pinch=False, pipe=None, lean=0.0, cuts=8, seed=0.0):
    """A stuffed cushion. pinch: thrown pillow with pointed corners. pipe: colour of the cord sewn round its edges. lean: tipped back, degrees."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=max(4, cuts - 2), use_grid_fill=True)
    half = Vector((sx / 2, sy / 2, sz / 2))
    m = Matrix.Translation((x, y, z0 + sz / 2)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Rotation(math.radians(lean), 4, 'X')
    # The flat direction of the cushion (its thickness).
    thin = min(range(3), key=lambda i: half[i])
    u, v = [i for i in range(3) if i != thin]

    def shape(p):
        p = Vector(p)
        q = p * (max(abs(c) for c in p) / (sum(abs(c) ** edge for c in p) ** (1 / edge)))
        a, b = q[u], q[v]
        if pinch:
            q[thin] *= max(0.1, (max(0, 1 - abs(a) ** 3.2) * max(0, 1 - abs(b) ** 3.2)) ** 0.5)
            q[u] *= 1 - 0.07 * (1 - b * b)
            q[v] *= 1 - 0.07 * (1 - a * a)
        else:
            q[thin] *= 1 + puff * (1 - a * a) * (1 - b * b)
        return Vector((q.x * half.x, q.y * half.y, q.z * half.z))

    for w in bm.verts:
        w.co = shape(w.co)
    bm.normal_update()
    for w in bm.verts:
        at = w.co + Vector((x, y, seed * 7.3 + x * 3))
        # Long soft folds plus small dents.
        fold = noise.noise(Vector((at.x * 5, at.y * 5, at.z * 9))) + 0.6 * noise.noise(at * 14)
        w.co += w.normal * fold * crease
    commit('Lower', bm, mat, m)
    if pipe:
        for level in ((0.0,) if pinch else (-0.62, 0.62)):
            pts = []
            for i in range(32):
                a = i * 2 * math.pi / 32
                ca, sa = math.cos(a), math.sin(a)
                k = 1 / max(abs(ca), abs(sa))
                p = [0, 0, 0]
                p[u], p[v], p[thin] = ca * k, sa * k, level
                q = shape(p)
                pts.append(m @ (q * 1.004))
            tube(pipe, pts, 0.0055, n=4)


def cloth(mat, x, y, rot, x0, x1, w, top, drop, foot=0.0, crease=0.01, seed=0.0, thick=0.02, step=0.045, fringe=False):
    """Bedding laid over a mattress: runs along local +X from x0 to x1, hangs `drop` down the sides and `foot` over the end."""
    bm = bmesh.new()
    m = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')
    r = 0.05
    hw = w / 2

    def over(s, edge, fall):
        """Along the cloth: flat, round the edge, then straight down. Returns (outwards, down)."""
        d = abs(s) - (edge - r)
        if d <= 0:
            return s, 0.0
        arc = r * math.pi / 2
        t = min(d, arc) / r
        return math.copysign(edge - r + r * math.sin(t), s), r * (1 - math.cos(t)) + max(0, d - arc)

    ls = max(4, int((x1 - x0 + foot) / step))
    ws = max(8, int((w + 2 * drop) / step))
    rows = []
    for i in range(ls + 1):
        a = x0 + (x1 - x0 + foot) * i / ls
        ox, dx = over(a, x1, foot) if foot else (a, 0.0)
        row = []
        for j in range(ws + 1):
            s = -(hw + drop) + (w + 2 * drop) * j / ws
            oy, dy = over(s, hw, drop)
            n1 = noise.noise(Vector((a * 3.1 + seed, s * 2.3, 1.7)))
            n2 = abs(noise.noise(Vector((a * 6.0 + s * 2.5, s * 6.0 - a * 2.0, seed))))
            z = top - max(dx, dy) + 0.45 * min(dx, dy) + (n1 * 1.1 - n2 * 1.6) * crease * (1 if max(dx, dy) < 0.03 else 0.2)
            # Hanging parts gather into folds, more towards the hem.
            if dy > 0.02:
                oy += math.copysign((0.5 + 0.5 * math.sin(a * 21 + 2.2 * noise.noise(Vector((a * 2, seed, 0))))) * 0.03 * min(1, dy / 0.2) + 0.006, s)
            px = ox
            if dx > 0.02:
                px += (0.5 + 0.5 * math.sin(s * 19 + seed)) * 0.028 * min(1, dx / 0.2) + 0.006
            row.append(bm.verts.new((px, oy, z)))
        rows.append(row)
    for p, q in zip(rows, rows[1:]):
        for j in range(ws):
            bm.faces.new((p[j], q[j], q[j + 1], p[j + 1]))
    # Rolled hem along the free edges.
    hems = [[m @ v.co for v in rows[0]], [m @ v.co for v in rows[-1]], [m @ row[0].co for row in rows], [m @ row[-1].co for row in rows]]
    bm.normal_update()
    commit('Lower', bm, mat, m)
    for h in hems:
        tube(mat, h, thick / 2, closed=False, n=4)
    if fringe:
        for h in (hems[2], hems[3]):
            for p, q in zip(h, h[1:]):
                for k in (0.25, 0.75):
                    e = p.lerp(q, k)
                    tube(mat, [e, e + Vector((0.003, 0, -0.035)), e + Vector((-0.002, 0.003, -0.07))], 0.0035, closed=False, n=3)


def shade(x, y, z0, z1, r0, r1):
    """Pleated linen lampshade with a brass rim at both ends."""
    turned('Shade', x, y, [(r0 + (r1 - r0) * k / 5, z0 + (z1 - z0) * k / 5) for k in range(6)], flutes=max(24, int(r0 * 260)), depth=0.0028)
    for r, z in ((r0, z0), (r1, z1)):
        ring('Brass', x, y, z, r + 0.001, 0.0045, layer='Lower', n=48, m=6)
    ball('Lamp', x, y, (z0 + z1) / 2, 0.04, 1.2)
    cyl('Brass', x, y, z1 - 0.02, z1 + 0.03, 0.006, n=8)
    ball('Brass', x, y, z1 + 0.035, 0.012)


# ---------------------------------------------------------------- furniture


def curtain(axis, at, a, b, z1=CUT):
    """Gathered curtain: a zig-zag strip. Runs to the cut in Lower and on to the ceiling in Upper."""
    n = max(12, int(abs(b - a) / 0.018))
    for z0, zt, lay in ((0.06, z1, 'Lower'), (z1, CEIL, 'Upper')):
        bm = bmesh.new()
        rows = []
        for z in (z0, zt):
            row = []
            for i in range(n + 1):
                u = a + (b - a) * i / n
                off = at + 0.045 * math.sin(i * math.pi / 3.2) + 0.012 * math.sin(i * 0.9 + 1)
                row.append(bm.verts.new((u, off, z) if axis == 'x' else (off, u, z)))
            rows.append(row)
        for i in range(n):
            bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
        commit(lay, bm, 'Curtain')


def art(mat, axis, at, c, z, w, h, side):
    """Framed picture on a wall; side = +1/-1 is the direction it faces."""
    d = 0.03 * side
    for m, g, dd in (('Black', 0.025, d), (mat, 0.0, d * 1.25)):
        if axis == 'x':
            box(m, c - w / 2 - g, at, z - g, c + w / 2 + g, at + dd, z + h + g)
        else:
            box(m, at, c - w / 2 - g, z - g, at + dd, c + w / 2 + g, z + h + g)


def plant(x, y, h=1.5, r=0.42, pot=0.2):
    h0 = 0.05 + pot * 1.9
    turned('Pot', x, y, [(0, 0.05), (pot * 0.72, 0.05), (pot * 0.8, 0.07), (pot * 0.98, h0 - 0.05), (pot, h0 - 0.045), (pot * 1.02, h0 - 0.01), (pot, h0), (pot * 0.92, h0), (pot * 0.9, h0 - 0.04)], flutes=22, depth=0.004)
    cyl('Soil', x, y, h0 - 0.06, h0 - 0.035, pot * 0.91)
    cyl('Walnut', x, y, 0.3, h * 0.62, 0.018, n=8)
    bm = bmesh.new()
    for i in range(72):
        a = i * 2.39996
        lift = i / 72
        length = r * (1.15 - 0.45 * lift) * (0.8 + 0.4 * rng.random())
        tilt = 0.15 + 0.95 * lift
        root = Vector((0, 0, h * (0.42 + 0.35 * lift)))
        d = Vector((math.cos(a) * math.cos(tilt), math.sin(a) * math.cos(tilt), math.sin(tilt)))
        side = d.cross(Vector((0, 0, 1))).normalized() * length * 0.2
        rib = [root + d * length * k - Vector((0, 0, length * 0.3 * k * k)) for k in (0.0, 0.3, 0.65, 1.0)]
        left, right = [bm.verts.new(rib[1] + side), bm.verts.new(rib[2] + side * 0.8)], [bm.verts.new(rib[1] - side), bm.verts.new(rib[2] - side * 0.8)]
        mid = [bm.verts.new(p - Vector((0, 0, length * 0.05))) for p in rib]
        for e in (left, right):
            for face in ((mid[0], e[0], mid[1]), (mid[1], e[0], e[1], mid[2]), (mid[2], e[1], mid[3])):
                bm.faces.new(face if e is left else face[::-1])
    commit('Plants', bm, 'Leaf', Matrix.Translation((x, y, 0.1)))


def table_lamp(x, y, z):
    """Turned graphite base on a brass foot, pleated linen shade."""
    cyl('Brass', x, y, z, z + 0.014, 0.068, bevel=0.004, n=36)
    turned('Pot', x, y, [(0.05, z + 0.014), (0.062, z + 0.04), (0.07, z + 0.085), (0.058, z + 0.14), (0.03, z + 0.18), (0.018, z + 0.2), (0.0, z + 0.2)], flutes=18, depth=0.0022)
    cyl('Brass', x, y, z + 0.195, z + 0.3, 0.008, n=12)
    shade(x, y, z + 0.27, z + 0.47, 0.14, 0.105)
    GLOW.append((x, y, z + 0.52, 9))
    GLOW.append((x, y, z + 0.2, 5))


def pendant(x, y, z, r=0.17):
    ball('Lamp', x, y, z, r, 0.85, layer='Upper', sub=3)
    GLOW.append((x, y, z - r - 0.05, 16))
    cyl('Brass', x, y, z + r * 0.8, CEIL, 0.007, n=8, layer='Upper')


def ring(mat, x, y, z, r, tube, layer='Upper', n=72, m=8):
    bm = bmesh.new()
    rows = []
    for i in range(n):
        a = i * 2 * math.pi / n
        rows.append([bm.verts.new((math.cos(a) * (r + tube * math.cos(t)), math.sin(a) * (r + tube * math.cos(t)), tube * math.sin(t))) for t in (k * 2 * math.pi / m for k in range(m))])
    for i in range(n):
        p, q = rows[i], rows[(i + 1) % n]
        for k in range(m):
            bm.faces.new((p[k], q[k], q[(k + 1) % m], p[(k + 1) % m]))
    commit(layer, bm, mat, Matrix.Translation((x, y, z)))


def chandelier(x, y, rings):
    """Brass hoops with a glowing underside, hung on fine wires."""
    for r, z in rings:
        ring('Brass', x, y, z, r, 0.022)
        ring('Lamp', x, y, z - 0.018, r, 0.016)
        for k in range(3):
            a = k * 2.094 + r * 5
            cyl('Brass', x + math.cos(a) * r, y + math.sin(a) * r, z, CEIL, 0.0025, n=6, layer='Upper')
        for k in range(4):
            a = k * math.pi / 2
            GLOW.append((x + math.cos(a) * r, y + math.sin(a) * r, z - 0.07, 13 * r))
    cyl('Brass', x, y, CEIL - 0.03, CEIL, 0.13, n=32, layer='Upper')


def flowers(x, y, z):
    """White blossom on thin stems, standing in the vase below."""
    for k in range(15):
        a, lift = k * 2.4, 0.14 + 0.2 * rng.random()
        r = 0.03 + 0.11 * rng.random()
        ball('White', x + math.cos(a) * r, y + math.sin(a) * r, z + lift, 0.024 + 0.014 * rng.random(), 0.8, sub=2)
        cyl('Leaf', x + math.cos(a) * r * 0.6, y + math.sin(a) * r * 0.6, z - 0.02, z + lift, 0.003, n=5)


def mirror(axis, at, c, w, z0, z1, side):
    """Wall mirror in a slim brass frame. The website lays a true reflection over the glass (VanityMirror.tsx)."""
    f, d = 0.022, 0.03 * side
    for m, a, b, lo, hi, dd in (('Mirror', c - w / 2, c + w / 2, z0, z1, d * 0.5), ('Brass', c - w / 2 - f, c - w / 2, z0 - f, z1 + f, d), ('Brass', c + w / 2, c + w / 2 + f, z0 - f, z1 + f, d),
                                ('Brass', c - w / 2, c + w / 2, z0 - f, z0, d), ('Brass', c - w / 2, c + w / 2, z1, z1 + f, d)):
        y0, y1 = sorted((at, at + dd))
        if axis == 'x':
            box(m, a, y0, lo, b, y1, hi)
        else:
            box(m, y0, a, lo, y1, b, hi)


def panels(axis, at, a, b, n, side):
    """Classic wall mouldings: slim raised frames along a wall."""
    w = (b - a) / n
    for i in range(n):
        p, q = a + i * w + 0.1, a + (i + 1) * w - 0.1
        for u0, u1, z0, z1 in ((p, q, 0.28, 0.31), (p, q, 1.95, 1.98), (p, p + 0.03, 0.31, 1.95), (q - 0.03, q, 0.31, 1.95)):
            y0, y1 = sorted((at, at + 0.018 * side))
            if axis == 'x':
                box('Trim', u0, y0, z0, u1, y1, z1, 0.004)
            else:
                box('Trim', y0, u0, z0, y1, u1, z1, 0.004)


def dining_chair(x, y, rot):
    b, c, at = group(x, y, rot)
    soft('Navy', *at(0, 0), 0.41, 0.49, 0.48, 0.1, rot, puff=0.25, pipe='Navy', cuts=6, crease=0.002)
    soft('Navy', *at(0, 0.215), 0.5, 0.46, 0.085, 0.36, rot, puff=0.35, pipe='Navy', lean=-6, cuts=6, crease=0.002)
    b('Black', 0, 0, 0.385, 0.43, 0.42, 0.03, 0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            c('Black', sx * 0.19, sy * 0.19, 0.075, 0.39, 0.011, r2=0.017, n=12)
            c('Brass', sx * 0.19, sy * 0.19, 0.05, 0.078, 0.0115, n=12)


def bed(x, y, rot, w, fabric='Teal'):
    """Headboard at the local origin, bed runs along local +X."""
    b, c, at = group(x, y, rot)
    b('Cabinet', 1.05, 0, 0.12, 2.06, w + 0.08, 0.17, 0.015)
    b('Brass', 1.05, 0, 0.292, 2.065, w + 0.085, 0.01)
    # Headboard: upholstered channels in a slim frame.
    wide = w + 0.5
    n = round(wide / 0.135)
    b('Cabinet', 0.025, 0, 0.1, 0.05, wide + 0.04, 1.12, 0.008)
    for i in range(n):
        soft(fabric, *at(0.085, -wide / 2 + wide / n * (i + 0.5)), 0.14, 0.1, wide / n - 0.003, 1.05, rot, edge=4.0, crease=0.0012, cuts=5)
    # Mattress, wrinkled duvet turned back at the pillows, coverlet and a knitted throw.
    soft('White', *at(1.1, 0), 0.29, 1.98, w, 0.24, rot, edge=9.0, pipe='White', cuts=8, crease=0.002)
    cloth('Linen', x, y, rot, 0.72, 2.1, w + 0.03, 0.575, 0.26, foot=0.24, crease=0.016, seed=w)
    cloth('White', x, y, rot, 0.6, 0.84, w + 0.05, 0.597, 0.2, crease=0.01, seed=w + 3, thick=0.026)
    cloth(fabric, x, y, rot, 1.42, 1.98, w + 0.07, 0.597, 0.24, crease=0.008, seed=w + 5, thick=0.02)
    cloth('Gold', x, y, rot, 1.58, 1.84, w + 0.09, 0.616, 0.15, crease=0.006, seed=w + 8, thick=0.016, fringe=True)
    for s in (-1, 1):
        k = s * w * 0.245
        soft('White', *at(0.44, k), 0.53, 0.46, w * 0.45, 0.19, rot + s * 2, pinch=True, crease=0.007, pipe='White', seed=s, cuts=10)
        soft('Linen', *at(0.3, k * 1.02), 0.6, 0.2, w * 0.44, 0.44, rot - s * 2, pinch=True, crease=0.007, pipe='Linen', seed=s + 4, cuts=10)
        soft(fabric, *at(0.5, k * 0.86), 0.64, 0.17, 0.46, 0.44, rot + s * 5, pinch=True, crease=0.005, pipe=fabric, seed=s + 9, cuts=10)
        # Bedside table: two drawers with brass pulls, a book and a glass of water.
        b('Cabinet', 0.24, s * (w / 2 + 0.4), 0.18, 0.4, 0.46, 0.33, 0.008)
        b('Marble', 0.24, s * (w / 2 + 0.4), 0.51, 0.42, 0.48, 0.012, 0.004)
        for z in (0.2, 0.355):
            b('Cabinet', 0.447, s * (w / 2 + 0.4), z, 0.016, 0.44, 0.145, 0.003)
            b('Brass', 0.462, s * (w / 2 + 0.4), z + 0.11, 0.014, 0.16, 0.008, 0.002)
        table_lamp(*at(0.18, s * (w / 2 + 0.4)), 0.522)
        b('Book' if s > 0 else 'Trim', 0.36, s * (w / 2 + 0.33), 0.522, 0.14, 0.2, 0.022, 0.002, turn=s * 12)
    soft('Gold', *at(0.62, 0), 0.625, 0.15, 0.6, 0.27, rot, pinch=True, crease=0.004, pipe='Gold', seed=2, cuts=10)


def wardrobe(x0, x1, y0, y1, doors):
    box('Walnut', x0, y0, 0.05, x1, y1, CUT - 0.02, 0.006)
    w = (x1 - x0) / doors
    for i in range(doors):
        box('Trim', x0 + i * w + 0.008, y0 - 0.02, 0.12, x0 + (i + 1) * w - 0.008, y0, CUT - 0.05, 0.004)
        hx = x0 + (i + (0.93 if i % 2 == 0 else 0.07)) * w
        box('Brass', hx - 0.008, y0 - 0.045, 0.9, hx + 0.008, y0 - 0.02, 1.3)


def toilet(x, y, rot):
    """Back to wall: slim cistern panel, rounded bowl, soft-close seat, flush plate."""
    b, c, at = group(x, y, rot)
    b('Ceramic', 0, 0.09, 0.05, 0.4, 0.17, 0.98, 0.02, seg=3)
    b('Steel', 0, 0.0, 0.84, 0.2, 0.012, 0.13, 0.005)
    soft('Ceramic', *at(0, -0.2), 0.1, 0.35, 0.52, 0.33, rot, edge=3.2, crease=0, cuts=8)
    soft('Ceramic', *at(0, -0.22), 0.41, 0.37, 0.5, 0.035, rot, edge=3.6, crease=0, cuts=8)
    soft('White', *at(0, -0.21), 0.447, 0.375, 0.5, 0.028, rot, edge=3.6, crease=0, cuts=8)


def bathtub(x, y, lx, ly):
    """Freestanding oval bath, hollow, with a rolled rim and a brass waste."""
    prof = [(0.86, 0.05), (0.9, 0.08), (0.93, 0.25), (0.97, 0.45), (1.0, 0.585), (1.005, 0.61), (0.985, 0.622), (0.95, 0.612), (0.93, 0.57), (0.9, 0.4), (0.84, 0.24), (0.7, 0.18), (0.4, 0.165), (0.0, 0.16)]
    turned('Ceramic', x, y, prof, n=64, stretch=(lx / 2, ly / 2), square=2.9)
    cyl('Brass', x, y, 0.162, 0.17, 0.035, n=24)


def towel(x, y, z, sx, sy, k=3):
    """A pile of folded towels."""
    for i in range(k):
        soft('Linen' if i % 2 else 'White', x + 0.004 * (i % 2), y, z + i * 0.045, sx, sy, 0.048, i * 1.5, edge=6.0, crease=0.004, seed=i, cuts=6)


def vanity(x0, x1, y0, y1):
    """Against a wall at y1, facing -Y."""
    box('Cabinet', x0, y0, 0.35, x1, y1, 0.82, 0.008)
    box('Marble', x0 - 0.02, y0 - 0.02, 0.82, x1 + 0.02, y1, 0.86, 0.006)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    cyl('Ceramic', cx, cy - 0.02, 0.86, 0.97, 0.16, 0.2, n=32, bevel=0.012)
    cyl('Black', cx, y1 - 0.08, 0.86, 1.14, 0.013, n=10)
    box('Black', cx - 0.012, y1 - 0.24, 1.12, cx + 0.012, y1 - 0.07, 1.145, 0.004)
    box('Brass', x0 + 0.1, y1 - 0.02, 1.14, x1 - 0.1, y1 - 0.005, 2.06, 0.006)
    box('Mirror', x0 + 0.12, y1 - 0.026, 1.16, x1 - 0.12, y1 - 0.02, 2.04)
    towel(x1 - 0.2, y0 + 0.24, 0.86, 0.26, 0.3)
    # Drawer fronts with brass pulls, soap and a sprig in a vase.
    for i in range(2):
        for z in (0.37, 0.6):
            u0, u1 = x0 + (x1 - x0) * i / 2 + 0.006, x0 + (x1 - x0) * (i + 1) / 2 - 0.006
            box('Cabinet', u0, y0 - 0.014, z, u1, y0, z + 0.205, 0.003)
            box('Brass', (u0 + u1) / 2 - 0.09, y0 - 0.026, z + 0.165, (u0 + u1) / 2 + 0.09, y0 - 0.013, z + 0.174, 0.002)
    for k, (m, h) in enumerate((('Pot', 0.15), ('Brass', 0.12))):
        turned(m, x0 + 0.1 + k * 0.085, y1 - 0.14, [(0.0, 0.86), (0.03, 0.86), (0.032, 0.87), (0.032, 0.86 + h * 0.7), (0.012, 0.86 + h * 0.8), (0.01, 0.86 + h), (0.0, 0.86 + h)], n=24)


def furnish():
    # Kitchen: tall units, worktop with splashback, wall cupboards, island with stools.
    ky = Y1 - 0.12
    box('Black', -12.6, ky - 0.55, 0.05, -7.42, ky, 0.13)
    n = 8
    for i in range(n):
        w = (12.6 - 7.42) / n
        x = -12.6 + i * w
        box('Trim', x + 0.004, ky - 0.6, 0.13, x + w - 0.004, ky, 0.88, 0.004)
        box('Brass', x + 0.15, ky - 0.622, 0.8, x + w - 0.15, ky - 0.6, 0.815)
        if not 3 <= i <= 4:
            box('Cabinet', x + 0.004, ky - 0.36, 1.48, x + w - 0.004, ky, CUT - 0.01, 0.004)
    box('Marble', -12.6, ky - 0.63, 0.88, -7.42, ky, 0.92, 0.005)
    box('Marble', -12.6, ky - 0.02, 0.92, -7.42, ky, 1.48)
    box('Steel', -10.62, ky - 0.42, 1.62, -9.42, ky, 1.74, 0.01)
    box('Steel', -10.2, ky - 0.3, 1.74, -9.84, ky, CUT, 0.004)
    box('Screen', -10.44, ky - 0.56, 0.921, -9.6, ky - 0.08, 0.928)
    box('Steel', -8.7, ky - 0.52, 0.915, -7.98, ky - 0.1, 0.924, 0.003)
    cyl('Brass', -8.34, ky - 0.1, 0.92, 1.24, 0.013, n=10)
    box('Brass', -8.352, ky - 0.3, 1.225, -8.328, ky - 0.09, 1.25, 0.004)
    box('Cabinet', -7.4, ky - 0.66, 0.05, -5.75, ky, CUT - 0.01, 0.006)
    box('Steel', -7.36, ky - 0.69, 0.12, -6.62, ky - 0.66, CUT - 0.05, 0.008)
    box('Black', -6.5, ky - 0.68, 0.78, -5.84, ky - 0.66, 1.34, 0.006)
    box('Black', -6.5, ky - 0.68, 1.4, -5.84, ky - 0.66, 1.8, 0.006)
    box('Walnut', -12.0, ky - 0.35, 0.92, -11.6, ky - 0.31, 1.22, 0.01)
    for k in range(3):
        cyl('Pot', -11.35 + k * 0.17, ky - 0.2, 0.92, 1.08 + 0.04 * k, 0.055, bevel=0.008)

    box('Cabinet', -11.6, -7.45, 0.05, -8.7, -6.75, 0.88, 0.006)
    box('Marble', -11.7, -7.75, 0.88, -8.6, -6.68, 0.94, 0.008)
    cyl('Pot', -9.5, -7.15, 0.94, 1.0, 0.2, 0.24, n=32)
    for k, (dx, dy) in enumerate(((0, 0), (0.1, 0.05), (-0.08, 0.07), (0.02, -0.1))):
        ball('Pot' if k % 2 else 'Book', -9.5 + dx, -7.15 + dy, 1.05, 0.06)
    for i in range(4):
        x = -11.2 + i * 0.7
        cyl('Black', x, -8.0, 0.05, 0.07, 0.19)
        cyl('Black', x, -8.0, 0.05, 0.62, 0.02, n=10)
        soft('Cognac', x, -8.0, 0.61, 0.4, 0.4, 0.1, edge=2.6, puff=0.3, pipe='Cognac', cuts=7, crease=0.0015)
        ring('Brass', x, -8.0, 0.28, 0.13, 0.008, layer='Lower', n=36)
        box('Brass', x - 0.13, -8.004, 0.276, x + 0.13, -7.996, 0.284)
    for x in (-11.1, -10.15, -9.2):
        pendant(x, -7.2, 2.25, 0.14)

    for x in (-11.95, -11.35, -10.75, -9.15, -8.55, -7.95):  # light under the wall cupboards
        box('Strip', x - 0.27, ky - 0.2, 1.466, x + 0.27, ky - 0.17, 1.478)
        WASH.append((x, ky - 0.19, 1.45, 0.54, 0.03, 5))
    box('Walnut', -12.0, ky - 0.34, 0.92, -11.7, ky - 0.05, 0.945, 0.006)
    cyl('Steel', -10.2, ky - 0.35, 0.928, 1.06, 0.1, n=32, bevel=0.01)

    # Dining: table for six by the corner windows.
    box('Marble', -12.15, -12.1, 0.71, -11.15, -9.7, 0.755, 0.015)
    for y in (-11.6, -10.2):
        box('Cabinet', -11.95, y - 0.05, 0.05, -11.35, y + 0.05, 0.71, 0.01)
    for y in (-11.65, -10.9, -10.15):
        dining_chair(-12.45, y, 90)
        dining_chair(-10.85, y, -90)
    cyl('Pot', -11.65, -10.9, 0.755, 0.97, 0.06, 0.075, bevel=0.01)
    # Three rings of light over the dining table, two over the lounge.
    chandelier(-11.65, -10.9, ((0.62, 2.12), (0.44, 2.34), (0.27, 2.55)))
    chandelier(-7.7, -11.0, ((0.75, 2.5), (0.5, 2.68)))
    flowers(-11.65, -10.9, 0.95)

    for y in (-11.65, -10.9, -10.15):  # places laid for dinner
        for s in (-1, 1):
            cyl('Ceramic', -11.65 + s * 0.31, y, 0.755, 0.768, 0.125, 0.135, n=36)
            cyl('Pot', -11.65 + s * 0.31, y, 0.768, 0.79, 0.07, 0.085, n=32)
            cyl('Window', -11.65 + s * 0.13, y + 0.14, 0.757, 0.9, 0.028, 0.035, n=20, layer='Glass')
    for k, y in enumerate((-11.28, -10.5)):
        cyl('Brass', -11.65, y, 0.755, 0.93 + 0.05 * k, 0.012, n=12)
        cyl('White', -11.65, y, 0.93 + 0.05 * k, 1.12 + 0.05 * k, 0.011, n=12)

    # Living: sofa facing the media wall, chaise, armchair, rug.
    box('Rug', -9.7, -12.85, 0.05, -6.1, -9.35, 0.068, 0.006)
    b, c, at = group(-9.2, -11.1, -90)  # local +Y points west (sofa back), local X runs along the sofa
    # Frame on brass feet; every cushion is its own piped piece.
    b('Cabinet', 0, 0.02, 0.13, 2.9, 0.86, 0.05, 0.01)
    for sx in (-1.38, 0, 1.38):
        for sy in (-0.36, 0.4):
            c('Brass', sx, sy, 0.068, 0.135, 0.014, r2=0.02, n=16)
    soft('Teal', *at(0, 0.0), 0.17, 2.98, 0.96, 0.24, -90, edge=10.0, crease=0.002, pipe='Teal', cuts=12)
    for i in range(3):  # the back, sewn from three panels
        soft('Teal', *at((i - 1) * 0.99, 0.41), 0.24, 0.985, 0.2, 0.62, -90, edge=6.5, crease=0.003, pipe='Teal', cuts=10, seed=i)
    for s in (-1, 1):
        soft('Teal', *at(s * 1.42, -0.02), 0.18, 0.2, 0.98, 0.46, -90, edge=6.0, crease=0.003, pipe='Teal', cuts=10, seed=s)
    for i in (-1, 0, 1):
        soft('Teal', *at(i * 0.875, -0.1), 0.395, 0.865, 0.82, 0.19, -90, puff=0.22, edge=7.0, crease=0.005, pipe='Teal', cuts=12, seed=i + 3)
        soft('Teal', *at(i * 0.875, 0.24), 0.55, 0.84, 0.22, 0.44, -90 + i, puff=0.3, edge=5.0, crease=0.008, pipe='Teal', lean=-9, cuts=12, seed=i + 7)
    for x, m, t, k in ((-1.1, 'Gold', 8, 0.46), (-0.7, 'Boucle', -6, 0.4), (1.08, 'Navy', -9, 0.46)):
        soft(m, *at(x, 0.04), 0.58, k, 0.17, k, -90 + t, pinch=True, pipe=m, lean=-16, crease=0.005, seed=x, cuts=10)
    soft('Teal', *at(0.99, -0.86), 0.17, 0.98, 0.9, 0.24, -90, edge=10.0, crease=0.002, pipe='Teal', cuts=10)
    soft('Teal', *at(0.99, -0.86), 0.395, 0.96, 0.88, 0.17, -90, puff=0.2, edge=7.0, crease=0.005, pipe='Teal', cuts=12, seed=11)
    # Woven border and fringe on the rug.
    for x0, y0, x1, y1 in ((-9.62, -12.77, -9.59, -9.43), (-6.21, -12.77, -6.18, -9.43), (-9.62, -12.77, -6.18, -12.74), (-9.62, -9.46, -6.18, -9.43)):
        box('Navy', x0, y0, 0.066, x1, y1, 0.0715, 0.002)
    for i in range(116):
        for y, s in ((-12.85, -1), (-9.35, 1)):
            box('Linen', -9.69 + i * 0.031, y, 0.052, -9.69 + i * 0.031 + 0.011, y + s * (0.055 + 0.01 * (i % 3)), 0.059)
    cyl('Marble', -7.55, -11.0, 0.38, 0.415, 0.52, n=48, bevel=0.008)
    turned('Brass', -7.55, -11.0, [(0.2, 0.068), (0.21, 0.075), (0.2, 0.16), (0.22, 0.26), (0.29, 0.372), (0.29, 0.38)], flutes=36, depth=0.006)
    cyl('Cabinet', -7.2, -11.75, 0.3, 0.33, 0.27, n=32, bevel=0.006)
    cyl('Black', -7.2, -11.75, 0.068, 0.3, 0.02, n=10)
    box('Book', -7.72, -11.12, 0.415, -7.44, -10.9, 0.445, 0.004, rot=0.3)
    box('Trim', -7.7, -11.1, 0.445, -7.48, -10.93, 0.468, 0.004, rot=0.1)
    cyl('Pot', -7.42, -10.75, 0.415, 0.54, 0.045, 0.055, bevel=0.008)
    b, c, at = group(-7.35, -9.35, 8)  # armchair, back to the north
    soft('Boucle', *at(0, 0.02), 0.19, 0.78, 0.76, 0.2, 8, edge=7.0, crease=0.003, pipe='Boucle', cuts=9)
    soft('Boucle', *at(0, -0.03), 0.37, 0.6, 0.64, 0.15, 8, puff=0.3, edge=5.5, crease=0.005, pipe='Boucle', cuts=10, seed=2)
    soft('Boucle', *at(0, 0.32), 0.34, 0.76, 0.19, 0.52, 8, puff=0.2, edge=4.5, crease=0.004, pipe='Boucle', lean=-8, cuts=10, seed=5)
    for s in (-1, 1):
        soft('Boucle', *at(s * 0.37, 0.0), 0.3, 0.15, 0.74, 0.33, 8, edge=4.5, crease=0.003, pipe='Boucle', cuts=8, seed=s)
        for sy in (-0.28, 0.3):
            c('Brass', s * 0.3, sy, 0.05, 0.21, 0.011, r2=0.017, n=14)
    soft('Teal', *at(0.02, 0.14), 0.5, 0.42, 0.15, 0.4, 14, pinch=True, pipe='Teal', lean=-18, crease=0.005, seed=8, cuts=10)
    # Marble slab framed in brass around the screen, pale slats on either side.
    for lay, z0, z1 in (('Lower', 0.6, CUT - 0.001), ('Upper', CUT, CEIL - 0.17)):
        box('Marble', SPLIT_X - 0.125, -12.05, z0, SPLIT_X - 0.055, -9.95, z1, layer=lay)
        for y in (-12.07, -9.95):
            box('Brass', SPLIT_X - 0.13, y, z0, SPLIT_X - 0.055, y + 0.02, z1, layer=lay)
    # Tall mirror beside it, in a brass frame.
    mirror('y', SPLIT_X - 0.06, -7.6, 1.7, 0.12, 2.04, -1)
    # Media wall: timber slats, floating unit, screen.
    for i in range(32):
        y = -12.7 + i * 0.085
        box('Walnut', SPLIT_X - 0.1, y, 0.05, SPLIT_X - 0.06, y + 0.055, CUT - 0.002)
        box('Walnut', SPLIT_X - 0.1, y, CUT, SPLIT_X - 0.06, y + 0.055, CEIL, layer='Upper')
    box('Cabinet', SPLIT_X - 0.5, -12.4, 0.26, SPLIT_X - 0.1, -9.6, 0.56, 0.01)
    box('Marble', SPLIT_X - 0.52, -12.42, 0.56, SPLIT_X - 0.1, -9.58, 0.59, 0.004)
    box('Black', SPLIT_X - 0.145, -11.86, 0.92, SPLIT_X - 0.1, -10.14, 1.9, 0.006)
    box('Screen', SPLIT_X - 0.15, -11.84, 0.94, SPLIT_X - 0.145, -10.16, 1.88)
    cyl('Pot', SPLIT_X - 0.3, -9.85, 0.59, 0.86, 0.05, 0.075, bevel=0.01)
    box('Book', SPLIT_X - 0.4, -12.25, 0.59, SPLIT_X - 0.18, -11.98, 0.64, 0.004)
    turned('Marble', -9.3, -9.15, [(0.0, 0.05), (0.15, 0.05), (0.155, 0.058), (0.155, 0.085), (0.148, 0.093), (0.0, 0.093)], n=48)
    cyl('Brass', -9.3, -9.15, 0.09, 1.5, 0.0115, n=14)
    for z in (0.1, 0.78, 1.4):
        cyl('Brass', -9.3, -9.15, z, z + 0.035, 0.019, n=18, bevel=0.004)
    shade(-9.3, -9.15, 1.42, 1.72, 0.225, 0.165)
    for k in range(14):
        ball('Brass', -9.18, -9.15, 1.41 - k * 0.012, 0.0035, sub=1)
    GLOW.append((-9.3, -9.15, 1.8, 16))
    GLOW.append((-9.3, -9.15, 1.34, 16))
    plant(-5.75, -13.0, 1.75, 0.5, 0.22)
    plant(-12.75, -8.6, 1.5, 0.42)
    for a, bb in ((-12.5, -11.9), (-5.75, -5.15)):
        curtain('x', -13.28, a, bb)
    curtain('y', -13.28, -6.9, -6.3)
    curtain('y', -13.28, -12.5, -11.9)

    # Books, a tray and dried branches; light behind the timber wall and under the media unit.
    for k in range(9):
        h = 0.2 + 0.05 * ((k * 7) % 4) / 3
        box(('Book', 'Trim', 'Walnut', 'Black', 'Cognac')[k % 5], SPLIT_X - 0.36, -12.2 + k * 0.045, 0.59, SPLIT_X - 0.18, -12.162 + k * 0.045, 0.59 + h, 0.003)
    cyl('Brass', -7.62, -10.72, 0.415, 0.425, 0.17, n=48)
    for k in range(3):
        cyl('White', -7.68 + k * 0.06, -10.74 + 0.04 * (k % 2), 0.425, 0.5 + 0.03 * k, 0.022, n=20)
    box('Strip', SPLIT_X - 0.14, -12.3, 0.25, SPLIT_X - 0.12, -9.7, 0.258)
    WASH.append((SPLIT_X - 0.2, -11.0, 0.24, 0.05, 2.6, 7))
    b, c, at = group(-9.2, -11.1, -90)
    # Knitted throw folded over the chaise.
    cloth('Gold', *at(0.99, -0.86), -90, -0.2, 0.28, 0.98, 0.585, 0.2, crease=0.006, seed=4, thick=0.016, fringe=True)

    # Hall.
    box('Cabinet', -3.6, Y1 - 0.48, 0.72, -2.0, Y1 - 0.13, 0.76, 0.008)
    for x in (-3.5, -2.1):
        box('Black', x - 0.012, Y1 - 0.46, 0.05, x + 0.012, Y1 - 0.15, 0.72)
    art('Art1', 'x', Y1 - 0.12, -2.8, 1.1, 1.0, 0.8, -1)
    table_lamp(-3.35, Y1 - 0.3, 0.76)
    cyl('Pot', -2.3, Y1 - 0.3, 0.76, 0.98, 0.06, 0.08, bevel=0.01)
    box('Rug', -2.6, -5.95, 0.05, 2.4, -5.15, 0.062, 0.004)
    mirror('x', HALL_Y + 0.06, 2.75, 1.9, 0.12, 2.04, 1)
    chandelier(0.0, -5.5, ((0.42, 2.45), (0.28, 2.62)))
    flowers(-2.3, Y1 - 0.3, 0.96)
    panels('x', HALL_Y + 0.06, -4.7, -1.4, 3, 1)
    panels('x', Y1 - 0.12, -1.8, 2.7, 4, -1)

    # Main bedroom.
    box('WallSage', SPLIT_X + 0.06, Y0, 0.11, SPLIT_X + 0.075, BED_Y - 0.06, CUT - 0.002)
    box('WallSage', SPLIT_X + 0.06, Y0, CUT, SPLIT_X + 0.075, BED_Y - 0.06, CEIL, layer='Upper')
    for k in range(15):
        y = -12.88 + k * 0.255
        if y + 0.25 < BED_Y - 0.06:
            box('Walnut', SPLIT_X + 0.075, y, 0.12, SPLIT_X + 0.095, y + 0.24, CUT - 0.002, 0.004)
            box('Walnut', SPLIT_X + 0.075, y, CUT, SPLIT_X + 0.095, y + 0.24, CEIL - 0.1, 0.004, layer='Upper')
    box('Strip', SPLIT_X + 0.1, -12.55, 1.2, SPLIT_X + 0.12, -10.15, 1.21)
    box('Rug', -4.0, -12.7, 0.05, -1.9, -9.95, 0.066, 0.005)
    bed(SPLIT_X + 0.08, -11.35, 0, 1.8)
    wardrobe(-3.55, -1.25, BED_Y - 0.68, BED_Y - 0.07, 4)
    box('Cabinet', -0.52, -12.6, 0.2, -0.07, -11.1, 0.76, 0.01)
    for i in range(3):
        for z in (0.24, 0.5):
            box('Trim', -0.54, -12.57 + i * 0.49, z, -0.52, -12.12 + i * 0.49, z + 0.23, 0.004)
    art('Art2', 'y', -0.06, -11.85, 1.05, 0.75, 0.95, -1)
    cyl('Pot', -0.3, -11.3, 0.76, 0.96, 0.06, 0.08, bevel=0.01)
    b, c, at = group(-1.0, -12.75, 35)
    soft('Teal', *at(0, 0), 0.05, 0.52, 0.52, 0.42, 35, edge=2.8, pipe='Teal', crease=0.002, puff=0.1)
    curtain('x', -13.28, -3.95, -3.45)
    curtain('x', -13.28, -0.65, -0.12)

    chandelier(-2.7, -11.3, ((0.5, 2.55), (0.32, 2.7)))
    flowers(-0.3, -11.3, 0.94)
    mirror('x', BED_Y - 0.705, -2.4, 1.13, 0.14, 2.03, -1)
    # Second bedroom with a desk.
    box('Rug', 1.75, -12.6, 0.05, 3.9, -10.3, 0.066, 0.005)
    bed(X1 - 0.13, -11.45, 180, 1.5, 'Navy')
    wardrobe(2.3, 4.5, BED_Y - 0.68, BED_Y - 0.07, 4)
    box('Walnut', 0.07, -12.85, 0.72, 0.68, -11.35, 0.755, 0.008)
    for y in (-12.8, -11.4):
        box('Black', 0.1, y - 0.012, 0.05, 0.64, y + 0.012, 0.72)
    dining_chair(0.98, -12.1, -90)
    table_lamp(0.28, -12.6, 0.755)
    box('Steel', 0.25, -12.25, 0.755, 0.48, -11.93, 0.768, 0.003)
    box('Screen', 0.235, -12.25, 0.768, 0.245, -11.93, 0.98)
    art('Art1', 'y', 0.06, -12.1, 1.15, 1.0, 0.75, 1)
    plant(1.0, -9.75 - 3.1, 1.1, 0.3, 0.15)
    curtain('x', -13.28, 0.12, 0.65)
    curtain('x', -13.28, 3.4, 3.95)

    chandelier(2.6, -11.4, ((0.45, 2.55), (0.28, 2.7)))
    mirror('x', BED_Y - 0.705, 3.4, 1.08, 0.14, 2.03, -1)
    # Ensuite: bath, vanity, toilet. Stone wall behind the bath.
    box('Marble', -4.93, HALL_Y - 0.075, 0.05, -1.27, HALL_Y - 0.06, CUT - 0.002)
    box('Marble', -4.93, HALL_Y - 0.075, CUT, -1.27, HALL_Y - 0.06, CEIL, layer='Upper')
    vanity(-4.7, -3.5, HALL_Y - 0.6, HALL_Y - 0.08)
    b, c, at = group(-2.2, HALL_Y - 0.5, 0)
    bathtub(-2.2, HALL_Y - 0.5, 1.72, 0.8)
    towel(-2.86, HALL_Y - 1.18, 0.5, 0.3, 0.34, 2)
    cyl('Walnut', -2.86, HALL_Y - 1.18, 0.05, 0.5, 0.16, 0.2, n=32, bevel=0.01)
    cyl('Brass', -1.5, HALL_Y - 0.16, 0.05, 0.86, 0.014, n=10)
    box('Brass', -1.62, HALL_Y - 0.4, 0.85, -1.59, HALL_Y - 0.14, 0.875, 0.004)
    toilet(-1.45, -8.25, -90)
    box('Rug', -3.0, -8.0, 0.05, -2.0, -7.35, 0.064, 0.004)

    # Shower room.
    box('Marble', X1 - 0.135, BED_Y + 0.06, 0.05, X1 - 0.12, HALL_Y - 0.06, CUT - 0.002)
    box('Marble', X1 - 0.135, BED_Y + 0.06, CUT, X1 - 0.12, HALL_Y - 0.06, CEIL, layer='Upper')
    vanity(1.75, 2.85, HALL_Y - 0.56, HALL_Y - 0.07)
    toilet(2.75, BED_Y + 0.16, 180)
    box('Trim', 3.55, BED_Y + 0.07, 0.05, X1 - 0.135, HALL_Y - 0.07, 0.09, 0.004)
    box('Shower', 3.55, BED_Y + 0.95, 0.09, 3.56, HALL_Y - 0.07, 2.05, layer='Glass')
    box('Black', 3.54, BED_Y + 0.93, 0.05, 3.57, BED_Y + 0.96, 2.06)
    box('Black', 3.54, BED_Y + 0.93, 2.04, 3.57, HALL_Y - 0.07, 2.07)
    cyl('Brass', X1 - 0.2, -7.6, 0.95, 2.06, 0.011, n=10)
    cyl('Brass', X1 - 0.42, -7.6, 2.03, 2.05, 0.13, n=32)
    box('Brass', X1 - 0.42, -7.61, 2.05, X1 - 0.19, -7.59, 2.07)


def core():
    """Lift core and landing, shared by the four homes."""
    L = 'Core'
    box('Stone', -4.7, -4.7, 0, 4.7, 4.7, 0.05, layer=L)
    turn = [Matrix.Rotation(k * math.pi / 2, 4, 'Z') for k in range(4)]
    src = LAYERS[L]
    tmp = bmesh.new()
    LAYERS[L] = tmp
    wall('x', -4.5, -4.7, 2.9, t=0.4, layer=L, upper=None)
    wall('x', -4.5, 3.9, 4.3, t=0.4, layer=L, upper=None)
    box('Walnut', 2.95, -4.66, 0.02, 3.85, -4.6, CUT - 0.03, layer=L)
    box('Brass', -0.62, -2.03, 0.05, 0.62, -2.0, CUT - 0.1, layer=L)
    tmp.to_mesh(_tmp)
    tmp.free()
    LAYERS[L] = src
    for m in turn:
        part = bmesh.new()
        part.from_mesh(_tmp)
        part.transform(m)
        me = bpy.data.meshes.new('part')
        part.to_mesh(me)
        part.free()
        src.from_mesh(me)
        bpy.data.meshes.remove(me)
    box('WallSage', -2, -2, 0.05, 2, 2, CUT - 0.02, layer=L)
    box('Cap', -2, -2, CUT - 0.02, 2, 2, CUT, layer=L)


architecture()
furnish()
core()

# ---------------------------------------------------------------- meshes, UVs, normals


def drop_hidden(name, bm):
    """Faces nobody can ever see would otherwise eat over a third of the light map."""
    gone = []
    for f in bm.faces:
        c, n = f.calc_center_median(), f.normal
        under = n.z < -0.95 and c.z < 0.075
        top = name == 'Upper' and ((n.z > 0.95 and c.z > CEIL - 0.001) or (n.z < -0.95 and abs(c.z - CUT) < 0.002))
        outside = name != 'Core' and ((n.x < -0.95 and c.x < -13.95) or (n.y < -0.95 and c.y < -13.95))
        if under or top or outside:
            gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context='FACES')


home = bpy.data.collections.new('Vista One home')
scene.collection.children.link(home)
OBJ = {}
names = list(MATS)
for lname, bm in LAYERS.items():
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6) if lname == 'Plants' else None
    if lname in ('Lower', 'Upper', 'Core'):
        bm.normal_update()
        drop_hidden(lname, bm)
    # Metre-scale box projection so wood, stone and fabric keep their real size everywhere.
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        tile = TILE[names[f.material_index]]
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        if tile == 0:  # pictures: fit the image to the face
            u, v = (1, 2) if ax == 0 else (0, 2)
            lo = [min(l.vert.co[i] for l in f.loops) for i in (u, v)]
            hi = [max(l.vert.co[i] for l in f.loops) for i in (u, v)]
            for l in f.loops:
                l[uv].uv = [(l.vert.co[i] - lo[k]) / max(1e-4, hi[k] - lo[k]) for k, i in enumerate((u, v))]
            continue
        for l in f.loops:
            c = l.vert.co
            p = (c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)
            # Timber grain runs along the texture's U: turn it upright on vertical faces.
            if ax != 2 and names[f.material_index] == 'Walnut':
                p = (p[1], p[0])
            l[uv].uv = (p[0] / tile, p[1] / tile)
    me = bpy.data.meshes.new(lname)
    bm.to_mesh(me)
    bm.free()
    for m in MATS.values():
        me.materials.append(m)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(38))
    ob = bpy.data.objects.new(lname, me)
    home.objects.link(ob)
    OBJ[lname] = ob
    if lname != 'Plants':
        mod = ob.modifiers.new('WN', 'WEIGHTED_NORMAL')
        mod.keep_sharp = True
        mod.weight = 100
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier='WN')
        ob.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.material_slot_remove_unused()
    ob.select_set(False)
    print('LAYER', lname, 'tris', sum(len(p.vertices) - 2 for p in me.polygons), 'mats', len(ob.data.materials))

LIT = [OBJ['Lower'], OBJ['Upper'], OBJ['Core']]


def unwrap():
    bpy.ops.object.select_all(action='DESELECT')
    for o in LIT:
        o.select_set(True)
        layer = o.data.uv_layers.new(name='Light')
        o.data.uv_layers.active = layer
    bpy.context.view_layer.objects.active = LIT[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0012, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in LIT:
        o.data.uv_layers['UVMap'].active_render = True


# ---------------------------------------------------------------- light

world = bpy.data.worlds.new('Sky')
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value = (0.62, 0.68, 0.92, 1)   # evening sky
bg.inputs[1].default_value = 1.15
SKY = os.path.join(TEX, 'sunset.hdr')
if os.path.exists(SKY):  # photographed sunset (Poly Haven, CC0), turned so its glow sits behind our sun
    nt = world.node_tree
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(SKY)
    turn = nt.nodes.new('ShaderNodeMapping')
    turn.inputs['Rotation'].default_value = (0, 0, math.radians(93.1))
    co = nt.nodes.new('ShaderNodeTexCoord')
    cap = nt.nodes.new('ShaderNodeVectorMath')
    cap.operation = 'MINIMUM'
    cap.inputs[1].default_value = (6, 6, 6)
    nt.links.new(co.outputs['Generated'], turn.inputs['Vector'])
    nt.links.new(turn.outputs['Vector'], env.inputs['Vector'])
    nt.links.new(env.outputs['Color'], cap.inputs[0])
    nt.links.new(cap.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 1.25

lights = bpy.data.collections.new('Lights')
scene.collection.children.link(lights)


def light(kind, name, loc, energy, color=(1, 1, 1), size=1.0, size_y=None, rot=(0, 0, 0)):
    d = bpy.data.lights.new(name, kind)
    d.energy = energy
    d.color = color
    if kind == 'AREA':
        d.shape = 'RECTANGLE'
        d.size, d.size_y = size, size_y or size
    elif kind == 'SUN':
        d.angle = math.radians(size)
    else:
        d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d)
    o.location, o.rotation_euler = loc, rot
    lights.objects.link(o)
    return o


sun = light('SUN', 'Sun', (0, 0, 10), 8.0, (1.0, 0.8, 0.58), 1.0)
sun.rotation_euler = Vector((0.60, 0.74, -0.24)).to_track_quat('-Z', 'Y').to_euler()   # low, from the south-west
WARM = (1.0, 0.87, 0.71)
# Soft fill, as if bounced around by everything that isn't modelled.
for nm, x, y, sx, sy, w in (('Living', -8, -10.9, 5, 3, 26), ('Kitchen', -9.8, -6.7, 4, 1.6, 24), ('Hall', 0, -5.5, 8, 0.7, 26), ('Lobby', 0, -7.6, 1.4, 1.6, 10),
                            ('Main', -2.5, -11.1, 3, 2.6, 15), ('Second', 2.3, -11.1, 3, 2.6, 16), ('Ensuite', -3.1, -7.6, 2.6, 1.4, 22), ('Shower', 2.9, -7.6, 2.4, 1.4, 22)):
    light('AREA', nm, (x, y, CEIL - 0.2), w * 0.16, WARM, sx, sy)
for i, (x0, x1, y0, y1, z) in enumerate(COVES):
    for k, (x, y, sx, sy) in enumerate((((x0 + x1) / 2, y0 - 0.05, x1 - x0, 0.03), ((x0 + x1) / 2, y1 + 0.05, x1 - x0, 0.03), (x0 - 0.05, (y0 + y1) / 2, 0.03, y1 - y0), (x1 + 0.05, (y0 + y1) / 2, 0.03, y1 - y0))):
        light('AREA', 'Cove%d%d' % (i, k), (x, y, z - 0.01), 3.6 * max(sx, sy), (1.0, 0.85, 0.66), sx, sy, rot=(math.pi, 0, 0))
for i, (x, y) in enumerate(DOWN):
    o = light('SPOT', 'Down%d' % i, (x, y, CEIL - 0.03), 30, WARM, 0.04)
    o.data.spot_size, o.data.spot_blend = math.radians(78), 0.7
for i, (x, y, z, w) in enumerate(GLOW):
    light('POINT', 'Glow%d' % i, (x, y, z), w, (1.0, 0.82, 0.6), 0.05)
for i, (x, y, z, sx, sy, w) in enumerate(WASH):
    light('AREA', 'Wash%d' % i, (x, y, z), w, WARM, sx, sy)
light('AREA', 'Headboard', (SPLIT_X + 0.13, -11.35, 1.23), 16, (1.0, 0.82, 0.62), 0.03, 2.4, rot=(math.pi, 0, 0))
for k in range(4):
    a = k * math.pi / 2
    light('AREA', 'Core%d' % k, (math.sin(a) * 3.2, -math.cos(a) * 3.2, 3.0), 30, WARM, 1.5, 1.5)

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.render.threads_mode = 'FIXED'
scene.render.threads = max(2, (os.cpu_count() or 4) - 2)  # keep the computer usable meanwhile
scene.cycles.use_adaptive_sampling = True
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 5
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = 0.0

# Camera framings (plan coordinates), kept in step with src/data/residences.ts.
SHOTS = {
    'floor': ((-4.35, -23.0, 20.5), (-4.35, -9.4, 0.2), 42),
    'living': ((-5.9, -8.3, 1.6), (-10.2, -12.2, 1.15), 68),
    'kitchen': ((-6.3, -9.3, 1.6), (-10.4, -5.6, 1.1), 66),
    'main-bedroom': ((-0.5, -10.1, 1.6), (-4.0, -11.9, 0.9), 72),
    'ensuite': ((-4.25, -8.6, 1.6), (-2.3, -6.7, 0.95), 72),
    'second-bedroom': ((0.5, -10.1, 1.6), (4.0, -11.9, 0.9), 72),
    'shower-room': ((1.5, -7.6, 1.6), (4.1, -7.35, 1.0), 74),
    'hall': ((4.1, -5.5, 1.6), (-4.0, -5.5, 1.3), 62),
}


def shoot(name, path, w, h, samples):
    pos, target, fov = SHOTS[name]
    d = bpy.data.cameras.get('Cam') or bpy.data.cameras.new('Cam')
    cam = bpy.data.objects.get('Cam')
    if not cam:
        cam = bpy.data.objects.new('Cam', d)
        scene.collection.objects.link(cam)
    d.sensor_fit = 'HORIZONTAL'
    d.angle = math.radians(fov * (1.25 if name != 'floor' else 1.15))
    d.clip_start = 0.05
    cam.location = pos
    cam.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    top = name == 'floor'
    OBJ['Upper'].hide_render = top
    OBJ['Glass'].hide_render = OBJ['ShellTop'].hide_render = top
    # Rooms without windows need a longer exposure, as a photographer would give them.
    scene.view_settings.exposure = {'floor': -0.9, 'ensuite': 1.0, 'shower-room': 1.0, 'hall': 0.35}.get(name, 0.1)
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.cycles.samples = samples
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 84
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    OBJ['Upper'].hide_render = OBJ['Glass'].hide_render = OBJ['ShellTop'].hide_render = False


if STAGES & {'bake', 'export'}:
    unwrap()

LIGHT_PNG = os.path.join(TEX, 'apartment_light.png')


def fill_gaps(a):
    """Fills the empty space between islands with the nearest light, so the denoiser never sees black edges."""
    w = (a.sum(-1, keepdims=True) > 0).astype(np.float32)
    levels = [(a * w, w)]
    while levels[-1][0].shape[0] > 1:
        c, k = levels[-1]
        half = lambda q: q[::2, ::2] + q[1::2, ::2] + q[::2, 1::2] + q[1::2, 1::2]
        levels.append((half(c), half(k)))
    out = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for c, k in reversed(levels[:-1]):
        out = np.where(k > 0, c / np.maximum(k, 1e-6), out.repeat(2, 0).repeat(2, 1))
    return out


def denoise(img, px):
    """Runs the light map through Open Image Denoise with a small compositor-only scene."""
    raw = os.path.join(tempfile.gettempdir(), 'vg_light_raw.exr')
    out = os.path.join(tempfile.gettempdir(), 'vg_light_clean.exr')
    px = px.reshape(LIGHT_SIZE, LIGHT_SIZE, 4).copy()
    px[..., :3] = fill_gaps(px[..., :3])
    img.pixels.foreach_set(px.ravel())
    img.file_format = 'OPEN_EXR'
    img.filepath_raw = raw
    img.save()
    src = bpy.data.images.load(raw)
    src.colorspace_settings.name = 'Non-Color'
    sc = bpy.data.scenes.new('Denoise')
    sc.render.resolution_x = sc.render.resolution_y = LIGHT_SIZE
    sc.render.resolution_percentage = 100
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.view_settings.view_transform = 'Raw'
    cam = bpy.data.objects.new('DenoiseCam', bpy.data.cameras.new('DenoiseCam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    tree = bpy.data.node_groups.new('Denoise', 'CompositorNodeTree')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    a = tree.nodes.new('CompositorNodeImage')
    a.image = src
    d = tree.nodes.new('CompositorNodeDenoise')
    o = tree.nodes.new('NodeGroupOutput')
    tree.links.new(a.outputs[0], d.inputs[0])
    tree.links.new(d.outputs[0], o.inputs[0])
    sc.compositing_node_group = tree
    sc.render.use_compositing = True
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True, scene=sc.name)
    clean = bpy.data.images.load(out)
    clean.colorspace_settings.name = 'Non-Color'
    res = np.empty(LIGHT_SIZE * LIGHT_SIZE * 4, np.float32)
    clean.pixels.foreach_get(res)
    res = res.reshape(LIGHT_SIZE, LIGHT_SIZE, 4)[..., :3]
    before = px.reshape(LIGHT_SIZE, LIGHT_SIZE, 4)[..., :3]
    print('LIGHT mean before/after', float(before.mean()), float(res.mean()), 'changed', float(np.abs(before - res).mean()), flush=True)
    bpy.data.scenes.remove(sc)
    return res


def bake():
    img = bpy.data.images.new('Light', LIGHT_SIZE, LIGHT_SIZE, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    nodes = []
    for m in MATS.values():
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = img
        for n in m.node_tree.nodes:
            n.select = False
        t.select = True
        m.node_tree.nodes.active = t
        nodes.append((m, t))
    OBJ['Glass'].hide_render = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in LIT:
        o.select_set(True)
        o.data.uv_layers.active = o.data.uv_layers['Light']
    bpy.context.view_layer.objects.active = LIT[0]
    scene.cycles.samples = int(os.environ.get('VG_SAMPLES', '32'))
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.sample_clamp_indirect = 2.0
    b = scene.render.bake
    b.margin = 4
    b.use_clear = True
    started = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=4, use_clear=True)
    print('BAKE seconds', round(time.time() - started), flush=True)
    px = np.empty(LIGHT_SIZE * LIGHT_SIZE * 4, np.float32)
    img.pixels.foreach_get(px)
    rgb = px.reshape(LIGHT_SIZE, LIGHT_SIZE, 4)[..., :3]
    print('LIGHT percentiles', [round(float(v), 3) for v in np.percentile(rgb[rgb.sum(-1) > 0], (5, 25, 50, 75, 95, 99))])
    rgb = denoise(img, px)
    v = np.clip(rgb / LIGHT_RANGE, 0, 1)
    enc = np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(np.maximum(v, 1e-8), 1 / 2.4) - 0.055)
    save_image('apartment_light', enc)
    for m, t in nodes:
        m.node_tree.nodes.remove(t)
    OBJ['Glass'].hide_render = False


if 'bake' in STAGES:
    bake()

if 'export' in STAGES:
    for o in LIT:
        o.data.uv_layers.active = o.data.uv_layers['UVMap']
    bpy.ops.object.select_all(action='DESELECT')
    for o in OBJ.values():
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(ROOT, 'public', 'models', 'apartment.glb'),
        export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
        export_image_format='JPEG', export_jpeg_quality=84, export_animations=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=15, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14,
    )
    if os.path.exists(LIGHT_PNG):
        light_img = bpy.data.images.load(LIGHT_PNG)
        light_img.pixels[0]  # reads the file now, before the path below changes
        light_img.file_format = 'JPEG'
        light_img.filepath_raw = os.path.join(ROOT, 'public', 'models', 'apartment_light.jpg')
        light_img.save(quality=90)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'apartment.blend'), compress=True)

if 'preview' in STAGES:
    os.makedirs(OUT, exist_ok=True)
    only = os.environ.get('VG_SHOTS', '').split(',') if os.environ.get('VG_SHOTS') else SHOTS
    for s in only:  # quick look
        shoot(s, os.path.join(OUT, s + '.jpg'), int(os.environ.get('VG_WIDTH', '640')), int(os.environ.get('VG_WIDTH', '640')) * 5 // 8, 20)

if 'stills' in STAGES:
    dst_dir = os.path.join(ROOT, 'public', 'interiors')
    os.makedirs(dst_dir, exist_ok=True)
    for s in (os.environ.get('VG_SHOTS') or ','.join(SHOTS)).split(','):
        shoot(s, os.path.join(dst_dir, s + '.jpg'), 1280, 854, 32)
print('DONE', sorted(STAGES))
