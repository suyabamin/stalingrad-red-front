#!/usr/bin/env python3
"""Guard: committed .godot/global_script_class_cache.cfg must stay valid.

The cache is committed so a fresh `git pull` runs without opening the
editor first. If it is malformed (e.g. a hand-appended entry missing its
closing brace), Godot rejects the whole file, every `class_name` type
fails to parse, the main menu script does not load, and the game opens
to a black screen. That happened after Phase 11/12.

Run before every push that adds/renames a `class_name` script:
    python3 scripts/testing/check_class_cache.py
To regenerate the cache properly, open the project in the Godot editor
(or: godot --headless --editor --path . --quit) and commit the result.
Never hand-edit the cache.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".godot" / "global_script_class_cache.cfg"


def main() -> int:
    errors = []
    if not CACHE.exists():
        print("FAIL: committed class cache missing:", CACHE)
        return 1
    text = CACHE.read_text(encoding="utf-8")

    # Balanced braces/brackets catches hand-appended malformed entries.
    for open_c, close_c in (("{", "}"), ("[", "]")):
        if text.count(open_c) != text.count(close_c):
            errors.append(
                f"unbalanced {open_c}{close_c}: "
                f"{text.count(open_c)} open vs {text.count(close_c)} close"
            )
    if not text.lstrip().startswith("list=[{") or not text.rstrip().endswith("}]"):
        errors.append("cache does not start with list=[{ and end with }]")

    cached = dict(re.findall(r'"class": &"(\w+)"[^}]*?"path": "(res://[^"]+)"', text, re.S))

    declared = {}
    for script in (ROOT / "scripts").rglob("*.gd"):
        m = re.search(r"^class_name\s+(\w+)", script.read_text(encoding="utf-8", errors="replace"), re.M)
        if m:
            declared[m.group(1)] = "res://" + script.relative_to(ROOT).as_posix()

    for name, path in sorted(declared.items()):
        if name not in cached:
            errors.append(f"class_name {name} ({path}) missing from cache")
        elif cached[name] != path:
            errors.append(f"class_name {name}: cache path {cached[name]} != {path}")
    for name, path in sorted(cached.items()):
        if name not in declared:
            errors.append(f"stale cache entry {name} ({path}) has no class_name script")
        elif not (ROOT / path.removeprefix("res://")).exists():
            errors.append(f"cache entry {name} points at missing file {path}")

    if errors:
        print("FAIL: global_script_class_cache.cfg is not safe to ship")
        for e in errors:
            print(" -", e)
        print("Regenerate it with the Godot editor; do not hand-edit.")
        return 1
    print(f"PASS: class cache valid, {len(cached)} classes match class_name scripts")
    return 0


if __name__ == "__main__":
    sys.exit(main())
