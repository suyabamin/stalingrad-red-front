extends Node3D
class_name WeaponBase
## Reusable weapon state and camera-centered hitscan implementation.

signal state_changed(weapon_name: String, magazine_ammo: int, magazine_capacity: int, reserve_ammo: int, reloading: bool)
signal shot_fired(recoil_strength: float, recoil_offset_x: float, recoil_offset_y: float)
signal bolt_cycled(chambered_rounds: int)
signal heat_changed(heat: float, heat_limit: float, overheated: bool)

@export var data: WeaponData

## Rounds in the magazine. For bolt-action weapons this excludes the
## chambered round; use loaded_ammo() for the total ready to fire.
var magazine_ammo: int = 0
var chambered_rounds: int = 0
var reserve_ammo: int = 0
var is_reloading: bool = false
var fire_cooldown: float = 0.0
var heat: float = 0.0
var is_overheated: bool = false
var _bolt_cycle_remaining: float = 0.0
var _heat_cooldown_wait: float = 0.0
var _pattern_index: int = 0
var _pattern_idle_time: float = 0.0
var _smoke: CPUParticles3D
var _camera: Camera3D
var _shooter: CharacterBody3D
var _audio_players: Dictionary = {}

func _ready() -> void:
	if data == null:
		push_error("WeaponBase requires a WeaponData resource.")
		return
	var starting_loaded: int = mini(data.magazine_capacity, data.starting_magazine_ammo)
	if data.bolt_action and starting_loaded > 0:
		chambered_rounds = 1
		magazine_ammo = starting_loaded - 1
	else:
		magazine_ammo = starting_loaded
	reserve_ammo = data.starting_reserve_ammo
	_build_placeholder_model()
	_create_audio_players()
	_create_heat_smoke()

func configure(camera: Camera3D, shooter: CharacterBody3D) -> void:
	_camera = camera
	_shooter = shooter

func loaded_ammo() -> int:
	return magazine_ammo + chambered_rounds

## Display capacity: a bolt-action rifle holds magazine + chambered round.
func loaded_capacity() -> int:
	if data == null:
		return 0
	return data.magazine_capacity + (1 if data.bolt_action else 0)

func can_fire() -> bool:
	if data == null or is_reloading or is_overheated:
		return false
	if data.bolt_action:
		return chambered_rounds > 0 and _bolt_cycle_remaining <= 0.0
	return magazine_ammo > 0

func fire() -> bool:
	if data == null or _camera == null or _shooter == null or not can_fire():
		return false
	if data.bolt_action:
		chambered_rounds -= 1
		_bolt_cycle_remaining = data.bolt_cycle_duration
	else:
		magazine_ammo -= 1
	_add_heat()
	_play_sound("fire")
	_perform_hitscan()
	# Resolve the shot from the current aim before the recoil signal moves the camera.
	var offset := _next_recoil_offset()
	shot_fired.emit(data.recoil_strength, offset.x, offset.y)
	_emit_state()
	return true

func _process(delta: float) -> void:
	advance_bolt_cycle(delta)
	update_heat(delta)
	if _pattern_index > 0:
		_pattern_idle_time += delta
		if _pattern_idle_time >= 0.35:
			reset_recoil_pattern()

## Works the bolt: after the cycle time the next magazine round is chambered.
func advance_bolt_cycle(delta: float) -> void:
	if _bolt_cycle_remaining <= 0.0:
		return
	_bolt_cycle_remaining = maxf(0.0, _bolt_cycle_remaining - delta)
	if _bolt_cycle_remaining <= 0.0 and data != null and data.bolt_action and chambered_rounds == 0 and magazine_ammo > 0:
		magazine_ammo -= 1
		chambered_rounds = 1
		bolt_cycled.emit(chambered_rounds)
		_emit_state()

func reset_recoil_pattern() -> void:
	_pattern_index = 0
	_pattern_idle_time = 0.0

func _next_recoil_offset() -> Vector2:
	_pattern_idle_time = 0.0
	if data == null or data.recoil_pattern.is_empty():
		return Vector2(0.0, data.recoil_strength if data != null else 0.0)
	var offset: Vector2 = data.recoil_pattern[mini(_pattern_index, data.recoil_pattern.size() - 1)]
	_pattern_index += 1
	return offset

func _add_heat() -> void:
	if data == null or not data.overheating:
		return
	heat = minf(data.heat_limit, heat + data.heat_per_shot)
	_heat_cooldown_wait = 0.4
	if heat >= data.heat_limit:
		is_overheated = true
	heat_changed.emit(heat, data.heat_limit, is_overheated)
	_update_heat_smoke()

## Cools the barrel. An overheated weapon stays locked out until heat
## falls to 30% of the limit.
func update_heat(delta: float) -> void:
	if data == null or not data.overheating or heat <= 0.0:
		return
	_heat_cooldown_wait = maxf(0.0, _heat_cooldown_wait - delta)
	if _heat_cooldown_wait > 0.0:
		return
	heat = maxf(0.0, heat - data.heat_cooldown_per_second * delta)
	if is_overheated and heat <= data.heat_limit * 0.3:
		is_overheated = false
	heat_changed.emit(heat, data.heat_limit, is_overheated)
	_update_heat_smoke()

func _create_heat_smoke() -> void:
	_smoke = CPUParticles3D.new()
	_smoke.name = "HeatSmoke"
	_smoke.amount = 24
	_smoke.lifetime = 0.9
	_smoke.emitting = false
	_smoke.direction = Vector3(0.0, 1.0, 0.0)
	_smoke.spread = 18.0
	_smoke.initial_velocity_min = 0.25
	_smoke.initial_velocity_max = 0.55
	_smoke.scale_amount_min = 0.02
	_smoke.scale_amount_max = 0.05
	_smoke.position = Vector3(0.0, 0.05, -0.45)
	add_child(_smoke)

