import base64
import copy
import io
import json
from pathlib import Path

import numpy as np
import pytest
import yaml
from PIL import Image

from roomstage import brain, geometry, imaging, plate, touchup
from roomstage.bedrock import Bedrock, BudgetExceeded, Filtered, Ledger, build_image_request
from roomstage.config import ConfigError, load, parse
from roomstage.pipeline import NeedsReview, Run

ROOT = Path(__file__).resolve().parent.parent
RAW = yaml.safe_load((ROOT / "design.yaml").read_text())


def noise(size, seed=0):
    return Image.fromarray(np.random.default_rng(seed).integers(0, 256, (size[1], size[0], 3), np.uint8))


def rect_mask(size, box):
    m = np.zeros((size[1], size[0]), np.uint8)
    m[box[1]:box[3], box[0]:box[2]] = 255
    return Image.fromarray(m)


def layer(raw, name):
    return next(s for s in raw["layout"] if s["name"] == name)


# ---------- config ----------

def test_real_design_is_valid():
    d = load(ROOT / "design.yaml")
    assert len(d.styles) == 5
    assert d.budget["cap_usd"] <= 15


@pytest.mark.parametrize("change, message", [
    (lambda r: r["styles"]["soft-curves"]["pieces"].pop("sofa"), "sofa"),
    (lambda r: layer(r, "sofa")["boxes"][0].update(x=[0, 14]), "stay within"),
    (lambda r: layer(r, "sofa")["boxes"][0].update(y=[9, 9]), "must rise"),
    (lambda r: layer(r, "seating")["boxes"][0].update(y=[5, 8]), "dining opening"),
    (lambda r: layer(r, "sofa").update(op="outpaint"), "unknown op"),
    (lambda r: layer(r, "rug").pop("where"), "where"),
    (lambda r: r["clear"][0].pop("objects"), "boxes or objects"),
    (lambda r: r["render"].update(size=[6000, 4000]), "Stability limits"),
    (lambda r: r["render"].update(size=[2048, 512]), "Stability limits"),
    (lambda r: r["render"].update(max_attempts=4), "max_attempts"),
    (lambda r: r["budget"].update(cap_usd=-1), "positive"),
    (lambda r: r["models"].pop("claude"), "claude"),
    (lambda r: r["styles"]["soft-curves"]["blockout"].pop("chimney"), "chimney"),
])
def test_bad_config_is_rejected(change, message):
    raw = copy.deepcopy(RAW)
    change(raw)
    with pytest.raises(ConfigError, match=message):
        parse(raw, ROOT)


def test_optional_pieces_are_skipped_when_a_style_has_none():
    d = load(ROOT / "design.yaml")
    assert "art" in [s.name for s in d.stages("warm-midcentury")]
    assert "art" not in [s.name for s in d.stages("soft-curves")]


# ---------- requests ----------

def test_inpaint_request():
    im = noise((128, 96))
    b = build_image_request("inpaint", im, mask=rect_mask(im.size, (10, 10, 50, 50)), prompt="sofa", seed=5, grow_mask=5)
    assert set(b) == {"image", "mask", "prompt", "seed", "grow_mask", "output_format"}
    sent = Image.open(io.BytesIO(base64.b64decode(b["image"])))
    assert np.array_equal(np.array(sent), np.array(im))


@pytest.mark.parametrize("op, kw", [
    ("inpaint", {}),                                              # prompt missing
    ("erase", {"prompt": "x"}),                                   # erase takes no prompt
    ("search-replace", {"prompt": "x"}),                          # search_prompt missing
    ("inpaint", {"prompt": "x", "seed": -1}),
    ("inpaint", {"prompt": "x", "grow_mask": 21}),
    ("inpaint", {"prompt": "x" * 10_001}),
    ("inpaint", {"prompt": "x", "mask": Image.new("L", (64, 64))}),
])
def test_bad_requests_are_rejected(op, kw):
    with pytest.raises(ValueError):
        build_image_request(op, noise((128, 96)), **kw)


# ---------- compositing ----------

@pytest.mark.parametrize("px", [0, 6, 14])
def test_pixels_outside_mask_are_identical(px):
    size = (200, 150)
    before, edited, mask = noise(size, 1), noise(size, 2), rect_mask(size, (60, 40, 150, 120))
    out = np.array(imaging.composite(before, edited, mask, px))
    outside = np.array(mask) == 0
    assert np.array_equal(out[outside], np.array(before)[outside])
    assert np.array_equal(out[80, 105], np.array(edited)[80, 105])


