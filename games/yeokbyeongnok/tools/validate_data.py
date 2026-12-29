#!/usr/bin/env python3
"""Data validator for Yeokbyeongnok: Samgyeongui Bongin.

Validates:
- data/act1_mvp.json
- data/systems_catalog.json
- data/acts_2_5.json

Checks required keys, types, numeric ranges, unique IDs, asset path prefixes,
and cross-file clue -> Act 2 region unlock consistency.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"


class ValidationReport:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def error(self, msg: str) -> None:
        self.errors.append(msg)

    def warn(self, msg: str) -> None:
        self.warnings.append(msg)

    @property
    def ok(self) -> bool:
        return not self.errors


def load_json(path: Path, report: ValidationReport) -> dict[str, Any] | None:
    if not path.exists():
        report.error(f"Missing required data file: {path}")
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        report.error(f"Invalid JSON in {path.name}: {exc}")
        return None
    if not isinstance(data, dict):
        report.error(f"Top-level JSON in {path.name} must be an object.")
        return None
    return data


def require_keys(
    obj: dict[str, Any], keys: list[str], ctx: str, report: ValidationReport
) -> None:
    for key in keys:
        if key not in obj:
            report.error(f"{ctx}: missing required key '{key}'.")


def is_pos_number(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and val > 0


def validate_act1(data: dict[str, Any], report: ValidationReport) -> None:
    require_keys(
        data,
        [
            "schema_version",
            "game_id",
            "title",
            "act",
            "initial_rank",
            "initial_class_id",
            "controls",
            "player",
            "classes",
            "boss",
            "clues",
            "unlock_target",
            "assets",
        ],
        "act1_mvp.json",
        report,
    )

    if data.get("act") != 1:
        report.error("act1_mvp.json: 'act' must be 1.")

    player = data.get("player")
    if isinstance(player, dict):
        for field in ("max_hp", "move_speed", "slash_cooldown", "slash_damage", "slash_range"):
            if not is_pos_number(player.get(field)):
                report.error(f"act1_mvp.json player.{field}: must be a positive number.")
        alchemy = player.get("alchemy")
        if isinstance(alchemy, dict):
            for field in ("max_charges", "cooldown", "heal_amount", "damage_buff_multiplier", "damage_buff_duration"):
                if not is_pos_number(alchemy.get(field)):
                    report.error(f"act1_mvp.json player.alchemy.{field}: must be a positive number.")
        else:
            report.error("act1_mvp.json player.alchemy: must be an object.")
    else:
        report.error("act1_mvp.json player: must be an object.")

    classes = data.get("classes")
    class_ids: set[str] = set()
    if isinstance(classes, list) and classes:
        for idx, cls in enumerate(classes):
            ctx = f"act1_mvp.json classes[{idx}]"
            if not isinstance(cls, dict):
                report.error(f"{ctx}: must be an object.")
                continue
            require_keys(cls, ["id", "name", "rank_label", "hp_multiplier", "damage_multiplier", "speed_multiplier", "sprite_key"], ctx, report)
            cid = cls.get("id")
            if isinstance(cid, str) and cid:
                if cid in class_ids:
                    report.error(f"{ctx}: duplicate class id '{cid}'.")
                class_ids.add(cid)
            else:
                report.error(f"{ctx}: 'id' must be a non-empty string.")
            for mfield in ("hp_multiplier", "damage_multiplier", "speed_multiplier"):
                if not is_pos_number(cls.get(mfield)):
                    report.error(f"{ctx}.{mfield}: must be a positive number.")
        if data.get("initial_class_id") not in class_ids:
            report.error("act1_mvp.json: initial_class_id not found in classes list.")
    else:
        report.error("act1_mvp.json classes: must be a non-empty list.")

    boss = data.get("boss")
    if isinstance(boss, dict):
        require_keys(boss, ["id", "name", "max_hp", "move_speed", "contact_damage", "radius", "patterns", "sprite_key"], "act1_mvp.json boss", report)
        for field in ("max_hp", "move_speed", "contact_damage", "radius"):
            if not is_pos_number(boss.get(field)):
                report.error(f"act1_mvp.json boss.{field}: must be a positive number.")
        patterns = boss.get("patterns")
        if isinstance(patterns, list) and len(patterns) >= 1:
            seen_pat: set[str] = set()
            for idx, pat in enumerate(patterns):
                ctx = f"act1_mvp.json boss.patterns[{idx}]"
                if not isinstance(pat, dict):
                    report.error(f"{ctx}: must be an object.")
                    continue
                require_keys(pat, ["id", "name", "telegraph_seconds", "execute_seconds", "cooldown_seconds", "damage"], ctx, report)
                pid = pat.get("id")
                if isinstance(pid, str) and pid:
                    if pid in seen_pat:
                        report.error(f"{ctx}: duplicate pattern id '{pid}'.")
                    seen_pat.add(pid)
                else:
                    report.error(f"{ctx}: 'id' must be a non-empty string.")
                for field in ("telegraph_seconds", "execute_seconds", "cooldown_seconds", "damage"):
                    if not is_pos_number(pat.get(field)):
                        report.error(f"{ctx}.{field}: must be a positive number.")
        else:
            report.error("act1_mvp.json boss.patterns: must contain at least 1 pattern.")
    else:
        report.error("act1_mvp.json boss: must be an object.")

    clues = data.get("clues")
    clue_ids: set[str] = set()
    if isinstance(clues, list) and clues:
        for idx, clue in enumerate(clues):
            ctx = f"act1_mvp.json clues[{idx}]"
            if not isinstance(clue, dict):
                report.error(f"{ctx}: must be an object.")
                continue
            require_keys(clue, ["id", "name", "description", "unlocks_region"], ctx, report)
            cid = clue.get("id")
            if isinstance(cid, str) and cid:
                if cid in clue_ids:
                    report.error(f"{ctx}: duplicate clue id '{cid}'.")
                clue_ids.add(cid)
    else:
        report.error("act1_mvp.json clues: must be a non-empty list.")

    unlock = data.get("unlock_target")
    if isinstance(unlock, dict):
        require_keys(unlock, ["region_id", "region_name", "required_clue_id", "next_act"], "act1_mvp.json unlock_target", report)
        req_clue = unlock.get("required_clue_id")
        if req_clue not in clue_ids:
            report.error(f"act1_mvp.json unlock_target.required_clue_id '{req_clue}' not found in clues.")
    else:
        report.error("act1_mvp.json unlock_target: must be an object.")

    assets = data.get("assets")
    if isinstance(assets, dict) and assets:
        for key, path in assets.items():
            if not isinstance(path, str) or not path.startswith("res://assets/"):
                report.error(f"act1_mvp.json assets.{key}: path must start with 'res://assets/'.")
        if isinstance(classes, list):
            for cls in classes:
                if isinstance(cls, dict) and cls.get("sprite_key") not in assets:
                    report.warn(f"act1_mvp.json: class sprite_key '{cls.get('sprite_key')}' not listed in assets.")
        if isinstance(boss, dict) and boss.get("sprite_key") not in assets:
            report.warn(f"act1_mvp.json: boss sprite_key '{boss.get('sprite_key')}' not listed in assets.")
    else:
        report.error("act1_mvp.json assets: must be a non-empty object.")


def validate_systems_catalog(data: dict[str, Any], report: ValidationReport) -> None:
    require_keys(data, ["schema_version", "game_id", "systems"], "systems_catalog.json", report)
    systems = data.get("systems")
    if not isinstance(systems, list) or not systems:
        report.error("systems_catalog.json systems: must be a non-empty list.")
        return

    valid_statuses = {"implemented_act1", "in_progress", "planned", "deferred"}
    seen: set[str] = set()
    for idx, sys_item in enumerate(systems):
        ctx = f"systems_catalog.json systems[{idx}]"
        if not isinstance(sys_item, dict):
            report.error(f"{ctx}: must be an object.")
            continue
        require_keys(sys_item, ["id", "name", "status"], ctx, report)
        sid = sys_item.get("id")
        if isinstance(sid, str) and sid:
            if sid in seen:
                report.error(f"{ctx}: duplicate system id '{sid}'.")
            seen.add(sid)
        else:
            report.error(f"{ctx}: 'id' must be a non-empty string.")
        status = sys_item.get("status")
        if status not in valid_statuses:
            report.error(f"{ctx}: invalid status '{status}' (allowed: {sorted(valid_statuses)}).")


def validate_acts_2_5(
    data: dict[str, Any], act1: dict[str, Any] | None, report: ValidationReport
) -> None:
    require_keys(data, ["schema_version", "game_id", "acts"], "acts_2_5.json", report)
    acts = data.get("acts")
    if not isinstance(acts, list) or not acts:
        report.error("acts_2_5.json acts: must be a non-empty list.")
        return

    act_numbers: list[int] = []
    seen_regions: set[str] = set()
    for idx, act_item in enumerate(acts):
        ctx = f"acts_2_5.json acts[{idx}]"
        if not isinstance(act_item, dict):
            report.error(f"{ctx}: must be an object.")
            continue
        require_keys(act_item, ["act", "region_id", "region_name", "unlock_clue_id", "status"], ctx, report)
        act_no = act_item.get("act")
        if isinstance(act_no, int):
            act_numbers.append(act_no)
        else:
            report.error(f"{ctx}: 'act' must be an integer.")
        rid = act_item.get("region_id")
        if isinstance(rid, str) and rid:
            if rid in seen_regions:
                report.error(f"{ctx}: duplicate region_id '{rid}'.")
            seen_regions.add(rid)

    if act_numbers != [2, 3, 4, 5]:
        report.error(f"acts_2_5.json: expected acts [2, 3, 4, 5], got {act_numbers}.")

    if act1 and isinstance(act1.get("unlock_target"), dict):
        target = act1["unlock_target"]
        act2 = next((a for a in acts if isinstance(a, dict) and a.get("act") == 2), None)
        if act2:
            if act2.get("region_id") != target.get("region_id"):
                report.error(
                    f"Cross-file mismatch: act1 unlock_target.region_id '{target.get('region_id')}' "
                    f"!= acts_2_5 act2.region_id '{act2.get('region_id')}'."
                )
            if act2.get("region_name") != target.get("region_name"):
                report.error(
                    f"Cross-file mismatch: act1 unlock_target.region_name '{target.get('region_name')}' "
                    f"!= acts_2_5 act2.region_name '{act2.get('region_name')}'."
                )
            if act2.get("unlock_clue_id") != target.get("required_clue_id"):
                report.error(
                    f"Cross-file mismatch: act1 unlock_target.required_clue_id '{target.get('required_clue_id')}' "
                    f"!= acts_2_5 act2.unlock_clue_id '{act2.get('unlock_clue_id')}'."
                )


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate Yeokbyeongnok JSON data files.")
    parser.add_argument("--data-dir", type=Path, default=DATA_DIR, help="Path to data directory.")
    parser.add_argument("--json", action="store_true", help="Output result as JSON.")
    args = parser.parse_args()

    report = ValidationReport()
    act1 = load_json(args.data_dir / "act1_mvp.json", report)
    systems = load_json(args.data_dir / "systems_catalog.json", report)
    acts_2_5 = load_json(args.data_dir / "acts_2_5.json", report)

    if act1 is not None:
        validate_act1(act1, report)
    if systems is not None:
        validate_systems_catalog(systems, report)
    if acts_2_5 is not None:
        validate_acts_2_5(acts_2_5, act1, report)

    if args.json:
        print(
            json.dumps(
                {
                    "ok": report.ok,
                    "data_dir": str(args.data_dir),
                    "errors": report.errors,
                    "warnings": report.warnings,
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    else:
        status = "PASS" if report.ok else "FAIL"
        print(f"[validate_data] {status} ({len(report.errors)} errors, {len(report.warnings)} warnings)")
        for w in report.warnings:
            print(f"  WARN: {w}")
        for e in report.errors:
            print(f"  ERROR: {e}")

    return 0 if report.ok else 1


if __name__ == "__main__":
    sys.exit(main())
