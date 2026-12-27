"""Bedrock request building, the spending cap, and the only code that calls AWS."""
from __future__ import annotations

import base64
import fcntl
import io
import json
import time
from pathlib import Path

from PIL import Image

from .config import check_size
from .imaging import png_bytes

MAX_SEED = 4_294_967_294
COMMON = {"negative_prompt", "seed", "output_format", "style_preset"}
# required and optional fields, from the "Stability AI Image Services" page of the Bedrock user guide
SCHEMA = {
    "inpaint": ({"image", "prompt"}, COMMON | {"mask", "grow_mask"}),
    "erase": ({"image"}, {"mask", "grow_mask", "seed", "output_format"}),
    "search-replace": ({"image", "prompt", "search_prompt"}, COMMON | {"grow_mask"}),
    "control-structure": ({"image", "prompt"}, COMMON | {"control_strength"}),
    "style-guide": ({"image", "prompt"}, COMMON | {"fidelity", "aspect_ratio"}),
}


class BudgetExceeded(RuntimeError):
    pass


class Filtered(RuntimeError):
    pass


def build_image_request(op, image, mask=None, **fields):
    required, optional = SCHEMA[op]
    check_size(*image.size)
    body = {"image": base64.b64encode(png_bytes(image)).decode(), "output_format": "png"}
    if mask is not None:
        if mask.size != image.size:
            raise ValueError("mask and image sizes differ")
        body["mask"] = base64.b64encode(png_bytes(mask.convert("L"))).decode()
    body.update({k: v for k, v in fields.items() if v is not None})
    unknown = set(body) - required - optional
    missing = required - set(body)
    if unknown or missing:
        raise ValueError(f"{op}: unknown fields {sorted(unknown)}, missing fields {sorted(missing)}")
    if not 0 <= body.get("seed", 0) <= MAX_SEED:
        raise ValueError("seed out of range")
    if not 0 <= body.get("grow_mask", 5) <= 20:
        raise ValueError("grow_mask must be 0 to 20")
    if any(len(body.get(k, "")) > 10_000 for k in ("prompt", "negative_prompt", "search_prompt")):
        raise ValueError("prompt longer than 10,000 characters")
    return body


class Ledger:
    """Append-only spend log. Each call is reserved at its worst-case cost before it is sent."""

    def __init__(self, path, cap):
        self.path, self.cap = Path(path), cap

    def _rows(self):
        return [json.loads(x) for x in self.path.read_text().splitlines()] if self.path.exists() else []

    def spent(self):
        by_id = {}
        for r in self._rows():
            by_id[r["id"]] = r["usd"]  # a settled row replaces its reservation
        return sum(by_id.values())

    def _append(self, row):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.open("a") as f:
            f.write(json.dumps(row) + "\n")

    def reserve(self, what, usd):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.path.with_suffix(".lock"), "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            spent = self.spent()
            if spent + usd > self.cap:
                raise BudgetExceeded(f"refused {what}: ${spent:.2f} spent, up to ${usd:.2f} more would pass "
                                     f"the ${self.cap:.2f} cap")
            rid = f"{time.time_ns()}"
            self._append({"id": rid, "what": what, "usd": round(usd, 5), "state": "reserved"})
            return rid

    def settle(self, rid, what, usd, **extra):
        self._append({"id": rid, "what": what, "usd": round(usd, 5), "state": "settled", **extra})


class Bedrock:
    def __init__(self, design, client=None):
        self.d = design
        self.ledger = Ledger(design.work / "ledger.jsonl", design.budget["cap_usd"])
        self._client = client

    @property
    def client(self):
        if self._client is None:
            import boto3
            from botocore.config import Config
            # No automatic retries: a silent retry could be billed twice.
            self._client = boto3.client("bedrock-runtime", region_name=self.d.models["region"],
                                        config=Config(read_timeout=300, retries={"total_max_attempts": 1}))
        return self._client

    def image(self, op, image, **kw):
        body = build_image_request(op, image, **kw)
        model, price = self.d.models[op], self.d.budget["usd_per_image"]
        rid = self.ledger.reserve(op, price)
        r = json.loads(self.client.invoke_model(modelId=model, body=json.dumps(body))["body"].read())
        reason = (r.get("finish_reasons") or [None])[0]
        self.ledger.settle(rid, op, price, model=model, finish=reason)
        if reason or not r.get("images"):
            raise Filtered(f"{op}: {reason or 'no image returned'}")
        out = Image.open(io.BytesIO(base64.b64decode(r["images"][0]))).convert("RGB")
        return out, (r.get("seeds") or [None])[0], model

    def claude(self, what, system, text, images=(), max_tokens=1500):
        """images: [(label, jpeg bytes, (w, h))]. Returns the reply text."""
        content = []
        for label, data, _ in images:
            content += [{"text": label}, {"image": {"format": "jpeg", "source": {"bytes": data}}}]
        content.append({"text": text})
        p = self.d.budget
        chars = len(system) + len(text) + sum(len(i[0]) for i in images)
        tokens_in = chars / 2.5 + sum(w * h / 700 + 50 for _, _, (w, h) in images) + 200
        worst = (tokens_in * p["claude_usd_per_mtok_in"] + max_tokens * p["claude_usd_per_mtok_out"]) / 1e6
        rid = self.ledger.reserve(what, worst)
        r = self.client.converse(modelId=self.d.models["claude"], system=[{"text": system}],
                                 messages=[{"role": "user", "content": content}],
                                 inferenceConfig={"maxTokens": max_tokens})
        u = r["usage"]
        usd = (u["inputTokens"] * p["claude_usd_per_mtok_in"] + u["outputTokens"] * p["claude_usd_per_mtok_out"]) / 1e6
        self.ledger.settle(rid, what, usd, model=self.d.models["claude"], tokens=[u["inputTokens"], u["outputTokens"]])
        if r.get("stopReason") == "max_tokens":
            raise RuntimeError(f"{what}: Claude's reply was cut off")
        return "".join(c.get("text", "") for c in r["output"]["message"]["content"])
