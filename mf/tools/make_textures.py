#!/usr/bin/env python3
"""Generate all PBR textures procedurally (original work, no external assets).

3A phase 2: key surfaces 1024, secondary 512; every material gets a real
normal map derived from a procedural height field (Sobel, wrap-around so it
tiles), a roughness map, and metals also get a metalness map.
Outputs into assets/textures/; tools/embed_textures.py then inlines them as
data URLs into src/textures-data.js (online mf/ has no assets dir).
Deterministic seeds, seamless (periodic value noise)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "textures") \
    if os.path.basename(os.path.dirname(os.path.abspath(__file__))) == "tools" else \
    os.path.expanduser("~/workspace/goals/fps-game/multifile/assets/textures")
os.makedirs(OUT, exist_ok=True)

def pnoise(S, seed, octaves, weights=None):
    """Periodic (tileable) value-noise fbm in [0,1], size SxS."""
    rng = np.random.default_rng(seed)
    weights = weights or [1.0 / (i + 1) for i in range(len(octaves))]
    acc = np.zeros((S, S), np.float32); tot = 0.0
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    for o, w in zip(octaves, weights):
        lat = rng.random((o, o)).astype(np.float32)
        fx, fy = xx / S * o, yy / S * o
        x0, y0 = fx.astype(int) % o, fy.astype(int) % o
        x1, y1 = (x0 + 1) % o, (y0 + 1) % o
        tx, ty = fx - np.floor(fx), fy - np.floor(fy)
        tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty)
        a = lat[y0, x0] * (1 - tx) + lat[y0, x1] * tx
        b = lat[y1, x0] * (1 - tx) + lat[y1, x1] * tx
        acc += (a * (1 - ty) + b * ty) * w; tot += w
    acc /= tot
    return (acc - acc.min()) / (np.ptp(acc) + 1e-6)

def tint(base, n, amp, warm=0.0):
    base = np.array(base, np.float32)
    out = base[None, None, :] * (1 - amp / 2 + amp * n[:, :, None])
    if warm:
        out[:, :, 0] *= 1 + warm * (n - .5); out[:, :, 2] *= 1 - warm * (n - .5)
    return out

def normal_from_height(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * strength
    inv = 1.0 / np.sqrt(gx * gx + gy * gy + 1.0)
    rgb = np.stack([(-gx * inv * .5 + .5), (gy * inv * .5 + .5), (inv * .5 + .5)], -1)
    return rgb * 255

def save(name, rgb, rough=None, height=None, nstrength=2.0, metal=None,
         q=80, rough_size=512, normal_size=512):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(
        os.path.join(OUT, name + ".jpg"), quality=q, optimize=True)
    if rough is not None:
        r = Image.fromarray(np.clip(rough, 0, 255).astype(np.uint8))
        if r.width != rough_size: r = r.resize((rough_size, rough_size), Image.LANCZOS)
        r.save(os.path.join(OUT, name + "_rough.jpg"), quality=78, optimize=True)
    if height is not None:
        nrm = Image.fromarray(np.clip(normal_from_height(height, nstrength), 0, 255).astype(np.uint8))
        if nrm.width != normal_size: nrm = nrm.resize((normal_size, normal_size), Image.LANCZOS)
        nrm.save(os.path.join(OUT, name + "_normal.jpg"), quality=88, optimize=True)
    if metal is not None:
        m = Image.fromarray(np.clip(metal, 0, 255).astype(np.uint8))
        if m.width != 256: m = m.resize((256, 256), Image.LANCZOS)
        m.save(os.path.join(OUT, name + "_metal.jpg"), quality=80, optimize=True)
    print(name, rgb.shape[1])

def cracks(img, seed, count, color, step=3.4, len_range=(16, 70), width=1):
    S = img.width; d = ImageDraw.Draw(img); rng = np.random.default_rng(seed)
    for _ in range(count):
        x, y = rng.integers(0, S, 2).astype(float); ang = rng.random() * 6.28
        for _ in range(int(rng.integers(*len_range))):
            nx, ny = x + np.cos(ang) * step, y + np.sin(ang) * step
            d.line([x, y, nx, ny], fill=color, width=width)
            x, y = nx % S, ny % S; ang += rng.normal(0, .38)
    return img

def speckle(arr, seed, count, color, rmax=2.2, alpha=0.55):
    S = arr.shape[0]; img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img, 'RGBA'); rng = np.random.default_rng(seed)
    for _ in range(count):
        x, y = rng.integers(0, S, 2); r = .5 + rng.random() * rmax
        d.ellipse([x - r, y - r, x + r, y + r], fill=color + (int(255 * alpha * rng.random()),))
    return np.asarray(img, np.float32)

# ground 1024
S = 1024; yy, xx = np.mgrid[0:S, 0:S]
n = pnoise(S, 11, (4, 8, 16, 32, 64, 128)); n2 = pnoise(S, 12, (8, 24, 72, 180))
grain = pnoise(S, 14, (160, 320), (1, .7))
g = tint((100, 95, 90), n, .5, .12) * (0.88 + 0.24 * grain)[:, :, None]
stain = np.clip((pnoise(S, 13, (3, 6, 12)) - .55) * 2.2, 0, 1)
g *= (1 - .42 * stain[:, :, None]); g[:, :, 0] *= 1 + .08 * stain
patch = (pnoise(S, 15, (2, 4)) > .62).astype(np.float32)
patch = np.asarray(Image.fromarray((patch * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), np.float32) / 255
g *= (1 - .14 * patch)[:, :, None]
joint = (((xx % 256) < 3) | ((yy % 256) < 3)).astype(np.float32)
g *= (1 - .5 * joint)[:, :, None]
img = cracks(Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)), 7, 42, (40, 38, 36), 4.5, (30, 130))
g = speckle(np.asarray(img, np.float32), 16, 2600, (150, 144, 134), 1.8, .5)
g = speckle(g, 17, 1800, (52, 50, 47), 1.6, .5)
height = .55 * n + .3 * grain + .15 * n2 - .55 * joint - .2 * stain
save("ground", g, 244 - 58 * stain - 26 * n2 - 18 * patch, height, 1.7, q=79)

# concrete 1024
n = pnoise(S, 21, (4, 10, 26, 64, 140)); grain = pnoise(S, 23, (150, 300), (1, .6))
c = tint((140, 134, 126), n, .4, .1) * (0.9 + 0.2 * grain)[:, :, None]
streak = np.clip(pnoise(S, 22, (90, 160), (1, .4)) - .52, 0, .48)
col = streak.mean(0, keepdims=True); streak = np.repeat(col, S, 0) * (0.5 + 0.5 * pnoise(S, 24, (3, 8)))
c *= (1 - .42 * streak[:, :, None])
effl = np.clip((pnoise(S, 25, (5, 12, 30)) - .62) * 2.6, 0, 1)
c = c * (1 - .3 * effl[:, :, None]) + np.array([196, 192, 182], np.float32) * .3 * effl[:, :, None]
seam = (((xx % 512) < 3) | ((yy % 256) < 3)).astype(np.float32)
c *= (1 - .38 * seam)[:, :, None]
img = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
for gy in (128, 384, 640, 896):
    for gx in (128, 384, 640, 896):
        d.ellipse([gx - 9, gy - 9, gx + 9, gy + 9], fill=(86, 82, 76))
        d.ellipse([gx - 5, gy - 5, gx + 5, gy + 5], fill=(58, 55, 50))
img = cracks(img, 26, 18, (84, 80, 74), 4, (20, 80))
c = speckle(np.asarray(img, np.float32), 27, 2000, (104, 100, 94), 1.5, .45)
height = .5 * n + .35 * grain - .5 * seam - .25 * streak
save("concrete", c, 228 - 52 * n - 30 * streak, height, 1.5, q=79)

# brick 1024
n = pnoise(S, 31, (16, 48, 96, 200)); grain = pnoise(S, 33, (180, 320), (1, .6))
b = tint((130, 76, 60), n, .48, .25) * (0.88 + 0.24 * grain)[:, :, None]
bh, bw, m = 64, 172, 9
row = yy // bh; off = (row % 2) * (bw // 2)
mortar = ((yy % bh) < m) | (((xx + off) % bw) < m)
brick_id = ((yy // bh) * 13 + ((xx + off) // bw) * 7) % 11
b *= (0.8 + 0.04 * brick_id)[:, :, None]
chip = np.clip((pnoise(S, 34, (40, 90)) - .68) * 3, 0, 1) * (~mortar)
b = b * (1 - .35 * chip[:, :, None]) + np.array([168, 120, 96], np.float32) * .35 * chip[:, :, None]
mortar_col = tint((152, 142, 130), pnoise(S, 35, (60, 140)), .3)
b[mortar] = mortar_col[mortar]
soot = np.clip((pnoise(S, 32, (3, 7, 14)) - .45) * 1.6, 0, 1)
b *= (1 - .36 * soot[:, :, None])
b = speckle(b, 36, 1600, (70, 44, 36), 1.6, .4)
height = .45 * n + .3 * grain - .85 * mortar - .4 * chip
save("brick", b, np.where(mortar, 242, 218 - 58 * n - 20 * soot), height, 2.2, q=79)

# rustmetal 1024
n = pnoise(S, 41, (6, 18, 54, 120, 240))
rust = np.clip((pnoise(S, 42, (5, 14, 40, 90)) - .47) * 2.4, 0, 1)
mcol = tint((94, 106, 104), n, .38)
rustcol = tint((124, 72, 42), pnoise(S, 43, (24, 72, 160)), .68, .3)
mcol = mcol * (1 - rust[:, :, None]) + rustcol * rust[:, :, None]
peel = np.clip((pnoise(S, 44, (30, 70)) - .66) * 3.2, 0, 1) * (1 - rust)
mcol = mcol * (1 - .5 * peel[:, :, None]) + np.array([140, 146, 148], np.float32) * .5 * peel[:, :, None]
seam = (((xx % 512) < 4) | ((yy % 512) < 4)).astype(np.float32)
mcol *= (1 - .45 * seam)[:, :, None]
img = Image.fromarray(np.clip(mcol, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
rng = np.random.default_rng(45)
for gy in range(64, S, 128):
    for gx in (28, 484, 540, 996):
        d.ellipse([gx - 7, gy - 7, gx + 7, gy + 7], fill=(120, 96, 74))
        d.ellipse([gx - 3, gy - 4, gx + 2, gy + 1], fill=(176, 168, 156))
for _ in range(90):
    x, y = rng.integers(0, S, 2); a = rng.random() * 6.28; L = rng.integers(20, 130)
    d.line([x, y, x + np.cos(a) * L, y + np.sin(a) * L], fill=(168, 172, 174), width=1)
mcol = speckle(np.asarray(img, np.float32), 46, 2200, (84, 48, 30), 1.7, .5)
height = .4 * n - .5 * seam + .35 * rust - .3 * peel
save("rustmetal", mcol, 118 + 118 * rust - 28 * n + 40 * peel, height, 1.8,
     metal=185 * (1 - rust) + 25 * rust - 60 * seam, q=78)

# curedmeat 1024
n = pnoise(S, 51, (5, 12, 30, 70, 150)); n2 = pnoise(S, 54, (10, 28, 80, 170))
warp = (pnoise(S, 52, (3, 7, 16)) - .5) * 2.6
band = np.sin((yy / S) * 6.283 * 3.0 + warp * 3.2 + (pnoise(S, 55, (4, 10)) - .5) * 2.0)
fatlayer = np.clip((band - .42) * 2.4, 0, 1) ** 1.5
marb = np.clip((pnoise(S, 56, (6, 16, 40, 90)) - .55) * 3.2, 0, 1)
fatmask = np.clip(fatlayer * .72 + marb * .30, 0, 1)
fiber = 0.92 + 0.16 * np.sin(xx * .55 + 30 * pnoise(S, 59, (4, 12)))
lean = tint((100, 35, 28), n, .6, .4) * (0.72 + 0.5 * n2)[:, :, None] * fiber[:, :, None]
fat = tint((188, 140, 102), pnoise(S, 53, (18, 50, 110)), .3)
fat[:, :, 0] *= 1.02; fat[:, :, 2] *= .82
meat = lean * (1 - fatmask[:, :, None]) + fat * fatmask[:, :, None]
smoke = np.clip((pnoise(S, 57, (3, 6, 14)) - .48) * 2.6, 0, 1)
meat *= (1 - .52 * smoke[:, :, None]); meat[:, :, 2] *= 1 - .22 * smoke
pores = pnoise(S, 60, (220, 340), (1, .6))
meat *= (0.92 + 0.16 * pores)[:, :, None]
img = cracks(Image.fromarray(np.clip(meat, 0, 255).astype(np.uint8)), 58, 80, (42, 18, 14), 4.2, (18, 90))
d = ImageDraw.Draw(img); rng = np.random.default_rng(61)
for _ in range(240):
    cx, cy = rng.integers(0, S, 2)
    for _ in range(int(rng.integers(2, 10))):
        x = (cx + rng.normal(0, 12)) % S; y = (cy + rng.normal(0, 12)) % S
        r = rng.random() * 2.4 + .6
        d.ellipse([x - r, y - r, x + r, y + r], fill=(228, 220, 202))
meat = np.asarray(img, np.float32)
height = .4 * n + .25 * pores + .3 * fatmask - .3 * smoke
save("curedmeat", meat, 116 + 80 * smoke + 44 * (1 - fatmask) - 34 * n2,
     height, 1.6, q=79)

# wood 1024
n = pnoise(S, 71, (6, 20, 60, 140))
grain = 0.82 + 0.36 * np.abs(np.sin(yy * .28 + 26 * pnoise(S, 72, (3, 8, 20))))
wood = tint((118, 88, 60), n, .44, .2) * grain[:, :, None]
gray = np.clip((pnoise(S, 73, (4, 10)) - .55) * 2.2, 0, 1)
wood = wood * (1 - .38 * gray[:, :, None]) + np.array([128, 122, 112], np.float32) * .38 * gray[:, :, None]
plank = ((yy % 172) < 5).astype(np.float32); wood *= (1 - .55 * plank)[:, :, None]
img = Image.fromarray(np.clip(wood, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
rng = np.random.default_rng(74)
for _ in range(14):
    x, y = rng.integers(0, S, 2)
    for r in range(16, 2, -3):
        d.ellipse([x - r * 1.5, y - r, x + r * 1.5, y + r], outline=(74, 52, 34), width=2)
for py in range(86, S, 172):
    for gx in (40, 512, 984):
        d.ellipse([gx - 5, py - 5, gx + 5, py + 5], fill=(52, 48, 46))
img = cracks(img, 75, 26, (66, 46, 30), 5, (24, 110))
wood = np.asarray(img, np.float32)
height = .45 * n + .35 * (grain - .82) - .7 * plank
save("wood", wood, 222 - 46 * n + 26 * gray, height, 1.9, q=79)

# gunmetal 1024
n = pnoise(S, 81, (32, 96, 200, 320))
brush = 0.94 + 0.12 * np.sin(yy * 2.4 + 8 * pnoise(S, 82, (6, 18)))
gm = tint((54, 57, 60), n, .3) * brush[:, :, None]
wear = np.clip((pnoise(S, 83, (24, 60)) - .64) * 3.4, 0, 1)
gm = gm * (1 - .55 * wear[:, :, None]) + np.array([128, 134, 140], np.float32) * .55 * wear[:, :, None]
img = Image.fromarray(np.clip(gm, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
rng = np.random.default_rng(84)
for _ in range(130):
    x, y = rng.integers(0, S, 2); a = rng.normal(0, .25) + (0 if rng.random() < .7 else 1.57)
    L = rng.integers(16, 120)
    d.line([x, y, x + np.cos(a) * L, y + np.sin(a) * L], fill=(150, 156, 162), width=1)
gm = speckle(np.asarray(img, np.float32), 85, 900, (96, 70, 48), 1.3, .35)
height = .35 * n + .2 * (brush - .94) * 4 - .25 * wear
save("gunmetal", gm, 104 - 44 * n - 30 * wear, height, 1.1, metal=238 - 70 * wear, q=79)

# cloth 512
S = 512; yy, xx = np.mgrid[0:S, 0:S]
n = pnoise(S, 61, (24, 72, 160))
weave = 0.9 + 0.1 * ((xx % 3 == 0) | (yy % 3 == 0)) + 0.05 * ((xx + yy) % 6 == 0)
cloth = tint((88, 94, 64), n, .38) * weave[:, :, None]
stain = np.clip((pnoise(S, 62, (4, 10)) - .58) * 2.4, 0, 1)
cloth *= (1 - .3 * stain[:, :, None])
img = Image.fromarray(np.clip(cloth, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
rng = np.random.default_rng(63)
for _ in range(70):
    x, y = rng.integers(0, S, 2); a = rng.random() * 6.28; L = rng.integers(8, 34)
    d.line([x, y, x + np.cos(a) * L, y + np.sin(a) * L], fill=(150, 152, 124), width=1)
cloth = np.asarray(img, np.float32)
height = .4 * n + .16 * (weave - .9) * 5
save("cloth", cloth, 240 - 26 * n, height, 1.3, q=80, rough_size=256, normal_size=512)

# ammo label 768x480
W, H = 768, 480
img = Image.new("RGB", (W, H), (74, 84, 58))
noise = (pnoise(W, 91, (16, 64, 140))[:H] * 36 - 18)
arr = np.asarray(img, np.float32) + noise[:, :, None]
img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
d.rectangle([20, 20, W - 20, H - 20], outline=(214, 178, 84), width=9)
font_b = ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", 176)
font_s = ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", 80)
d.text((W // 2, 192), "弹药", font=font_b, fill=(232, 196, 92), anchor="mm")
d.text((W // 2, 356), "AMMO · 7.62", font=font_s, fill=(226, 220, 196), anchor="mm")
arr = speckle(np.asarray(img, np.float32), 92, 700, (58, 62, 44), 2.4, .5)
Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(
    os.path.join(OUT, "ammo_label.jpg"), quality=84, optimize=True)
print("ammo_label", W)

# sky 1024x512
W, H = 1024, 512
sky = np.zeros((H, W, 3), np.float32)
top, mid, low = np.array([88, 146, 204]), np.array([166, 204, 232]), np.array([228, 240, 246])
for i in range(H):
    t = i / (H - 1)
    sky[i, :, :] = top * (1 - t) + mid * t if t < .62 else mid * (1 - (t - .62) / .38) + low * ((t - .62) / .38)
cloud = np.clip((pnoise(W, 95, (3, 6, 12, 24))[:H] - .52) * 2.4, 0, 1)
cloud *= np.linspace(1, .25, H)[:, None]
cloud = np.asarray(Image.fromarray((cloud * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7)), np.float32) / 255
sky = sky * (1 - .45 * cloud[:, :, None]) + np.array([248, 250, 252], np.float32) * .45 * cloud[:, :, None]
Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8)).save(
    os.path.join(OUT, "sky.jpg"), quality=84, optimize=True)
print("sky", W)