def test_composite_resizes_edit_and_rejects_empty_mask():
    before = noise((200, 150))
    mask = rect_mask((200, 150), (60, 40, 150, 120))
    assert imaging.composite(before, noise((100, 75)), mask, 6).size == (200, 150)
    with pytest.raises(ValueError, match="empty"):
        imaging.composite(before, before, Image.new("L", (200, 150)), 6)


def test_published_photos_hide_private_areas_and_carry_no_metadata():
    im = noise((200, 150))
    im.info["exif"] = b"secret"
    out = imaging.publishable(im, [[50, 40, 90, 60]])
    a, b = np.array(im), np.array(out)
    assert out.info == {}
    assert np.array_equal(a[:40], b[:40]) and not np.array_equal(a[40:60, 50:90], b[40:60, 50:90])
    assert b[40:60, 50:90].std() < a[40:60, 50:90].std() / 3


def test_touchup_fills_hidden_glass_but_keeps_furniture():
    photo = np.full((300, 60, 3), 200, np.uint8)
    plate = np.full((300, 60, 3), 90, np.uint8)
    glass, wall = np.zeros((300, 60), bool), np.zeros((300, 60), bool)
    glass[180:280, 10:50] = True
    better, touched = touchup.fill_down(photo, plate, glass, wall)
    assert np.array_equal(touched, glass)
    final = plate.copy()
    final[220:280, 10:50] = 30  # a sofa in front of the window
    final[190, 12] = 60  # a lone pixel that differs must not matter, and a lone match must not show
    final[240, 30] = 90
    out = touchup.keep_furniture(final, plate, better, touched)
    assert out[200, 30, 0] > 190 and out[250, 30, 0] == 30 and out[100, 30, 0] == 90
    assert out[240, 30, 0] == 90


# ---------- geometry ----------

def test_camera_matches_the_plan():
    d = load(ROOT / "design.yaml")
    v = d.views["IMG_1508"]
    cam, rms = geometry.calibrate((2048, 1536), v["focal_px"], v["points"], v["lines"], v["start"], 0.004)
    x, y, z = cam.position
    assert rms < 6
    assert 0 < x < d.room["width"] and 15 < y < d.room["length"] and 4 < z < 6
    near, far = (cam.project([(6, y, 0), (7, y, 0)]) for y in (12, 3))
    assert near[1, 0] - near[0, 0] > far[1, 0] - far[0, 0] > 0


def test_box_behind_camera_is_dropped_and_edges_are_clipped():
    d = load(ROOT / "design.yaml")
    v = d.views["IMG_1508"]
    cam, _ = geometry.calibrate((2048, 1536), v["focal_px"], v["points"], v["lines"], v["start"], 0.004)
    assert geometry.box_polygon(cam, (5, 6), (25, 26), (0, 1)) == []
    p = np.array(geometry.box_polygon(cam, (0, 13), (0, 21), (0, 8)))
    assert p.min() >= 0 and p[:, 0].max() <= 2048 and p[:, 1].max() <= 1536


def test_rebuilt_room_only_changes_the_removed_areas():
    d = load(ROOT / "design.yaml")
    v = d.views["IMG_1508"]
    cam, _ = geometry.calibrate((2048, 1536), v["focal_px"], v["points"], v["lines"], v["start"], 0.004)
    photo = Image.fromarray(np.full((1536, 2048, 3), 150, np.uint8))
    out, mask = plate.rebuild(photo, cam, [[[700, 1000], [1200, 1000], [1200, 1300], [700, 1300]]], [], d.room)
    outside = np.array(mask) == 0
    assert np.array_equal(np.array(out)[outside], np.array(photo)[outside])
    assert not np.array_equal(np.array(out)[1150, 950], np.array(photo)[1150, 950])
    x, y, _ = plate.floor_points(cam, 2048, 1536)
    assert cam.project([(x[1150, 950], y[1150, 950], 0)])[0] == pytest.approx([950.5, 1150.5], abs=0.1)


# ---------- budget, reviews and the pipeline, with Bedrock mocked ----------

PASS = {"pass": True, "scale": 5, "perspective": 5, "shadows": 4, "placement": 5, "issues": [], "revised_prompt": ""}
FAIL = {**PASS, "pass": False, "issues": ["sofa too small"], "revised_prompt": "bigger sofa"}


