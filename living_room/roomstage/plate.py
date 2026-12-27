"""Rebuild the empty room from measurements instead of asking an image model to imagine it.

Only pixels inside the outlines of removed objects change. The floor is drawn from plan geometry with
board size, colour and light sampled from the visible floor; hidden walls get their neighbours' colour.
The wall colour sample positions are for IMG_1508; another view needs its own.
"""
from __future__ import annotations

import cv2
import numpy as np
from PIL import Image

from . import imaging

BOARD = 2.25 / 12  # visible boards measure about 2 1/4 in in the straightened photo


def floor_points(cam, w, h):
    """Plan x, y under every pixel, and whether the pixel looks down at the floor."""
    u, v = np.meshgrid(np.arange(w) + 0.5, np.arange(h) + 0.5)
    rays = np.stack([(u - w / 2) / cam.focal, (v - h / 2) / cam.focal, np.ones_like(u)], -1) @ cam.rotation
    rays[..., 1] *= -1  # back to the plan's y direction
    eye = cam.position
    down = rays[..., 2] < -1e-3
    t = np.where(down, -eye[2] / np.where(down, rays[..., 2], -1), 0)
    return eye[0] + t * rays[..., 0], eye[1] + t * rays[..., 1], down


def _noise(rng, shape, blur):
    n = cv2.GaussianBlur(rng.standard_normal(shape).astype(np.float32), (0, 0), sigmaX=blur[0], sigmaY=blur[1])
    return n / n.std()


def boards(seed, width=24, length=26, px=96):
    """Top-down strip floor as relative brightness and warmth, about 1.0."""
    rng = np.random.default_rng(seed)
    out = np.ones((length * px, width * px), np.float32)
    warm = np.zeros_like(out)
    bw = BOARD * px
    for i in range(int(width / BOARD) + 1):
        a, b = round(i * bw), round((i + 1) * bw)
        y = -rng.uniform(0, 3) * px
        while y < length * px:
            y2 = y + rng.uniform(1.0, 4.5) * px
            s = slice(max(0, int(y)), max(0, int(y2)))
            out[s, a:b] *= 1 + rng.normal(0, 0.022)
            warm[s, a:b] = rng.normal(0, 0.006)
            out[max(0, int(y2) - 1):max(0, int(y2)), a:b] *= 0.88
            y = y2
        out[:, a:a + 1] *= 0.9
    out *= 1 + 0.012 * _noise(rng, out.shape, (1.2, 40)) + 0.01 * _noise(rng, out.shape, (6, 90))
    return out, warm, px


def _smooth_colour(region, src, where):
    """Fit a gentle colour gradient to visible pixels in `region` and extend it over `where`."""
    h, w = region.shape
    v, u = np.nonzero(region)
    terms = lambda u, v: np.stack([np.ones(len(u)), u / w, v / h], -1)
    rgb = src[v, u]
    coef, *_ = np.linalg.lstsq(terms(u, v), rgb, rcond=None)
    v2, u2 = np.nonzero(where)
    return np.clip(terms(u2, v2) @ coef, np.percentile(rgb, 3, 0), np.percentile(rgb, 97, 0))


