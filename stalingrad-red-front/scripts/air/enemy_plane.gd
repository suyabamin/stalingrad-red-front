extends Area3D
## Phase 12: German strafing aircraft (CC0 vintage fighter GLB from
## mint.gg). Dives at the player firing tracer bursts, engine sound,
## takes damage (smoke), crashes and burns. No rig: propeller disc +
## bank/pitch are procedural.
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")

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
static var _engine_stream: AudioStreamWAV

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
	_smoke.amount = 40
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
	_engine.stream = _make_engine_stream()
	_engine.unit_size = 18.0
	_engine.max_distance = 220.0
	_engine.volume_db = -6.0
	add_child(_engine)
	_engine.play()
	_player = GameManager.current_player as Node3D

func start_run(from: Vector3) -> void:
	global_position = from
	_state = "approach"
	_timer = 0.0
	_burst = 0

func _process(delta: float) -> void:
	if _prop != null:
		_prop.rotation.z += delta * 55.0
	if not is_instance_valid(_player):
		_player = GameManager.current_player as Node3D
		if not is_instance_valid(_player):
			return
	_timer += delta
	match _state:
		"approach":
			var target := _player.global_position + Vector3(0, 6, 0)
			var desired := (target - global_position).normalized() * 34.0
			_velocity = _velocity.lerp(desired, clampf(delta * 0.55, 0.0, 1.0))
			if global_position.distance_to(_player.global_position) < 55.0:
				_state = "strafe"
				_burst = 14
				_fire_timer = 0.0
		"strafe":
			var target := _player.global_position + Vector3(0, 2.0, 0)
			var desired := (target - global_position).normalized() * 38.0
			_velocity = _velocity.lerp(desired, clampf(delta * 0.8, 0.0, 1.0))
			_fire_timer -= delta
			if _burst > 0 and _fire_timer <= 0.0:
				_fire_timer = 0.11
				_burst -= 1
				_fire_at_player()
			if global_position.y < 9.0 or global_position.distance_to(_player.global_position) < 14.0:
				_state = "climb"
				_timer = 0.0
		"climb":
			var away := -global_transform.basis.z
			away.y = 0.0
			var desired := (away.normalized() + Vector3.UP * 0.55).normalized() * 36.0
			_velocity = _velocity.lerp(desired, clampf(delta * 0.7, 0.0, 1.0))
			if global_position.y > 42.0 or _timer > 6.0:
				_state = "approach"
		"crashing":
			_velocity.y -= 14.0 * delta
			rotation.z += delta * 2.4
			if global_position.y <= 1.2:
				global_position.y = 1.2
				_state = "wreck"
				_crash_impact()
		"wreck":
			_velocity = Vector3.ZERO
			return
	global_position += _velocity * delta
	if _state != "crashing" and _velocity.length() > 1.0:
		var look := global_position + _velocity
		look_at(look, Vector3.UP)
		rotation.z += clampf(-_velocity.x * 0.004, -0.5, 0.5)

func _fire_at_player() -> void:
	shots_fired += 1
	var origin := global_position + Vector3(_rng.randf_range(-2.5, 2.5), -0.3, 0)
	var aim := _player.global_position + Vector3(_rng.randf_range(-2.2, 2.2), 0.4, _rng.randf_range(-2.2, 2.2))
	var dir := (aim - origin).normalized()
	var query := PhysicsRayQueryParameters3D.create(origin, origin + dir * 140.0)
	query.collision_mask = 0xFFFFFFFF
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	var end := origin + dir * 90.0
	var scene_root := get_tree().current_scene
	if not hit.is_empty():
		end = hit.get("position", end)
		CombatEffects.spawn_impact(scene_root, end, hit.get("normal", Vector3.UP), hit.get("collider") == _player)
		if hit.get("collider") == _player:
			var ph = _player.get_node_or_null("Health")
			if ph != null:
				ph.call("apply_damage", 4)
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
	fire.amount = 36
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

static func _make_engine_stream() -> AudioStreamWAV:
	if _engine_stream != null:
		return _engine_stream
	var rate := 22050
	var frames := rate * 2
	var data := PackedByteArray()
	data.resize(frames * 2)
	var rng := RandomNumberGenerator.new()
	rng.seed = 1942
	for i in frames:
		var t := float(i) / rate
		var v := sin(TAU * 82.0 * t) * 0.45 + sin(TAU * 164.0 * t) * 0.25 + sin(TAU * 41.0 * t) * 0.3
		v += rng.randf_range(-0.12, 0.12)
		v *= 0.75 + 0.25 * sin(TAU * 13.0 * t)
		var s := int(clampf(v, -1.0, 1.0) * 22000.0)
		data.encode_s16(i * 2, s)
	_engine_stream = AudioStreamWAV.new()
	_engine_stream.format = AudioStreamWAV.FORMAT_16_BITS
	_engine_stream.mix_rate = rate
	_engine_stream.data = data
	_engine_stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
	_engine_stream.loop_begin = 0
	_engine_stream.loop_end = frames
	return _engine_stream
