"""Free, local clean-up of the finished image. Positions are specific to IMG_1508, like plate.py."""
import cv2
import numpy as np

from . import imaging


def fill_down(photo, plate, glass, wall):
    """Continue the real pixels above each hidden area straight down its columns."""
    out, touched = plate.astype(np.float32).copy(), np.zeros(glass.shape, bool)
    photo = photo.astype(np.float32)
    for region, band in ((glass, 30), (wall, 40)):
        for x in np.flatnonzero(region.any(0)):
            ys = np.flatnonzero(region[:, x])
            top = ys[0] - 3
            if top < 130:  # too close to the ceiling to sample
                continue
            out[ys, x] = np.median(photo[top - band:top, x], 0)
            touched[ys, x] = True
    soft = cv2.GaussianBlur(out, (0, 0), 2.2)
    out[touched] = soft[touched]
    return np.clip(out, 0, 255).astype(np.uint8), touched


def keep_furniture(final, plate, better, touched):
    """Use the better background only where the final image still shows the plate."""
    same = (np.abs(final.astype(int) - plate).max(2) <= 2) & touched
    # drop specks first: a sheer curtain can match the plate by chance in single pixels
    same = cv2.morphologyEx(same.astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    same = cv2.morphologyEx(same, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    a = np.clip(cv2.GaussianBlur(same.astype(np.float32), (0, 0), 1.5), 0, 1)[..., None]
    return np.rint(final * (1 - a) + better * a).astype(np.uint8)


def clean(run, final):
    cam, _ = run.camera()
    width = run.d.room["width"]
    poly = lambda p: np.array(imaging.draw_mask(run.size, [cam.project(p).tolist()])) > 0
    hidden = [v for k, v in run.outlines().items() if "curtain" not in k]
    hidden = np.array(imaging.draw_mask(run.size, hidden, 24)) > 0
    glass = poly([(0, 5.2, 2.25), (0, 15.8, 2.25), (0, 15.8, 5), (0, 5.2, 5)])
    wall = (poly([(width, 0, 0), (width, 2.75, 0), (width, 2.75, 8), (width, 0, 8)])
            | poly([(width, 2.75, 0), (width, 7.7, 0), (width, 7.7, 6.8), (width, 2.75, 6.8)]))
    plate = np.array(run.input_image(0).convert("RGB"))
    better, touched = fill_down(np.array(run.photo().convert("RGB")), plate, glass & hidden, wall & hidden)
    return keep_furniture(np.array(final.convert("RGB")), plate, better, touched)