class FakeAWS:
    def __init__(self, replies=(), finish=None):
        self.replies, self.finish, self.images, self.chats = list(replies), finish, [], 0

    def invoke_model(self, modelId, body):
        body = json.loads(body)
        self.images.append((modelId, body))
        size = Image.open(io.BytesIO(base64.b64decode(body["image"]))).size
        out = {"images": [base64.b64encode(imaging.png_bytes(noise(size, len(self.images)))).decode()],
               "seeds": [body.get("seed")], "finish_reasons": [self.finish]}
        return {"body": io.BytesIO(json.dumps(out).encode())}

    def converse(self, **kw):
        self.chats += 1
        return {"output": {"message": {"content": [{"text": json.dumps(self.replies.pop(0))}]}},
                "usage": {"inputTokens": 1000, "outputTokens": 100}, "stopReason": "end_turn"}


@pytest.fixture
def make(tmp_path):
    def build(replies=(), finish=None, cap=10):
        raw = copy.deepcopy(RAW)
        raw["render"].update(size=[256, 192], feather_px=4)
        raw["budget"]["cap_usd"] = cap
        raw["clear"] = [{"name": n, "op": op, "objects": ["thing"], "describe": "floor"} for n, op in
                        (("clear-right", "erase"), ("clear-left", "erase"), ("clear-tree", "erase"), ("clear-floor", "inpaint"))]
        d = parse(raw, tmp_path)
        (d.work / "photos").mkdir(parents=True, exist_ok=True)
        noise((256, 192), 99).save(d.work / "photos" / "IMG_1508.png")
        aws = FakeAWS(replies, finish)
        r = Run(d, "base", "IMG_1508", Bedrock(d, aws), say=lambda *_: None)
        for s in r.stages:
            p = r.dir / "masks" / f"{s.name}.json"
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps({"boxes": [[[80, 60], [180, 60], [180, 140], [80, 140]]], "objects": []}))
        return r, aws
    return build


def test_run_refuses_unapproved_or_edited_masks(make):
    r, aws = make()
    with pytest.raises(NeedsReview, match="masks"):
        r.run()
    r.approve_masks()
    f = r.dir / "masks" / "clear-left.json"
    f.write_text(f.read_text().replace("80", "81"))
    with pytest.raises(NeedsReview, match="masks"):
        r.run()
    assert not aws.images


def test_retry_uses_revised_prompt_and_outside_pixels_survive(make):
    r, aws = make([PASS, PASS, PASS, FAIL, PASS])
    r.approve_masks()
    out = np.array(Image.open(r.run()))
    assert len(aws.images) == 5 and aws.images[-1][1]["prompt"] == "bigger sofa"
    assert aws.images[-1][1]["style_preset"] == "photographic"
    outside = np.array(r.mask(r.stages[0])) == 0
    assert np.array_equal(out[outside], np.array(r.photo())[outside])
    log = json.loads((r.stage_dir(3) / "attempt-1.json").read_text())
    assert log["seed"] and log["model"].startswith("us.stability") and log["prompt"]


def test_stops_after_three_attempts_and_stays_stopped(make):
    r, aws = make([FAIL] * 4)
    r.approve_masks()
    for _ in range(2):
        with pytest.raises(NeedsReview, match="3 attempts"):
            r.run()
    assert len(aws.images) == 3
    assert not (r.stage_dir(0) / "approved.png").exists()


def test_filtered_image_fails_without_a_review(make):
    r, aws = make(finish="Filter reason: output image")
    r.approve_masks()
    with pytest.raises(NeedsReview):
        r.run()
    assert aws.chats == 0


def test_reset_restarts_later_stages_but_keeps_attempts(make):
    r, _ = make([PASS] * 4)
    r.approve_masks()
    r.run()
    r.reset(1)
    assert [s for _, s, _ in r.status()] == ["approved", "not started", "not started", "not started"]
    assert (r.stage_dir(1) / "old-1" / "attempt-1.png").exists()


def test_cap_blocks_the_call_before_it_is_sent(make):
    r, aws = make([PASS] * 4, cap=0.05)
    r.approve_masks()
    with pytest.raises(BudgetExceeded):
        r.run()
    assert not aws.images


def test_ledger_counts_unsettled_calls(tmp_path):
    g = Ledger(tmp_path / "l.jsonl", 1.0)
    a = g.reserve("a", 0.5)
    g.reserve("lost call", 0.3)
    g.settle(a, "a", 0.1)
    assert g.spent() == pytest.approx(0.4)
    with pytest.raises(BudgetExceeded):
        g.reserve("b", 0.7)


@pytest.mark.parametrize("text", ["looks great!", '{"pass": true}', json.dumps({**PASS, "scale": 2}),
                                  json.dumps({**PASS, "pass": "yes"})])
def test_unclear_reviews_never_pass(text):
    assert brain.verdict(text)["pass"] is False
