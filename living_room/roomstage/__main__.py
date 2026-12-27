"""Command line: python -m roomstage <command> --style <style> --view <view>"""
import argparse
import sys
from pathlib import Path

from .bedrock import BudgetExceeded, Ledger
from .config import ConfigError, load
from .pipeline import NeedsReview, Run


def main(argv=None):
    p = argparse.ArgumentParser(prog="roomstage")
    p.add_argument("command", choices=["check", "budget", "status", "spec", "prompts", "outline", "masks", "previews",
                                       "approve-masks", "run", "accept", "reset", "harmonize", "export"])
    p.add_argument("--design", default=str(Path(__file__).resolve().parent.parent / "design.yaml"))
    p.add_argument("--style", default="base", help="a style from design.yaml, or 'base' for the emptied room")
    p.add_argument("--view", default="IMG_1508")
    p.add_argument("--stage")
    p.add_argument("--attempt", type=int)
    p.add_argument("--force", action="store_true", help="redo a saved spec, prompts or outlines")
    a = p.parse_args(argv)
    try:
        d = load(a.design)
        if a.style != "base" and a.style not in d.styles:
            raise ConfigError(f"unknown style {a.style}; choose from {', '.join(d.styles)}")
        run = Run(d, a.style, a.view)
        if a.command in ("accept", "reset") and not a.stage:
            raise ConfigError(f"{a.command} needs --stage")
        if a.command == "check":
            cam, rms = run.camera()
            print(f"design.yaml is valid. {a.view}: camera at {cam.position.round(1)} ft, fit error {rms:.1f} px")
        elif a.command == "status":
            for name, state, n in run.status():
                print(f"{name:12} {state:13} attempts: {n}")
        elif a.command == "spec":
            print(run.spec(a.force))
        elif a.command == "prompts":
            run.prompts(a.force)
            print(run.dir / "prompts.json")
        elif a.command == "outline":
            run.outlines(a.force)
        elif a.command == "masks":
            print(f"camera fit error {run.make_masks():.1f} px\n{run.dir / 'masks' / 'preview.jpg'}")
        elif a.command == "previews":
            print(run.previews())
        elif a.command == "approve-masks":
            run.previews()
            run.approve_masks()
        elif a.command == "run":
            print(run.run(a.stage))
        elif a.command == "accept":
            if not a.attempt:
                raise ConfigError("accept needs --attempt")
            run.accept(run.index(a.stage), a.attempt)
        elif a.command == "reset":
            run.reset(run.index(a.stage))
        elif a.command == "harmonize":
            print(run.harmonize())
        elif a.command == "export":
            run.export(d.root.parent / "showcase" / "images")
        code = 0
    except (ConfigError, NeedsReview, BudgetExceeded, ValueError) as e:
        print(f"STOPPED: {e}", file=sys.stderr)
        code = 2
    if "d" in locals():
        spent = Ledger(d.work / "ledger.jsonl", d.budget["cap_usd"]).spent()
        note = "  ** getting close to the cap **" if spent >= d.budget["warn_usd"] else ""
        print(f"Bedrock spend so far: about ${spent:.2f} of ${d.budget['cap_usd']:.2f}{note}")
    return code


if __name__ == "__main__":
    sys.exit(main())
