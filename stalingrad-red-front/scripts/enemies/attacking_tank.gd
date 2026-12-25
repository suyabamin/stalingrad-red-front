extends CharacterBody3D
## Attacking Panzer IV (owner-uploaded derived asset, same GLB the static
## integrated placements use). Spawns ON the route in Missions 2/4/5/6,
## drives toward the player, turret tracks him, and fires telegraphed,
## dodgeable shells. Destroyable: AA emplacement and Fliegerfaust do real
## damage, rifle/SMG fire only chips the armor (scaled in weapon_base).
## The wreck stays in the world burning/smoking; it is never freed.
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
const SynthAudio = preload("res://scripts/core/synth_audio.gd")
const MODEL_PATH := "res://assets/library/derived/integrated/panzer-iv.glb"
const TANK_MISSIONS := ["mission_02", "mission_04", "mission_05", "mission_06"]
const MAX_HEALTH := 420
const DRIVE_SPEED := 2.3
const STOP_DISTANCE := 15.0
const FIRE_RANGE := 78.0
const FIRE_INTERVAL := 5.6
const TELEGRAPH_TIME := 1.15
const SHELL_SPEED := 40.0
const SHELL_MAX_DAMAGE := 22
const SHELL_RADIUS := 5.0

var health := MAX_HEALTH
var is_dead := false
var shots_fired := 0
var telegraphing := false
var _player: Node3D
var _turret: Node3D
var _turret_pitch: Node3D
var _muzzle: Node3D
var _flash: MeshInstance3D
var _warn: MeshInstance3D
var _label: Label3D
var _smoke: GPUParticles3D
var _fire: GPUParticles3D
var _model: Node3D
var _fire_timer := 3.2 # first shell comes after the player sees it coming
var _telegraph_timer := 0.0
var _flash_time := 0.0
var _dust_timer := 0.0
var _shells: Array = []
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	if GameManager.selected_mission_id not in TANK_MISSIONS:
		queue_free()
		return
	add_to_group("enemy_tanks")
	_rng.randomize()
	# Visible on the route ahead of the player spawn (z=26): centre of the
	# street, ~44 m ahead, facing the player. It then drives at him.
	global_position = Vector3(0.0, 0.0, -18.0)
	rotation.y = 0.0 # model front (barrel) is +Z, toward the player spawn
	collision_layer = 4
	collision_mask = 0 # drives over low cover; tall obstacles steered around
	var shape := CollisionShape3D.new()
	shape.name = "TankCollision"
	var box := BoxShape3D.new()
	box.size = Vector3(2.9, 2.2, 6.2)
	shape.shape = box
	shape.position.y = 1.1
	add_child(shape)
	_build_visual()
	_build_turret()
	_build_label()
	_smoke = _make_particles("TankDamageSmoke", 22, 1.8, Color(0.12, 0.11, 0.10, 0.42), 1.15)
	_smoke.position = Vector3(0, 2.3, 0.4)
	add_child(_smoke)
	_fire = _make_particles("TankWreckFire", 18, 0.9, Color(1.0, 0.45, 0.10, 0.5), 0.95)
	_fire.position = Vector3(0, 2.0, 0)
	add_child(_fire)
	_player = GameManager.current_player as Node3D
	_update_label()

func _build_visual() -> void:
	_model = GLTFAssetLoader.instantiate_gltf(MODEL_PATH)
	if _model == null:
		_fallback_visual()
		return
	_model.name = "PanzerIVVisual"
	# Measured GLB bounds 0.50 x 0.54 x 1.08 (Y-up, base at y=0, barrel
	# toward +Z): scale to a real Panzer IV, ~2.9 wide, 2.7 high, 7 long.
	# (The old integrated placement rotated it 90 degrees and sank it
	# underground, so the player could not see any tank.)
	_model.scale = Vector3(5.8, 5.0, 6.5)
	_model.position.y = 0.0
	for node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi := node as MeshInstance3D
		if mi.mesh == null:
			continue
		for surf in mi.mesh.get_surface_count():
			var mat := mi.mesh.surface_get_material(surf)
			if mat is StandardMaterial3D:
				var fixed := (mat as StandardMaterial3D).duplicate() as StandardMaterial3D
				fixed.metallic = 0.0
				fixed.roughness = 0.95
				fixed.normal_enabled = false
				fixed.albedo_color = Color(1.35, 1.35, 1.3)
				mi.set_surface_override_material(surf, fixed)
	add_child(_model)
	GLTFAssetLoader._apply_visibility_range(self, 110.0)

