extends CharacterBody3D
class_name EnemyController
## Reusable infantry detection, navigation, firing and ammunition state.

const SynthAudio = preload("res://scripts/core/synth_audio.gd")
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const STATIC_BATCHER = preload("res://scripts/environment/static_batcher.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
# Phase 6: downloaded Wehrmacht soldier model (CC-BY, see
# docs/ASSET_LICENSE_AUDIT.md) with an STG 44 from the CC-BY weapons
# pack, and recorded rifle audio; procedural/synthesized fallbacks stay.

signal animation_state_changed(state: StringName)
signal combat_state_changed(state: StringName)

enum AnimationState { IDLE, WALKING, RUNNING, HIT, DEATH, AIM, RELOAD }
enum CombatState { IDLE, INVESTIGATE, CHASE, ATTACK, RELOAD, DEAD }

@export_range(1.0, 60.0, 0.5) var detection_range: float = 22.0
@export_range(1.0, 60.0, 0.5) var attack_range: float = 14.0
@export_range(1.0, 80.0, 0.5) var lose_target_range: float = 30.0
@export_range(0.1, 8.0, 0.1) var move_speed: float = 2.2
@export_range(0.1, 10.0, 0.1) var running_speed: float = 3.5
@export_range(0.1, 3.0, 0.05) var stopping_distance: float = 0.8
@export_range(0.1, 2.0, 0.05) var rotation_speed: float = 5.0
@export_range(1, 100, 1) var magazine_capacity: int = 5
@export_range(0, 500, 1) var reserve_ammunition: int = 25
@export_range(0.1, 10.0, 0.1) var reload_duration: float = 2.4
@export_range(0.1, 5.0, 0.05) var fire_interval: float = 0.8
@export_range(1, 100, 1) var damage_per_shot: int = 12
@export_range(0.0, 0.25, 0.005) var accuracy_spread: float = 0.045
@export_range(0.05, 2.0, 0.05) var detection_update_interval: float = 0.25
@export_range(0.5, 20.0, 0.5) var investigation_duration: float = 5.0
@export var navigation_target_path: NodePath
@export_range(0.1, 2.0, 0.05) var hit_state_duration: float = 0.35

@onready var navigation_agent: NavigationAgent3D = $NavigationAgent3D
@onready var health: EnemyHealth = $Health
@onready var collision_shape: CollisionShape3D = $CollisionShape3D
@onready var animation_player: AnimationPlayer = $AnimationPlayer
@onready var visual_root: Node3D = $Visual

var is_dead: bool = false
## Phase 13 role: "rifleman" | "mp40" | "officer" | "assault" (set
## by the encounter manager before the node enters the tree).
var role: String = "rifleman"
## Uploaded-character visual: "wehrmacht" (CC-BY model) | "lowpoly"
## (LowpolySoldier FBX) | "panzergrenadier" (derived GLB, assault).
var visual_variant: String = "wehrmacht"
var _burst_left: int = 0
var _burst_pause: float = 0.0
var _reposition_timer: float = 0.0
var _reposition_target := Vector3.ZERO
var _repositioning: bool = false
var _reposition_time_left: float = 0.0
var reposition_count: int = 0
var combat_state: CombatState = CombatState.IDLE
var magazine_ammunition: int
var _player: Node3D
var _player_health: Node
var _last_known_position: Vector3
var _detection_timer: float = 0.0
var _fire_timer: float = 0.0
var _reload_timer: float = 0.0
var _investigation_timer: float = 0.0
var _hit_state_timer: float = 0.0
var _has_sight: bool = false
var _animation_state: AnimationState = AnimationState.IDLE
var _rng := RandomNumberGenerator.new()
var _rifle_group: Node3D
var _enemy_flash: MeshInstance3D
var _enemy_flash_light: OmniLight3D
var _fire_kick: float = 0.0
var _flash_time: float = 0.0
var _rifle_base_position := Vector3.ZERO
var _arms_group: Node3D
var _rifle_dropped: bool = false

func _ready() -> void:
	add_to_group("enemies")
	_apply_role_stats()
	magazine_capacity = maxi(1, magazine_capacity)
	magazine_ammunition = magazine_capacity
	navigation_agent.path_desired_distance = stopping_distance
	navigation_agent.target_desired_distance = stopping_distance
	navigation_agent.max_speed = running_speed
	navigation_agent.avoidance_enabled = false
	navigation_agent.velocity_computed.connect(_on_velocity_computed)
	health.died.connect(_on_died)
	_rng.randomize()
	# Phase 9: stagger AI ticks so all enemies do not raycast on the
	# same physics frame.
	_detection_timer = _rng.randf_range(0.0, detection_update_interval)
	animation_player.add_animation_library(&"", _build_placeholder_animations())
	_find_player()
	_setup_procedural_visual()
	_set_animation_state(AnimationState.IDLE)

## Role balance: harder than Phase 12 (bursts, better accuracy,
## flanking) but killable — Mosin (80) one-shots rifleman/MP40,
## officer (110) takes two.
func _apply_role_stats() -> void:
	match role:
		"assault":
			# Panzergrenadier assault: fast MP40 bursts, tougher
			# than the MP40 gunner, still one Mosin shot (95 > 80
			# means two hits at full health - deliberate elite).
			health.maximum_health = 95
			damage_per_shot = 8
			fire_interval = 0.13
			accuracy_spread = 0.050
			magazine_capacity = 32
			attack_range = 12.5
			running_speed = 4.3
			move_speed = 3.0
		"officer":
			health.maximum_health = 110
			damage_per_shot = 10
			fire_interval = 0.16
			accuracy_spread = 0.030
			magazine_capacity = 20
			attack_range = 16.0
			running_speed = 3.8
		"mp40":
			health.maximum_health = 70
			damage_per_shot = 7
			fire_interval = 0.11
			accuracy_spread = 0.058
			magazine_capacity = 32
			attack_range = 11.5
			running_speed = 4.1
			move_speed = 2.8
		_:
			health.maximum_health = 80
			damage_per_shot = 12
			fire_interval = 0.55
			accuracy_spread = 0.035
			magazine_capacity = 5
			attack_range = 15.0
	health.current_health = health.maximum_health
	detection_range = 24.0
	detection_update_interval = 0.35
	_reposition_timer = _rng.randf_range(2.5, 5.0) if _rng != null else 3.5

func _burst_size() -> int:
	return 5 if role == "assault" else 4 if role == "mp40" else 3 if role == "officer" else 2

func _physics_process(delta: float) -> void:
	if is_dead:
		return
	if _hit_state_timer > 0.0:
		_hit_state_timer = maxf(0.0, _hit_state_timer - delta)
	if is_instance_valid(_player) and is_instance_valid(_player_health) and _player_health.get("is_dead"):
		_set_combat_state(CombatState.IDLE)
		_stop_movement()
		return
	_detection_timer -= delta
	if _detection_timer <= 0.0:
		_detection_timer = detection_update_interval
		_update_detection()
	match combat_state:
		CombatState.IDLE:
			_stop_movement()
		CombatState.INVESTIGATE:
			_investigation_timer -= delta
			_move_to(_last_known_position, delta)
			if _has_sight and _distance_to_player() <= lose_target_range:
				_set_combat_state(CombatState.ATTACK if _distance_to_player() <= attack_range else CombatState.CHASE)
			elif _investigation_timer <= 0.0 or global_position.distance_to(_last_known_position) <= stopping_distance:
				_set_combat_state(CombatState.IDLE)
		CombatState.CHASE:
			if not is_instance_valid(_player):
				_set_combat_state(CombatState.INVESTIGATE)
				return
			_last_known_position = _player.global_position
			if _distance_to_player() <= attack_range and _has_sight:
				_set_combat_state(CombatState.ATTACK)
			elif _distance_to_player() > lose_target_range or not _has_sight:
				_set_combat_state(CombatState.INVESTIGATE)
			else:
				_move_to(_player.global_position, delta)
		CombatState.ATTACK:
			if not is_instance_valid(_player) or _distance_to_player() > lose_target_range:
				_repositioning = false
				_stop_movement()
				_set_combat_state(CombatState.INVESTIGATE)
			elif _distance_to_player() > attack_range or not _has_sight:
				_repositioning = false
				_set_combat_state(CombatState.CHASE)
			elif _repositioning:
				# Phase 13 cover/flank move: run to the chosen point,
				# then resume firing from the new angle.
				_reposition_time_left -= delta
				_move_to(_reposition_target, delta)
				if global_position.distance_to(_reposition_target) < 1.0 or _reposition_time_left <= 0.0:
					_repositioning = false
					_stop_movement()
					_burst_left = _burst_size()
			else:
				_stop_movement()
				_face_player(delta)
				_reposition_timer -= delta
				if _reposition_timer <= 0.0:
					_reposition_timer = _rng.randf_range(3.5, 6.0)
					_start_reposition()
				_fire_timer -= delta
				_burst_pause = maxf(0.0, _burst_pause - delta)
				if magazine_ammunition <= 0:
					if reserve_ammunition > 0:
						_begin_reload()
				elif _fire_timer <= 0.0 and _burst_pause <= 0.0:
					if _burst_left <= 0:
						_burst_left = _burst_size()
					_fire_at_player()
					_burst_left -= 1
					if _burst_left <= 0:
						_burst_pause = _rng.randf_range(0.7, 1.3)
		CombatState.RELOAD:
			_stop_movement()
			_reload_timer -= delta
			if _reload_timer <= 0.0:
				var transfer := mini(magazine_capacity - magazine_ammunition, reserve_ammunition)
				magazine_ammunition += transfer
				reserve_ammunition -= transfer
			if _reload_timer <= 0.0:
				if _target_valid() and _has_sight:
					_set_combat_state(CombatState.ATTACK if _distance_to_player() <= attack_range else CombatState.CHASE)
				else:
					_set_combat_state(CombatState.INVESTIGATE if _target_valid() else CombatState.IDLE)
	_update_movement_animation()

func _find_player() -> void:
	_player = GameManager.current_player as Node3D
	if is_instance_valid(_player):
		_player_health = _player.get_node_or_null("Health")
	if not is_instance_valid(_player) and not navigation_target_path.is_empty():
		_player = get_node_or_null(navigation_target_path) as Node3D
		if is_instance_valid(_player):
			_player_health = _player.get_node_or_null("Health")

func _update_detection() -> void:
	if not is_instance_valid(_player):
		_find_player()
	if not is_instance_valid(_player):
		return
	var distance := _distance_to_player()
	_has_sight = distance <= lose_target_range and _has_line_of_sight()
	if distance <= detection_range and _has_sight:
		_last_known_position = _player.global_position
		if combat_state == CombatState.RELOAD:
			return
		_set_combat_state(CombatState.ATTACK if distance <= attack_range else CombatState.CHASE)
	elif combat_state == CombatState.IDLE and distance <= detection_range:
		_last_known_position = _player.global_position
		_investigation_timer = investigation_duration
		_set_combat_state(CombatState.INVESTIGATE)

func _target_valid() -> bool:
	return is_instance_valid(_player) and is_instance_valid(_player_health) and not bool(_player_health.get("is_dead"))

func _distance_to_player() -> float:
	return global_position.distance_to(_player.global_position) if is_instance_valid(_player) else INF

func _player_target_height() -> float:
	if is_instance_valid(_player) and _player.has_method("get_target_height"):
		return float(_player.call("get_target_height"))
	return 1.1

func _has_line_of_sight() -> bool:
	if not _target_valid():
		return false
	var origin := global_position + Vector3.UP * 1.35
	var target := _player.global_position + Vector3.UP * _player_target_height()
	var query := PhysicsRayQueryParameters3D.create(origin, target)
	query.exclude = [get_rid()]
	query.collision_mask = 0xFFFFFFFF
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	return not hit.is_empty() and hit.get("collider") == _player

func _move_to(destination: Vector3, delta: float) -> void:
	var map := navigation_agent.get_navigation_map()
	if not map.is_valid() or NavigationServer3D.map_get_iteration_id(map) == 0:
		_stop_movement()
		return
	if navigation_agent.target_position.distance_squared_to(destination) > 0.25:
		navigation_agent.target_position = destination
	if navigation_agent.is_navigation_finished():
		_stop_movement()
		return
	var direction := navigation_agent.get_next_path_position() - global_position
	direction.y = 0.0
	if direction.length_squared() < 0.0001:
		_stop_movement()
		return
	direction = direction.normalized()
	velocity = direction * (running_speed if combat_state == CombatState.CHASE else move_speed)
	navigation_agent.avoidance_enabled = true
	_face_direction(direction, delta)
	navigation_agent.set_velocity(velocity)

func _face_player(delta: float) -> void:
	if not is_instance_valid(_player):
		return
	var direction := _player.global_position - global_position
	direction.y = 0.0
	if direction.length_squared() > 0.001:
		_face_direction(direction.normalized(), delta)

func _face_direction(direction: Vector3, delta: float) -> void:
	rotation.y = lerp_angle(rotation.y, atan2(-direction.x, -direction.z), rotation_speed * delta)

func _fire_at_player() -> void:
	if not _target_valid() or not _has_line_of_sight():
		return
	magazine_ammunition -= 1
	_fire_timer = fire_interval
	_play_spatial_combat_audio(_recorded_stream("res://assets/library/audio/weapons/german/german_rifle_fire.wav", SynthAudio.german_fire()), -2.0, 8.0, 60.0)
	_on_fired_visuals()
	var origin := global_position + Vector3.UP * 1.35
	var direction := (_player.global_position + Vector3.UP * _player_target_height() - origin).normalized()
	direction += Vector3(_rng.randf_range(-accuracy_spread, accuracy_spread), _rng.randf_range(-accuracy_spread, accuracy_spread), _rng.randf_range(-accuracy_spread, accuracy_spread))
	var query := PhysicsRayQueryParameters3D.create(origin, origin + direction.normalized() * attack_range)
	query.exclude = [get_rid()]
	query.collision_mask = 0xFFFFFFFF
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	# Phase 8: enemy fire is visible too — tracer from the real muzzle,
	# spark/dust impact where the round lands, smoke at the muzzle.
	var scene_root := get_tree().current_scene
	var muzzle := _enemy_flash.global_position if _enemy_flash != null else origin
	var end := origin + direction.normalized() * attack_range
	if not hit.is_empty():
		end = hit.get("position", end)
		CombatEffects.spawn_impact(scene_root, end,
			hit.get("normal", -direction.normalized()), hit.get("collider") == _player,
			hit.get("collider"))
	CombatEffects.spawn_tracer(scene_root, muzzle, end)
	CombatEffects.spawn_muzzle_smoke(scene_root, muzzle, direction.normalized())
	if not hit.is_empty() and hit.get("collider") == _player and _target_valid():
		_player_health.call("apply_damage", damage_per_shot)
	elif not hit.is_empty():
		# Phase 11: rounds that strike the teammate wound him too.
		var struck: Object = hit.get("collider")
		if struck != null and struck.is_in_group("teammate") and struck.has_method("apply_damage"):
			struck.call("apply_damage", damage_per_shot)
	if magazine_ammunition == 0 and reserve_ammunition > 0:
		_begin_reload()

## Pick a flank/cover point: candidates around the enemy scored by
## (a) line-of-sight from the player blocked = real cover, (b) lateral
## angle vs the player = flank, (c) sane fighting distance.
func _start_reposition() -> void:
	if not _target_valid():
		return
	var best := Vector3.ZERO
	var best_score := -INF
	var to_player := (_player.global_position - global_position)
	to_player.y = 0.0
	var forward := to_player.normalized() if to_player.length() > 0.1 else -global_transform.basis.z
	var side := Vector3(-forward.z, 0.0, forward.x) * (1.0 if _rng.randf() < 0.5 else -1.0)
	for i in 7:
		var lateral := _rng.randf_range(3.0, 6.5)
		var advance := _rng.randf_range(-2.0, 2.5)
		var candidate := global_position + side * lateral + forward * advance
		candidate.y = global_position.y
		var dist_player := candidate.distance_to(_player.global_position)
		if dist_player < 5.0 or dist_player > attack_range + 4.0:
			continue
		var score := lateral * 0.6 - absf(dist_player - 11.0) * 0.25 + _rng.randf_range(0.0, 0.8)
		# Cover test: ray from the player's eye to the candidate —
		# blocked by world geometry means the point is behind cover.
		var eye := _player.global_position + Vector3.UP * 1.5
		var chest := candidate + Vector3.UP * 1.0
		var query := PhysicsRayQueryParameters3D.create(eye, chest)
		query.exclude = [get_rid()]
		if _player is CollisionObject3D:
			query.exclude.append((_player as CollisionObject3D).get_rid())
		query.collision_mask = 0xFFFFFFFF
		var hit := get_world_3d().direct_space_state.intersect_ray(query)
		if not hit.is_empty():
			score += 2.2  # behind cover
		if score > best_score:
			best_score = score
			best = candidate
	if best != Vector3.ZERO:
		_reposition_target = best
		_repositioning = true
		_reposition_time_left = 3.0
		reposition_count += 1

func _begin_reload() -> void:
	_reload_timer = reload_duration
	_play_spatial_combat_audio(_recorded_stream("res://assets/library/audio/weapons/soviet/mosin_reload_short.tres", SynthAudio.german_reload()), -4.0, 5.0, 40.0)
	_set_combat_state(CombatState.RELOAD)

static var _recorded_cache: Dictionary = {}

func _recorded_stream(path: String, fallback: AudioStream) -> AudioStream:
	if not _recorded_cache.has(path):
		_recorded_cache[path] = load(path) if ResourceLoader.exists(path) else null
	var stream: AudioStream = _recorded_cache[path]
	return stream if stream != null else fallback

func _play_spatial_combat_audio(stream: AudioStream, volume_db: float, unit_size: float, max_distance: float) -> void:
	if stream == null:
		return
	var audio := AudioStreamPlayer3D.new()
	audio.name = "EnemyCombatAudio"
	audio.stream = stream
	audio.bus = &"Master"
	audio.volume_db = volume_db
	audio.unit_size = unit_size
	audio.max_distance = max_distance
	audio.process_mode = Node.PROCESS_MODE_ALWAYS
	var audio_root := get_tree().current_scene
	if audio_root == null:
		audio_root = get_tree().root
	audio_root.add_child(audio)
	audio.global_position = global_position + Vector3.UP * 1.35
	audio.finished.connect(audio.queue_free)
	var expiry := Timer.new()
	expiry.one_shot = true
	expiry.wait_time = maxf(0.1, stream.get_length() + 0.25)
	expiry.timeout.connect(audio.queue_free)
	audio.add_child(expiry)
	expiry.start()
	audio.play()

func _set_combat_state(value: CombatState) -> void:
	if combat_state == value:
		return
	combat_state = value
	var names: Array[StringName] = [&"idle", &"investigate", &"chase", &"attack", &"reload", &"dead"]
	combat_state_changed.emit(names[value])

func apply_damage(amount: int) -> void:
	if is_dead:
		return
	health.apply_damage(amount)
	if amount > 0:
		# Phase 8: visible hit reaction — dust/mist puff at the chest
		# plus the flinch animation (death has its own fall).
		CombatEffects.spawn_hit_puff(get_tree().current_scene,
			global_position + Vector3.UP * 1.28 - global_transform.basis.z * 0.18)
	if not is_dead and amount > 0:
		_hit_state_timer = hit_state_duration
		_set_animation_state(AnimationState.HIT)
		# Being shot at: break position toward cover/flank.
		if combat_state == CombatState.ATTACK and not _repositioning and _rng.randf() < 0.55:
			_start_reposition()

func _on_velocity_computed(safe_velocity: Vector3) -> void:
	if is_dead:
		return
	velocity = safe_velocity
	move_and_slide()
	_update_movement_animation()

func _stop_movement() -> void:
	# Phase 9: stationary enemies used to run move_and_slide() and
	# navigation avoidance every physics frame. Skip both once stopped.
	if velocity == Vector3.ZERO and navigation_agent.avoidance_enabled == false:
		return
	velocity = Vector3.ZERO
	navigation_agent.avoidance_enabled = false
	move_and_slide()

func _on_died() -> void:
	if is_dead:
		return
	is_dead = true
	_set_combat_state(CombatState.DEAD)
	velocity = Vector3.ZERO
	navigation_agent.set_velocity(Vector3.ZERO)
	navigation_agent.avoidance_enabled = false
	navigation_agent.target_position = global_position
	collision_shape.set_deferred("disabled", true)
	collision_layer = 0
	collision_mask = 0
	_set_animation_state(AnimationState.DEATH)
	# Phase 8: rifle falls beside the body, dust puff as the body lands.
	# The corpse itself stays in the scene (see MissionEncounterManager).
	_drop_rifle.call_deferred()
	var dust_timer := Timer.new()
	dust_timer.one_shot = true
	dust_timer.wait_time = 0.55
	dust_timer.timeout.connect(_spawn_death_dust)
	add_child(dust_timer)
	dust_timer.start()

func _spawn_death_dust() -> void:
	CombatEffects.spawn_dust_puff(get_tree().current_scene,
		global_position + Vector3(0.0, 0.16, 0.0) - global_transform.basis.z * 0.25, 1.6)

func _drop_rifle() -> void:
	if _rifle_dropped or _rifle_group == null:
		return
	_rifle_dropped = true
	# Holding arms stay with the falling body; only the rifle drops.
	if _arms_group != null and _arms_group.get_parent() == _rifle_group:
		_arms_group.reparent(visual_root, true)
	var host := get_parent()
	if host == null:
		host = get_tree().current_scene
	if host == null:
		return
	_rifle_group.name = "DroppedRifle"
	_rifle_group.set_meta("corpse_part", true)
	_rifle_group.reparent(host, true)
	var side := global_transform.basis.x * 0.42
	var target := global_position + side + Vector3(0.0, 0.07, 0.0) - global_transform.basis.z * 0.15
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(_rifle_group, "global_position", target, 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tween.tween_property(_rifle_group, "rotation", Vector3(0.0, rotation.y + 0.35, 1.35), 0.5)

func _update_movement_animation() -> void:
	if is_dead or _hit_state_timer > 0.0:
		return
	if combat_state == CombatState.RELOAD:
		_set_animation_state(AnimationState.RELOAD)
		return
	if combat_state == CombatState.ATTACK:
		_set_animation_state(AnimationState.AIM)
		return
	var speed := Vector2(velocity.x, velocity.z).length()
	if speed < 0.1:
		_set_animation_state(AnimationState.IDLE)
	elif speed > (move_speed + running_speed) * 0.5:
		_set_animation_state(AnimationState.RUNNING)
	else:
		_set_animation_state(AnimationState.WALKING)

func _set_animation_state(state: AnimationState) -> void:
	if _animation_state == state and animation_player.is_playing():
		return
	_animation_state = state
	var names: Array[StringName] = [&"idle", &"walking", &"running", &"hit", &"death", &"aim", &"reload"]
	animation_player.play(names[state])
	animation_state_changed.emit(names[state])

func _build_placeholder_animations() -> AnimationLibrary:
	var library := AnimationLibrary.new()
	_add_visual_animation(library, &"idle", 1.6, 0.015, 0.0, true)
	_add_visual_animation(library, &"walking", 0.55, 0.04, 0.0, true)
	_add_visual_animation(library, &"running", 0.35, 0.07, 0.0, true)
	_add_visual_animation(library, &"hit", 0.22, 0.0, -0.12, false)
	_add_visual_animation(library, &"death", 0.85, 0.0, 1.48, false)
	_add_visual_animation(library, &"aim", 1.1, 0.008, 0.0, true)
	_add_visual_animation(library, &"reload", 2.4, 0.0, 0.22, false)
	return library

func _add_visual_animation(library: AnimationLibrary, animation_name: StringName, duration: float, bob_height: float, tilt: float, looping: bool) -> void:
	var animation := Animation.new()
	animation.length = duration
	animation.loop_mode = Animation.LOOP_LINEAR if looping else Animation.LOOP_NONE
	var position_track := animation.add_track(Animation.TYPE_VALUE)
	animation.track_set_path(position_track, NodePath("Visual:position"))
	var base_position := visual_root.position
	var rotation_track := animation.add_track(Animation.TYPE_VALUE)
	animation.track_set_path(rotation_track, NodePath("Visual:rotation"))
	var base_rotation := visual_root.rotation
	if animation_name == &"death":
		# Phase 8: fall backward around the feet and REST on the ground.
		# Before, Visual rotated 1.35 rad around its y=0.85 origin, so
		# the body sank/clipped through the floor. Now the origin drops
		# to 0.17 m as the body goes horizontal: torso thickness ~0.25 m
		# rests on the ground, head/feet level, nothing sunk.
		animation.track_insert_key(position_track, 0.0, base_position)
		animation.track_insert_key(position_track, duration * 0.7,
			Vector3(base_position.x, 0.20, base_position.z + 0.05))
		animation.track_insert_key(position_track, duration,
			Vector3(base_position.x, 0.17, base_position.z + 0.05))
		animation.track_insert_key(rotation_track, 0.0, base_rotation)
		animation.track_insert_key(rotation_track, duration * 0.45,
			base_rotation + Vector3(-0.55, 0.0, 0.05))
		animation.track_insert_key(rotation_track, duration * 0.75,
			base_rotation + Vector3(-1.50, 0.0, 0.12))
		animation.track_insert_key(rotation_track, duration,
			base_rotation + Vector3(-1.48, 0.0, 0.12))
	elif animation_name == &"hit":
		# Flinch: knocked back a step, then recover.
		animation.track_insert_key(position_track, 0.0, base_position)
		animation.track_insert_key(position_track, duration * 0.4,
			base_position + Vector3(0.0, 0.01, 0.05))
		animation.track_insert_key(position_track, duration, base_position)
		animation.track_insert_key(rotation_track, 0.0, base_rotation)
		animation.track_insert_key(rotation_track, duration * 0.4,
			base_rotation + Vector3(tilt, 0.0, 0.06))
		animation.track_insert_key(rotation_track, duration, base_rotation)
	else:
		animation.track_insert_key(position_track, 0.0, base_position)
		if looping and bob_height > 0.0:
			animation.track_insert_key(position_track, duration * 0.5, base_position + Vector3(0.0, bob_height, 0.0))
			animation.track_insert_key(position_track, duration, base_position)
		animation.track_insert_key(rotation_track, 0.0, base_rotation)
		if not looping and tilt != 0.0:
			var final_rotation := base_rotation + Vector3(0.0, 0.0, tilt)
			animation.track_insert_key(rotation_track, duration * 0.45, final_rotation)
			animation.track_insert_key(rotation_track, duration, final_rotation)
	library.add_animation(animation_name, animation)

func _process(delta: float) -> void:
	# Rifle pose: raised and level while attacking, dipped while reloading,
	# kicked back briefly on each shot. Muzzle flash decays fast.
	if _rifle_group != null and not _rifle_dropped:
		# Positive rotation.x raises the muzzle (-Z) in Godot, so a
		# dipped idle/reload pose is negative and recoil kick is positive.
		var target_pitch := 0.0
		if combat_state == CombatState.RELOAD:
			target_pitch = -0.38
		elif combat_state != CombatState.ATTACK:
			target_pitch = -0.20
		_fire_kick = move_toward(_fire_kick, 0.0, delta * 0.6)
		_rifle_group.rotation.x = lerpf(_rifle_group.rotation.x, target_pitch + _fire_kick, clampf(delta * 9.0, 0.0, 1.0))
		_rifle_group.position.z = _rifle_base_position.z + _fire_kick * 0.35
	if _flash_time > 0.0:
		_flash_time -= delta
		if _flash_time <= 0.0:
			if _enemy_flash != null:
				_enemy_flash.visible = false
			if _enemy_flash_light != null:
				_enemy_flash_light.light_energy = 0.0
		_enemy_flash_light.visible = false

func _on_fired_visuals() -> void:
	_fire_kick = 0.10
	_flash_time = 0.05
	if _enemy_flash != null:
		_enemy_flash.visible = true
		_enemy_flash.rotation.z = randf() * TAU
	if _enemy_flash_light != null:
		_enemy_flash_light.visible = true
		_enemy_flash_light.light_energy = 1.8

func _setup_procedural_visual() -> void:
	if visual_root == null:
		return
	if _setup_downloaded_visual():
		return
	# Fallback: original procedural soldier (Phase 3).
	for child in visual_root.get_children():
		if child is VisualInstance3D:
			(child as VisualInstance3D).visible = false
	var uniform := _enemy_material(Color(0.30, 0.34, 0.26))
	var trousers := _enemy_material(Color(0.25, 0.28, 0.22))
	var skin := _enemy_material(Color(0.72, 0.55, 0.42))
	var helmet_mat := _enemy_material(Color(0.22, 0.25, 0.20))
	var leather := _enemy_material(Color(0.20, 0.14, 0.09))
	var wood := _enemy_material(Color(0.30, 0.20, 0.12))
	var metal := _enemy_material(Color(0.15, 0.16, 0.17))
	# Visual root sits at y=0.85; coordinates below are relative to it.
	_enemy_box("LeftLeg", Vector3(0.17, 0.78, 0.20), Vector3(-0.13, -0.46, 0.0), trousers)
	_enemy_box("RightLeg", Vector3(0.17, 0.78, 0.20), Vector3(0.13, -0.46, 0.0), trousers)
	_enemy_box("LeftBoot", Vector3(0.16, 0.10, 0.30), Vector3(-0.13, -0.82, -0.04), leather)
	_enemy_box("RightBoot", Vector3(0.16, 0.10, 0.30), Vector3(0.13, -0.82, -0.04), leather)
	_enemy_box("Torso", Vector3(0.46, 0.62, 0.26), Vector3(0.0, 0.22, 0.0), uniform)
	_enemy_box("Belt", Vector3(0.47, 0.09, 0.27), Vector3(0.0, -0.06, 0.0), leather)
	_enemy_box("AmmoPouchL", Vector3(0.13, 0.14, 0.06), Vector3(-0.14, -0.05, -0.16), leather)
	_enemy_box("AmmoPouchR", Vector3(0.13, 0.14, 0.06), Vector3(0.14, -0.05, -0.16), leather)
	_enemy_box("Backpack", Vector3(0.36, 0.44, 0.16), Vector3(0.0, 0.26, 0.21), trousers)
	_enemy_box("LeftArm", Vector3(0.13, 0.52, 0.15), Vector3(-0.31, 0.20, -0.10), uniform, Vector3(-0.7, 0.0, 0.25))
	_enemy_box("RightArm", Vector3(0.13, 0.52, 0.15), Vector3(0.31, 0.20, -0.06), uniform, Vector3(-0.45, 0.0, -0.2))
	_enemy_sphere("Head", 0.145, Vector3(0.0, 0.68, 0.0), skin)
	var helmet := _enemy_sphere("Helmet", 0.175, Vector3(0.0, 0.74, 0.01), helmet_mat)
	helmet.scale = Vector3(1.05, 0.72, 1.12)
	_enemy_cylinder("HelmetBrim", 0.20, 0.025, Vector3(0.0, 0.70, 0.01), helmet_mat, Vector3.ZERO)
	# Rifle group pivots at the shoulder for aim/reload/fire poses.
	_rifle_group = Node3D.new()
	_rifle_group.name = "RifleGroup"
	_rifle_group.position = Vector3(0.16, 0.42, -0.18)
	_rifle_base_position = _rifle_group.position
	visual_root.add_child(_rifle_group)
	_enemy_box("RifleStock", Vector3(0.055, 0.09, 0.55), Vector3(0.0, -0.02, -0.18), wood, Vector3.ZERO, _rifle_group)
	_enemy_cylinder("RifleBarrel", 0.016, 0.55, Vector3(0.0, 0.035, -0.55), metal, Vector3(PI * 0.5, 0.0, 0.0), _rifle_group)
	_enemy_box("RifleMagazine", Vector3(0.04, 0.09, 0.09), Vector3(0.0, -0.08, -0.28), metal, Vector3.ZERO, _rifle_group)
	_enemy_flash = MeshInstance3D.new()
	_enemy_flash.name = "EnemyMuzzleFlash"
	var flash_mesh := SphereMesh.new()
	flash_mesh.radius = 0.07
	flash_mesh.height = 0.14
	flash_mesh.radial_segments = 8
	flash_mesh.rings = 4
	_enemy_flash.mesh = flash_mesh
	var flash_mat := StandardMaterial3D.new()
	flash_mat.albedo_color = Color(1.0, 0.72, 0.25)
	flash_mat.emission_enabled = true
	flash_mat.emission = Color(1.0, 0.55, 0.12)
	flash_mat.emission_energy_multiplier = 3.0
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_enemy_flash.material_override = flash_mat
	_enemy_flash.scale = Vector3(1.0, 1.0, 2.4)
	_enemy_flash.position = Vector3(0.0, 0.035, -0.86)
	_enemy_flash.visible = false
	_rifle_group.add_child(_enemy_flash)
	_enemy_flash_light = OmniLight3D.new()
	_enemy_flash_light.shadow_enabled = false
	_enemy_flash_light.name = "EnemyMuzzleLight"
	_enemy_flash_light.light_color = Color(1.0, 0.62, 0.22)
	_enemy_flash_light.light_energy = 0.0
	_enemy_flash_light.visible = false
	_enemy_flash_light.omni_range = 7.0
	_enemy_flash_light.position = _enemy_flash.position
	_rifle_group.add_child(_enemy_flash_light)

func _setup_downloaded_visual() -> bool:
	var soldier: Node3D = null
	match visual_variant:
		"lowpoly":
			soldier = GLTFAssetLoader.instantiate_lowpoly_soldier()
		"panzergrenadier":
			soldier = GLTFAssetLoader.instantiate_panzergrenadier()
		_:
			soldier = GLTFAssetLoader.instantiate_german_soldier()
	if soldier == null and visual_variant != "wehrmacht":
		# Uploaded variant missing/unimported: keep the Wehrmacht
		# model rather than dropping to the procedural soldier.
		soldier = GLTFAssetLoader.instantiate_german_soldier()
		if soldier != null:
			visual_variant = "wehrmacht"
	if soldier == null:
		return false
	for child in visual_root.get_children():
		if child is VisualInstance3D:
			(child as VisualInstance3D).visible = false
	visual_root.add_child(soldier)
	# Clip bounds are in each model's local units (measured from the
	# thumbnails/AABBs): Wehrmacht metres centred on origin,
	# LowpolySoldier metres feet-at-origin T-pose, panzergrenadier
	# centimetre-scale A-pose.
	match visual_variant:
		"lowpoly":
			_clip_model_arms(soldier, 0.235, 1.05, 1.65)
		"panzergrenadier":
			_clip_model_arms(soldier, 12.5, 38.0, 82.0)
		_:
			_clip_model_arms(soldier, 0.255, -0.25, 0.62)
	# STG 44 from the weapons pack, held at shoulder height. The pack
	# part runs along +X with the muzzle at +X; rotation.y=+PI/2 turns
	# the muzzle to -Z (Phase 7 fix: it previously pointed backwards
	# into the body, so the enemy looked unarmed).
	# Phase 8: pivot at the pistol grip (enemy-local (0.20, 1.40, -0.02),
	# stock butt against the right shoulder) so aim/reload/kick rotate
	# the rifle around the hands instead of swinging it off them. STG
	# child offsets keep the mesh exactly where the probe measured it:
	# barrel y~1.68, receiver y~1.50, grip y~1.40, handguard bottom
	# y~1.63 (enemy-local).
	_rifle_group = Node3D.new()
	_rifle_group.name = "RifleGroup"
	_rifle_group.position = Vector3(0.20, 0.47, -0.02)
	_rifle_base_position = _rifle_group.position
	visual_root.add_child(_rifle_group)
	var stg: Node3D = null
	if role == "mp40" or role == "assault":
		_build_mp40()
	else:
		stg = GLTFAssetLoader.instantiate_weapons_pack_part("STG 44_28")
	if stg != null:
		stg.name = "DownloadedSTG44"
		stg.rotation.y = PI * 0.5
		stg.scale = Vector3.ONE * 1.18
		stg.position = Vector3(0.0, -0.21, -0.40)
		_rifle_group.add_child(stg)
		var mag := GLTFAssetLoader.instantiate_weapons_pack_part("STG 44 Maganize_32")
		if mag != null:
			mag.name = "DownloadedSTG44Magazine"
			mag.rotation.y = PI * 0.5
			mag.scale = Vector3.ONE * 1.18
			mag.position = Vector3(0.0, -0.34, -0.52)
			_rifle_group.add_child(mag)
	_add_holding_arms()
	_add_role_gear()
	_enemy_flash = MeshInstance3D.new()
	_enemy_flash.name = "EnemyMuzzleFlash"
	var flash_mesh := SphereMesh.new()
	flash_mesh.radius = 0.055
	flash_mesh.height = 0.11
	flash_mesh.radial_segments = 8
	flash_mesh.rings = 4
	_enemy_flash.mesh = flash_mesh
	var flash_mat := StandardMaterial3D.new()
	flash_mat.albedo_color = Color(1.0, 0.72, 0.25)
	flash_mat.emission_enabled = true
	flash_mat.emission = Color(1.0, 0.55, 0.12)
	flash_mat.emission_energy_multiplier = 3.0
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_enemy_flash.material_override = flash_mat
	_enemy_flash.scale = Vector3(1.0, 1.0, 2.4)
	# On the barrel tip (was 0.48 m below it).
	_enemy_flash.position = Vector3(0.0, 0.16, -0.62) if role == "mp40" or role == "assault" else Vector3(0.0, 0.30, -0.88)
	_enemy_flash.visible = false
	_rifle_group.add_child(_enemy_flash)
	_enemy_flash_light = OmniLight3D.new()
	_enemy_flash_light.shadow_enabled = false
	_enemy_flash_light.name = "EnemyMuzzleLight"
	_enemy_flash_light.light_color = Color(1.0, 0.62, 0.22)
	_enemy_flash_light.light_energy = 0.0
	_enemy_flash_light.visible = false
	_enemy_flash_light.omni_range = 7.0
	_enemy_flash_light.position = _enemy_flash.position
	_rifle_group.add_child(_enemy_flash_light)
	return true


## Phase 7.1: remove the model's own arms/hands (static, at its sides)
## so the only hands are the holding arms on the rifle — owner saw
## "extra hands". The soldier meshes are not arm-separable, so a
## clip shader discards arm-region vertices (|x| beyond the torso,
## below the shoulders) while preserving each surface's texture.
func _clip_model_arms(root: Node, clip_x: float = 0.255,
		clip_y_low: float = -0.25, clip_y_high: float = 0.62) -> void:
	if root is MeshInstance3D:
		var mi := root as MeshInstance3D
		for surface in mi.mesh.get_surface_count():
			var original := mi.get_active_material(surface)
			var shader := Shader.new()
			shader.code = """
shader_type spatial;
render_mode diffuse_lambert, specular_schlick_ggx;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform vec4 albedo_tint : source_color = vec4(1.0);
uniform float clip_x = 0.255;
uniform float clip_y_low = -0.25;
uniform float clip_y_high = 0.62;
varying vec3 local_pos;
void vertex() { local_pos = VERTEX; }
void fragment() {
	if (abs(local_pos.x) > clip_x && local_pos.y < clip_y_high && local_pos.y > clip_y_low) {
		discard;
	}
	ALBEDO = texture(albedo_tex, UV).rgb * albedo_tint.rgb;
	ROUGHNESS = 0.95;
}
"""
			var mat := ShaderMaterial.new()
			mat.shader = shader
			mat.set_shader_parameter("clip_x", clip_x)
			mat.set_shader_parameter("clip_y_low", clip_y_low)
			mat.set_shader_parameter("clip_y_high", clip_y_high)
			if original is StandardMaterial3D:
				var std := original as StandardMaterial3D
				if std.albedo_texture != null:
					mat.set_shader_parameter("albedo_tex", std.albedo_texture)
				# Phase 13 role uniform tint (officer darker field-grey,
				# MP40 gunner greener, rifleman standard).
				var tint := Color(1.0, 1.0, 1.0)
				if role == "officer":
					tint = Color(0.62, 0.66, 0.72)
				elif role == "mp40":
					tint = Color(0.82, 0.95, 0.78)
				elif role == "assault":
					tint = Color(0.95, 1.0, 0.88)
				if visual_variant == "lowpoly":
					# Near-black source uniform: lift it so the
					# variant reads against dark interiors.
					tint = Color(1.45, 1.45, 1.55)
				mat.set_shader_parameter("albedo_tint", std.albedo_color * tint)
			mi.set_surface_override_material(surface, mat)
	for child in root.get_children():
		_clip_model_arms(child, clip_x, clip_y_low, clip_y_high)

## Phase 13 MP40 (original procedural build — the CC-BY weapons pack
## has no MP40): short receiver, long stick magazine, folding stock.
func _build_mp40() -> void:
	var metal := _enemy_material(Color(0.14, 0.15, 0.16))
	var bakelite := _enemy_material(Color(0.30, 0.18, 0.10))
	var gun := Node3D.new()
	gun.name = "ProceduralMP40"
	_rifle_group.add_child(gun)
	_enemy_box("MP40Receiver", Vector3(0.045, 0.07, 0.42), Vector3(0.0, 0.14, -0.30), metal, Vector3.ZERO, gun)
	_enemy_cylinder("MP40Barrel", 0.013, 0.20, Vector3(0.0, 0.16, -0.58), metal, Vector3.ZERO, gun)
	_enemy_box("MP40StickMagazine", Vector3(0.035, 0.24, 0.05), Vector3(0.0, -0.02, -0.38), metal, Vector3.ZERO, gun)
	_enemy_box("MP40Grip", Vector3(0.04, 0.10, 0.05), Vector3(0.0, 0.02, -0.10), bakelite, Vector3.ZERO, gun)
	_enemy_box("MP40Stock", Vector3(0.03, 0.04, 0.26), Vector3(0.0, 0.10, 0.02), metal, Vector3.ZERO, gun)
	_enemy_box("MP40Sight", Vector3(0.01, 0.045, 0.01), Vector3(0.0, 0.20, -0.52), metal, Vector3.ZERO, gun)

## Phase 13 role gear overlays on the CC-BY Wehrmacht model.
func _add_role_gear() -> void:
	var leather := _enemy_material(Color(0.20, 0.14, 0.09))
	var canvas := _enemy_material(Color(0.38, 0.36, 0.26))
	var metal := _enemy_material(Color(0.16, 0.17, 0.18))
	if role == "officer":
		# Binoculars on chest, map case at hip, shoulder boards.
		_enemy_box("OfficerBinoculars", Vector3(0.13, 0.09, 0.06), Vector3(0.0, 0.42, -0.20), metal)
		_enemy_box("OfficerMapCase", Vector3(0.20, 0.24, 0.06), Vector3(0.28, 0.02, -0.05), leather)
		_enemy_box("OfficerBoardL", Vector3(0.13, 0.02, 0.06), Vector3(-0.24, 0.60, 0.0), canvas)
		_enemy_box("OfficerBoardR", Vector3(0.13, 0.02, 0.06), Vector3(0.24, 0.60, 0.0), canvas)
	elif role == "mp40" or role == "assault":
		# Magazine pouches across the belt.
		for i in 3:
			_enemy_box("MP40Pouch%d" % i, Vector3(0.09, 0.16, 0.05), Vector3(-0.13 + float(i) * 0.13, 0.06, -0.19), canvas)
		if role == "assault":
			# Assault pack + bedroll so the panzergrenadier reads
			# as the elite variant at distance.
			_enemy_box("AssaultPack", Vector3(0.36, 0.42, 0.16), Vector3(0.0, 0.28, 0.21), canvas)
			_enemy_cylinder("AssaultBedroll", 0.075, 0.42, Vector3(0.0, 0.54, 0.20), leather, Vector3(-PI * 0.5, 0.0, PI * 0.5))
	else:
		if visual_variant == "lowpoly":
			# Light canvas pouches contrast the black uniform.
			for i in 3:
				_enemy_box("LowpolyPouch%d" % i, Vector3(0.09, 0.15, 0.05), Vector3(-0.13 + float(i) * 0.13, 0.04, -0.18), canvas)
		# Rifleman bedroll across the back + stick grenade at the belt.
		_enemy_cylinder("RiflemanBedroll", 0.075, 0.42, Vector3(0.0, 0.52, 0.20), canvas, Vector3(-PI * 0.5, 0.0, PI * 0.5))
		_enemy_cylinder("RiflemanGrenade", 0.022, 0.20, Vector3(0.24, 0.02, -0.14), metal, Vector3(-PI * 0.5, 0.0, 0.0))

## Phase 8: holding arms on MEASURED STG 44 points (probe of the actual
## mesh, rifle-group local): pistol grip (0, 0.0, -0.14), handguard
## underside (0, 0.23, -0.56), shoulders ( +/-0.24, 0.10, 0.06 ) rel
## Visual -> group local right (0.04, 0.02, 0.08), left (-0.44, 0.02, 0.08).
## Before, hands sat 0.25-0.49 m BELOW the rifle on hanging cylinders.
func _add_holding_arms() -> void:
	var uniform_color := Color(0.27, 0.30, 0.24)
	if visual_variant == "lowpoly":
		uniform_color = Color(0.13, 0.13, 0.14)
	elif visual_variant == "panzergrenadier":
		uniform_color = Color(0.34, 0.37, 0.29)
	var uniform := _enemy_material(uniform_color)
	var skin := _enemy_material(Color(0.72, 0.55, 0.42))
	_arms_group = Node3D.new()
	_arms_group.name = "HoldingArms"
	_rifle_group.add_child(_arms_group)
	# Right arm: shoulder -> elbow out/down -> hand on the pistol grip.
	var r_shoulder := Vector3(0.05, 0.11, 0.09)
	var r_elbow := Vector3(0.17, -0.20, 0.10)
	var r_hand := Vector3(0.0, -0.02, -0.14)
	_enemy_limb("RightHoldingArm", r_shoulder, r_elbow, 0.052, uniform)
	_enemy_limb("RightHoldingForearm", r_elbow, r_hand + Vector3(0.035, -0.03, 0.05), 0.044, uniform)
	_enemy_joint("RightShoulderJoint", r_shoulder, 0.062, uniform)
	_enemy_joint("RightElbowJoint", r_elbow, 0.050, uniform)
	# Left arm: shoulder across the chest -> elbow -> hand under handguard.
	var l_shoulder := Vector3(-0.43, 0.11, 0.09)
	var l_elbow := Vector3(-0.30, -0.22, -0.16)
	var l_hand := Vector3(0.0, 0.21, -0.56)
	_enemy_limb("LeftHoldingArm", l_shoulder, l_elbow, 0.052, uniform)
	_enemy_limb("LeftHoldingForearm", l_elbow, l_hand + Vector3(-0.03, -0.05, 0.05), 0.044, uniform)
	_enemy_joint("LeftShoulderJoint", l_shoulder, 0.062, uniform)
	_enemy_joint("LeftElbowJoint", l_elbow, 0.050, uniform)
	_build_enemy_hand("RightGripHand", r_hand, 1.0, skin, 0.026, 0.075, false)
	_build_enemy_hand("LeftForegripHand", l_hand, -1.0, skin, 0.028, 0.045, true)
	# ~36 finger/limb meshes -> 2 merged draws, culled past 30 m.
	STATIC_BATCHER.merge_subtree(_arms_group, 30.0)

## Hand wrapped on the rifle: palm ellipsoid plus finger segments that
## follow the grip ellipse (under the pistol grip / over the handguard).
func _build_enemy_hand(label: String, centre: Vector3, side: float,
		skin: Material, rx: float, ry: float, over_top: bool) -> void:
	var hand := Node3D.new()
	hand.name = label
	hand.position = centre
	_arms_group.add_child(hand)
	var palm := MeshInstance3D.new()
	palm.name = "Palm"
	var sphere := SphereMesh.new()
	sphere.radius = 0.045
	sphere.height = 0.09
	sphere.radial_segments = 10
	sphere.rings = 6
	palm.mesh = sphere
	palm.material_override = skin
	palm.scale = Vector3(0.75, 1.05, 1.35)
	palm.position = Vector3(side * (rx + 0.008), -ry * 0.3, 0.0)
	hand.add_child(palm)
	for f in 4:
		var z := -0.032 + float(f) * 0.021
		var prev := Vector3.ZERO
		for seg in 5:
			var t := float(seg) / 4.0
			var angle: float
			if over_top:
				angle = lerpf(PI * 1.05, PI * -0.05, t)
			else:
				angle = lerpf(-PI * 0.05, -PI * 1.05, t)
			var point := Vector3(cos(angle) * (rx + 0.004), sin(angle) * (ry + 0.004), z)
			if seg > 0:
				_enemy_limb_in(hand, "Finger%d_%d" % [f, seg - 1], prev, point,
					0.0105 - float(seg) * 0.0011, skin)
			prev = point
	var thumb_base := Vector3(side * (rx + 0.012), -ry * 0.5, 0.045)
	var thumb_tip := Vector3(side * rx * 0.4, ry + 0.008, 0.0)
	_enemy_limb_in(hand, "Thumb0", thumb_base, thumb_tip, 0.011, skin)

func _enemy_joint(label: String, at: Vector3, radius: float, material: Material) -> void:
	var joint := MeshInstance3D.new()
	joint.name = label
	var sphere := SphereMesh.new()
	sphere.radius = radius
	sphere.height = radius * 2.0
	sphere.radial_segments = 10
	sphere.rings = 6
	joint.mesh = sphere
	joint.material_override = material
	joint.position = at
	_arms_group.add_child(joint)

func _enemy_limb(label: String, from: Vector3, to: Vector3, radius: float, material: Material) -> void:
	var limb := MeshInstance3D.new()
	limb.name = label
	var cyl := CylinderMesh.new()
	cyl.top_radius = radius
	cyl.bottom_radius = radius * 1.12
	cyl.height = from.distance_to(to)
	cyl.radial_segments = 10
	limb.mesh = cyl
	limb.material_override = material
	limb.position = (from + to) * 0.5
	var direction := (to - from).normalized()
	if direction.length() > 0.001:
		limb.transform.basis = Basis(Quaternion(Vector3.UP, direction))
	(_arms_group if _arms_group != null else _rifle_group).add_child(limb)

func _enemy_limb_in(parent: Node3D, label: String, from: Vector3, to: Vector3, radius: float, material: Material) -> void:
	var limb := MeshInstance3D.new()
	limb.name = label
	var cyl := CylinderMesh.new()
	cyl.top_radius = radius
	cyl.bottom_radius = radius * 1.12
	cyl.height = from.distance_to(to)
	cyl.radial_segments = 8
	limb.mesh = cyl
	limb.material_override = material
	limb.position = (from + to) * 0.5
	var direction := (to - from).normalized()
	if direction.length() > 0.001:
		limb.transform.basis = Basis(Quaternion(Vector3.UP, direction))
	parent.add_child(limb)

func _enemy_material(color: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.95
	return material

func _enemy_box(label: String, size: Vector3, at: Vector3, material: Material, rot := Vector3.ZERO, parent: Node3D = null) -> MeshInstance3D:
	var instance := MeshInstance3D.new()
	instance.name = label
	var box := BoxMesh.new()
	box.size = size
	instance.mesh = box
	instance.material_override = material
	instance.position = at
	instance.rotation = rot
	(parent if parent != null else visual_root).add_child(instance)
	return instance

func _enemy_sphere(label: String, radius: float, at: Vector3, material: Material) -> MeshInstance3D:
	var instance := MeshInstance3D.new()
	instance.name = label
	var sphere := SphereMesh.new()
	sphere.radius = radius
	sphere.height = radius * 2.0
	sphere.radial_segments = 12
	sphere.rings = 8
	instance.mesh = sphere
	instance.material_override = material
	instance.position = at
	visual_root.add_child(instance)
	return instance

func _enemy_cylinder(label: String, radius: float, height: float, at: Vector3, material: Material, rot: Vector3, parent: Node3D = null) -> MeshInstance3D:
	var instance := MeshInstance3D.new()
	instance.name = label
	var cylinder := CylinderMesh.new()
	cylinder.top_radius = radius
	cylinder.bottom_radius = radius
	cylinder.height = height
	cylinder.radial_segments = 12
	instance.mesh = cylinder
	instance.material_override = material
	instance.position = at
	instance.rotation = rot
	(parent if parent != null else visual_root).add_child(instance)
	return instance
