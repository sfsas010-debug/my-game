extends Node2D
## 역병록: 삼경의 봉인 — 1막 MVP (Godot 4.x GDScript 2.0)
##
## Core Loop:
## - WASD / 방향키: 이동
## - Space: 베기 (쿨다운 + 베기 잔상 + 피격 플래시/화면 흔들림)
## - C: 연단 (체력 회복 + 일시 피해 버프)
## - Tab: 직업 순환 (초기: 의금부 무관 / 신분: 평민)
## - R: 사망 또는 해금 완료 후 재시작
##
## Asset Replacement:
## 아래 @export 스프라이트 경로에 PNG 파일을 배치하면 자동으로 Sprite2D로 교체됩니다.
## 파일이 없을 경우 프로시저럴 시안 도형(폴백)으로 렌더링됩니다.

# ---------------------------------------------------------------------------
# Sprite2D 교체용 에셋 경로 분리 (godot/assets/README.md 참조)
# ---------------------------------------------------------------------------
@export_group("Sprite2D Replacement Paths")
@export var player_sprite_paths: Dictionary = {
	"uigeumbu_officer": "res://assets/characters/player_uigeumbu_officer.png",
	"taoist_exorcist": "res://assets/characters/player_taoist_exorcist.png",
	"shaman_mudang": "res://assets/characters/player_shaman_mudang.png",
	"tiger_hunter_gunner": "res://assets/characters/player_tiger_hunter_gunner.png",
	"warrior_monk": "res://assets/characters/player_warrior_monk.png",
	"blacksmith_butcher": "res://assets/characters/player_blacksmith_butcher.png",
	"peddler_merchant": "res://assets/characters/player_peddler_merchant.png",
}
@export var boss_sprite_path: String = "res://assets/bosses/boss_black_tiger.png"
@export var cauldron_sprite_path: String = "res://assets/props/prop_cauldron.png"
@export var market_gate_sprite_path: String = "res://assets/props/prop_market_gate.png"
@export var slash_fx_sprite_path: String = "res://assets/fx/fx_slash_arc.png"

# ---------------------------------------------------------------------------
# Constants / Arena
# ---------------------------------------------------------------------------
const DATA_PATH_PRIMARY := "res://data/act1_mvp.json"
const DATA_PATH_FALLBACK := "res://../data/act1_mvp.json"
const ARENA_RECT := Rect2(80.0, 120.0, 1120.0, 520.0)
const PLAYER_RADIUS := 20.0
const CAULDRON_POS := Vector2(640.0, 360.0)
const CAULDRON_TRIGGER_RADIUS := 54.0
const MARKET_GATE_POS := Vector2(1110.0, 360.0)
const CLUE_ID_DEFAULT := "act1_cauldron_clue_tiger_seal"
const UNLOCK_REGION_DEFAULT := "귀신 황소 장터"

# ---------------------------------------------------------------------------
# Loaded Data & State
# ---------------------------------------------------------------------------
var act1_data: Dictionary = {}
var classes_data: Array = []
var class_index: int = 0

var initial_rank: String = "평민"
var clue_id: String = CLUE_ID_DEFAULT
var unlock_region_name: String = UNLOCK_REGION_DEFAULT

# Player state
var player_pos: Vector2 = Vector2(260.0, 360.0)
var player_facing: Vector2 = Vector2.RIGHT
var player_max_hp: float = 100.0
var player_hp: float = 100.0
var player_base_speed: float = 260.0
var player_base_damage: float = 18.0
var player_slash_cooldown: float = 0.42
var player_slash_range: float = 96.0
var player_slash_arc_deg: float = 110.0
var player_slash_cd_left: float = 0.0
var player_hit_invuln: float = 0.0
var player_hit_invuln_dur: float = 0.45
var player_flash_timer: float = 0.0

# Alchemy (연단) state
var alchemy_max_charges: int = 3
var alchemy_charges: int = 3
var alchemy_cooldown: float = 2.5
var alchemy_cd_left: float = 0.0
var alchemy_heal: float = 32.0
var alchemy_buff_mult: float = 1.35
var alchemy_buff_duration: float = 6.0
var alchemy_buff_left: float = 0.0

# Slash afterimages (베기 잔상)
var slash_afterimages: Array = []

# Boss state (거대 창귀 흑호)
var boss_name: String = "거대 창귀 흑호"
var boss_pos: Vector2 = Vector2(920.0, 360.0)
var boss_max_hp: float = 320.0
var boss_hp: float = 320.0
var boss_base_speed: float = 105.0
var boss_contact_damage: float = 12.0
var boss_radius: float = 52.0
var boss_alive: bool = true
var boss_flash_timer: float = 0.0
var boss_facing: Vector2 = Vector2.LEFT

# Boss AI / Patterns
# States: "chase", "pounce_telegraph", "pounce_execute", "roar_telegraph", "roar_execute"
var boss_state: String = "chase"
var boss_state_timer: float = 0.0
var boss_pattern_cd: float = 2.2
var boss_next_pattern_idx: int = 0
var boss_charge_dir: Vector2 = Vector2.LEFT
var boss_roar_hit_done: bool = false
var boss_pounce_hit_done: bool = false

