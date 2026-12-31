#!/usr/bin/env python3
"""Data validator for Yeokbyeongnok: Samgyeongui Bongin.

Validates:
- data/act1_mvp.json
- data/systems_catalog.json
- data/acts_2_5.json

Checks schema keys, types, numeric ranges, unique IDs, asset path prefixes,
7-class roster, 5-tier equipment grades, Act 1 zones/cauldron/interactables,
systems_catalog cross-references, and Act 1 clue -> hidden map cross-file links.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"

EXPECTED_ACT1_REGION = "대나무숲 주막과 산촌 나루터"
EXPECTED_ACT1_SUB_REGIONS = ["대나무숲 주막", "산촌 나루터"]
EXPECTED_CLASS_COUNT = 7
EXPECTED_BASE_CLASSES = 5
EXPECTED_EXPANSION_CLASSES = 2
EXPECTED_EQUIPMENT_GRADES = ["평민", "사대부", "명장", "어사", "국보"]
EXPECTED_HIDDEN_MAP_ID = "hidden_ghost_ox_market"
EXPECTED_HIDDEN_MAP_NAME = "귀신 황소 장터"
EXPECTED_HIDDEN_MAP_CLUE = "act1_cauldron_clue_tiger_seal"
EXPECTED_ACTS_2_5_FEATURES = {
    2: "samgyeong_market_seal_1",
    3: "talisman_runeword_tier2",
    4: "mercenary_tier_royal",
    5: "samgyeong_endless_abyss",
}
REQUIRED_CATALOG_SYSTEMS = [
    "sys_movement",
    "sys_slash_combat",
    "sys_alchemy",
    "sys_class_cycle",
    "sys_equipment_grades",
    "sys_region_zones",
    "sys_boss_patterns",
    "sys_clue_unlock",
    "sys_restart_loop",
    "sys_sprite_swapping",
    "sys_talisman_runeword",
    "sys_samgyeong_market",
    "sys_fortress_wave_defense",
    "sys_inn_mercenaries",
]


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
            "region_name",
            "zones",
            "sub_regions",
            "initial_rank",
            "initial_class_id",
            "active_class_index",
            "controls",
            "player",
            "classes",
            "equipment_grades",
            "boss",
            "cauldron",
            "interactables",
            "clues",
            "unlock_target",
            "system_refs",
            "assets",
        ],
        "act1_mvp.json",
        report,
    )

    if data.get("act") != 1:
        report.error("act1_mvp.json: 'act' must be 1.")

    if data.get("region_name") != EXPECTED_ACT1_REGION:
        report.error(
            f"act1_mvp.json: region_name must be '{EXPECTED_ACT1_REGION}', "
            f"got '{data.get('region_name')}'."
        )

    zones = data.get("zones")
    zone_ids: set[str] = set()
    zone_names: list[str] = []
    if isinstance(zones, list) and zones:
        for idx, z in enumerate(zones):
            ctx = f"act1_mvp.json zones[{idx}]"
            if not isinstance(z, dict):
                report.error(f"{ctx}: must be an object.")
                continue
            require_keys(z, ["id", "name", "order"], ctx, report)
            zid = z.get("id")
            if isinstance(zid, str) and zid:
                if zid in zone_ids:
                    report.error(f"{ctx}: duplicate zone id '{zid}'.")
                zone_ids.add(zid)
            if isinstance(z.get("name"), str):
                zone_names.append(z["name"])
        for req_name in EXPECTED_ACT1_SUB_REGIONS:
            if req_name not in zone_names:
                report.error(f"act1_mvp.json zones: missing required zone '{req_name}'.")
    else:
        report.error("act1_mvp.json zones: must be a non-empty list.")

    sub_regions = data.get("sub_regions")
    if isinstance(sub_regions, list):
        for req_name in EXPECTED_ACT1_SUB_REGIONS:
            if req_name not in sub_regions:
                report.error(f"act1_mvp.json sub_regions: missing '{req_name}'.")
    else:
        report.error("act1_mvp.json sub_regions: must be a list.")

    player = data.get("player")
    if isinstance(player, dict):
        for field in ("max_hp", "move_speed", "slash_cooldown", "slash_damage", "slash_range"):
            if not is_pos_number(player.get(field)):
                report.error(f"act1_mvp.json player.{field}: must be a positive number.")
        alchemy = player.get("alchemy")
        if isinstance(alchemy, dict):
            for field in (
                "max_charges",
                "cooldown",
                "heal_amount",
                "damage_buff_multiplier",
                "damage_buff_duration",
            ):
                if not is_pos_number(alchemy.get(field)):
                    report.error(f"act1_mvp.json player.alchemy.{field}: must be a positive number.")
        else:
            report.error("act1_mvp.json player.alchemy: must be an object.")
    else:
        report.error("act1_mvp.json player: must be an object.")

    classes = data.get("classes")
    class_ids: set[str] = set()
    base_count = 0
    expansion_count = 0
    if isinstance(classes, list) and classes:
        if len(classes) != EXPECTED_CLASS_COUNT:
            report.error(
                f"act1_mvp.json classes: expected {EXPECTED_CLASS_COUNT} classes, got {len(classes)}."
            )
        for idx, cls in enumerate(classes):
            ctx = f"act1_mvp.json classes[{idx}]"
            if not isinstance(cls, dict):
                report.error(f"{ctx}: must be an object.")
                continue
            require_keys(
                cls,
                [
                    "id",
                    "name",
                    "rank_label",
                    "tier",
                    "mvp_unlocked",
                    "hp_multiplier",
                    "damage_multiplier",
                    "speed_multiplier",
                    "sprite_key",
                ],
                ctx,
                report,
            )
            cid = cls.get("id")
            if isinstance(cid, str) and cid:
                if cid in class_ids:
                    report.error(f"{ctx}: duplicate class id '{cid}'.")
                class_ids.add(cid)
            else:
                report.error(f"{ctx}: 'id' must be a non-empty string.")
            tier = cls.get("tier")
            if tier == "base":
                base_count += 1
            elif tier == "expansion":
                expansion_count += 1
            else:
                report.error(f"{ctx}.tier: must be 'base' or 'expansion', got '{tier}'.")
            if not isinstance(cls.get("mvp_unlocked"), bool):
                report.error(f"{ctx}.mvp_unlocked: must be a boolean.")
            for mfield in ("hp_multiplier", "damage_multiplier", "speed_multiplier"):
                if not is_pos_number(cls.get(mfield)):
                    report.error(f"{ctx}.{mfield}: must be a positive number.")
        if base_count != EXPECTED_BASE_CLASSES or expansion_count != EXPECTED_EXPANSION_CLASSES:
            report.error(
                f"act1_mvp.json classes: expected {EXPECTED_BASE_CLASSES} base + "
                f"{EXPECTED_EXPANSION_CLASSES} expansion classes, got {base_count} base + {expansion_count} expansion."
            )
        if data.get("initial_class_id") not in class_ids:
            report.error("act1_mvp.json: initial_class_id not found in classes list.")
        active_idx = data.get("active_class_index")
        if not isinstance(active_idx, int) or isinstance(active_idx, bool) or not (0 <= active_idx < len(classes)):
            report.error("act1_mvp.json: active_class_index must be a valid index into classes.")
    else:
        report.error("act1_mvp.json classes: must be a non-empty list.")

    grades = data.get("equipment_grades")
    if isinstance(grades, list):
        grade_names: list[str] = []
        seen_grade_ids: set[str] = set()
        for idx, gr in enumerate(grades):
            ctx = f"act1_mvp.json equipment_grades[{idx}]"
            if not isinstance(gr, dict):
                report.error(f"{ctx}: must be an object.")
                continue
            require_keys(gr, ["order", "id", "name", "rarity_label", "color_hex", "affix_count"], ctx, report)
            gid = gr.get("id")
            if isinstance(gid, str) and gid:
                if gid in seen_grade_ids:
                    report.error(f"{ctx}: duplicate grade id '{gid}'.")
                seen_grade_ids.add(gid)
            if gr.get("order") != idx + 1:
                report.error(f"{ctx}.order: expected {idx + 1}, got {gr.get('order')}.")
            if isinstance(gr.get("name"), str):
                grade_names.append(gr["name"])
        if grade_names != EXPECTED_EQUIPMENT_GRADES:
            report.error(
                f"act1_mvp.json equipment_grades: expected order {EXPECTED_EQUIPMENT_GRADES}, got {grade_names}."
            )
    else:
        report.error("act1_mvp.json equipment_grades: must be a list.")

    boss = data.get("boss")
    if isinstance(boss, dict):
        require_keys(
            boss,
            ["id", "name", "max_hp", "move_speed", "contact_damage", "radius", "patterns", "sprite_key"],
            "act1_mvp.json boss",
            report,
        )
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
                require_keys(
                    pat,
                    ["id", "name", "telegraph_seconds", "execute_seconds", "cooldown_seconds", "damage"],
                    ctx,
                    report,
                )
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
            for req_pat in ("pounce_charge", "roar_shockwave"):
                if req_pat not in seen_pat:
                    report.error(f"act1_mvp.json boss.patterns: missing required pattern '{req_pat}'.")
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

    assets = data.get("assets")
    if isinstance(assets, dict) and assets:
        for key, path in assets.items():
            if not isinstance(path, str) or not path.startswith("res://assets/"):
                report.error(f"act1_mvp.json assets.{key}: path must start with 'res://assets/'.")
        if isinstance(classes, list):
            for cls in classes:
                if isinstance(cls, dict) and cls.get("sprite_key") not in assets:
                    report.error(f"act1_mvp.json: class sprite_key '{cls.get('sprite_key')}' not listed in assets.")
        if isinstance(boss, dict) and boss.get("sprite_key") not in assets:
            report.error(f"act1_mvp.json: boss sprite_key '{boss.get('sprite_key')}' not listed in assets.")
    else:
        report.error("act1_mvp.json assets: must be a non-empty object.")

    cauldron = data.get("cauldron")
    if isinstance(cauldron, dict):
        require_keys(
            cauldron,
            ["id", "name", "zone_id", "sprite_key", "synthesis_rules", "clue_id", "unlock_hidden_map"],
            "act1_mvp.json cauldron",
            report,
        )
        if cauldron.get("zone_id") not in zone_ids:
            report.error(f"act1_mvp.json cauldron.zone_id '{cauldron.get('zone_id')}' not in zones.")
        if isinstance(assets, dict) and cauldron.get("sprite_key") not in assets:
            report.error(f"act1_mvp.json cauldron.sprite_key '{cauldron.get('sprite_key')}' not in assets.")
        if cauldron.get("clue_id") not in clue_ids:
            report.error(f"act1_mvp.json cauldron.clue_id '{cauldron.get('clue_id')}' not in clues.")
        if not isinstance(cauldron.get("synthesis_rules"), list) or not cauldron["synthesis_rules"]:
            report.error("act1_mvp.json cauldron.synthesis_rules: must be a non-empty list.")
    else:
        report.error("act1_mvp.json cauldron: must be an object.")

    interactables = data.get("interactables")
    if isinstance(interactables, list) and interactables:
        seen_int: set[str] = set()
        for idx, item in enumerate(interactables):
            ctx = f"act1_mvp.json interactables[{idx}]"
            if not isinstance(item, dict):
                report.error(f"{ctx}: must be an object.")
                continue
            require_keys(item, ["id", "type", "name", "zone_id", "asset_path"], ctx, report)
            iid = item.get("id")
            if isinstance(iid, str) and iid:
                if iid in seen_int:
                    report.error(f"{ctx}: duplicate interactable id '{iid}'.")
                seen_int.add(iid)
            if item.get("zone_id") not in zone_ids:
                report.error(f"{ctx}.zone_id '{item.get('zone_id')}' not in zones.")
            apath = item.get("asset_path")
            if not isinstance(apath, str) or not apath.startswith("res://assets/"):
                report.error(f"{ctx}.asset_path: must start with 'res://assets/'.")
    else:
        report.error("act1_mvp.json interactables: must be a non-empty list.")

    unlock = data.get("unlock_target")
    if isinstance(unlock, dict):
        require_keys(
            unlock,
            ["region_id", "region_name", "required_clue_id", "next_act"],
            "act1_mvp.json unlock_target",
            report,
        )
        req_clue = unlock.get("required_clue_id")
        if req_clue not in clue_ids:
            report.error(f"act1_mvp.json unlock_target.required_clue_id '{req_clue}' not found in clues.")
    else:
        report.error("act1_mvp.json unlock_target: must be an object.")


def validate_systems_catalog(
    data: dict[str, Any], act1: dict[str, Any] | None, report: ValidationReport
) -> None:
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

        if sid == "sys_class_cycle":
            meta = sys_item.get("meta")
            if not isinstance(meta, dict) or meta.get("total_classes") != EXPECTED_CLASS_COUNT:
                report.error(
                    f"{ctx}.meta.total_classes: must equal {EXPECTED_CLASS_COUNT}."
                )

    for req_id in REQUIRED_CATALOG_SYSTEMS:
        if req_id not in seen:
            report.error(f"systems_catalog.json: missing required system id '{req_id}'.")

    if act1 and isinstance(act1.get("system_refs"), list):
        for ref_id in act1["system_refs"]:
            if ref_id not in seen:
                report.error(
                    f"Cross-file mismatch: act1_mvp.json system_refs '{ref_id}' "
                    "not found in systems_catalog.json."
                )


def validate_acts_2_5(
    data: dict[str, Any],
    act1: dict[str, Any] | None,
    systems_data: dict[str, Any] | None,
    report: ValidationReport,
) -> None:
    require_keys(data, ["schema_version", "game_id", "hidden_maps", "acts"], "acts_2_5.json", report)
    acts = data.get("acts")
    if not isinstance(acts, list) or not acts:
        report.error("acts_2_5.json acts: must be a non-empty list.")
        return

    sys_by_id: dict[str, dict[str, Any]] = {}
    if systems_data and isinstance(systems_data.get("systems"), list):
        for s in systems_data["systems"]:
            if isinstance(s, dict) and isinstance(s.get("id"), str):
                sys_by_id[s["id"]] = s

    act_numbers: list[int] = []
    seen_regions: set[str] = set()
    seen_features: set[str] = set()
    for idx, act_item in enumerate(acts):
        ctx = f"acts_2_5.json acts[{idx}]"
        if not isinstance(act_item, dict):
            report.error(f"{ctx}: must be an object.")
            continue
        require_keys(
            act_item,
            [
                "act",
                "region_id",
                "region_name",
                "unlock_clue_id",
                "status",
                "boss_name",
                "feature_key",
                "wave_defense_enabled",
                "system_refs",
            ],
            ctx,
            report,
        )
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

        fkey = act_item.get("feature_key")
        if isinstance(fkey, str) and fkey:
            if fkey in seen_features:
                report.error(f"{ctx}: duplicate feature_key '{fkey}'.")
            seen_features.add(fkey)
            if isinstance(act_no, int) and act_no in EXPECTED_ACTS_2_5_FEATURES:
                if fkey != EXPECTED_ACTS_2_5_FEATURES[act_no]:
                    report.error(
                        f"{ctx}.feature_key: expected '{EXPECTED_ACTS_2_5_FEATURES[act_no]}', got '{fkey}'."
                    )
        else:
            report.error(f"{ctx}.feature_key: must be a non-empty string.")

        if act_item.get("wave_defense_enabled") is not True:
            report.error(f"{ctx}.wave_defense_enabled: must be true.")

        srefs = act_item.get("system_refs")
        if isinstance(srefs, list) and srefs:
            for sref in srefs:
                if sref not in sys_by_id:
                    report.error(
                        f"Cross-file mismatch: {ctx}.system_refs '{sref}' "
                        "not found in systems_catalog.json."
                    )
                else:
                    target_acts = sys_by_id[sref].get("target_acts")
                    if isinstance(target_acts, list) and isinstance(act_no, int) and act_no not in target_acts:
                        report.error(
                            f"Cross-file conflict: {ctx}.system_refs '{sref}' "
                            f"lists target_acts {target_acts}, missing act {act_no}."
                        )
        else:
            report.error(f"{ctx}.system_refs: must be a non-empty list.")

    if act_numbers != [2, 3, 4, 5]:
        report.error(f"acts_2_5.json: expected acts [2, 3, 4, 5], got {act_numbers}.")

    hidden_maps = data.get("hidden_maps")
    hm_by_id: dict[str, dict[str, Any]] = {}
    if isinstance(hidden_maps, list) and hidden_maps:
        for idx, hm in enumerate(hidden_maps):
            ctx = f"acts_2_5.json hidden_maps[{idx}]"
            if not isinstance(hm, dict):
                report.error(f"{ctx}: must be an object.")
                continue
            require_keys(hm, ["region_id", "region_name", "unlock_clue_id", "linked_act", "status"], ctx, report)
            hrid = hm.get("region_id")
            if isinstance(hrid, str) and hrid:
                if hrid in hm_by_id or hrid in seen_regions:
                    report.error(f"{ctx}: duplicate region_id '{hrid}'.")
                hm_by_id[hrid] = hm
    else:
        report.error("acts_2_5.json hidden_maps: must be a non-empty list.")

    if EXPECTED_HIDDEN_MAP_ID not in hm_by_id:
        report.error(f"acts_2_5.json hidden_maps: missing '{EXPECTED_HIDDEN_MAP_ID}'.")
    else:
        hm_ox = hm_by_id[EXPECTED_HIDDEN_MAP_ID]
        if hm_ox.get("region_name") != EXPECTED_HIDDEN_MAP_NAME:
            report.error(
                f"acts_2_5.json hidden_maps['{EXPECTED_HIDDEN_MAP_ID}'].region_name "
                f"must be '{EXPECTED_HIDDEN_MAP_NAME}', got '{hm_ox.get('region_name')}'."
            )
        if hm_ox.get("unlock_clue_id") != EXPECTED_HIDDEN_MAP_CLUE:
            report.error(
                f"acts_2_5.json hidden_maps['{EXPECTED_HIDDEN_MAP_ID}'].unlock_clue_id "
                f"must be '{EXPECTED_HIDDEN_MAP_CLUE}', got '{hm_ox.get('unlock_clue_id')}'."
            )

    if act1 and isinstance(act1.get("unlock_target"), dict):
        target = act1["unlock_target"]
        tid = str(target.get("region_id", ""))
        hm = hm_by_id.get(tid)
        if not hm:
            report.error(
                f"Cross-file mismatch: act1 unlock_target.region_id '{tid}' "
                "not found in acts_2_5.json hidden_maps."
            )
        else:
            if hm.get("region_name") != target.get("region_name"):
                report.error(
                    f"Cross-file mismatch: act1 unlock_target.region_name '{target.get('region_name')}' "
                    f"!= acts_2_5 hidden_maps['{tid}'].region_name '{hm.get('region_name')}'."
                )
            if hm.get("unlock_clue_id") != target.get("required_clue_id"):
                report.error(
                    f"Cross-file mismatch: act1 unlock_target.required_clue_id '{target.get('required_clue_id')}' "
                    f"!= acts_2_5 hidden_maps['{tid}'].unlock_clue_id '{hm.get('unlock_clue_id')}'."
                )
        act2 = next((a for a in acts if isinstance(a, dict) and a.get("act") == 2), None)
        if act2 and act2.get("unlock_clue_id") != target.get("required_clue_id"):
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
        validate_systems_catalog(systems, act1, report)
    if acts_2_5 is not None:
        validate_acts_2_5(acts_2_5, act1, systems, report)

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