func _fallback_visual() -> void:
	_model = Node3D.new()
	_model.name = "PanzerIVVisual"
	add_child(_model)
	var hull := MeshInstance3D.new()
	hull.name = "TankFallbackHull"
	var hm := BoxMesh.new()
	hm.size = Vector3(2.9, 1.1, 6.0)
	hull.mesh = hm
	hull.material_override = _mat(Color(0.32, 0.34, 0.28))
	hull.position.y = 0.75
	_model.add_child(hull)

func _build_turret() -> void:
	# The derived GLB is one merged mesh (no turret node), so the aiming
	# turret/gun is an overlay on top of the hull turret, like the AA gun's
	# barrel overlay: mantlet + long barrel that really tracks the player.
	_turret = Node3D.new()
	_turret.name = "TankTurret"
	_turret.position = Vector3(0, 2.05, 0.2)
	add_child(_turret)
	_turret_pitch = Node3D.new()
	_turret_pitch.name = "TankTurretPitch"
	_turret.add_child(_turret_pitch)
	var mantlet := MeshInstance3D.new()
	mantlet.name = "TankMantlet"
	var mm := BoxMesh.new()
	mm.size = Vector3(0.85, 0.55, 0.55)
	mantlet.mesh = mm
	mantlet.material_override = _mat(Color(0.30, 0.32, 0.26))
	mantlet.position = Vector3(0, 0.05, 0.35)
	_turret_pitch.add_child(mantlet)
	var barrel := MeshInstance3D.new()
	barrel.name = "TankBarrel"
	var bm := CylinderMesh.new()
	bm.top_radius = 0.055
	bm.bottom_radius = 0.075
	bm.height = 3.4
	bm.radial_segments = 10
	barrel.mesh = bm
	barrel.material_override = _mat(Color(0.18, 0.19, 0.16))
	barrel.rotation.x = PI * 0.5
	barrel.position = Vector3(0, 0.08, 2.1)
	_turret_pitch.add_child(barrel)
	_muzzle = Node3D.new()
	_muzzle.name = "TankMuzzle"
	_muzzle.position = Vector3(0, 0.08, 3.85)
	_turret_pitch.add_child(_muzzle)
	_flash = MeshInstance3D.new()
	_flash.name = "TankMuzzleFlash"
	var fm := SphereMesh.new()
	fm.radius = 0.42
	fm.height = 0.84
	fm.radial_segments = 10
	fm.rings = 6
	_flash.mesh = fm
	var fmat := StandardMaterial3D.new()
	fmat.albedo_color = Color(1.0, 0.72, 0.25)
	fmat.emission_enabled = true
	fmat.emission = Color(1.0, 0.55, 0.12)
	fmat.emission_energy_multiplier = 3.5
	fmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash.material_override = fmat
	_flash.scale = Vector3(1, 1, 2.4)
	_flash.position = _muzzle.position
	_flash.visible = false
	_turret_pitch.add_child(_flash)
	# Telegraph: red warning glow at the muzzle grows before each shell.
	_warn = MeshInstance3D.new()
	_warn.name = "TankTelegraphGlow"
	var wm := SphereMesh.new()
	wm.radius = 0.3
	wm.height = 0.6
	wm.radial_segments = 10
	wm.rings = 6
	_warn.mesh = wm
	var wmat := StandardMaterial3D.new()
	wmat.albedo_color = Color(1.0, 0.15, 0.08, 0.85)
	wmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	wmat.emission_enabled = true
	wmat.emission = Color(1.0, 0.1, 0.05)
	wmat.emission_energy_multiplier = 3.0
	wmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_warn.material_override = wmat
	_warn.position = _muzzle.position
	_warn.visible = false
	_turret_pitch.add_child(_warn)