var pounce_cfg: Dictionary = {
	"name": "창귀 돌진",
	"telegraph_seconds": 0.65,
	"execute_seconds": 0.42,
	"cooldown_seconds": 3.4,
	"damage": 22.0,
	"speed_multiplier": 3.6,
}
var roar_cfg: Dictionary = {
	"name": "삼경의 포효",
	"telegraph_seconds": 0.85,
	"execute_seconds": 0.35,
	"cooldown_seconds": 5.2,
	"damage": 18.0,
	"radius": 185.0,
}

# Progression / Clue / Unlock state
var cauldron_revealed: bool = false
var clue_collected: bool = false
var market_unlocked: bool = false
var player_dead: bool = false
var unlock_banner_timer: float = 0.0

# Camera shake & floating texts
var camera_node: Camera2D
var shake_strength: float = 0.0
var floating_texts: Array = []

# Optional Sprite2D nodes (auto-bound when PNG exists)
var player_sprite: Sprite2D
var boss_sprite: Sprite2D
var cauldron_sprite: Sprite2D
var market_gate_sprite: Sprite2D

# HUD Nodes
var hud_layer: CanvasLayer
var hud_class_label: Label
var hud_player_hp_bar: ProgressBar
var hud_player_hp_text: Label
var hud_cooldown_label: Label
var hud_clue_label: Label
var boss_hud_container: Control
var boss_name_label: Label
var boss_hp_bar: ProgressBar
var boss_pattern_label: Label
var banner_panel: PanelContainer
var banner_label: Label
var center_overlay: PanelContainer
var overlay_title: Label
var overlay_desc: Label
var restart_button: Button




func _ready() -> void:
	_load_act1_data()
	_setup_camera()
	_setup_sprites()
	_setup_hud()
	_reset_game()


func _load_act1_data() -> void:
	for path in [DATA_PATH_PRIMARY, DATA_PATH_FALLBACK]:
		if FileAccess.file_exists(path):
			var raw := FileAccess.get_file_as_string(path)
			var parsed: Variant = JSON.parse_string(raw)
			if parsed is Dictionary:
				act1_data = parsed
				break

	if act1_data.has("initial_rank"):
		initial_rank = str(act1_data["initial_rank"])

	if act1_data.has("classes") and act1_data["classes"] is Array and not act1_data["classes"].is_empty():
		classes_data = act1_data["classes"]
	else:
		classes_data = [
			{
				"id": "uigeumbu_officer",
				"name": "의금부 무관",
				"rank_label": "평민",
				"hp_multiplier": 1.0,
				"damage_multiplier": 1.0,
				"speed_multiplier": 1.0,
				"tint_hex": "#c9a25e",
				"sprite_key": "player_uigeumbu_officer",
			},
			{
				"id": "taoist_exorcist",
				"name": "도사",
				"rank_label": "평민",
				"hp_multiplier": 0.85,
				"damage_multiplier": 1.25,
				"speed_multiplier": 1.08,
				"tint_hex": "#6fa8dc",
				"sprite_key": "player_taoist_exorcist",
			},
			{
				"id": "royal_apothecary",
				"name": "약재상",
				"rank_label": "평민",
				"hp_multiplier": 0.95,
				"damage_multiplier": 0.9,
				"speed_multiplier": 1.05,
				"tint_hex": "#76a973",
				"sprite_key": "player_royal_apothecary",
			},
		]

	if act1_data.has("player") and act1_data["player"] is Dictionary:
		var p: Dictionary = act1_data["player"]
		player_max_hp = float(p.get("max_hp", player_max_hp))
		player_base_speed = float(p.get("move_speed", player_base_speed))
		player_slash_cooldown = float(p.get("slash_cooldown", player_slash_cooldown))
		player_base_damage = float(p.get("slash_damage", player_base_damage))
		player_slash_range = float(p.get("slash_range", player_slash_range))
		player_slash_arc_deg = float(p.get("slash_arc_degrees", player_slash_arc_deg))
		player_hit_invuln_dur = float(p.get("hit_invuln_duration", player_hit_invuln_dur))
		if p.has("alchemy") and p["alchemy"] is Dictionary:
			var a: Dictionary = p["alchemy"]
			alchemy_max_charges = int(a.get("max_charges", alchemy_max_charges))
			alchemy_cooldown = float(a.get("cooldown", alchemy_cooldown))
			alchemy_heal = float(a.get("heal_amount", alchemy_heal))
			alchemy_buff_mult = float(a.get("damage_buff_multiplier", alchemy_buff_mult))
			alchemy_buff_duration = float(a.get("damage_buff_duration", alchemy_buff_duration))

	if act1_data.has("boss") and act1_data["boss"] is Dictionary:
		var b: Dictionary = act1_data["boss"]
		boss_name = str(b.get("name", boss_name))
		boss_max_hp = float(b.get("max_hp", boss_max_hp))
		boss_base_speed = float(b.get("move_speed", boss_base_speed))
		boss_contact_damage = float(b.get("contact_damage", boss_contact_damage))
		boss_radius = float(b.get("radius", boss_radius))
		if b.has("patterns") and b["patterns"] is Array:
			for pat in b["patterns"]:
				if pat is Dictionary:
					if pat.get("id") == "pounce_charge":
						pounce_cfg = pat
					elif pat.get("id") == "roar_shockwave":
						roar_cfg = pat

	if act1_data.has("unlock_target") and act1_data["unlock_target"] is Dictionary:
		var u: Dictionary = act1_data["unlock_target"]
		clue_id = str(u.get("required_clue_id", clue_id))
		unlock_region_name = str(u.get("region_name", unlock_region_name))


