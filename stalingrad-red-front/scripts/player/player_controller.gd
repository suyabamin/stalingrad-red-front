extends CharacterBody3D
class_name PlayerController
## First-person movement: walk, sprint with stamina, crouch, jump, head bob,
## footstep/landing hooks and camera-raycast interaction.

signal stamina_changed(current: float, maximum: float, exhausted: bool)
signal crouch_changed(is_crouched: bool)
signal footstep(surface: StringName)
signal landed(impact_speed: float)
signal interaction_prompt_changed(prompt: String, progress: float, visible: bool)

const SynthAudio = preload("res://scripts/core/synth_audio.gd")

@export var walk_speed := 5.0
@export var sprint_speed := 8.0
@export var crouch_speed := 2.5
@export var jump_velocity := 4.5
@export var acceleration := 18.0
@export var deceleration := 22.0
@export var mouse_sensitivity := 0.0025
@export var look_limit_degrees := 88.0
@export var max_stamina := 100.0
@export var stamina_drain_per_second := 18.0
@export var stamina_regen_per_second := 14.0
@export var stamina_regen_delay := 0.8
@export var exhausted_recovery_threshold := 25.0
@export var standing_head_height := 1.62
@export var crouched_head_height := 1.05
@export var head_bob_amount := 0.045
@export var interaction_range := 2.5

@onready var camera: Camera3D = $Head/Camera3D
@onready var health: PlayerHealth = $Health
@onready var collision_shape: CollisionShape3D = $CollisionShape3D

var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")
var look_pitch := 0.0
var is_dead: bool = false
var is_crouched: bool = false
var stamina: float = 100.0
var is_exhausted: bool = false
var current_interactable: Interactable

var _stamina_regen_wait: float = 0.0
var _bob_time: float = 0.0
var _bob_offset: float = 0.0
var _step_distance: float = 0.0
var _was_on_floor: bool = true
var _fall_speed: float = 0.0
var _capsule: CapsuleShape3D
var _standing_capsule_height: float = 1.8
var _step_audio: AudioStreamPlayer
var _land_audio: AudioStreamPlayer
var _step_variant: int = 0

func _ready() -> void:
	stamina = max_stamina
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	GameManager.register_player(self)
	SettingsManager.sensitivity_changed.connect(_on_sensitivity_changed)
	mouse_sensitivity = SettingsManager.mouse_sensitivity
	health.died.connect(_on_died)
	# Original synthesized footstep/landing audio (Phase 3).
	_step_audio = AudioStreamPlayer.new()
	_step_audio.name = "FootstepAudio"
	_step_audio.bus = &"SFX" if AudioServer.get_bus_index("SFX") >= 0 else &"Master"
	add_child(_step_audio)
	_land_audio = AudioStreamPlayer.new()
	_land_audio.name = "LandingAudio"
	_land_audio.bus = _step_audio.bus
	add_child(_land_audio)
	footstep.connect(_on_footstep_audio)
	landed.connect(_on_landed_audio)
	if collision_shape != null and collision_shape.shape is CapsuleShape3D:
		# Duplicate so crouching never mutates the shared scene resource.
		_capsule = (collision_shape.shape as CapsuleShape3D).duplicate() as CapsuleShape3D
		collision_shape.shape = _capsule
		_standing_capsule_height = _capsule.height

func _unhandled_input(event: InputEvent) -> void:
	if is_dead:
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		rotate_y(-event.relative.x * mouse_sensitivity)
		look_pitch = clampf(look_pitch - event.relative.y * mouse_sensitivity, deg_to_rad(-look_limit_degrees), deg_to_rad(look_limit_degrees))
		$Head.rotation.x = look_pitch
	elif event is InputEventMouseButton and event.pressed and Input.mouse_mode == Input.MOUSE_MODE_VISIBLE and not get_tree().paused:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _physics_process(delta: float) -> void:
	if is_dead:
		velocity = Vector3.ZERO
		_cancel_active_interaction()
		return
	_update_crouch(delta)
	var input_vector := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var moving: bool = input_vector.length_squared() > 0.01
	var aiming: bool = Input.is_action_pressed("aim")
	var wants_sprint: bool = Input.is_action_pressed("sprint") and moving and not is_crouched and not aiming
	var sprinting: bool = update_stamina(delta, wants_sprint, moving)
	if not is_on_floor():
		_fall_speed = -velocity.y
		velocity.y -= gravity * delta
	elif Input.is_action_just_pressed("jump") and not is_crouched:
		velocity.y = jump_velocity
	var direction := (transform.basis * Vector3(input_vector.x, 0.0, input_vector.y)).normalized()
	var target_speed := crouch_speed if is_crouched else (sprint_speed if sprinting else walk_speed)
	if aiming:
		target_speed = minf(target_speed, 2.2)  # scoped/ADS movement is slow
	var rate := acceleration if direction.length_squared() > 0.0 else deceleration
	velocity.x = move_toward(velocity.x, direction.x * target_speed, rate * delta)
	velocity.z = move_toward(velocity.z, direction.z * target_speed, rate * delta)
	move_and_slide()
	_update_landing()
	_update_head_bob_and_footsteps(delta, moving, sprinting)
	_update_interaction(delta)