def rebuild(photo, cam, outlines, curtains, room, sill=2.25, seed=1508):
    w, h = photo.size
    src = np.array(photo, np.float32)
    removed = np.array(imaging.draw_mask(photo.size, outlines, 22)) > 0
    curtain = np.array(imaging.draw_mask(photo.size, curtains, 12)) > 0
    x, y, down = floor_points(cam, w, h)
    W = room["width"]
    front = 0.84                                   # face of the built-ins, from the plan
    inside = down & (y > front) & (x > 0)
    floor = inside & ((x < W) | (y > 0))

    # floor colour: visible floor clear of removed objects, leaving out the sun patch
    clear = cv2.erode((~removed & floor & (x < W) & (y < 20)).astype(np.uint8), np.ones((25, 25))) > 0
    rgb = src[clear]
    lum = rgb.mean(1)
    tone = np.median(rgb[(lum > np.percentile(lum, 15)) & (lum < np.percentile(lum, 65))], 0)

    tex, warm, px = boards(seed)
    mx, my = (np.clip(a * px, 0, m).astype(np.float32) for a, m in ((x + 1, tex.shape[1] - 2), (y, tex.shape[0] - 2)))
    # blur the texture with distance so far boards do not shimmer
    near = cv2.remap(tex, mx, my, cv2.INTER_AREA)
    far = cv2.remap(cv2.GaussianBlur(tex, (0, 0), 3), mx, my, cv2.INTER_LINEAR)
    k = np.clip((y - 4) / 10, 0, 1)
    shade = near * k + far * (1 - k)
    tint = cv2.remap(warm, mx, my, cv2.INTER_LINEAR)
    glow = 0.90 + 0.12 * np.clip(y / 18, 0, 1) + 0.05 * np.exp(-((x - 5) / 4) ** 2)
    base = tone * glow[..., None]
    contact = 1 - 0.18 * np.exp(-np.clip(x, 0, None) / 0.5)          # soft darkening at the window wall
    new = base * (shade * contact)[..., None] * np.stack([1 + tint, np.ones_like(tint), 1 - tint], -1)

    # carry the light of the visible floor (the sun patch) a little way into the rebuilt part
    seen = (floor & ~removed & ~curtain & (x < W)).astype(np.float32)
    ratio = np.clip(src / np.maximum(new, 1), 0.7, 1.6) - 1
    small = lambda a: cv2.resize(a, (w // 8, h // 8), interpolation=cv2.INTER_AREA)
    s8, r8 = small(seen), small((ratio * seen[..., None]).astype(np.float32))
    num, den = np.zeros_like(r8), np.zeros_like(s8)
    for sigma, weight in ((4, 1.0), (12, 0.25), (30, 0.06)):
        num += weight * cv2.GaussianBlur(r8, (0, 0), sigma)
        den += weight * cv2.GaussianBlur(s8, (0, 0), sigma)
    gain = num / (den + 0.02)[..., None]
    new = new * (1 + cv2.resize(gain, (w, h), interpolation=cv2.INTER_CUBIC))

    out = src.copy()
    poly = lambda pts: np.array(imaging.draw_mask(photo.size, [cam.project(pts).tolist()])) > 0
    colour = lambda box: np.median(src[box[1]:box[3], box[0]:box[2]].reshape(-1, 3), 0)

    # wall behind removed things, far to near
    paint = lambda region, c: out.__setitem__(region & removed, c)
    paint(~floor, colour((1000, 190, 1060, 215)))                      # ceiling, behind the tree top
    paint(poly([(0, front, 0), (W, front, 0), (W, front, 4), (0, front, 4)]) & ~floor, colour((1660, 300, 1740, 480)))
    back = poly([(0, 0, 0), (W, 0, 0), (W, 0, 8), (0, 0, 8)])
    paint(back, colour((1660, 300, 1740, 480)))
    dining = poly([(W, 2.75, 0), (W, 7.7, 0), (W, 7.7, 6.8), (W, 2.75, 6.8)])
    paint(dining & ~floor, colour((2030, 300, 2046, 500)))
    paint(poly([(W, 0, 0), (W, 2.75, 0), (W, 2.75, 8), (W, 0, 8)]), colour((1968, 250, 1980, 500)))
    left = poly([(0, 0, 0), (0, 20, 0), (0, 20, 8), (0, 0, 8)])
    beside = poly([(0, 0.1, 4.6), (0, 3.9, 4.6), (0, 3.9, 7.7), (0, 0.1, 7.7)]) & ~removed & ~curtain
    hole = left & ~floor & removed
    out[hole] = _smooth_colour(beside, src, hole)
    glass = poly([(0, 5.2, sill), (0, 15.8, sill), (0, 15.8, 4), (0, 5.2, 4)])
    paint(glass, colour((480, 585, 570, 640)))
    for a, b in ((5.2, 5.75), (7.55, 8.0), (13.0, 13.6), (15.3, 15.8)):  # window posts carried down to the sill
        paint(poly([(0, a, sill), (0, b, sill), (0, b, 4), (0, a, 4)]), colour((585, 420, 605, 620)))
    paint(poly([(0, 5, sill - 0.2), (0, 16, sill - 0.2), (0, 16, sill), (0, 5, sill)]), colour((585, 420, 605, 620)) * 1.05)
    paint(poly([(0, 0, 0), (0, 20, 0), (0, 20, 0.33), (0, 0, 0.33)]), colour((880, 250, 930, 340)) * 1.18)
    soft = cv2.GaussianBlur(np.clip(out, 0, 255), (0, 0), 1.5)
    out = np.where((removed & ~floor)[..., None], soft, out)

    f = floor & removed
    out[f] = new[f]
    out = np.clip(out + np.random.default_rng(seed).normal(0, 1.2, out.shape) * removed[..., None], 0, 255)
    mask = Image.fromarray(removed.astype(np.uint8) * 255)
    return imaging.composite(photo, Image.fromarray(out.astype(np.uint8)), mask, 10), mask