func _setup_camera() -> void:
	camera_node = Camera2D.new()
	camera_node.position = Vector2(640.0, 360.0)
	camera_node.enabled = true
	add_child(camera_node)


func _create_optional_sprite(path: String) -> Sprite2D:
	var sp := Sprite2D.new()
	sp.centered = true
	sp.visible = false
	if path != "" and ResourceLoader.exists(path):
		var tex: Resource = load(path)
		if tex is Texture2D:
			sp.texture = tex
			sp.visible = true
	add_child(sp)
	return sp


func _apply_sprite_path(sp: Sprite2D, path: String) -> void:
	if sp == null:
		return
	if path != "" and ResourceLoader.exists(path):
		var tex: Resource = load(path)
		if tex is Texture2D:
			sp.texture = tex
			sp.visible = true
			return
	sp.texture = null
	sp.visible = false


func _setup_sprites() -> void:
	var init_cls: Dictionary = _get_current_class()
	var init_id := str(init_cls.get("id", "uigeumbu_officer"))
	player_sprite = _create_optional_sprite(str(player_sprite_paths.get(init_id, "")))
	boss_sprite = _create_optional_sprite(boss_sprite_path)
	cauldron_sprite = _create_optional_sprite(cauldron_sprite_path)
	market_gate_sprite = _create_optional_sprite(market_gate_sprite_path)


func _setup_hud() -> void:
	hud_layer = CanvasLayer.new()
	add_child(hud_layer)

	# Top-left player status panel
	var player_panel := PanelContainer.new()
	player_panel.position = Vector2(20, 16)
	player_panel.custom_minimum_size = Vector2(360, 0)
	hud_layer.add_child(player_panel)

	var p_vbox := VBoxContainer.new()
	player_panel.add_child(p_vbox)

	hud_class_label = Label.new()
	hud_class_label.text = "직업: 의금부 무관 | 신분: 평민"
	hud_class_label.add_theme_font_size_override("font_size", 16)
	p_vbox.add_child(hud_class_label)

	var hp_row := HBoxContainer.new()
	p_vbox.add_child(hp_row)
	hud_player_hp_bar = ProgressBar.new()
	hud_player_hp_bar.custom_minimum_size = Vector2(220, 18)
	hud_player_hp_bar.show_percentage = false
	hp_row.add_child(hud_player_hp_bar)

	hud_player_hp_text = Label.new()
	hud_player_hp_text.text = "100 / 100"
	hp_row.add_child(hud_player_hp_text)

	hud_cooldown_label = Label.new()
	hud_cooldown_label.add_theme_font_size_override("font_size", 13)
	p_vbox.add_child(hud_cooldown_label)

	hud_clue_label = Label.new()
	hud_clue_label.add_theme_font_size_override("font_size", 13)
	hud_clue_label.modulate = Color(0.95, 0.85, 0.55)
	p_vbox.add_child(hud_clue_label)

	# Top-center boss HP bar (거대 창귀 흑호)
	boss_hud_container = VBoxContainer.new()
	boss_hud_container.position = Vector2(410, 18)
	boss_hud_container.custom_minimum_size = Vector2(460, 0)
	hud_layer.add_child(boss_hud_container)

	boss_name_label = Label.new()
	boss_name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	boss_name_label.add_theme_font_size_override("font_size", 18)
	boss_name_label.modulate = Color(1.0, 0.48, 0.42)
	boss_hud_container.add_child(boss_name_label)

	boss_hp_bar = ProgressBar.new()
	boss_hp_bar.custom_minimum_size = Vector2(460, 22)
	boss_hp_bar.show_percentage = false
	boss_hp_bar.modulate = Color(0.92, 0.24, 0.24)
	boss_hud_container.add_child(boss_hp_bar)

	boss_pattern_label = Label.new()
	boss_pattern_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	boss_pattern_label.add_theme_font_size_override("font_size", 13)
	boss_hud_container.add_child(boss_pattern_label)

	# Top-center unlock / event / status banner
	banner_panel = PanelContainer.new()
	banner_panel.set_anchors_preset(Control.PRESET_TOP_WIDE)
	banner_panel.offset_left = 180.0
	banner_panel.offset_right = -180.0
	banner_panel.offset_top = 104.0
	banner_panel.offset_bottom = 156.0
	banner_panel.visible = false
	hud_layer.add_child(banner_panel)

	banner_label = Label.new()
	banner_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	banner_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	banner_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	banner_label.add_theme_font_size_override("font_size", 18)
	banner_label.modulate = Color(1.0, 0.88, 0.45)
	banner_panel.add_child(banner_label)

	# Bottom controls legend (anchored with safe margins so text never clips)
	var controls_panel := PanelContainer.new()
	controls_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	controls_panel.offset_left = 20.0
	controls_panel.offset_right = -20.0
	controls_panel.offset_top = -54.0
	controls_panel.offset_bottom = -12.0
	controls_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_layer.add_child(controls_panel)

	var controls_label := Label.new()
	controls_label.text = "[WASD/방향키] 이동   [Space] 베기   [C] 연단(회복+공격력 버프)   [Tab] 직업 순환   [R] 재시작"
	controls_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	controls_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	controls_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	controls_label.add_theme_font_size_override("font_size", 14)
	controls_label.modulate = Color(0.84, 0.82, 0.76)
	controls_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	controls_panel.add_child(controls_label)

	# Center defeat / clear overlay
	center_overlay = PanelContainer.new()
	center_overlay.set_anchors_preset(Control.PRESET_CENTER)
	center_overlay.offset_left = -250.0
	center_overlay.offset_right = 250.0
	center_overlay.offset_top = -100.0
	center_overlay.offset_bottom = 100.0
	center_overlay.visible = false
	hud_layer.add_child(center_overlay)

	var o_vbox := VBoxContainer.new()
	o_vbox.alignment = BoxContainer.ALIGNMENT_CENTER
	o_vbox.add_theme_constant_override("separation", 10)
	center_overlay.add_child(o_vbox)

	overlay_title = Label.new()
	overlay_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	overlay_title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	overlay_title.add_theme_font_size_override("font_size", 24)
	o_vbox.add_child(overlay_title)

	overlay_desc = Label.new()
	overlay_desc.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	overlay_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	o_vbox.add_child(overlay_desc)

	restart_button = Button.new()
	restart_button.text = "다시 시작 (R)"
	restart_button.focus_mode = Control.FOCUS_NONE
	restart_button.mouse_filter = Control.MOUSE_FILTER_STOP
	restart_button.pressed.connect(_reset_game)
	o_vbox.add_child(restart_button)


