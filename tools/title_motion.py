"""Shared title-card motion, so both medallions run the same loop.

A title badge is a 64-frame sprite, not a live render. This module holds the
four pieces that make that sprite:

  * `key_green`   -- cut a character off its green backing
  * `ink_character` -- the tapered linework pass
  * `motion_layer` -- place the character on the plate under the salute sway
  * `plate_frames` -- the whole loop: bob, sway, shadow, ribbon, sparkles

Marcos was baked by `tools/title_marcos.py` with these curves baked in. Vera now
samples the same curves, at the same phase, so the pair is synchronised by
construction rather than by eye.
"""
import math

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

from title_plate import S

FRAMES = 64


def key_green(path, art):
    """Key a character off its green backing and scale to the art size."""
    src = np.array(Image.open(path).convert('RGB'), dtype=float)
    r, g, b = src.transpose(2, 0, 1)
    spill = g - np.maximum(r, b)
    a = np.clip((98 - spill) / 74, 0, 1)
    # Pull the backing's green out of soft outline pixels without touching
    # yellow trim, which is the one place the two hues meet.
    src[:, :, 1] = np.where(spill > 24, np.minimum(g, np.maximum(r, b) + 8), g)
    out = Image.fromarray(np.dstack((src, a * 255)).astype('uint8'))
    return out.resize((art, art), Image.Resampling.LANCZOS)


def ink_character(portrait):
    """Ink the character. On the dark side of a material boundary the broad
    luminance average is lighter than the narrow one, so ink that side only and
    leave lit planes alone."""
    gray = portrait.convert('L')

    def luma(radius):
        return np.asarray(gray.filter(ImageFilter.GaussianBlur(radius)),
                          dtype=float)

    crease = np.clip((luma(4.0) - luma(.95) - 3) / 17, 0, 1)
    ink = Image.new('RGBA', portrait.size, '#211a2a')
    lines = Image.fromarray(np.uint8(205 * crease)).filter(ImageFilter.MaxFilter(3))
    fill = Image.composite(ink, portrait, lines)
    fill.putalpha(portrait.getchannel('A'))

    # A tapered outer stroke, heavier on the shadow side. A small round brush
    # keeps hair tips and ear points sharp where a square kernel would blunt
    # them.
    outline = Image.new('L', portrait.size)
    alpha = portrait.getchannel('A')
    for angle in np.linspace(0, math.tau, 24, endpoint=False):
        dx = round(1 + 5 * math.cos(angle))
        dy = round(1 + 5 * math.sin(angle))
        tap = Image.new('L', portrait.size)
        tap.paste(alpha, (dx, dy))
        outline = ImageChops.lighter(outline, tap)
    ink.putalpha(outline.filter(ImageFilter.GaussianBlur(.5)))
    ink.alpha_composite(fill)
    return ink


# The curves below are Marcos' baked motion, lifted verbatim so both badges run
# the identical loop.
def bob(t):
    """Vertical body lift, in pixels, over one cycle."""
    return 6 * math.sin(t)


def turn(t):
    """Salute sway, strongest at the raised hand."""
    return .14 * math.sin(t) * (.65 + .35 * math.cos(t))


def motion_layer(art, t, paste, clip_shape):
    """Place `art` on a 1080 canvas under the bob and the salute sway."""
    art_h = art.size[0]
    paste_x, paste_y = paste
    mesh = []

    def inverse(x, y):
        u, v = x / art_h, y / art_h
        hand = np.clip((u - .51) / .20, 0, 1) * np.clip((.65 - v) / .26, 0, 1)
        dx = (y - 395) * turn(t) * hand
        dy = -(x - 510) * turn(t) * hand
        head = np.exp(-((u - .42) / .27) ** 4 - ((v - .25) / .29) ** 4)
        return (x + dx + 3 * head * math.sin(t), y + dy - bob(t) * head)

    for y in range(0, art_h, 40):
        for x in range(0, art_h, 40):
            mesh.append(((x, y, x + 40, y + 40),
                         tuple(k for u, v in [(x, y), (x, y + 40),
                                              (x + 40, y + 40), (x + 40, y)]
                               for k in inverse(u, v))))
    pose = art.transform(art.size, Image.Transform.MESH, mesh,
                         Image.Resampling.BICUBIC)
    layer = Image.new('RGBA', (S, S))
    layer.alpha_composite(pose, (paste_x, round(paste_y + bob(t))))
    layer.putalpha(Image.fromarray(
        np.minimum(np.array(layer.getchannel('A')), np.array(clip_shape))))
    return layer


def clip_shape():
    """The hero's clip: torso cut at the rim, raised hand and ribbon in front."""
    clip = Image.new('L', (S, S))
    m = ImageDraw.Draw(clip)
    m.rectangle((0, 0, S, 570), fill=255)
    m.ellipse((175, 200, 905, 860), fill=255)
    return clip


def plate_frames(art, plate, front, paste):
    """Build the full 64-frame loop: bob, sway, shadow, ribbon and sparkles."""
    clip = clip_shape()
    frames = []
    for i in range(FRAMES):
        t = math.tau * i / FRAMES
        layer = motion_layer(art, t, paste, clip)

        # Trace from the badge plane toward the upper-left area light. Clip the
        # shadow to the receiving surface so the cut-out keeps no grey halo.
        mask = layer.getchannel('A')
        shadow = Image.new('L', plate.size)
        for dx, dy in [(9, 15), (14, 19), (10, 24), (17, 24)]:
            tap = Image.new('L', plate.size)
            tap.paste(mask, (dx, dy))
            shadow = ImageChops.add(shadow, tap.point(lambda v: v // 4))
        shadow = shadow.filter(ImageFilter.GaussianBlur(5)).point(lambda v: v * .52)

        badge = Image.composite(Image.new('RGBA', plate.size, '#18283a'),
                                plate, shadow)
        badge.putalpha(plate.getchannel('A'))
        badge.alpha_composite(layer)
        badge.alpha_composite(front)

        spark = ImageDraw.Draw(badge)
        for j, (sx, sy) in enumerate([(232, 323), (878, 430), (718, 855)]):
            radius = round(17 * max(0, math.cos(t + j * 2)) ** 5)
            if radius > 1:
                spark.polygon([(sx, sy - radius), (sx + 3, sy - 3),
                               (sx + radius, sy), (sx + 3, sy + 3),
                               (sx, sy + radius), (sx - 3, sy + 3),
                               (sx - radius, sy), (sx - 3, sy - 3)],
                              fill='#fff6d7')
        frames.append(badge)
    return frames


def save_loop(frames, anim_path, still_path):
    """Write the animated WebP and its reduced-motion still."""
    frames[0].save(f'{still_path}.webp', quality=90)
    frames[0].save(f'{anim_path}.webp', save_all=True,
                   append_images=frames[1:], quality=84, duration=40, loop=0,
                   method=4)
