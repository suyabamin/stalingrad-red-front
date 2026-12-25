extends Node
class_name WeaponManager
## Owns the player's two weapon instances, switching, cooldown, ADS and recoil.

signal weapon_state_changed(weapon_name: String, magazine_ammo: int, magazine_capacity: int, reserve_ammo: int, reloading: bool)
signal weapon_heat_changed(heat: float, heat_limit: float, overheated: bool)
signal hit_confirmed(killed: bool)

const MOSIN_SCENE: PackedScene = preload("res://scenes/weapons/mosin_nagant.tscn")
const PPSH_SCENE: PackedScene = preload("res://scenes/weapons/ppsh_41.tscn")
const FLAK_SCENE: PackedScene = preload("res://scenes/weapons/fliegerfaust.tscn")
const WEAPON_POSITION := Vector3(0.22, -0.22, -0.38)
# x=0 and y=-WeaponBase.SIGHT_LINE_Y: sight tips land on the camera centre.
const ADS_POSITION := Vector3(0.0, -0.16, -0.30)

@export_range(1.0, 30.0, 0.5) var sway_speed: float = 10.0
@export_range(0.0, 0.05, 0.001) var sway_amount: float = 0.008
@export_range(0.01, 1.0, 0.01) var ads_transition_speed: float = 12.0
@export_range(0.01, 1.0, 0.01) var recoil_recovery_speed: float = 8.0

var current_weapon: WeaponBase
var _camera: Camera3D
var _player: PlayerController
var _reload_timer: Timer
var _reloading_weapon: WeaponBase
var _sway_time: float = 0.0
var _recoil_offset: float = 0.0
var _recoil_offset_x: float = 0.0
var _base_fov: float = 80.0
var _weapons: Dictionary = {}
var _switching: bool = false
var _scope_overlay: ScopeOverlay
var _scoped: bool = false
var _breath_time: float = 0.0
var _switch_target: String = ""
var _switch_phase: float = 0.0
var _switch_from := Vector3.ZERO
const SWITCH_LOWER_TIME := 0.16
const SWITCH_RAISE_TIME := 0.20
const SWITCH_DROP := Vector3(0.06, -0.34, 0.10)

func _ready() -> void:
	_player = get_parent() as PlayerController
	_camera = _player.get_node("Head/Camera3D") as Camera3D
	_base_fov = _camera.fov
	_reload_timer = Timer.new()
	_reload_timer.one_shot = true
	_reload_timer.timeout.connect(_on_reload_timeout)
	add_child(_reload_timer)
	_add_weapon("Mosin-Nagant", MOSIN_SCENE)
	_add_weapon("PPSH-41", PPSH_SCENE)
	_add_weapon("Fliegerfaust", FLAK_SCENE)
	var layer := CanvasLayer.new()
	layer.layer = 20
	add_child(layer)
	_scope_overlay = ScopeOverlay.new()
	layer.add_child(_scope_overlay)
	switch_weapon(1)

func _unhandled_input(event: InputEvent) -> void:
	if _player == null or _player.is_dead:
		return
	if event.is_action_pressed("weapon_1"):
		switch_weapon(1)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("weapon_2"):
		switch_weapon(2)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("weapon_3"):
		switch_weapon(3)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("reload"):
		_start_reload()
		get_viewport().set_input_as_handled()

func _process(delta: float) -> void:
	if current_weapon == null or _player == null:
		return
	current_weapon.fire_cooldown = maxf(0.0, current_weapon.fire_cooldown - delta)
	if _switching:
		_update_switch(delta)
		return
	if not _switching and not _player.is_dead and not current_weapon.is_reloading:
		if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			var trigger_down: bool = Input.is_action_pressed("fire") if current_weapon.data.automatic else Input.is_action_just_pressed("fire")
			if trigger_down and current_weapon.fire_cooldown <= 0.0:
				_fire_current_weapon()
		_update_aim_and_sway(delta)
	else:
		_set_scoped(false)
		_camera.fov = lerpf(_camera.fov, _base_fov, clampf(delta * ads_transition_speed, 0.0, 1.0))
		_recoil_offset = move_toward(_recoil_offset, 0.0, recoil_recovery_speed * delta)
		_recoil_offset_x = move_toward(_recoil_offset_x, 0.0, recoil_recovery_speed * delta)
		_camera.rotation.x = _recoil_offset
		_camera.rotation.y = _recoil_offset_x
		current_weapon.position = current_weapon.position.lerp(WEAPON_POSITION, clampf(delta * ads_transition_speed, 0.0, 1.0))

