"""Domain objects and validation for design.yaml."""
from __future__ import annotations

from dataclasses import dataclass, field, replace
from pathlib import Path

import yaml

IMAGE_OPS = ("inpaint", "erase", "search-replace", "control-structure", "style-guide")
STAGE_OPS = ("inpaint", "erase", "search-replace", "rebuild", "paint")
MAX_PIXELS = 9_437_184
MIN_SIDE = 64
MAX_ASPECT = 2.5


class ConfigError(ValueError):
    pass


@dataclass(frozen=True)
class Stage:
    name: str
    op: str
    boxes: tuple = ()     # real-size boxes in plan feet
    objects: tuple = ()   # things already in the photo, outlined by Claude
    describe: str = ""
    where: str = ""
    feather: int | None = None
    optional: bool = False
    paint: tuple = ()


@dataclass(frozen=True)
class Style:
    key: str
    title: str
    inspiration: tuple
    palette: tuple
    lighting: str
    pieces: dict
    blockout: dict


@dataclass
class Design:
    root: Path
    inputs: dict
    models: dict
    budget: dict
    render: dict
    room: dict
    views: dict
    clear: list
    layout: list
    styles: dict
    firebox: str
    fireplace: str
    work: Path = field(init=False)

    def __post_init__(self):
        self.work = self.root / "work"

    def stages(self, style_key):
        """Ordered stages for a style, or for 'base' (the emptied room)."""
        if style_key == "base":
            return self.clear
        pieces = self.styles[style_key].pieces
        return [replace(s, describe=f"{pieces.get(s.name, 'measured layout')}. Placement: {s.where}")
                for s in self.layout if s.op == "paint" or s.name in pieces]


def check_size(w, h):
    if min(w, h) < MIN_SIDE or w * h > MAX_PIXELS or max(w, h) / min(w, h) > MAX_ASPECT:
        raise ConfigError(f"image size {w}x{h} is outside the Stability limits")


def _need(d, keys, where):
    if not isinstance(d, dict):
        raise ConfigError(f"{where} must be a mapping")
    missing = [k for k in keys if d.get(k) in (None, "", [], {})]
    if missing:
        raise ConfigError(f"{where} is missing: {', '.join(missing)}")


def _stage(d, room, where):
    _need(d, ["name", "op"], where)
    where = f"{where} {d['name']}"
    if d["op"] not in STAGE_OPS:
        raise ConfigError(f"{where}: unknown op {d['op']!r}")
    if not d.get("boxes") and not d.get("objects"):
        raise ConfigError(f"{where} needs boxes or objects to make a mask")
    limits = {"x": room["width"], "y": room["length"], "z": room["ceiling"]}
    for b in d.get("boxes", []):
        _need(b, ["x", "y", "z"], f"{where} box")
        for axis, top in limits.items():
            lo, hi = b[axis]
            if not 0 <= lo < hi <= top:
                raise ConfigError(f"{where}: {axis} range {b[axis]} must rise and stay within 0-{top} ft")
    return Stage(d["name"], d["op"], tuple(d.get("boxes", ())), tuple(d.get("objects", ())), d.get("describe", ""), d.get("where", ""),
                 d.get("feather"), bool(d.get("optional")), tuple(d.get("paint", ())))


def parse(raw, root):
    _need(raw, ["inputs", "models", "budget", "render", "room", "views", "clear", "layout", "styles",
                "firebox", "fireplace"], "design.yaml")
    _need(raw["models"], ["region", "claude", *IMAGE_OPS], "models")
    _need(raw["budget"], ["cap_usd", "warn_usd", "usd_per_image", "claude_usd_per_mtok_in", "claude_usd_per_mtok_out"], "budget")
    if any(not isinstance(v, (int, float)) or v <= 0 for v in raw["budget"].values()):
        raise ConfigError("budget values must be positive numbers")
    _need(raw["render"], ["size", "feather_px", "max_attempts"], "render")
    check_size(*raw["render"]["size"])
    if not 1 <= raw["render"]["max_attempts"] <= 3:
        raise ConfigError("render.max_attempts must be 1 to 3")
    room = raw["room"]
    _need(room, ["width", "length", "ceiling"], "room")
    for name, v in raw["views"].items():
        _need(v, ["focal_px", "start", "points"], f"view {name}")
    clear = [_stage(s, room, "clear stage") for s in raw["clear"]]
    layout = [_stage(s, room, "layout stage") for s in raw["layout"]]
    if any(not s.where for s in layout):
        raise ConfigError("every layout stage needs a 'where'")
    for group in (clear, layout):
        names = [s.name for s in group]
        if len(set(names)) != len(names):
            raise ConfigError("stage names must be unique")
    lo, hi = room.get("dining_opening_y", (0, 0))
    for s in layout:
        for b in s.boxes:
            tall = b["z"][1] > 0.1
            if tall and b["x"][1] > room["width"] - 3 and b["y"][0] < hi and b["y"][1] > lo:
                raise ConfigError(f"layout stage {s.name} blocks the dining opening")
    styles = {}
    for key, s in raw["styles"].items():
        _need(s, ["title", "inspiration", "palette", "lighting", "pieces", "blockout"], f"style {key}")
        _need(s["pieces"], [x.name for x in layout if x.op != "paint" and not x.optional], f"style {key} pieces")
        _need(s["blockout"], {p["colour"] for x in layout for p in x.paint}, f"style {key} blockout")
        styles[key] = Style(key, s["title"], tuple(s["inspiration"]), tuple(s["palette"]), s["lighting"], s["pieces"],
                            s["blockout"])
    return Design(Path(root), raw["inputs"], raw["models"], raw["budget"], raw["render"], room, raw["views"],
                  clear, layout, styles, raw["firebox"], raw["fireplace"])


def load(path):
    path = Path(path).resolve()
    return parse(yaml.safe_load(path.read_text()), path.parent)
