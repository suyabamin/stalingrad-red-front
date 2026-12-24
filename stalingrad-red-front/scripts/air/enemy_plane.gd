extends Area3D
## Phase 12: German strafing aircraft (CC0 vintage fighter GLB from
## mint.gg). Dives at the player firing tracer bursts, engine sound,
## takes damage (smoke), crashes and burns. No rig: propeller disc +
## bank/pitch are procedural.
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
const SynthAudio = preload("res://scripts/core/synth_audio.gd")

var health := 100
var is_dead := false
var shots_fired := 0
var _velocity := Vector3.ZERO
var _player: Node3D
var _state := "approach"
var _timer := 0.0
var _burst := 0
var _fire_timer := 0.0
var _prop: MeshInstance3D
var _smoke: GPUParticles3D
var _engine: AudioStreamPlayer3D
var _rng := RandomNumberGenerator.new()
# Phase 13 smooth flight: banked, turn-rate-limited steering toward a
# moving aim point (no look_at snap, no velocity lerp jitter), plus a
# per-pass damage cap so strafing suppresses instead of deleting the
# player. Exposed for the phase13 check.
var bank_angle := 0.0
var damage_this_pass := 0
const MAX_DAMAGE_PER_PASS := 8
const DAMAGE_PER_HIT := 2
var _pass_side := 1.0
var _audio_timer := 0.0
var _gun_timer := 0.0

func _ready() -> void:
	add_to_group("enemy_planes")
	_rng.randomize()
	collision_layer = 32
	collision_mask = 0
	var shape := CollisionShape3D.new()
	var sphere := SphereShape3D.new()
	sphere.radius = 3.2
	shape.shape = sphere
	add_child(shape)
	var model := GLTFAssetLoader.instantiate_fighter_plane()
	if model != null:
		add_child(model)
	else:
		_fallback_visual()
	_prop = MeshInstance3D.new()
	_prop.name = "PropellerDisc"
	var disc := CylinderMesh.new()
	disc.top_radius = 1.5
	disc.bottom_radius = 1.5
	disc.height = 0.03
	disc.radial_segments = 24
	_prop.mesh = disc
	var pm := StandardMaterial3D.new()
	pm.albedo_color = Color(0.1, 0.1, 0.1, 0.28)
	pm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_prop.material_override = pm
	_prop.rotation.x = PI * 0.5
	_prop.position = Vector3(0, 0, -4.9)
	add_child(_prop)
	_smoke = GPUParticles3D.new()
	_smoke.name = "PlaneDamageSmoke"
	_smoke.amount = 24
	_smoke.lifetime = 1.6
	_smoke.emitting = false
	var pm2 := ParticleProcessMaterial.new()
	pm2.direction = Vector3(0, 1, 1)
	pm2.spread = 18.0
	pm2.initial_velocity_min = 2.0
	pm2.initial_velocity_max = 4.0
	pm2.scale_min = 0.5
	pm2.scale_max = 1.1
	pm2.color = Color(0.12, 0.11, 0.10, 0.55)
	_smoke.process_material = pm2
	var quad := QuadMesh.new()
	quad.size = Vector2(1.4, 1.4)
	var qm := StandardMaterial3D.new()
	qm.albedo_color = Color(0.12, 0.11, 0.10, 0.5)
	qm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	qm.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	qm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	quad.material = qm
	_smoke.draw_pass_1 = quad
	add_child(_smoke)
	_engine = AudioStreamPlayer3D.new()
	_engine.name = "PlaneEngineAudio"
	_engine.stream = SynthAudio.plane_engine_loop()
	_engine.unit_size = 22.0
	_engine.max_distance = 260.0
	_engine.volume_db = -7.0
	_engine.attenuation_model = AudioStreamPlayer3D.ATTENUATION_INVERSE_DISTANCE
	add_child(_engine)
	_engine.play()
	_player = GameManager.current_player as Node3D

func start_run(from: Vector3) -> void:
	global_position = from
	_state = "approach"
	_timer = 0.0
	_burst = 0
	damage_this_pass = 0
	_pass_side = -_pass_side
	if _velocity.length() < 5.0:
		_velocity = Vector3(-_pass_side * 6.0, -2.0, 30.0)