## Drains or regenerates stamina. Returns true when sprint is actually active.
func update_stamina(delta: float, wants_sprint: bool, moving: bool) -> bool:
	var sprinting: bool = wants_sprint and moving and not is_exhausted and stamina > 0.0
	if sprinting:
		stamina = maxf(0.0, stamina - stamina_drain_per_second * delta)
		_stamina_regen_wait = stamina_regen_delay
		if stamina <= 0.0:
			is_exhausted = true
	else:
		_stamina_regen_wait = maxf(0.0, _stamina_regen_wait - delta)
		if _stamina_regen_wait <= 0.0 and stamina < max_stamina:
			stamina = minf(max_stamina, stamina + stamina_regen_per_second * delta)
		if is_exhausted and stamina >= exhausted_recovery_threshold:
			is_exhausted = false
	stamina_changed.emit(stamina, max_stamina, is_exhausted)
	return sprinting

func _update_crouch(delta: float) -> void:
	var want_crouch: bool = Input.is_action_pressed("crouch")
	if want_crouch != is_crouched:
		# Standing up needs headroom; keep crouching under a low ceiling.
		if not want_crouch and _is_ceiling_blocked():
			want_crouch = true
		if want_crouch != is_crouched:
			is_crouched = want_crouch
			crouch_changed.emit(is_crouched)
	var target_head: float = crouched_head_height if is_crouched else standing_head_height
	var head := $Head as Node3D
	head.position.y = lerpf(head.position.y, target_head + _bob_offset, clampf(delta * 10.0, 0.0, 1.0))
	if _capsule != null:
		var target_height: float = _standing_capsule_height * 0.62 if is_crouched else _standing_capsule_height
		_capsule.height = lerpf(_capsule.height, target_height, clampf(delta * 10.0, 0.0, 1.0))
		collision_shape.position.y = _capsule.height * 0.5

func _is_ceiling_blocked() -> bool:
	var query := PhysicsRayQueryParameters3D.create(global_position + Vector3.UP * 0.2, global_position + Vector3.UP * (_standing_capsule_height + 0.1))
	query.exclude = [get_rid()]
	return not get_world_3d().direct_space_state.intersect_ray(query).is_empty()

func _update_landing() -> void:
	var on_floor_now: bool = is_on_floor()
	if on_floor_now and not _was_on_floor and _fall_speed > 2.0:
		landed.emit(_fall_speed)
		footstep.emit(&"land")
	_was_on_floor = on_floor_now
	if on_floor_now:
		_fall_speed = 0.0

func _update_head_bob_and_footsteps(delta: float, moving: bool, sprinting: bool) -> void:
	if moving and is_on_floor():
		var speed_factor: float = 1.6 if sprinting else (0.6 if is_crouched else 1.0)
		_bob_time += delta * 9.0 * speed_factor
		_bob_offset = sin(_bob_time) * head_bob_amount * speed_factor
		_step_distance += Vector2(velocity.x, velocity.z).length() * delta
		var stride: float = 3.4 if sprinting else (1.6 if is_crouched else 2.4)
		if _step_distance >= stride:
			_step_distance = 0.0
			footstep.emit(&"ground")
	else:
		_bob_offset = lerpf(_bob_offset, 0.0, clampf(delta * 8.0, 0.0, 1.0))
		_step_distance = 0.0

func _update_interaction(delta: float) -> void:
	var found: Interactable = _find_interactable()
	if found != current_interactable:
		_cancel_active_interaction()
		current_interactable = found
	if current_interactable == null:
		interaction_prompt_changed.emit("", 0.0, false)
		return
	if Input.is_action_just_pressed("interact"):
		current_interactable.begin_interaction(self)
	elif Input.is_action_pressed("interact") and current_interactable.is_interacting():
		current_interactable.update_interaction(delta)
	elif Input.is_action_just_released("interact"):
		current_interactable.cancel_interaction(self)
	if is_instance_valid(current_interactable) and current_interactable.can_interact(self) or (is_instance_valid(current_interactable) and current_interactable.is_interacting()):
		interaction_prompt_changed.emit("[E] " + current_interactable.get_prompt(), current_interactable.get_progress(), true)
	else:
		interaction_prompt_changed.emit("", 0.0, false)

func _find_interactable() -> Interactable:
	if camera == null:
		return null
	var origin: Vector3 = camera.global_position
	var target: Vector3 = origin - camera.global_transform.basis.z * interaction_range
	var query := PhysicsRayQueryParameters3D.create(origin, target)
	query.exclude = [get_rid()]
	query.collide_with_areas = true
	query.collide_with_bodies = true
	var hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(query)
	if hit.is_empty():
		return null
	return hit.get("collider") as Interactable

func _cancel_active_interaction() -> void:
	if current_interactable != null and is_instance_valid(current_interactable):
		current_interactable.cancel_interaction(self)

func _on_footstep_audio(surface: StringName) -> void:
	if surface == &"land":
		return # landing has its own heavier sound
	_step_variant = (_step_variant + 1) % 3
	_step_audio.stream = SynthAudio.footstep(_step_variant)
	_step_audio.volume_db = -14.0 if is_crouched else -9.0
	_step_audio.pitch_scale = randf_range(0.92, 1.08)
	_step_audio.play()

func _on_landed_audio(impact_speed: float) -> void:
	_land_audio.stream = SynthAudio.landing()
	_land_audio.volume_db = clampf(-16.0 + impact_speed * 1.6, -16.0, -2.0)
	_land_audio.play()

func _on_sensitivity_changed(value: float) -> void:
	mouse_sensitivity = value

func _on_died() -> void:
	is_dead = true
	velocity = Vector3.ZERO
	_cancel_active_interaction()
	GameManager.notify_player_died()

## Height enemies should aim at: crouching behind low cover genuinely
## lowers the exposed target, so cover blocks their line of sight.
func get_target_height() -> float:
	return 0.72 if is_crouched else 1.25