func _get_current_class() -> Dictionary:
	if classes_data.is_empty():
		return {"id": "uigeumbu_officer", "name": "의금부 무관", "rank_label": initial_rank, "hp_multiplier": 1.0, "damage_multiplier": 1.0, "speed_multiplier": 1.0, "tint_hex": "#c9a25e"}
	return classes_data[class_index % classes_data.size()]


func _apply_class_stats(preserve_hp_ratio: bool = true) -> void:
	var cls := _get_current_class()
	var old_ratio := 1.0
	if player_max_hp > 0.0:
		old_ratio = clampf(player_hp / player_max_hp, 0.0, 1.0)
	var base_max := float(act1_data.get("player", {}).get("max_hp", 100.0))
	player_max_hp = roundf(base_max * float(cls.get("hp_multiplier", 1.0)))
	player_hp = player_max_hp * old_ratio if preserve_hp_ratio else player_max_hp
	var cid := str(cls.get("id", "uigeumbu_officer"))
	_apply_sprite_path(player_sprite, str(player_sprite_paths.get(cid, "")))


func _reset_game() -> void:
	class_index = 0
	var target_initial_id := str(act1_data.get("initial_class_id", "uigeumbu_officer"))
	for i in range(classes_data.size()):
		if str(classes_data[i].get("id", "")) == target_initial_id:
			class_index = i
			break

	player_pos = Vector2(260.0, 360.0)
	player_facing = Vector2.RIGHT
	_apply_class_stats(false)
	player_slash_cd_left = 0.0
	player_hit_invuln = 0.0
	player_flash_timer = 0.0

	alchemy_charges = alchemy_max_charges
	alchemy_cd_left = 0.0
	alchemy_buff_left = 0.0

	slash_afterimages.clear()
	floating_texts.clear()

	boss_pos = Vector2(920.0, 360.0)
	boss_hp = boss_max_hp
	boss_alive = true
	boss_flash_timer = 0.0
	boss_facing = Vector2.LEFT
	boss_state = "chase"
	boss_state_timer = 0.0
	boss_pattern_cd = 2.0
	boss_next_pattern_idx = 0
	boss_roar_hit_done = false
	boss_pounce_hit_done = false

	cauldron_revealed = false
	clue_collected = false
	market_unlocked = false
	player_dead = false
	unlock_banner_timer = 0.0
	shake_strength = 0.0

	if banner_panel != null:
		banner_panel.visible = false
	if center_overlay != null:
		center_overlay.visible = false

	_update_hud()
	queue_redraw()


func _input(event: InputEvent) -> void:
	if not (event is InputEventKey):
		return
	var key_event := event as InputEventKey
	if not key_event.pressed or key_event.echo:
		return

	var code: Key = key_event.keycode
	var phys: Key = key_event.physical_keycode

	# R (재시작): HP 0 / 사망 상태 또는 클리어(해금) 상태에서 항상 즉시 동작
	if code == KEY_R or phys == KEY_R:
		if player_dead or player_hp <= 0.0 or market_unlocked:
			_reset_game()
			get_viewport().set_input_as_handled()
		return

	if player_dead or player_hp <= 0.0:
		return

	# Tab (직업 순환): GUI 포커스 이동보다 우선 처리
	if code == KEY_TAB or phys == KEY_TAB:
		_trigger_class_cycle()
		get_viewport().set_input_as_handled()
	# Space (베기): 버튼/UI 포커스로 삼켜지지 않도록 우선 처리
	elif code == KEY_SPACE or phys == KEY_SPACE:
		if player_slash_cd_left <= 0.0:
			_perform_slash()
		get_viewport().set_input_as_handled()
	# C (연단): 한/영 IME 입력 상태에서도 physical_keycode로 반응
	elif code == KEY_C or phys == KEY_C:
		_trigger_alchemy()
		get_viewport().set_input_as_handled()


