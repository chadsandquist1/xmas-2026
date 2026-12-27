"""Match a photo to the floor plan and project real-size boxes into it.

World frame, in feet: x runs along the fireplace wall from the window wall (0) to the
dining wall; y runs from the fireplace wall into the room; z is up from the floor.
"""
from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

# The plan frame above is left-handed; flipping y makes it a proper frame for the camera maths.
FLIP = np.array([1.0, -1.0, 1.0])
NEAR = 0.5  # feet in front of the lens; geometry closer than this is clipped


@dataclass(frozen=True)
class Camera:
    focal: float
    rvec: tuple
    tvec: tuple
    size: tuple  # width, height

    @property
    def rotation(self):
        return cv2.Rodrigues(np.array(self.rvec, float))[0]

    @property
    def position(self):
        return (-self.rotation.T @ np.array(self.tvec, float)) * FLIP

    def to_camera(self, pts):
        return (np.atleast_2d(np.asarray(pts, float)) * FLIP) @ self.rotation.T + np.array(self.tvec, float)

    def project(self, pts):
        c = self.to_camera(pts)
        z = np.maximum(c[:, 2:3], 1e-6)
        return c[:, :2] / z * self.focal + np.array(self.size, float) / 2


def _solve(residual, p, iters=300):
    """Small Levenberg-Marquardt with a numeric Jacobian."""
    lam, r = 1e-2, residual(p)
    for _ in range(iters):
        J = np.empty((len(r), len(p)))
        for i in range(len(p)):
            d = np.zeros(len(p))
            d[i] = 1e-5 * max(1.0, abs(p[i]))
            J[:, i] = (residual(p + d) - r) / d[i]
        A = J.T @ J
        step = np.linalg.solve(A + lam * np.diag(np.diag(A) + 1e-9), -J.T @ r)
        new = residual(p + step)
        if new @ new < r @ r:
            done = r @ r - new @ new < 1e-9
            p, r, lam = p + step, new, lam / 3
            if done:
                break
        else:
            lam *= 4
            if lam > 1e12:
                break
    return p, r


def calibrate(size, focal, points, lines, start, focal_sigma=0.03):
    """Fit the camera.

    points: [(world xyz, image xy)].  lines: [(world a, world b, image xy)], where the image
    point lies somewhere on the projected line a-b.  start: [camera xyz, look-at xyz] in feet.
    Returns the camera and the RMS error in pixels.
    """
    eye, look = (np.array(v, float) * FLIP for v in start)
    f = look - eye
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 0, 1.0])
    r /= np.linalg.norm(r)
    R = np.stack([r, np.cross(f, r), f])
    p0 = np.concatenate([cv2.Rodrigues(R)[0].ravel(), -R @ eye, [1.0]])

    def cam(p):
        return Camera(focal * p[6], tuple(p[:3]), tuple(p[3:6]), tuple(size))

    def residual(p):
        c, out = cam(p), []
        for w, i in points:
            out.extend(c.project([w])[0] - i)
        for a, b, i in lines:
            pa, pb = c.project([a, b])
            d = pb - pa
            out.append((d[0] * (i[1] - pa[1]) - d[1] * (i[0] - pa[0])) / (np.linalg.norm(d) + 1e-9))
        out.append((p[6] - 1) / focal_sigma)
        return np.array(out)

    p, r = _solve(residual, p0)
    return cam(p), float(np.sqrt(np.mean(r[:-1] ** 2)))


def box_corners(x, y, z):
    return np.array([(a, b, c) for a in x for b in y for c in z], float)


def box_polygon(cam, x, y, z):
    """Outline of a box as seen by the camera, clipped to the image."""
    c = box_corners(x, y, z)
    edges = [(i, j) for i in range(8) for j in range(i + 1, 8) if bin(i ^ j).count("1") == 1]
    depth = cam.to_camera(c)[:, 2]
    keep = [c[i] for i in range(8) if depth[i] >= NEAR]
    for i, j in edges:
        if (depth[i] < NEAR) != (depth[j] < NEAR):
            t = (NEAR - depth[i]) / (depth[j] - depth[i])
            keep.append(c[i] + t * (c[j] - c[i]))
    if len(keep) < 3:
        return []
    hull = cv2.convexHull(cam.project(keep).astype(np.float32)).reshape(-1, 2)
    w, h = cam.size
    frame = np.array([(0, 0), (w, 0), (w, h), (0, h)], np.float32)
    area, poly = cv2.intersectConvexConvex(hull, frame)
    if area <= 0 or poly is None:
        return []
    return [[round(float(a), 1), round(float(b), 1)] for a, b in poly.reshape(-1, 2)]