func switch_weapon(slot: int) -> void:
	var weapon_name: String = "Mosin-Nagant" if slot == 1 else "PPSH-41" if slot == 2 else "Fliegerfaust" if slot == 3 else ""
	if weapon_name.is_empty() or not _weapons.has(weapon_name):
		return
	if current_weapon == null:
		_equip(weapon_name)
		return
	if current_weapon.data.weapon_name == weapon_name and not _switching:
		return
	if _switching:
		_switch_target = weapon_name
		return
	# Phase 7: smooth lower -> swap -> raise instead of an instant pop.
	_switching = true
	_switch_target = weapon_name
	_switch_phase = 0.0
	_switch_from = current_weapon.position
	current_weapon.reset_recoil_pattern()

func _equip(weapon_name: String) -> void:
	if current_weapon != null:
		current_weapon.visible = false
	current_weapon = _weapons[weapon_name] as WeaponBase
	_scoped = false
	if _scope_overlay != null:
		_scope_overlay.visible = false
	current_weapon.visible = true
	current_weapon.configure(_camera, _player)
	current_weapon.emit_current_state()
	_emit_weapon_state(current_weapon.data.weapon_name, current_weapon.loaded_ammo(), current_weapon.loaded_capacity(), current_weapon.reserve_ammo, current_weapon.is_reloading)

func _update_switch(delta: float) -> void:
	_switch_phase += delta
	if _switch_phase < SWITCH_LOWER_TIME:
		var t := _switch_phase / SWITCH_LOWER_TIME
		var eased := t * t * (3.0 - 2.0 * t)
		current_weapon.position = _switch_from.lerp(WEAPON_POSITION + SWITCH_DROP, eased)
		current_weapon.rotation.x = 0.55 * eased
		return
	if current_weapon.data.weapon_name != _switch_target:
		var dropped := current_weapon
		dropped.rotation.x = 0.0
		_equip(_switch_target)
		current_weapon.position = WEAPON_POSITION + SWITCH_DROP
		current_weapon.rotation.x = 0.55
	var raise_t := clampf((_switch_phase - SWITCH_LOWER_TIME) / SWITCH_RAISE_TIME, 0.0, 1.0)
	var raise_eased := 1.0 - pow(1.0 - raise_t, 3.0)
	current_weapon.position = WEAPON_POSITION + SWITCH_DROP * (1.0 - raise_eased)
	current_weapon.rotation.x = 0.55 * (1.0 - raise_eased)
	if raise_t >= 1.0:
		_switching = false
		current_weapon.position = WEAPON_POSITION
		current_weapon.rotation.x = 0.0

func is_switching() -> bool:
	return _switching

func _add_weapon(weapon_name: String, scene: PackedScene) -> void:
	var instance: WeaponBase = scene.instantiate() as WeaponBase
	if instance == null:
		push_error("Weapon scene '%s' root must use WeaponBase." % weapon_name)
		return
	_camera.add_child(instance)
	instance.name = weapon_name.replace("-", "")
	instance.visible = false
	instance.position = WEAPON_POSITION
	instance.configure(_camera, _player)
	instance.state_changed.connect(_on_weapon_state_changed)
	instance.shot_fired.connect(_on_shot_fired)
	instance.heat_changed.connect(_on_weapon_heat_changed)
	instance.hit_confirmed.connect(func(killed: bool) -> void: hit_confirmed.emit(killed))
	_weapons[weapon_name] = instance

func _fire_current_weapon() -> void:
	if current_weapon.is_overheated:
		current_weapon.play_empty_sound()
		current_weapon.fire_cooldown = 0.25
		return
	if not current_weapon.can_fire():
		current_weapon.play_empty_sound()
		current_weapon.fire_cooldown = 0.25
		return
	if current_weapon.fire():
		current_weapon.fire_cooldown = 1.0 / current_weapon.data.rounds_per_second

func _start_reload() -> void:
	if _reload_timer.is_stopped() and current_weapon.begin_reload():
		_reloading_weapon = current_weapon
		_reload_timer.start(current_weapon.data.reload_duration)

func _on_reload_timeout() -> void:
	if _reloading_weapon != null:
		_reloading_weapon.finish_reload()
		_reloading_weapon = null

