"""The title medallion plate: sunburst, convex rim, beads, wings and ribbon.

Lifted out of `tools/title_mascot.py` so that both title bakers composite their
character into the *same* drawn plate. Keeping one builder is the whole point:
the hero and the girl were previously two different illustrations with two
different frames, which is why their badges did not match.

The rim does a real offline lighting pass -- an orthographic ray is reflected
about the convex face of the metal and traced to two finite studio cards, so
the highlight is computed rather than painted.
"""
import math

import numpy as np
from PIL import Image, ImageDraw

S = 1080


def star(draw, x, y, r, col):
    draw.polygon([(x + math.sin(i * math.pi / 5) * (r if i % 2 == 0 else r * .42),
                   y - math.cos(i * math.pi / 5) * (r if i % 2 == 0 else r * .42))
                  for i in range(10)], fill=col)


def plate_and_ribbon():
    """Return (plate, front): the drawn medallion and the ribbon over it."""
    plate = Image.new('RGBA', (S, S))
    d = ImageDraw.Draw(plate)
    # Winged tabs, mirrored.
    for flip in (False, True):
        def pts(p):
            return [(S - x if flip else x, y) for x, y in p]
        for k in range(3):
            y = 440 + k * 80
            inset = k * 35
            d.polygon(pts([(32 + inset, y - 90), (307, y + 5),
                           (316, y + 156), (115 + inset, y + 52)]),
                      fill='#253044', outline='#172030', width=8)
            d.polygon(pts([(48 + inset, y - 69), (303, y + 16),
                           (299, y + 118), (127 + inset, y + 39)]),
                      fill=['#fff2cb', '#f7dc9d', '#e7bb70'][k])
            d.line(pts([(55 + inset, y - 63), (287, y + 20)]), fill='white', width=8)
    # Rim bands, outermost first.
    for rad, col in [(409, '#252d46'), (396, '#aa681d'), (384, '#ffdc82'),
                     (370, '#fff1be'), (361, '#bf822e'), (351, '#14516e')]:
        d.ellipse((540 - rad, 546 - rad, 540 + rad, 546 + rad), fill=col)
    # Sunburst behind the character.
    for k in range(16):
        angle = 2 * math.pi * k / 16
        d.pieslice((192, 198, 888, 894),
                   math.degrees(angle), math.degrees(angle) + 9, fill='#276b83')
    for k in range(24):
        angle = math.tau * k / 24
        x = 540 + 379 * math.cos(angle)
        y = 546 + 379 * math.sin(angle)
        d.ellipse((x - 5, y - 5, x + 5, y + 5), fill='#a96f25')

    # Orthographic ray intersections with the convex face of the metal rim.
    # Reflect the eye ray about that normal, then trace it to two finite studio
    # reflector cards on the z=1 plane. Offline single-bounce pass.
    y, x = np.ogrid[-546:S - 546, -540:S - 540]
    radius = np.hypot(x, y)
    ring = (radius > 352) & (radius < 399)
    yy, xx = np.nonzero(ring)
    r = radius[ring]
    slope = (r - 375.5) / 24
    nx = slope * (xx - 540) / r
    ny = slope * (yy - 546) / r
    nz = np.sqrt(np.maximum(0, 1 - slope * slope))
    rz = 2 * nz * nz - 1
    valid = rz > .03
    travel = np.where(valid, 1 / np.maximum(.03, rz), 0)
    hx = (xx - 540) / S + travel * 2 * nz * nx
    hy = (yy - 546) / S + travel * 2 * nz * ny
    card = valid * (np.exp(-((hx + .9) / .65) ** 4 - ((hy + .9) / .38) ** 4)
                    + .7 * np.exp(-((hx - .9) / .25) ** 4 - ((hy - .35) / 1.1) ** 4))
    light = np.maximum(0, -.48 * nx - .64 * ny + .60 * nz)
    metal = np.array(plate)
    metal[yy, xx, :3] = np.clip(
        metal[yy, xx, :3] * (.64 + .44 * light[:, None]) + card[:, None] * [105, 91, 67],
        0, 255)
    plate = Image.fromarray(metal)

    front = Image.new('RGBA', (S, S))
    ribbon = ImageDraw.Draw(front)
    ribbon.polygon([(182, 789), (340, 805), (740, 805), (898, 789), (870, 851),
                    (910, 895), (720, 912), (360, 912), (170, 895), (210, 852)],
                   fill='#922e42', outline='#432739', width=9)
    ribbon.polygon([(253, 744), (405, 770), (675, 770), (827, 744), (810, 851),
                    (680, 881), (400, 881), (270, 851)],
                   fill='#d83c44', outline='#4c283b', width=9)
    ribbon.line([(270, 758), (406, 783), (674, 783), (810, 758)], fill='#ffbd70', width=7)
    for x, y, r in [(448, 821, 16), (540, 825, 27), (632, 821, 16)]:
        star(ribbon, x, y, r, '#ffe6a2')
    return plate, front