func _update_heat_smoke() -> void:
	if _smoke != null and data != null:
		_smoke.emitting = data.overheating and heat >= data.heat_limit * 0.7

func begin_reload() -> bool:
	if data == null or is_reloading or magazine_ammo >= data.magazine_capacity or reserve_ammo <= 0:
		return false
	is_reloading = true
	_play_sound("reload")
	_emit_state()
	return true

func finish_reload() -> void:
	if data == null or not is_reloading:
		return
	# Stripper clip and magazine swap both top the magazine up from reserve;
	# a chambered round is never created or lost by reloading.
	var needed: int = data.magazine_capacity - magazine_ammo
	var transferred: int = mini(needed, reserve_ammo)
	magazine_ammo += transferred
	reserve_ammo -= transferred
	is_reloading = false
	reset_recoil_pattern()
	_emit_state()

func add_reserve_ammo(amount: int) -> void:
	if amount <= 0:
		return
	reserve_ammo += amount
	_emit_state()

func play_empty_sound() -> void:
	_play_sound("empty")

func emit_current_state() -> void:
	_emit_state()

func _perform_hitscan() -> void:
	var origin: Vector3 = _camera.global_position
	var direction: Vector3 = -_camera.global_transform.basis.z
	var query := PhysicsRayQueryParameters3D.create(origin, origin + direction * data.maximum_range)
	query.exclude = [_shooter.get_rid()]
	query.collision_mask = 0xFFFFFFFF
	var hit: Dictionary = _camera.get_world_3d().direct_space_state.intersect_ray(query)
	if hit.is_empty():
		return
	var collider: Object = hit.get("collider") as Object
	if collider == null or collider == _shooter:
		return
	if collider.has_method("apply_damage"):
		collider.call("apply_damage", data.damage)
	_spawn_impact(hit.get("position", Vector3.ZERO))
	_play_sound("impact")

func _build_placeholder_model() -> void:
	var metal := _make_material(Color(0.19, 0.20, 0.19))
	var wood := _make_material(Color(0.28, 0.20, 0.13))
	_add_box("Receiver", Vector3(0.11, 0.12, 0.28), Vector3(0.0, 0.0, 0.0), metal)
	_add_box("Stock", Vector3(0.09, 0.105, 0.22), Vector3(0.0, -0.01, 0.23), wood)
	_add_cylinder("Barrel", 0.018, 0.43, Vector3(0.0, 0.01, -0.34), metal)
	_add_box("Grip", Vector3(0.055, 0.13, 0.06), Vector3(0.0, -0.11, 0.03), wood)
	if data != null and data.automatic:
		_add_cylinder("DrumMagazine", 0.075, 0.065, Vector3(0.0, -0.13, -0.01), metal)
		_add_box("FrontSight", Vector3(0.055, 0.035, 0.045), Vector3(0.0, 0.035, -0.29), metal)
	else:
		_add_box("WoodForegrip", Vector3(0.075, 0.07, 0.22), Vector3(0.0, -0.025, -0.22), wood)
		_add_box("RearSight", Vector3(0.035, 0.04, 0.05), Vector3(0.0, 0.075, -0.07), metal)

func _add_box(label: String, size: Vector3, local_position: Vector3, material: Material) -> void:
	var instance := MeshInstance3D.new()
	instance.name = label
	var box := BoxMesh.new()
	box.size = size
	instance.mesh = box
	instance.material_override = material
	instance.position = local_position
	add_child(instance)

func _add_cylinder(label: String, radius: float, height: float, local_position: Vector3, material: Material) -> void:
	var instance := MeshInstance3D.new()
	instance.name = label
	var cylinder := CylinderMesh.new()
	cylinder.top_radius = radius
	cylinder.bottom_radius = radius
	cylinder.height = height
	instance.mesh = cylinder
	instance.material_override = material
	instance.position = local_position
	instance.rotation.x = PI * 0.5
	add_child(instance)

func _make_material(color: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.9
	return material

func _spawn_impact(position: Vector3) -> void:
	var marker := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = 0.045
	mesh.height = 0.09
	marker.mesh = mesh
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.85, 0.42, 0.18)
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	marker.material_override = material
	get_tree().current_scene.add_child(marker)
	marker.global_position = position
	var cleanup := Timer.new()
	cleanup.one_shot = true
	cleanup.wait_time = 1.5
	marker.add_child(cleanup)
	cleanup.timeout.connect(marker.queue_free)
	cleanup.start()

func _create_audio_players() -> void:
	for sound_name in ["fire", "reload", "empty", "impact"]:
		var player := AudioStreamPlayer3D.new()
		player.name = "%sAudio" % sound_name.capitalize()
		add_child(player)
		_audio_players[sound_name] = player

func _play_sound(sound_name: String) -> void:
	if data == null or not _audio_players.has(sound_name):
		return
	var stream: AudioStream
	match sound_name:
		"fire": stream = data.fire_sound
		"reload": stream = data.reload_sound
		"empty": stream = data.empty_sound
		"impact": stream = data.impact_sound
		_: return
	if stream != null:
		var player: AudioStreamPlayer3D = _audio_players[sound_name]
		player.stream = stream
		player.play()

func _emit_state() -> void:
	if data != null:
		state_changed.emit(data.weapon_name, loaded_ammo(), loaded_capacity(), reserve_ammo, is_reloading)