func is_scoped() -> bool:
	return _scoped

func _set_scoped(value: bool) -> void:
	if _scoped == value:
		return
	_scoped = value
	if _scope_overlay != null:
		_scope_overlay.visible = value
		_scope_overlay.queue_redraw()
	if current_weapon != null:
		current_weapon.visible = not value

func _update_aim_and_sway(delta: float) -> void:
	var aiming: bool = Input.is_action_pressed("aim")
	# Mosin PU scope: right mouse zooms to scope_fov with the circular
	# overlay once the zoom is mostly in; viewmodel hidden while scoped.
	var want_scope: bool = aiming and current_weapon.data.has_scope and not current_weapon.is_reloading
	var target_fov: float = _base_fov
	if want_scope:
		target_fov = current_weapon.data.scope_fov
	elif aiming:
		target_fov = current_weapon.data.ads_fov
	_camera.fov = lerpf(_camera.fov, target_fov, clampf(delta * ads_transition_speed, 0.0, 1.0))
	_set_scoped(want_scope and _camera.fov < current_weapon.data.scope_fov + 14.0)
	if _scoped:
		# Subtle breathing sway + recoil kick on the reticle.
		_breath_time += delta
		_scope_overlay.kick = _recoil_offset + sin(_breath_time * 1.6) * 0.0012
		_scope_overlay.queue_redraw()
	var target_position: Vector3 = ADS_POSITION if aiming else WEAPON_POSITION
	_sway_time += delta * sway_speed
	var moving: bool = Input.is_action_pressed("move_forward") or Input.is_action_pressed("move_back") or Input.is_action_pressed("move_left") or Input.is_action_pressed("move_right")
	var sway: Vector3 = Vector3(sin(_sway_time) * sway_amount, absf(cos(_sway_time)) * sway_amount, 0.0) if moving else Vector3.ZERO
	current_weapon.position = current_weapon.position.lerp(target_position + sway, clampf(delta * ads_transition_speed, 0.0, 1.0))
	_recoil_offset = move_toward(_recoil_offset, 0.0, recoil_recovery_speed * delta)
	_recoil_offset_x = move_toward(_recoil_offset_x, 0.0, recoil_recovery_speed * delta)
	_camera.rotation.x = _recoil_offset
	_camera.rotation.y = _recoil_offset_x

func _on_shot_fired(strength: float, offset_x: float, offset_y: float) -> void:
	# Pattern offsets replace the flat strength when a pattern is defined.
	var pitch: float = offset_y if offset_y != 0.0 else strength
	_recoil_offset = clampf(_recoil_offset + pitch, 0.0, 0.12)
	_recoil_offset_x = clampf(_recoil_offset_x + offset_x, -0.06, 0.06)
	_camera.rotation.x = _recoil_offset
	_camera.rotation.y = _recoil_offset_x

func _on_weapon_heat_changed(heat: float, heat_limit: float, overheated: bool) -> void:
	weapon_heat_changed.emit(heat, heat_limit, overheated)

## Phase 13: refill hand-AA reserve (AA emplacement / pickups).
func add_flak_ammo(amount: int) -> void:
	if _weapons.has("Fliegerfaust"):
		(_weapons["Fliegerfaust"] as WeaponBase).add_reserve_ammo(amount)

func get_flak_reserve() -> int:
	return (_weapons["Fliegerfaust"] as WeaponBase).reserve_ammo if _weapons.has("Fliegerfaust") else 0

func add_reserve_ammo(amount: int) -> void:
	if current_weapon != null:
		current_weapon.add_reserve_ammo(amount)

func publish_current_state() -> void:
	if current_weapon != null:
		_emit_weapon_state(current_weapon.data.weapon_name, current_weapon.loaded_ammo(), current_weapon.loaded_capacity(), current_weapon.reserve_ammo, current_weapon.is_reloading)

func _on_weapon_state_changed(weapon_name: String, magazine_ammo: int, capacity: int, reserve: int, reloading: bool) -> void:
	if current_weapon != null and weapon_name == current_weapon.data.weapon_name:
		_emit_weapon_state(weapon_name, magazine_ammo, capacity, reserve, reloading)

func _emit_weapon_state(weapon_name: String, magazine_ammo: int, capacity: int, reserve: int, reloading: bool) -> void:
	weapon_state_changed.emit(weapon_name, magazine_ammo, capacity, reserve, reloading)