func _process(delta: float) -> void:
	if player_dead or player_hp <= 0.0:
		if not player_dead:
			_enter_defeat_state()
		_update_camera_shake(delta)
		_update_floating_texts(delta)
		_update_hud()
		queue_redraw()
		return

	_update_timers(delta)
	_handle_movement(delta)
	_update_boss(delta)
	_check_cauldron_clue_and_unlock()
	_update_afterimages(delta)
	_update_floating_texts(delta)
	_update_camera_shake(delta)
	_sync_sprite_positions()
	_update_hud()
	queue_redraw()


func _update_timers(delta: float) -> void:
	player_slash_cd_left = maxf(0.0, player_slash_cd_left - delta)
	player_hit_invuln = maxf(0.0, player_hit_invuln - delta)
	player_flash_timer = maxf(0.0, player_flash_timer - delta)
	alchemy_cd_left = maxf(0.0, alchemy_cd_left - delta)
	alchemy_buff_left = maxf(0.0, alchemy_buff_left - delta)
	boss_flash_timer = maxf(0.0, boss_flash_timer - delta)
	if unlock_banner_timer > 0.0:
		unlock_banner_timer = maxf(0.0, unlock_banner_timer - delta)
		if unlock_banner_timer <= 0.0 and banner_panel != null and not market_unlocked and not player_dead:
			banner_panel.visible = false


func _trigger_class_cycle() -> void:
	if classes_data.size() <= 1:
		return
	class_index = (class_index + 1) % classes_data.size()
	_apply_class_stats(true)
	var cls := _get_current_class()
	_spawn_floating_text(player_pos + Vector2(0, -34), "직업: %s" % str(cls.get("name", "")), Color(0.95, 0.9, 0.6))


func _handle_movement(delta: float) -> void:
	var move := Vector2.ZERO
	if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT):
		move.x -= 1.0
	if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT):
		move.x += 1.0
	if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP):
		move.y -= 1.0
	if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN):
		move.y += 1.0

	if move.length_squared() > 0.0:
		move = move.normalized()
		player_facing = move
		var cls := _get_current_class()
		var speed := player_base_speed * float(cls.get("speed_multiplier", 1.0))
		player_pos += move * speed * delta
		player_pos.x = clampf(player_pos.x, ARENA_RECT.position.x + PLAYER_RADIUS, ARENA_RECT.end.x - PLAYER_RADIUS)
		player_pos.y = clampf(player_pos.y, ARENA_RECT.position.y + PLAYER_RADIUS, ARENA_RECT.end.y - PLAYER_RADIUS)


func _perform_slash() -> void:
	player_slash_cd_left = player_slash_cooldown
	var slash_dir := player_facing.normalized() if player_facing.length_squared() > 0.0 else Vector2.RIGHT
	slash_afterimages.append({
		"pos": player_pos,
		"angle": slash_dir.angle(),
		"radius": player_slash_range,
		"arc_rad": deg_to_rad(player_slash_arc_deg),
		"life": 0.24,
		"max_life": 0.24,
	})

	if boss_alive:
		var to_boss := boss_pos - player_pos
		var dist := to_boss.length()
		var in_range := dist <= player_slash_range + boss_radius
		var dot_ok := true
		if dist > 0.001:
			var cos_half := cos(deg_to_rad(player_slash_arc_deg * 0.55))
			dot_ok = slash_dir.dot(to_boss.normalized()) >= cos_half
		if in_range and dot_ok:
			var cls := _get_current_class()
			var dmg := player_base_damage * float(cls.get("damage_multiplier", 1.0))
			if alchemy_buff_left > 0.0:
				dmg *= alchemy_buff_mult
			dmg = roundf(dmg)
			_damage_boss(dmg)


func _trigger_alchemy() -> void:
	if alchemy_charges > 0 and alchemy_cd_left <= 0.0:
		alchemy_charges -= 1
		alchemy_cd_left = alchemy_cooldown
		var healed := minf(alchemy_heal, player_max_hp - player_hp)
		player_hp = minf(player_max_hp, player_hp + alchemy_heal)
		alchemy_buff_left = alchemy_buff_duration
		_spawn_floating_text(player_pos + Vector2(0, -40), "연단! +%d HP / 공격↑" % int(roundf(healed)), Color(0.45, 0.96, 0.6))
		_add_shake(3.0)
	elif alchemy_charges <= 0:
		_spawn_floating_text(player_pos + Vector2(0, -34), "연단 소진", Color(0.85, 0.65, 0.55))
	else:
		_spawn_floating_text(player_pos + Vector2(0, -34), "연단 재사용 대기 (%.1fs)" % alchemy_cd_left, Color(0.85, 0.8, 0.6))


func _damage_boss(amount: float) -> void:
	boss_hp = maxf(0.0, boss_hp - amount)
	boss_flash_timer = 0.12
	_add_shake(6.5)
	_spawn_floating_text(boss_pos + Vector2(randf_range(-20, 20), -boss_radius - 10), "-%d" % int(roundf(amount)), Color(1.0, 0.92, 0.4))
	if boss_hp <= 0.0 and boss_alive:
		boss_alive = false
		cauldron_revealed = true
		_add_shake(14.0)
		_show_banner("%s 제압! 가마솥 단서(%s)가 드러났다." % [boss_name, clue_id], 4.0)
		_spawn_floating_text(CAULDRON_POS + Vector2(0, -48), "단서 출현!", Color(1.0, 0.85, 0.35))