func _process(delta: float) -> void:
	if _prop != null:
		_prop.rotation.z += delta * 55.0
	if not is_instance_valid(_player):
		_player = GameManager.current_player as Node3D
		if not is_instance_valid(_player):
			return
	_timer += delta
	_update_engine_audio(delta)
	var to_player := _player.global_position - global_position
	var dist := to_player.length()
	match _state:
		"approach":
			# Aim at a point offset to one side and above the player so
			# the dive lines up into a straight strafing run instead of
			# homing onto the player's head.
			var aim := _player.global_position + Vector3(_pass_side * 7.0, 13.0, 0.0)
			_steer_toward(aim, 33.0, 0.50, delta)
			if dist < 62.0 and global_position.y < _player.global_position.y + 30.0:
				_state = "strafe"
				_burst = 11
				_fire_timer = 0.0
				damage_this_pass = 0
		"strafe":
			# Committed run: gentle corrections only, flies THROUGH past
			# the player (aim point beyond him) and pulls out low.
			var through := _player.global_position + _velocity.normalized() * 55.0
			through.y = _player.global_position.y + 7.0
			_steer_toward(through, 37.0, 0.30, delta)
			_fire_timer -= delta
			if _burst > 0 and _fire_timer <= 0.0 and dist < 58.0:
				_fire_timer = 0.13
				_burst -= 1
				_fire_at_player()
			if global_position.y < _player.global_position.y + 6.5 or dist < 13.0 or _burst <= 0 and dist < 26.0:
				_state = "climb"
				_timer = 0.0
				_pass_side = -_pass_side
		"climb":
			# Wide banked climbing turn back around for the next pass:
			# aim at a point circling the player at altitude.
			var orbit := _player.global_position + Vector3(_pass_side * 85.0, 44.0, -70.0)
			_steer_toward(orbit, 34.0, 0.62, delta)
			if _timer > 5.5 and global_position.y > _player.global_position.y + 26.0:
				_state = "approach"
				_timer = 0.0
		"crashing":
			_velocity.y -= 24.0 * delta
			_velocity.x = move_toward(_velocity.x, 0.0, delta * 6.0)
			_velocity.z = move_toward(_velocity.z, 0.0, delta * 6.0)
			bank_angle = move_toward(bank_angle, 1.1, delta * 0.8)
			if global_position.y <= 1.2:
				global_position.y = 1.2
				_state = "wreck"
				_crash_impact()
		"wreck":
			_velocity = Vector3.ZERO
			return
	global_position += _velocity * delta
	# Never clip through the street on a run.
	if _state in ["approach", "strafe", "climb"] and global_position.y < 5.0:
		global_position.y = 5.0
	_smooth_orientation(delta)

## Turn-rate-limited steering: the velocity DIRECTION rotates toward
## the aim point at most `turn_rate` rad/s and speed eases to cruise,
## so flight is one continuous banked curve (Phase 12 lerped velocity
## toward the player every frame and snapped orientation with look_at,
## which read as jittery homing).
func _steer_toward(aim: Vector3, cruise_speed: float, turn_rate: float, delta: float) -> void:
	var desired := aim - global_position
	if desired.length_squared() < 1.0:
		return
	desired = desired.normalized()
	if _velocity.length() < 5.0:
		_velocity = desired * cruise_speed
		return
	var current_dir := _velocity.normalized()
	var angle := current_dir.angle_to(desired)
	var max_step := turn_rate * delta
	var new_dir: Vector3
	if angle <= max_step or angle < 0.0001:
		new_dir = desired
	else:
		var axis := current_dir.cross(desired)
		if axis.length_squared() < 0.0001:
			axis = Vector3.UP
		new_dir = current_dir.rotated(axis.normalized(), max_step).normalized()
	var speed := lerpf(_velocity.length(), cruise_speed, clampf(delta * 0.6, 0.0, 1.0))
	_velocity = new_dir * speed
	# Bank into the turn: roll proportional to lateral turn demand.
	var lateral := current_dir.cross(desired).y
	var target_bank := clampf(-lateral * 2.4, -0.85, 0.85)
	bank_angle = lerpf(bank_angle, target_bank, clampf(delta * 2.2, 0.0, 1.0))

## Orientation eases toward the velocity heading with bank roll —
## quaternion slerp, never a per-frame look_at snap.
func _smooth_orientation(delta: float) -> void:
	if _velocity.length() < 1.0:
		return
	var forward := _velocity.normalized()
	var up_hint := Vector3.UP
	if absf(forward.dot(up_hint)) > 0.95:
		up_hint = Vector3(0, 0, -1)
	var target_basis := Basis.looking_at(forward, up_hint)
	target_basis = target_basis.rotated(target_basis.z.normalized(), bank_angle)
	var current_q := global_transform.basis.get_rotation_quaternion()
	var target_q := target_basis.get_rotation_quaternion()
	var blended := current_q.slerp(target_q, clampf(delta * 3.2, 0.0, 1.0))
	global_transform.basis = Basis(blended)

