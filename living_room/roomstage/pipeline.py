"""Stages, saved artifacts, approvals and reruns.

work/<style>/<view>/spec.md, prompts.json            editable text
work/<style>/<view>/masks/<stage>.json, .overlay.jpg  editable polygons and their preview
work/<style>/<view>/<NN>-<stage>/attempt-<k>.png|json results, prompts, seeds, model IDs, reviews
work/<style>/<view>/<NN>-<stage>/approved.png         input to the next stage
"""
from __future__ import annotations

import hashlib
import json
import random
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from . import brain, geometry, imaging, plate, touchup
from .bedrock import Bedrock, Filtered

OBJECT_GROW = 22  # px added around outlines of existing objects, to catch edges and shadows
BOX_GROW = 10


class NeedsReview(RuntimeError):
    pass


def read(p):
    return json.loads(Path(p).read_text())


def write(p, data):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(data, indent=1))


class Run:
    def __init__(self, design, style, view, bedrock=None, say=print):
        if view not in design.views:
            raise ValueError(f"unknown view {view}; calibrated views: {', '.join(design.views)}")
        self.d, self.style, self.view, self.say = design, style, view, say
        self.stages = design.stages(style)
        self.dir = design.work / style / view
        self.ai = bedrock or Bedrock(design)
        self.size = tuple(design.render["size"])

    # ---------- inputs ----------

    def photo(self):
        cached = self.d.work / "photos" / f"{self.view}.png"
        if not cached.exists():
            src = next((self.d.root / self.d.inputs["room"]).glob(f"{self.view}.*"))
            cached.parent.mkdir(parents=True, exist_ok=True)
            imaging.load_photo(src, self.size).save(cached)
        return Image.open(cached).convert("RGB")

    def camera(self):
        v = self.d.views[self.view]
        cam, rms = geometry.calibrate(self.size, v["focal_px"], v["points"], v.get("lines", []), v["start"], 0.004)
        if rms > 12:
            raise ValueError(f"{self.view}: camera fit is off by {rms:.1f} px; check its reference points")
        return cam, rms

    def stage_dir(self, i):
        return self.dir / f"{i + 1:02d}-{self.stages[i].name}"

    def input_image(self, i):
        """The previous approved image: the photo, then the emptied room, then each stage."""
        if i > 0:
            p = self.stage_dir(i - 1) / "approved.png"
        elif self.style == "base":
            return self.photo()
        else:
            base = Run(self.d, "base", self.view, self.ai)
            p = base.stage_dir(len(base.stages) - 1) / "approved.png"
        if not p.exists():
            raise NeedsReview(f"previous stage has no approved image yet: {p.parent.name}")
        return Image.open(p).convert("RGB")

    # ---------- stage 1: written style spec and edit prompts ----------

    def spec(self, force=False):
        out = self.dir / "spec.md"
        if self.style == "base" or (out.exists() and not force):
            return out
        style = self.d.styles[self.style]
        folder = self.d.root / self.d.inputs["inspiration"]
        images = [(f"Inspiration photo {i + 1}", *imaging.jpeg_small(imaging.load_photo(folder / n), 800))
                  for i, n in enumerate(style.inspiration)]
        text = self.ai.claude("style spec", brain.SYSTEM, brain.style_spec_prompt(self.d, style), images, 1500)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text.strip() + "\n")
        return out

    def prompts(self, force=False):
        out = self.dir / "prompts.json"
        if out.exists() and not force:
            return read(out)
        if self.style == "base":
            data = {s.name: {"prompt": s.describe, "negative": "furniture, rug, people, clutter, objects"}
                    for s in self.stages if s.op not in ("erase", "rebuild", "paint")}
        else:
            text = brain.edit_prompts_prompt(self.d, self.d.styles[self.style], self.spec().read_text(),
                                             [s for s in self.stages if s.op != "paint"])
            photo = [("The room today", *imaging.jpeg_small(self.photo(), 1000))]
            data = brain.parse_json(self.ai.claude("edit prompts", brain.SYSTEM, text, photo, 3500))
            missing = [s.name for s in self.stages if s.op != "paint" and not data.get(s.name, {}).get("prompt")]
            if missing:
                raise ValueError(f"Claude left out prompts for {missing}")
        write(out, data)
        return data

    # ---------- stage 2: masks ----------

    def outlines(self, force=False):
        """Outlines of things already in the photo; shared by every style and editable by hand."""
        out = self.d.work / "base" / self.view / "outlines.json"
        if out.exists() and not force:
            return read(out)
        names = [o for s in [*self.d.clear, *self.d.layout] for o in s.objects]
        data = brain.parse_json(self.ai.claude("outlines", brain.SYSTEM, brain.outline_prompt(self.size, names),
                                               [("Room photo", *self.full_size())], 5000))
        missing = set(names) - set(data)
        if missing:
            raise ValueError(f"Claude left out {sorted(missing)}")
        write(out, data)
        return data

    def full_size(self):
        import io
        b = io.BytesIO()
        self.photo().save(b, "JPEG", quality=88)
        return b.getvalue(), self.size

    def make_masks(self):
        cam, rms = self.camera()
        for i, s in enumerate(self.stages):
            found = self.outlines() if s.objects else {}
            polys = [geometry.box_polygon(cam, b["x"], b["y"], b["z"]) for b in s.boxes]
            data = {"boxes": [p for p in polys if p], "objects": [found[o] for o in s.objects]}
            write(self.dir / "masks" / f"{s.name}.json", data)
        self.previews()
        return rms

    def mask(self, stage):
        m = read(self.dir / "masks" / f"{stage.name}.json")
        a = np.array(imaging.draw_mask(self.size, m["boxes"], BOX_GROW))
        b = np.array(imaging.draw_mask(self.size, m["objects"], OBJECT_GROW))
        return Image.fromarray(np.maximum(a, b))

    def previews(self):
        photo, tiles = self.photo(), []
        for i, s in enumerate(self.stages):
            o = imaging.overlay(photo, self.mask(s), f"{self.style}  {i + 1}. {s.name} ({s.op})")
            o.save(self.dir / "masks" / f"{s.name}.overlay.jpg", quality=88)
            tiles.append(o.resize((1024, 768)))
        sheet = Image.new("RGB", (2048, 768 * -(-len(tiles) // 2)), "white")
        for i, t in enumerate(tiles):
            sheet.paste(t, (i % 2 * 1024, i // 2 * 768))
        sheet.save(self.dir / "masks" / "preview.jpg", quality=85)
        return self.dir / "masks" / "preview.jpg"

    def _mask_hash(self):
        h = hashlib.sha256()
        for s in self.stages:
            h.update((self.dir / "masks" / f"{s.name}.json").read_bytes())
        return h.hexdigest()

    def approve_masks(self):
        write(self.dir / "masks" / "approved.json", {"sha256": self._mask_hash()})

    def masks_approved(self):
        p = self.dir / "masks" / "approved.json"
        return p.exists() and read(p)["sha256"] == self._mask_hash()

    # ---------- stages 3-5: edits ----------

    def run(self, only=None):
        if not self.masks_approved():
            raise NeedsReview("masks are new or changed: look at masks/preview.jpg, then run approve-masks")
        for i, s in enumerate(self.stages):
            if only and s.name != only:
                continue
            if not (self.stage_dir(i) / "approved.png").exists():
                self.run_stage(i)
        return self.stage_dir(len(self.stages) - 1) / "approved.png"

    def run_stage(self, i):
        s, d = self.stages[i], self.stage_dir(i)
        before, mask = self.input_image(i), self.mask(s)
        if s.op == "rebuild":
            return self.rebuild(s, d, before, mask)
        if s.op == "paint":  # measured shapes, fully covered by the stages that follow
            d.mkdir(parents=True, exist_ok=True)
            self.blockout(s, before).save(d / "attempt-1.png")
            write(d / "attempt-1.json", {"stage": s.name, "op": s.op, "review": {"pass": True, "issues": []}})
            return self.accept(i, 1)
        p = dict(self.prompts().get(s.name, {}))
        tries = sorted(d.glob("attempt-*.json"))
        if tries:  # carry on from the last review rather than repeating it
            p["prompt"] = read(tries[-1])["review"].get("revised_prompt") or p.get("prompt")
        for k in range(len(tries) + 1, self.d.render["max_attempts"] + 1):
            result = self.attempt(s, d, k, before, mask, p)
            self.say(f"{s.name} attempt {k}: {'PASS' if result['pass'] else 'FAIL'}  {'; '.join(result['issues'])}")
            if result["pass"]:
                self.accept(i, k)
                return
            p["prompt"] = result["revised_prompt"] or p.get("prompt")
        raise NeedsReview(f"{s.name}: {self.d.render['max_attempts']} attempts used without a pass. Look in {d}, then "
                          f"use accept or reset.")

    def blockout(self, s, before):
        colours, cam = self.d.styles[self.style].blockout, self.camera()[0]
        im = before.copy()
        draw = ImageDraw.Draw(im)
        for p in s.paint:
            poly = geometry.box_polygon(cam, p["x"], p["y"], p["z"])
            if poly:
                draw.polygon([tuple(q) for q in poly], fill=tuple(colours[p["colour"]]))
        return imaging.composite(before, im, self.mask(s), 2)

    def rebuild(self, s, d, before, mask):
        """Empty the room from measurements. Always waits for a person, since no reviewer runs."""
        if not (d / "attempt-1.png").exists():
            found = self.outlines()
            m = read(self.dir / "masks" / f"{s.name}.json")
            curtains = [found[o] for c in self.d.layout for o in c.objects]
            made, _ = plate.rebuild(before, self.camera()[0], m["objects"], curtains, self.d.room)
            d.mkdir(parents=True, exist_ok=True)
            imaging.composite(before, made, mask, 10).save(d / "attempt-1.png")
            write(d / "attempt-1.json", {"stage": s.name, "op": s.op, "review": {"pass": False, "issues": ["for you to accept"]}})
        raise NeedsReview(f"look at {d / 'attempt-1.png'}, then run: accept --stage {s.name} --attempt 1")

    def attempt(self, s, d, k, before, mask, p):
        d.mkdir(parents=True, exist_ok=True)
        seed = random.randint(1, 4_294_967_294)
        log = {"stage": s.name, "op": s.op, "attempt": k, "seed": seed, "prompt": p.get("prompt"),
               "negative": p.get("negative")}
        fields = {"seed": seed}
        if s.op != "erase":
            fields.update(prompt=p["prompt"], negative_prompt=p.get("negative"), style_preset="photographic")
        if s.op == "search-replace":
            fields["search_prompt"] = ", ".join(s.objects)
        else:
            fields.update(mask=mask, grow_mask=5)
        try:
            raw, log["seed_returned"], log["model"] = self.ai.image(s.op, before, **fields)
        except Filtered as e:
            log["review"] = {"pass": False, "issues": [str(e)], "revised_prompt": ""}
            write(d / f"attempt-{k}.json", log)
            return log["review"]
        after = imaging.composite(before, raw, mask, self.d.render["feather_px"] if s.feather is None else s.feather)
        after.save(d / f"attempt-{k}.png")
        write(d / f"attempt-{k}.json", {**log, "review": {"pass": False, "issues": ["not reviewed"]}})
        x0, y0, x1, y1 = mask.getbbox()
        crop = after.crop((max(0, x0 - 60), max(0, y0 - 60), min(after.width, x1 + 60), min(after.height, y1 + 60)))
        images = [("Image 1, before", *imaging.jpeg_small(before, 1000)), ("Image 2, after", *imaging.jpeg_small(after, 1000)),
                  ("Image 3, close-up", *imaging.jpeg_small(crop, 1000))]
        log["review"] = brain.verdict(self.ai.claude(f"review {s.name}", brain.SYSTEM,
                                                     brain.review_prompt(self.d, s, log["prompt"]), images, 1200))
        log["reviewer"] = self.d.models["claude"]
        write(d / f"attempt-{k}.json", log)
        return log["review"]

    def index(self, name):
        names = [s.name for s in self.stages]
        if name not in names:
            raise ValueError(f"unknown stage {name}; choose from {', '.join(names)}")
        return names.index(name)

    def accept(self, i, k):
        """Approve an attempt. Later stages were built on the old image, so they start again."""
        src = self.stage_dir(i) / f"attempt-{k}.png"
        if not src.exists():
            raise ValueError(f"no image for attempt {k} of {self.stages[i].name}")
        self.reset(i + 1)
        shutil.copyfile(src, self.stage_dir(i) / "approved.png")

    def reset(self, i):
        """Let this stage and every later one run again. Old attempts are kept in 'old-N' folders."""
        for j in range(i, len(self.stages)):
            d = self.stage_dir(j)
            (d / "approved.png").unlink(missing_ok=True)
            files = list(d.glob("attempt-*")) if d.exists() else []
            if files:
                old = d / f"old-{len(list(d.glob('old-*'))) + 1}"
                old.mkdir()
                for f in files:
                    f.rename(old / f.name)

    def status(self):
        rows = []
        for i, s in enumerate(self.stages):
            d = self.stage_dir(i)
            n = len(list(d.glob("attempt-*.json"))) if d.exists() else 0
            done = (d / "approved.png").exists()
            rows.append((s.name, "approved" if done else "needs review" if n >= self.d.render["max_attempts"]
                         else "in progress" if n else "not started", n))
        return rows

    def export(self, folder):
        """Write the original and the finished design for the showcase page."""
        blur = self.d.views[self.view].get("blur", [])
        final = Path(folder)
        final.mkdir(parents=True, exist_ok=True)
        design = self.input_image(len(self.stages))
        if self.view == "IMG_1508":
            design = Image.fromarray(touchup.clean(self, design))
        for name, im in (("original", self.photo()), (self.style, design)):
            im = imaging.publishable(im, blur)
            for width in (2048, 1200):
                size = (width, round(width * im.height / im.width))
                im.resize(size, Image.LANCZOS).save(final / f"{name}-{width}.jpg", quality=86, optimize=True)

    # ---------- stage 6: optional harmonize ----------

    def harmonize(self):
        """Whole-image pass. Saved separately, and only if Claude sees no change to the architecture."""
        final = self.input_image(len(self.stages))
        style = self.d.styles[self.style]
        prompt = (f"photorealistic interior photograph of a furnished living room, {style.title} style, "
                  f"{', '.join(style.palette)}, {style.lighting}")
        out, seed, model = self.ai.image("control-structure", final, prompt=prompt, control_strength=0.95,
                                         seed=random.randint(1, 4_294_967_294))
        images = [("Image 1", *imaging.jpeg_small(final, 1000)), ("Image 2", *imaging.jpeg_small(out, 1000))]
        r = brain.parse_json(self.ai.claude("harmonize check", brain.SYSTEM, brain.architecture_prompt(), images, 800))
        keep = r.get("unchanged") is True
        write(self.dir / "harmonize.json", {"seed": seed, "model": model, "prompt": prompt, "check": r, "kept": keep})
        if keep:
            out.save(self.dir / "harmonized.png")
        return keep, r.get("differences", [])
