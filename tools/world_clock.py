"""Bake ten light keys for Mercury and Venus, like harbor_clock.py does for Earth.
Usage: python3 tools/world_clock.py SRC.png mercury|venus OUTDIR [--sheet PNG]
SRC is the approved 2096x1152 painting. It is fitted exactly like the Earth
coast (resize to 1310x720, crop x 15..1295) so the floor lines up, relit with
numpy, and written as OUTDIR/<world>-01..10.webp (1280x720)."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

def load(src):
    im = Image.open(src).convert('RGB').resize((1310, 720), Image.Resampling.LANCZOS).crop((15, 0, 1295, 720))
    return np.asarray(im, dtype=np.float32)/255

def mix(a, b, t):
    return a+(b-a)*np.asarray(t, dtype=np.float32)[..., None]

def feather(t):
    t = np.clip(t, 0, 1); return t*t*(3-2*t)

def blur(a, r):
    im = Image.fromarray(np.uint8(np.clip(a, 0, 1)*255))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), dtype=np.float32)/255

def luma(a): return a@np.array([.22, .68, .10], dtype=np.float32)

H, W = 720, 1280
yy, xx = np.mgrid[:H, :W].astype(np.float32)

def grade(frame, zenith, horizon, split=.54):
    g = mix(np.array(zenith, np.float32)*np.ones((H, W, 3), np.float32), np.array(horizon, np.float32), feather(yy/H/split))
    return frame*g

# ---------------------------------------------------------------- Mercury
M_SUN = (1005, 302, 104)          # painted disc: centre x, y, radius (px)
M_KEYS = [  # label, sun (x, y) or None, sky tint, zenith, horizon, bleach, night
 ('DAWN RIM',      (1085, 405), (1.00, .64, .46), (.80, .74, .98), (1.18, .90, .80), 0, 0),
 ('SUNRISE',       (1035, 332), (1.00, .78, .52), (.90, .84, 1.0), (1.12, .98, .88), 0, 0),
 ('MORNING GLARE', (965, 252),  (1.00, .92, .70), (.98, .96, 1.02), (1.06, 1.02, .96), .06, 0),
 ('HIGH SUN',      (860, 176),  (1.00, .98, .88), (1.04, 1.04, 1.06), (1.04, 1.04, 1.02), .14, 0),
 ('NOON BLAZE',    (742, 134),  (1.00, 1.0, .96), (1.10, 1.10, 1.10), (1.06, 1.06, 1.04), .22, 0),
 ('AFTERNOON',     (624, 160),  (1.00, .95, .80), (1.02, 1.0, 1.02), (1.08, 1.02, .94), .10, 0),
 ('LONG SHADOWS',  (580, 236),  (1.00, .82, .56), (.90, .84, .98), (1.16, .96, .82), 0, 0),
 ('SUNSET RIM',    (585, 352),  (1.00, .58, .40), (.72, .64, .92), (1.24, .80, .70), 0, .25),
 ('TERMINATOR',    None,        (.78, .78, 1.0),  (.70, .70, 1.0), (.95, .78, .95), 0, .72),
 ('NIGHT SIDE',    None,        (.66, .76, 1.0),  (.60, .66, 1.0), (.68, .76, 1.05), 0, .95),
]
# Engine light keys for game.js: [x, y] fractions and the sky tint hex
def hexc(c): return '#'+''.join(f'{int(round(min(1, v)*255)):02x}' for v in c)

def mercury(base):
    cx0, cy0, r0 = M_SUN
    L = luma(base)
    # Foreground that must stay in front of a moved sun: the plain, the rocks
    # on the right and the cliff on the left (darker / warmer than the sky).
    rock = feather((.62-L)/.06)*feather((base[..., 0]-base[..., 2]+.02)/.05)*(yy > 300)*(xx > 960)
    rock = np.clip(blur(np.repeat(rock[..., None], 3, 2), 3)[..., 0]*1.6, 0, 1)
    # Replace the sun band with sky from further left (stars, milky way and the
    # lavender mountain range continue behind where the disc was).
    band = feather((xx-(cx0-2.15*r0))/70)*feather(((cx0+2.35*r0)-xx)/40)*feather((392-yy)/8)
    shift = 455
    src = np.roll(base, shift, axis=1)
    # Match each row's average colour to the sky just outside the halo.
    left = base[:, int(cx0-2.4*r0)-40:int(cx0-2.4*r0)].mean(1)
    right = base[:, W-36:].mean(1)
    srcm = src[:, int(cx0-2.15*r0):int(cx0+2.35*r0)].mean(1)
    t = feather((xx-(cx0-2.2*r0))/(4.6*r0))
    target = left[:, None, :]*(1-t[..., None])+right[:, None, :]*t[..., None]
    # Only a gentle correction: the moved patch is already halo-free sky.
    src = src+.35*(target-srcm[:, None, :])*(yy < 300)[..., None]
    plate = mix(base, src, band*(1-rock))
    # Remove the warm halo cast on the plain under the old sun position.
    cast = np.exp(-((xx-cx0)/(1.6*r0))**2)*feather((yy-385)/20)*feather((600-yy)/80)
    plate = mix(plate, np.roll(plate, 380, axis=1), .55*cast)
    Lp = luma(plate)
    stars = np.clip((Lp-blur(np.repeat(Lp[..., None], 3, 2), 4)[..., 0]-.04)*5, 0, 1)*(yy < 370)
    # Occluders for the new disc: mountains (lighter than sky, broad), plain, rocks.
    Lb = blur(np.repeat(Lp[..., None], 3, 2), 2.5)[..., 0]
    Lm = blur(np.repeat(Lp[..., None], 3, 2), 6)[..., 0]
    mount = feather((Lm-.60)/.05)*(yy > 250)
    occ = np.clip(np.maximum.reduce([mount, rock, feather((yy-388)/3), feather((440-xx)/30)*feather((Lb-.45)/.1)*(yy > 60)]), 0, 1)
    nightbase = np.stack([.010+.20*Lp**1.5, .020+.26*Lp**1.4, .060+.42*Lp**1.25], 2)
    frames, lights = [], []
    for label, sun, tint, zen, hor, bleach, night in M_KEYS:
        f = grade(plate, zen, hor)
        if bleach: f = mix(f, np.ones(3, np.float32)*.92, bleach*(.4+.6*feather((yy-380)/80)))
        if night: f = mix(f, nightbase, night)
        f = mix(f, np.ones(3, np.float32), stars*(.25+.75*night)*.8)
        col = np.array(tint, np.float32)
        if sun:
            sx, sy = sun
            d = np.hypot(xx-sx, yy-sy)
            glow = np.exp(-(d/(2.3*r0))**2)
            f = mix(f, col, glow*.55*(1-.6*occ))
            # long warm cast across the plain toward the viewer
            lane = np.exp(-((xx-sx)/(.9*r0+.9*(yy-388).clip(0)))**2)*feather((yy-388)/10)*feather((640-yy)/120)
            f = mix(f, col, lane*.22)
            disc = mix(np.ones(3, np.float32)*np.ones((H, W, 3), np.float32), col, feather((d/r0-.25)/.9)*.55)
            f = mix(f, disc, feather((r0-d)/2.2)*(1-occ))
            lights.append((round(sx/W, 3), round(min(.6, sy/H), 3)))
        else:
            if label == 'TERMINATOR':
                d = np.hypot((xx-470)/2.4, yy-395)
                f = mix(f, np.array([.95, .55, .55], np.float32), np.exp(-(d/150)**2)*.45*(1-occ*.4))
                lights.append((.37, .52))
            else:
                lights.append((.70, .12))
        frames.append(f)
    return frames, lights

# ---------------------------------------------------------------- Venus
V_KEYS = [  # label, sun glow (x,y) or None, tint, zenith, horizon, sat, dark
 ('PALE HAZE',    (1080, 130), (1.00, .96, .84), (1.16, 1.12, 1.10), (1.10, 1.08, 1.04), .50, 0),
 ('MORNING VEIL', (1000, 120), (1.00, .93, .76), (1.08, 1.05, .98), (1.07, 1.03, .96), .70, 0),
 ('SULFUR GLOW',  (900, 105),  (1.00, .90, .62), (1.04, 1.02, .86), (1.04, 1.02, .88), .95, 0),
 ('HIGH HAZE',    (780, 100),  (1.00, .86, .60), (1.0, .98, .90), (1.02, .98, .92), 1.0, 0),
 ('AMBER',        (660, 120),  (1.00, .78, .50), (1.0, .90, .78), (1.04, .92, .80), 1.08, .05),
 ('COPPER',       (520, 160),  (1.00, .68, .44), (.94, .80, .74), (1.06, .84, .72), 1.12, .14),
 ('EMBER DUSK',   (380, 230),  (1.00, .56, .38), (.84, .66, .66), (1.06, .74, .62), 1.12, .32),
 ('RED TWILIGHT', None,        (1.00, .50, .36), (.66, .48, .54), (.92, .58, .52), 1.05, .55),
 ('ASH NIGHT',    None,        (1.00, .48, .30), (.50, .38, .46), (.78, .48, .44), 1.0, .72),
 ('LAVA NIGHT',   None,        (1.00, .42, .24), (.40, .30, .40), (.70, .42, .40), 1.0, .84),
]

def venus(base):
    L = luma(base)
    r, g, b = base[..., 0], base[..., 1], base[..., 2]
    # Emissive lava: rivers, crater and the glowing floor cracks.
    lava = feather((r-b-.40)/.10)*feather((g-.38)/.08)*feather((r-.80)/.08)*feather((yy-372)/6)
    lava = np.clip(lava, 0, 1)
    bloom = blur(np.repeat(lava[..., None], 3, 2), 14)[..., 0]
    crater = np.exp(-(((xx-622)/60)**2+((yy-272)/26)**2))
    frames, lights = [], []
    gray = L[..., None]*np.ones(3, np.float32)
    for label, sun, tint, zen, hor, sat, dark in V_KEYS:
        f = mix(gray, base, sat)
        f = grade(f, zen, hor, .62)
        if dark:
            nb = f*np.array([.42, .30, .34], np.float32)
            f = mix(f, nb, dark*(1-lava))
        col = np.array(tint, np.float32)
        if sun:
            sx, sy = sun; d = np.hypot(xx-sx, yy-sy)
            f = mix(f, col, np.exp(-(d/170)**2)*.42*feather((470-yy)/60))
            f = mix(f, np.ones(3, np.float32), np.exp(-(d/60)**2)*.30)
            lights.append((round(sx/W, 3), round(sy/H, 3)))
        else:
            lights.append((.486, .40))
        # lava keeps its own light and throws it around more as the sky darkens
        hot = np.array([1.0, .52, .16], np.float32)
        f = mix(f, base*1.06, lava*(.3+.7*dark))
        f = f+hot*((bloom*.55+crater*.35)*(.15+dark))[..., None]
        frames.append(np.clip(f, 0, 1))
    return frames, lights

def main():
    src, world, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    base = load(src)
    frames, lights = (mercury if world == 'mercury' else venus)(base)
    keys = M_KEYS if world == 'mercury' else V_KEYS
    print('// game.js light keys for', world)
    for i, (f, lt, k) in enumerate(zip(frames, lights, keys), 1):
        im = Image.fromarray(np.uint8(np.clip(f, 0, 1)*255))
        im = im.filter(ImageFilter.UnsharpMask(radius=1.0, percent=60, threshold=3))
        p = out/f'{world}-{i:02}.webp'; im.save(p, quality=88, method=6)
        print(f"  {i:2} {k[0]:14} light:[{lt[0]},{lt[1]}] sky:'{hexc(k[2])}'  {p.stat().st_size} B")
    if '--sheet' in sys.argv:
        sheet = Image.new('RGB', (2*640+30, 5*360+60), (10, 10, 20))
        for i in range(10):
            im = Image.open(out/f'{world}-{i+1:02}.webp').resize((640, 360), Image.Resampling.LANCZOS)
            sheet.paste(im, (10+(i % 2)*650, 10+(i//2)*370))
        sheet.save(sys.argv[sys.argv.index('--sheet')+1])

if __name__ == '__main__':
    main()