func _enter_defeat_state() -> void:
	player_hp = 0.0
	player_dead = true
	if banner_panel != null and banner_label != null:
		banner_label.text = "사망 (HP: 0) — [R] 키 또는 재시작 버튼으로 다시 시작"
		banner_panel.visible = true
	if center_overlay != null:
		overlay_title.text = "전사 — 흑호의 원혼에 삼켜졌다"
		overlay_desc.text = "HP: 0 / R 키 또는 아래 버튼으로 1막을 다시 시작할 수 있습니다."
		center_overlay.visible = true
		center_overlay.move_to_front()
	_update_hud()


func _damage_player(amount: float) -> void:
	if player_hit_invuln > 0.0 or player_dead:
		return
	player_hp = maxf(0.0, player_hp - amount)
	player_hit_invuln = player_hit_invuln_dur
	player_flash_timer = 0.16
	_add_shake(9.0)
	_spawn_floating_text(player_pos + Vector2(0, -32), "-%d" % int(roundf(amount)), Color(1.0, 0.35, 0.35))
	if player_hp <= 0.0:
		_enter_defeat_state()


func _update_boss(delta: float) -> void:
	if not boss_alive:
		return

	var to_player := player_pos - boss_pos
	var dist := to_player.length()
	if dist > 0.001:
		boss_facing = to_player.normalized()

	match boss_state:
		"chase":
			boss_pattern_cd -= delta
			if dist > boss_radius + PLAYER_RADIUS + 8.0:
				boss_pos += boss_facing * boss_base_speed * delta
			if boss_pattern_cd <= 0.0:
				if boss_next_pattern_idx == 0:
					boss_state = "pounce_telegraph"
					boss_state_timer = float(pounce_cfg.get("telegraph_seconds", 0.65))
					boss_charge_dir = boss_facing
					boss_pounce_hit_done = false
				else:
					boss_state = "roar_telegraph"
					boss_state_timer = float(roar_cfg.get("telegraph_seconds", 0.85))
					boss_roar_hit_done = false
				boss_next_pattern_idx = (boss_next_pattern_idx + 1) % 2
		"pounce_telegraph":
			boss_state_timer -= delta
			if boss_state_timer <= 0.0:
				boss_state = "pounce_execute"
				boss_state_timer = float(pounce_cfg.get("execute_seconds", 0.42))
				_add_shake(4.5)
		"pounce_execute":
			boss_state_timer -= delta
			var speed_mult := float(pounce_cfg.get("speed_multiplier", 3.6))
			boss_pos += boss_charge_dir * boss_base_speed * speed_mult * delta
			if not boss_pounce_hit_done and player_pos.distance_to(boss_pos) <= boss_radius + PLAYER_RADIUS + 6.0:
				boss_pounce_hit_done = true
				_damage_player(float(pounce_cfg.get("damage", 22.0)))
			if boss_state_timer <= 0.0:
				boss_state = "chase"
				boss_pattern_cd = float(pounce_cfg.get("cooldown_seconds", 3.4))
		"roar_telegraph":
			boss_state_timer -= delta
			if boss_state_timer <= 0.0:
				boss_state = "roar_execute"
				boss_state_timer = float(roar_cfg.get("execute_seconds", 0.35))
				_add_shake(10.0)
				if not boss_roar_hit_done and player_pos.distance_to(boss_pos) <= float(roar_cfg.get("radius", 185.0)) + PLAYER_RADIUS:
					boss_roar_hit_done = true
					_damage_player(float(roar_cfg.get("damage", 18.0)))
		"roar_execute":
			boss_state_timer -= delta
			if boss_state_timer <= 0.0:
				boss_state = "chase"
				boss_pattern_cd = float(roar_cfg.get("cooldown_seconds", 5.2))

	boss_pos.x = clampf(boss_pos.x, ARENA_RECT.position.x + boss_radius, ARENA_RECT.end.x - boss_radius)
	boss_pos.y = clampf(boss_pos.y, ARENA_RECT.position.y + boss_radius, ARENA_RECT.end.y - boss_radius)

	# Contact damage during normal chase
	if boss_state == "chase" and player_pos.distance_to(boss_pos) <= boss_radius + PLAYER_RADIUS:
		_damage_player(boss_contact_damage)


func _check_cauldron_clue_and_unlock() -> void:
	if cauldron_revealed and not clue_collected:
		if player_pos.distance_to(CAULDRON_POS) <= CAULDRON_TRIGGER_RADIUS:
			clue_collected = true
			market_unlocked = true
			_add_shake(7.0)
			_show_banner("단서 획득: %s  ▶  '%s' 해금!" % [clue_id, unlock_region_name], 6.0)
			overlay_title.text = "1막 완료 — '%s' 해금" % unlock_region_name
			overlay_desc.text = "획득 단서: %s\n동쪽 결계문이 열렸습니다. (R 키로 1막 재도전)" % clue_id
			center_overlay.visible = true


func _show_banner(text: String, duration: float) -> void:
	if banner_panel != null and banner_label != null:
		banner_label.text = text
		banner_panel.visible = true
		unlock_banner_timer = duration