## Doppler-ish engine: pitch from radial velocity (approaching =
## higher), volume eased by distance on top of 3D attenuation.
func _update_engine_audio(delta: float) -> void:
	_audio_timer -= delta
	if _audio_timer > 0.0 or _engine == null or is_dead:
		return
	_audio_timer = 0.1
	var to_player := _player.global_position - global_position
	var dist := maxf(to_player.length(), 1.0)
	var radial := _velocity.dot(to_player / dist)  # + closing
	var doppler := clampf(343.0 / maxf(343.0 - radial, 200.0), 0.82, 1.22)
	var throttle := 0.94 + clampf(_velocity.length() / 37.0, 0.0, 1.0) * 0.10
	_engine.pitch_scale = lerpf(_engine.pitch_scale, doppler * throttle, 0.35)
	var near_boost := clampf(1.0 - dist / 140.0, 0.0, 1.0)
	_engine.volume_db = lerpf(_engine.volume_db, -13.0 + near_boost * 8.0, 0.35)

func _fire_at_player() -> void:
	shots_fired += 1
	var origin := global_position + Vector3(_rng.randf_range(-2.5, 2.5), -0.3, 0)
	var aim := _player.global_position + Vector3(_rng.randf_range(-3.4, 3.4), 0.4, _rng.randf_range(-3.4, 3.4))
	var dir := (aim - origin).normalized()
	var query := PhysicsRayQueryParameters3D.create(origin, origin + dir * 140.0)
	query.collision_mask = 0xFFFFFFFF
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	var end := origin + dir * 90.0
	var scene_root := get_tree().current_scene
	if not hit.is_empty():
		end = hit.get("position", end)
		CombatEffects.spawn_impact(scene_root, end, hit.get("normal", Vector3.UP), hit.get("collider") == _player)
		if hit.get("collider") == _player and damage_this_pass < MAX_DAMAGE_PER_PASS:
			# Balanced: 2 dmg/hit, max 8 per pass — suppression and
			# near-miss dust, not an execution (Phase 12: 4/hit uncapped).
			var dealt := mini(DAMAGE_PER_HIT, MAX_DAMAGE_PER_PASS - damage_this_pass)
			damage_this_pass += dealt
			var ph = _player.get_node_or_null("Health")
			if ph != null:
				ph.call("apply_damage", dealt)
	CombatEffects.spawn_tracer(scene_root, origin, end)

func apply_damage(amount: int) -> void:
	if is_dead or amount <= 0:
		return
	health -= amount
	CombatEffects.spawn_hit_puff(get_tree().current_scene, global_position)
	if health <= 55 and _smoke != null:
		_smoke.emitting = true
	if health <= 0:
		is_dead = true
		_state = "crashing"
		_velocity.y = minf(_velocity.y, -3.0)
		if _smoke != null:
			_smoke.emitting = true
		if _engine != null:
			_engine.pitch_scale = 0.55

func _crash_impact() -> void:
	rotation.z = 0.35
	CombatEffects.spawn_impact(get_tree().current_scene, global_position, Vector3.UP, false)
	CombatEffects.spawn_dust_puff(get_tree().current_scene, global_position + Vector3.UP * 0.5, 4.0)
	if _engine != null:
		_engine.stop()
	var fire := GPUParticles3D.new()
	fire.name = "PlaneWreckFire"
	fire.amount = 24
	fire.lifetime = 0.9
	var pm := ParticleProcessMaterial.new()
	pm.direction = Vector3.UP
	pm.spread = 22.0
	pm.initial_velocity_min = 2.5
	pm.initial_velocity_max = 5.0
	pm.scale_min = 0.6
	pm.scale_max = 1.2
	pm.color = Color(1.0, 0.45, 0.10, 0.8)
	fire.process_material = pm
	var quad := QuadMesh.new()
	quad.size = Vector2(1.6, 1.6)
	var qm := StandardMaterial3D.new()
	qm.albedo_color = Color(1.0, 0.45, 0.10, 0.75)
	qm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	qm.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	qm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	qm.emission_enabled = true
	qm.emission = Color(1.0, 0.4, 0.08)
	quad.material = qm
	fire.draw_pass_1 = quad
	add_child(fire)

func _fallback_visual() -> void:
	var body := MeshInstance3D.new()
	body.name = "PlaneFallbackBody"
	var mesh := BoxMesh.new()
	mesh.size = Vector3(0.9, 0.9, 8.0)
	body.mesh = mesh
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.25, 0.28, 0.24)
	body.material_override = m
	add_child(body)
	var wing := MeshInstance3D.new()
	wing.name = "PlaneFallbackWing"
	var wm := BoxMesh.new()
	wm.size = Vector3(10.0, 0.12, 1.6)
	wing.mesh = wm
	wing.material_override = m
	wing.position = Vector3(0, 0, -0.5)
	add_child(wing)