func _build_label() -> void:
	_label = Label3D.new()
	_label.name = "TankNameLabel"
	_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_label.font_size = 96
	_label.pixel_size = 0.008
	_label.modulate = Color(1.0, 0.55, 0.35)
	_label.outline_size = 12
	_label.outline_modulate = Color(0, 0, 0, 0.9)
	_label.position = Vector3(0, 3.6, 0)
	add_child(_label)

func _update_label() -> void:
	if _label == null:
		return
	_label.text = "PANZER IV DESTROYED" if is_dead else "PANZER IV  %d HP" % health
	_label.modulate = Color(0.75, 0.72, 0.65) if is_dead else Color(1.0, 0.55, 0.35)

func _physics_process(delta: float) -> void:
	_update_shells(delta)
	if _flash_time > 0.0:
		_flash_time -= delta
		if _flash_time <= 0.0 and _flash != null:
			_flash.visible = false
	if is_dead:
		velocity = Vector3.ZERO
		return
	if not is_instance_valid(_player):
		_player = GameManager.current_player as Node3D
		if not is_instance_valid(_player):
			return
	# Hold position during the briefing; attack once the mission is active.
	if MissionManager.mission_state != MissionManager.MissionState.ACTIVE:
		_aim_turret(delta)
		return
	var to_player := _player.global_position - global_position
	to_player.y = 0.0
	var dist := to_player.length()
	# Drive toward the player along the route, stopping at standoff range
	# so it never crushes him or leaves the street.
	if dist > STOP_DISTANCE:
		var dir := to_player.normalized()
		dir = _steer_around_tall_obstacles(dir)
		velocity = dir * DRIVE_SPEED
		var target_yaw := atan2(dir.x, dir.z) # hull front is +Z local
		rotation.y = _turn_toward(rotation.y, target_yaw, 0.45 * delta)
		# A Panzer crushes sandbags/rubble instead of stopping on them;
		# only tall geometry (walls, tram, machinery) deflects it, above.
		global_position += dir * DRIVE_SPEED * delta
		global_position.y = 0.0
		global_position.x = clampf(global_position.x, -7.0, 7.0)
		_dust_timer -= delta
		if _dust_timer <= 0.0:
			_dust_timer = 0.45
			CombatEffects.spawn_dust_puff(get_tree().current_scene,
				global_position + Vector3(0, 0.3, 0) - dir * 2.8, 1.6)
	else:
		velocity = Vector3.ZERO
	_aim_turret(delta)
	_update_firing(delta, dist)

func _steer_around_tall_obstacles(dir: Vector3) -> Vector3:
	var from := global_position + Vector3.UP * 2.7
	var query := PhysicsRayQueryParameters3D.create(from, from + dir * 6.0)
	query.exclude = [get_rid()]
	query.collision_mask = 1
	if get_world_3d().direct_space_state.intersect_ray(query).is_empty():
		return dir
	var side := -1.0 if global_position.x > 0.0 else 1.0
	return dir.rotated(Vector3.UP, side * 1.05).normalized()

func _aim_turret(delta: float) -> void:
	if _turret == null or not is_instance_valid(_player):
		return
	var local := to_local(_player.global_position + Vector3.UP * 1.2)
	# Turret barrel points +Z local (same as the model); rate-limited aim.
	var target_yaw := atan2(local.x, local.z)
	_turret.rotation.y = _turn_toward(_turret.rotation.y, target_yaw, 0.85 * delta)
	var flat := Vector2(local.x, local.z).length()
	var target_pitch := clampf(atan2(local.y - 2.05, maxf(flat, 0.1)), -0.12, 0.30)
	_turret_pitch.rotation.x = lerpf(_turret_pitch.rotation.x, -target_pitch,
		clampf(delta * 2.5, 0.0, 1.0))

func _turn_toward(current: float, target: float, max_step: float) -> float:
	var diff := wrapf(target - current, -PI, PI)
	return current + clampf(diff, -max_step, max_step)