func _add_shake(amount: float) -> void:
	shake_strength = maxf(shake_strength, amount)


func _update_camera_shake(delta: float) -> void:
	if camera_node == null:
		return
	if shake_strength > 0.1:
		camera_node.offset = Vector2(randf_range(-shake_strength, shake_strength), randf_range(-shake_strength, shake_strength))
		shake_strength = lerpf(shake_strength, 0.0, minf(1.0, delta * 14.0))
	else:
		camera_node.offset = Vector2.ZERO
		shake_strength = 0.0


func _update_afterimages(delta: float) -> void:
	for i in range(slash_afterimages.size() - 1, -1, -1):
		slash_afterimages[i]["life"] -= delta
		if slash_afterimages[i]["life"] <= 0.0:
			slash_afterimages.remove_at(i)


func _spawn_floating_text(pos: Vector2, text: String, color: Color) -> void:
	floating_texts.append({"pos": pos, "text": text, "color": color, "life": 0.9, "max_life": 0.9})


func _update_floating_texts(delta: float) -> void:
	for i in range(floating_texts.size() - 1, -1, -1):
		floating_texts[i]["life"] -= delta
		floating_texts[i]["pos"].y -= 32.0 * delta
		if floating_texts[i]["life"] <= 0.0:
			floating_texts.remove_at(i)


func _sync_sprite_positions() -> void:
	if player_sprite != null and player_sprite.visible:
		player_sprite.position = player_pos
		player_sprite.modulate = Color.WHITE if player_flash_timer <= 0.0 else Color(2.2, 2.2, 2.2, 1.0)
	if boss_sprite != null and boss_sprite.visible:
		boss_sprite.visible = boss_alive
		boss_sprite.position = boss_pos
		boss_sprite.modulate = Color.WHITE if boss_flash_timer <= 0.0 else Color(2.5, 2.5, 2.5, 1.0)
	if cauldron_sprite != null and cauldron_sprite.visible:
		cauldron_sprite.position = CAULDRON_POS
		cauldron_sprite.modulate = Color(1.0, 0.92, 0.55) if cauldron_revealed else Color(0.65, 0.65, 0.65)
	if market_gate_sprite != null and market_gate_sprite.visible:
		market_gate_sprite.position = MARKET_GATE_POS
		market_gate_sprite.modulate = Color(0.6, 1.0, 0.85) if market_unlocked else Color(0.4, 0.4, 0.45)


func _update_hud() -> void:
	var cls := _get_current_class()
	hud_class_label.text = "직업: %s  |  신분: %s" % [str(cls.get("name", "의금부 무관")), str(cls.get("rank_label", initial_rank))]

	hud_player_hp_bar.max_value = player_max_hp
	hud_player_hp_bar.value = player_hp
	hud_player_hp_text.text = "%d / %d" % [int(roundf(player_hp)), int(roundf(player_max_hp))]

	var slash_txt := "준비" if player_slash_cd_left <= 0.0 else "%.1fs" % player_slash_cd_left
	var alch_txt := "준비(%d)" % alchemy_charges if (alchemy_charges > 0 and alchemy_cd_left <= 0.0) else ("%d회/%.1fs" % [alchemy_charges, alchemy_cd_left])
	var buff_txt := (" | 버프 %.1fs" % alchemy_buff_left) if alchemy_buff_left > 0.0 else ""
	hud_cooldown_label.text = "베기: %s  |  연단: %s%s" % [slash_txt, alch_txt, buff_txt]

	if player_dead or player_hp <= 0.0:
		hud_clue_label.text = "사망 (HP: 0) — [R] 키 또는 재시작 버튼으로 다시 시작"
	elif market_unlocked:
		hud_clue_label.text = "단서 완료: %s → '%s' 해금!" % [clue_id, unlock_region_name]
	elif cauldron_revealed:
		hud_clue_label.text = "목표: 중앙 가마솥으로 이동해 단서(%s) 회수" % clue_id
	else:
		hud_clue_label.text = "목표: %s 처치 후 가마솥 봉인 단서 회수" % boss_name

	boss_hud_container.visible = boss_alive or cauldron_revealed
	boss_name_label.text = boss_name
	boss_hp_bar.max_value = boss_max_hp
	boss_hp_bar.value = boss_hp
	match boss_state:
		"pounce_telegraph":
			boss_pattern_label.text = "예고: %s!" % str(pounce_cfg.get("name", "창귀 돌진"))
		"pounce_execute":
			boss_pattern_label.text = "돌진 중!"
		"roar_telegraph":
			boss_pattern_label.text = "예고: %s!" % str(roar_cfg.get("name", "삼경의 포효"))
		"roar_execute":
			boss_pattern_label.text = "포효 충격파!"
		_:
			boss_pattern_label.text = "제압 완료 — 가마솥 확인" if not boss_alive else "추격 중"


