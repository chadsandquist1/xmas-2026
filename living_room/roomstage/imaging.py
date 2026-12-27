"""Loading photos, drawing masks, and compositing edits back onto the approved image."""
from __future__ import annotations

import io

import cv2
import numpy as np
import pillow_heif
from PIL import Image, ImageDraw, ImageOps

pillow_heif.register_heif_opener()


def load_photo(path, size=None):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    if size:
        w, h = size
        if abs(im.width / im.height - w / h) > 0.01:
            raise ValueError(f"{path}: aspect ratio does not match render.size {w}x{h}")
        im = im.resize((w, h), Image.LANCZOS)
    return im


def png_bytes(im):
    b = io.BytesIO()
    im.save(b, "PNG")
    return b.getvalue()


def jpeg_small(im, longest):
    im = im.convert("RGB").copy()
    im.thumbnail((longest, longest), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, "JPEG", quality=88)
    return b.getvalue(), im.size


def publishable(im, blur):
    """Copy with private areas blurred beyond recovery and no metadata."""
    out = Image.fromarray(np.array(im.convert("RGB")))
    for box in blur:
        w, h = box[2] - box[0], box[3] - box[1]
        flat = out.crop(box).resize((3, 2), Image.BOX).resize((w, h), Image.BICUBIC)
        out.paste(flat, tuple(box[:2]))
    return out


def draw_mask(size, polygons, grow=0):
    m = Image.new("L", tuple(size), 0)
    d = ImageDraw.Draw(m)
    for p in polygons:
        if len(p) >= 3:
            d.polygon([tuple(q) for q in p], fill=255)
    a = np.array(m)
    if grow:
        a = cv2.dilate(a, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1, 2 * grow + 1)))
    return Image.fromarray(a)


def feather(mask, px):
    """Blend weights that fade inward, so they are exactly zero everywhere outside the mask."""
    inside = (np.array(mask.convert("L")) > 127).astype(np.uint8)
    if not inside.any():
        raise ValueError("mask is empty")
    if inside.all() or px <= 0:
        return inside.astype(np.float32)
    return np.clip(cv2.distanceTransform(inside, cv2.DIST_L2, 5) / px, 0, 1)


def composite(before, edited, mask, feather_px):
    """Take pixels from `edited` only inside the mask; everything outside stays bit-identical."""
    if edited.size != before.size:
        edited = edited.resize(before.size, Image.LANCZOS)
    if mask.size != before.size:
        raise ValueError("mask and image sizes differ")
    a = feather(mask, feather_px)[..., None]
    b = np.array(before.convert("RGB"), np.float32)
    e = np.array(edited.convert("RGB"), np.float32)
    return Image.fromarray(np.rint(b * (1 - a) + e * a).astype(np.uint8))


def overlay(im, mask, label):
    base = np.array(im.convert("RGB"), np.float32)
    m = np.array(mask) > 127
    base[m] = base[m] * 0.5 + np.array([255, 40, 120]) * 0.5
    out = Image.fromarray(base.astype(np.uint8))
    d = ImageDraw.Draw(out)
    d.rectangle((0, 0, 900, 70), fill="black")
    d.text((16, 12), label, fill="white", font_size=40)
    return out