func _update_firing(delta: float, dist: float) -> void:
	if telegraphing:
		_telegraph_timer -= delta
		if _warn != null:
			var grow := 1.0 - clampf(_telegraph_timer / TELEGRAPH_TIME, 0.0, 1.0)
			_warn.scale = Vector3.ONE * (0.5 + grow * 1.6)
		if _telegraph_timer <= 0.0:
			telegraphing = false
			if _warn != null:
				_warn.visible = false
			_fire_shell()
			_fire_timer = FIRE_INTERVAL
		return
	_fire_timer -= delta
	if _fire_timer <= 0.0 and dist <= FIRE_RANGE and dist >= 9.0 and _has_line_of_sight():
		telegraphing = true
		_telegraph_timer = TELEGRAPH_TIME
		if _warn != null:
			_warn.visible = true
			_warn.scale = Vector3.ONE * 0.5
		_play_audio(SynthAudio.dry_click(), 0.55, -2.0) # breech clank warning
	elif _fire_timer <= 0.0:
		_fire_timer = 0.6 # re-check soon; no shell through walls

func _has_line_of_sight() -> bool:
	var from := _muzzle.global_position
	var to := _player.global_position + Vector3.UP * 1.1
	var query := PhysicsRayQueryParameters3D.create(from, to)
	query.exclude = [get_rid()]
	query.collision_mask = 0xFFFFFFFF
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	return hit.is_empty() or hit.get("collider") == _player

func _fire_shell() -> void:
	if is_dead or not is_instance_valid(_player):
		return
	shots_fired += 1
	_flash_time = 0.09
	if _flash != null:
		_flash.visible = true
		_flash.rotation.z = randf() * TAU
	# Aim at where the player stands NOW, with a real miss offset: moving
	# during the telegraph/flight dodges it. Balanced, not homing.
	var aim := _player.global_position + Vector3(
		_rng.randf_range(-2.4, 2.4), 0.5, _rng.randf_range(-2.4, 2.4))
	var origin := _muzzle.global_position
	var dir := (aim - origin).normalized()
	var shell := MeshInstance3D.new()
	shell.name = "TankShell"
	var sm := SphereMesh.new()
	sm.radius = 0.13
	sm.height = 0.26
	sm.radial_segments = 8
	sm.rings = 5
	shell.mesh = sm
	var smat := StandardMaterial3D.new()
	smat.albedo_color = Color(1.0, 0.62, 0.20)
	smat.emission_enabled = true
	smat.emission = Color(1.0, 0.5, 0.1)
	smat.emission_energy_multiplier = 3.0
	smat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	shell.material_override = smat
	shell.scale = Vector3(1, 1, 2.6)
	get_tree().current_scene.add_child(shell)
	shell.global_position = origin
	shell.global_transform.basis = Basis.looking_at(dir, Vector3.UP)
	_shells.append({"node": shell, "velocity": dir * SHELL_SPEED, "life": 4.0})
	CombatEffects.spawn_muzzle_smoke(get_tree().current_scene, origin, dir)
	CombatEffects.spawn_dust_puff(get_tree().current_scene, origin + dir * 1.5, 2.2)
	_play_audio(SynthAudio.artillery_rumble(), 1.15, 2.0)

func _update_shells(delta: float) -> void:
	for i in range(_shells.size() - 1, -1, -1):
		var entry: Dictionary = _shells[i]
		var node := entry["node"] as MeshInstance3D
		entry["life"] = float(entry["life"]) - delta
		if not is_instance_valid(node) or float(entry["life"]) <= 0.0:
			if is_instance_valid(node):
				node.queue_free()
			_shells.remove_at(i)
			continue
		var vel: Vector3 = entry["velocity"]
		vel.y -= 3.5 * delta # slight drop, still readable in flight
		entry["velocity"] = vel
		node.global_position += vel * delta
		_shells[i] = entry
		var pos := node.global_position
		var near_player := is_instance_valid(_player) and \
			pos.distance_to(_player.global_position + Vector3.UP * 0.9) < 1.6
		if pos.y <= 0.25 or near_player:
			node.queue_free()
			_shells.remove_at(i)
			_explode_shell(Vector3(pos.x, maxf(pos.y, 0.3), pos.z))