func _draw() -> void:
	# Arena ground & border
	draw_rect(ARENA_RECT, Color(0.14, 0.12, 0.13), true)
	draw_rect(ARENA_RECT, Color(0.45, 0.36, 0.25), false, 3.0)

	# Subtle ground lines (hanok courtyard vibe)
	for x in range(int(ARENA_RECT.position.x) + 80, int(ARENA_RECT.end.x), 80):
		draw_line(Vector2(x, ARENA_RECT.position.y), Vector2(x, ARENA_RECT.end.y), Color(1, 1, 1, 0.04), 1.0)
	for y in range(int(ARENA_RECT.position.y) + 80, int(ARENA_RECT.end.y), 80):
		draw_line(Vector2(ARENA_RECT.position.x, y), Vector2(ARENA_RECT.end.x, y), Color(1, 1, 1, 0.04), 1.0)

	# Cauldron & Clue marker
	if cauldron_sprite == null or not cauldron_sprite.visible:
		var c_color := Color(0.95, 0.78, 0.25) if cauldron_revealed else Color(0.32, 0.3, 0.33)
		draw_circle(CAULDRON_POS, 26.0, c_color)
		draw_circle(CAULDRON_POS, 26.0, Color(0.9, 0.85, 0.65), false, 2.0)
	if cauldron_revealed and not clue_collected:
		draw_circle(CAULDRON_POS, CAULDRON_TRIGGER_RADIUS, Color(1.0, 0.86, 0.32, 0.22))
		draw_circle(CAULDRON_POS, CAULDRON_TRIGGER_RADIUS, Color(1.0, 0.86, 0.32, 0.85), false, 2.0)

	# Market Gate portal ('귀신 황소 장터')
	if market_gate_sprite == null or not market_gate_sprite.visible:
		var g_col := Color(0.28, 0.88, 0.68, 0.85) if market_unlocked else Color(0.25, 0.24, 0.28, 0.7)
		draw_rect(Rect2(MARKET_GATE_POS - Vector2(22, 58), Vector2(44, 116)), g_col, true)
		draw_rect(Rect2(MARKET_GATE_POS - Vector2(22, 58), Vector2(44, 116)), Color(0.9, 0.9, 0.85, 0.8), false, 2.0)

	# Boss telegraph visuals
	if boss_alive:
		if boss_state == "pounce_telegraph":
			draw_line(boss_pos, boss_pos + boss_charge_dir * 320.0, Color(1.0, 0.28, 0.2, 0.75), 14.0)
		elif boss_state == "roar_telegraph":
			var roar_r := float(roar_cfg.get("radius", 185.0))
			draw_circle(boss_pos, roar_r, Color(0.95, 0.2, 0.22, 0.16))
			draw_circle(boss_pos, roar_r, Color(1.0, 0.35, 0.25, 0.85), false, 3.0)
		elif boss_state == "roar_execute":
			var roar_r2 := float(roar_cfg.get("radius", 185.0))
			draw_circle(boss_pos, roar_r2, Color(1.0, 0.45, 0.25, 0.4))

		# Boss procedural fallback body
		if boss_sprite == null or not boss_sprite.visible:
			var b_col := Color.WHITE if boss_flash_timer > 0.0 else Color(0.18, 0.13, 0.16)
			draw_circle(boss_pos, boss_radius, b_col)
			draw_circle(boss_pos, boss_radius, Color(0.92, 0.28, 0.22), false, 4.0)
			# Glowing tiger eyes
			var eye_dir := boss_facing.normalized()
			var side := Vector2(-eye_dir.y, eye_dir.x)
			draw_circle(boss_pos + eye_dir * 20.0 + side * 14.0, 6.0, Color(1.0, 0.72, 0.18))
			draw_circle(boss_pos + eye_dir * 20.0 - side * 14.0, 6.0, Color(1.0, 0.72, 0.18))

	# Slash afterimages (베기 잔상)
	for img in slash_afterimages:
		var ratio := clampf(float(img["life"]) / float(img["max_life"]), 0.0, 1.0)
		var col := Color(1.0, 0.92, 0.65, ratio * 0.85)
		if alchemy_buff_left > 0.0:
			col = Color(0.45, 1.0, 0.72, ratio * 0.9)
		var ang := float(img["angle"])
		var half := float(img["arc_rad"]) * 0.5
		draw_arc(img["pos"], float(img["radius"]), ang - half, ang + half, 18, col, 14.0 * ratio)
		draw_arc(img["pos"], float(img["radius"]) * 0.78, ang - half * 0.85, ang + half * 0.85, 14, Color(1, 1, 1, ratio * 0.55), 6.0 * ratio)

	# Player procedural fallback body
	if player_sprite == null or not player_sprite.visible:
		var cls := _get_current_class()
		var base_col := Color.from_string(str(cls.get("tint_hex", "#c9a25e")), Color(0.8, 0.65, 0.35))
		if player_flash_timer > 0.0:
			base_col = Color.WHITE
		draw_circle(player_pos, PLAYER_RADIUS, base_col)
		draw_circle(player_pos, PLAYER_RADIUS, Color(0.1, 0.08, 0.06), false, 2.5)
		# Facing blade indicator
		var tip := player_pos + player_facing.normalized() * (PLAYER_RADIUS + 14.0)
		draw_line(player_pos, tip, Color(0.95, 0.94, 0.88), 3.0)

	# Floating combat / status texts
	var font := ThemeDB.fallback_font
	if font != null:
		for ft in floating_texts:
			var a := clampf(float(ft["life"]) / float(ft["max_life"]), 0.0, 1.0)
			var c: Color = ft["color"]
			c.a = a
			draw_string(font, ft["pos"], str(ft["text"]), HORIZONTAL_ALIGNMENT_CENTER, -1, 16, c)