func _explode_shell(at: Vector3) -> void:
	var root := get_tree().current_scene
	CombatEffects.spawn_impact(root, at, Vector3.UP, false)
	CombatEffects.spawn_flak_burst(root, at + Vector3.UP * 0.4)
	CombatEffects.spawn_dust_puff(root, at + Vector3.UP * 0.4, 3.2)
	_play_audio(SynthAudio.artillery_rumble(), 0.9, 0.0, at)
	if is_instance_valid(_player):
		var dist := at.distance_to(_player.global_position + Vector3.UP * 0.9)
		if dist < SHELL_RADIUS:
			var dmg := int(round(lerpf(float(SHELL_MAX_DAMAGE), 6.0, dist / SHELL_RADIUS)))
			var ph = _player.get_node_or_null("Health")
			if ph != null:
				ph.call("apply_damage", dmg)

## source: "aa" / "fliegerfaust" arrive pre-scaled by the weapon; plain
## rifle fire is scaled down in weapon_base before it reaches here.
func apply_damage(amount: int, _source: String = "") -> void:
	if is_dead or amount <= 0:
		return
	health = maxi(0, health - amount)
	CombatEffects.spawn_impact(get_tree().current_scene,
		global_position + Vector3(0, 1.6, 0), Vector3.UP, true)
	if health <= MAX_HEALTH * 0.6 and _smoke != null:
		_smoke.emitting = true
	if health <= MAX_HEALTH * 0.3 and _fire != null:
		_fire.emitting = true
	_update_label()
	if health <= 0:
		_die()

func _die() -> void:
	is_dead = true
	telegraphing = false
	if _warn != null:
		_warn.visible = false
	if _smoke != null:
		_smoke.emitting = true
	if _fire != null:
		_fire.emitting = true
	# Turret slumps; hull stays as a burning wreck on the route.
	if _turret != null:
		_turret.rotation.y += 0.7
	if _turret_pitch != null:
		_turret_pitch.rotation.x = 0.16 # barrel droops
	rotation.z = 0.03
	var root := get_tree().current_scene
	CombatEffects.spawn_flak_burst(root, global_position + Vector3.UP * 1.8)
	CombatEffects.spawn_dust_puff(root, global_position + Vector3.UP * 1.2, 4.5)
	CombatEffects.spawn_impact(root, global_position + Vector3.UP * 1.8, Vector3.UP, true)
	_play_audio(SynthAudio.artillery_rumble(), 0.7, 3.0)
	if is_instance_valid(_player) and global_position.distance_to(_player.global_position) < 7.0:
		var ph = _player.get_node_or_null("Health")
		if ph != null:
			ph.call("apply_damage", 12)
	_update_label()

func _make_particles(label: String, amount: int, lifetime: float, color: Color, size: float) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.name = label
	p.amount = amount
	p.lifetime = lifetime
	p.emitting = false
	var pm := ParticleProcessMaterial.new()
	pm.direction = Vector3.UP
	pm.spread = 20.0
	pm.initial_velocity_min = 2.2
	pm.initial_velocity_max = 4.6
	pm.scale_min = 0.7
	pm.scale_max = 1.4
	pm.color = color
	p.process_material = pm
	var quad := QuadMesh.new()
	quad.size = Vector2(size, size)
	var qm := StandardMaterial3D.new()
	qm.albedo_color = color
	qm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	qm.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	qm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	quad.material = qm
	p.draw_pass_1 = quad
	return p

func _play_audio(stream: AudioStream, pitch: float, volume_db: float, at: Vector3 = Vector3.INF) -> void:
	var audio := AudioStreamPlayer3D.new()
	audio.name = "TankAudio"
	audio.stream = stream
	audio.pitch_scale = pitch
	audio.volume_db = volume_db
	audio.unit_size = 14.0
	audio.max_distance = 140.0
	get_tree().current_scene.add_child(audio)
	audio.global_position = global_position + Vector3.UP * 1.8 if at == Vector3.INF else at
	audio.finished.connect(audio.queue_free)
	audio.play()

func _mat(color: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.9
	return m
