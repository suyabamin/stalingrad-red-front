extends Interactable
## Phase 12: mannable anti-aircraft gun (CC BY 4.0 low-poly GLB from
## polyfork.dev). Press E to man it: mouse aims (gun follows your view),
## hold fire to shoot tracer bursts at the planes, E / movement to step
## away. Barrel overlay gives an exact muzzle for tracers.
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
const SynthAudio = preload("res://scripts/core/synth_audio.gd")

var manned := false
var shots_fired := 0
var _player: Node3D
var _yaw_node: Node3D
var _pitch_node: Node3D
var _muzzle: Node3D
var _flash: MeshInstance3D
var _flash_time := 0.0
var _fire_timer := 0.0
var _man_frame := -1
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	prompt_text = "Man AA gun (+Fliegerfaust ammo)"
	repeatable = true
	_rng.randomize()
	_yaw_node = Node3D.new()
	_yaw_node.name = "AAGunYaw"
	add_child(_yaw_node)
	_pitch_node = Node3D.new()
	_pitch_node.name = "AAGunPitch"
	_pitch_node.position = Vector3(0, 1.15, 0)
	_yaw_node.add_child(_pitch_node)
	var model := GLTFAssetLoader.instantiate_aa_gun()
	if model != null:
		model.position = Vector3(0, -1.15, 0)
		_pitch_node.add_child(model)
	else:
		_fallback_visual()
	# Aiming barrel overlay aligned with the model barrel (+Z in the GLB,
	# turned to -Z here) so tracers leave the real muzzle.
	var barrel := MeshInstance3D.new()
	barrel.name = "AAGunBarrelOverlay"
	var bm := CylinderMesh.new()
	bm.top_radius = 0.035
	bm.bottom_radius = 0.045
	bm.height = 2.3
	bm.radial_segments = 10
	barrel.mesh = bm
	var metal := StandardMaterial3D.new()
	metal.albedo_color = Color(0.16, 0.18, 0.15)
	metal.roughness = 0.6
	barrel.material_override = metal
	barrel.rotation.x = PI * 0.5
	barrel.position = Vector3(0, 0.55, -0.9)
	_pitch_node.add_child(barrel)
	_muzzle = Node3D.new()
	_muzzle.name = "AAGunMuzzle"
	_muzzle.position = Vector3(0, 0.55, -2.05)
	_pitch_node.add_child(_muzzle)
	_flash = MeshInstance3D.new()
	_flash.name = "AAGunMuzzleFlash"
	var fm := SphereMesh.new()
	fm.radius = 0.14
	fm.height = 0.28
	fm.radial_segments = 8
	fm.rings = 4
	_flash.mesh = fm
	var fmat := StandardMaterial3D.new()
	fmat.albedo_color = Color(1.0, 0.72, 0.25)
	fmat.emission_enabled = true
	fmat.emission = Color(1.0, 0.55, 0.12)
	fmat.emission_energy_multiplier = 3.5
	fmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash.material_override = fmat
	_flash.scale = Vector3(1, 1, 2.6)
	_flash.position = _muzzle.position
	_flash.visible = false
	_pitch_node.add_child(_flash)
	interaction_completed.connect(_on_interaction_completed)
	# Sandbag ring so the emplacement reads as a position.
	for i in 14:
		var angle := TAU * float(i) / 14.0
		if absf(wrapf(angle - PI, -PI, PI)) < 0.45:
			continue
		var bag := MeshInstance3D.new()
		bag.name = "AASandbag" + str(i)
		var sm := BoxMesh.new()
		sm.size = Vector3(0.62, 0.28, 0.34)
		bag.mesh = sm
		var smat := StandardMaterial3D.new()
		smat.albedo_color = Color(0.45, 0.40, 0.29)
		smat.roughness = 1.0
		bag.material_override = smat
		bag.position = Vector3(sin(angle) * 2.3, 0.14 + (0.28 if i % 2 == 0 else 0.0), cos(angle) * 2.3)
		bag.rotation.y = angle
		add_child(bag)

func _on_interaction_completed(actor: Node3D) -> void:
	if manned:
		_dismount()
	else:
		_mount(actor)

func _mount(actor: Node3D) -> void:
	_player = actor
	manned = true
	# Phase 13: the emplacement is also the hand-AA ammo point.
	var refill_manager = actor.get_node_or_null("WeaponManager")
	if refill_manager != null and refill_manager.has_method("add_flak_ammo"):
		refill_manager.call("add_flak_ammo", 18)
	_man_frame = Engine.get_physics_frames()
	prompt_text = "Leave anti-aircraft gun"
	_player.global_position = global_position + Vector3(0, 0.1, 2.3).rotated(Vector3.UP, _yaw_node.rotation.y)
	_player.set_physics_process(false)
	var manager = _player.get_node_or_null("WeaponManager")
	if manager != null:
		manager.set_process(false)
		manager.set_physics_process(false)
		if manager.get("current_weapon") != null:
			manager.current_weapon.visible = false

func _dismount() -> void:
	manned = false
	prompt_text = "Man anti-aircraft gun"
	if is_instance_valid(_player):
		_player.set_physics_process(true)
		var manager = _player.get_node_or_null("WeaponManager")
		if manager != null:
			manager.set_process(true)
			manager.set_physics_process(true)
			if manager.get("current_weapon") != null:
				manager.current_weapon.visible = true
		_player.global_position = global_position + Vector3(1.6, 0.1, 1.6)

func _process(delta: float) -> void:
	super._process(delta)
	if _flash_time > 0.0:
		_flash_time -= delta
		if _flash_time <= 0.0 and _flash != null:
			_flash.visible = false
	if not manned or not is_instance_valid(_player):
		return
	# Gun follows the player's view.
	_yaw_node.rotation.y = _player.rotation.y
	var head := _player.get_node_or_null("Head") as Node3D
	var pitch := head.rotation.x if head != null else 0.0
	_pitch_node.rotation.x = clampf(pitch, -0.35, 1.25) # -0.35: can depress onto the attacking tank
	_fire_timer -= delta
	if Input.is_action_pressed("fire") and _fire_timer <= 0.0:
		_fire_timer = 0.14
		_fire()
	if Engine.get_physics_frames() > _man_frame + 5:
		if Input.is_action_just_pressed("interact") or Input.get_vector("move_left", "move_right", "move_forward", "move_back").length() > 0.5:
			_dismount()

func _fire() -> void:
	shots_fired += 1
	_flash_time = 0.05
	if _flash != null:
		_flash.visible = true
		_flash.rotation.z = randf() * TAU
	var origin := _muzzle.global_position
	var dir := -_pitch_node.global_transform.basis.z.normalized()
	dir += Vector3(_rng.randf_range(-0.006, 0.006), _rng.randf_range(-0.006, 0.006), _rng.randf_range(-0.006, 0.006))
	dir = dir.normalized()
	var query := PhysicsRayQueryParameters3D.create(origin, origin + dir * 260.0)
	query.collision_mask = 0xFFFFFFFF
	query.collide_with_areas = true
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	var end := origin + dir * 220.0
	var scene_root := get_tree().current_scene
	if not hit.is_empty():
		end = hit.get("position", end)
		var collider: Object = hit.get("collider")
		var hit_plane: bool = collider != null and collider.is_in_group("enemy_planes")
		var hit_tank: bool = collider != null and collider.is_in_group("enemy_tanks")
		CombatEffects.spawn_impact(scene_root, end, hit.get("normal", -dir), hit_plane or hit_tank)
		if hit_plane and collider.has_method("apply_damage"):
			collider.call("apply_damage", 9)
		elif hit_tank and collider.has_method("apply_damage"):
			collider.call("apply_damage", 18, "aa") # AA is a real anti-tank answer
	CombatEffects.spawn_tracer(scene_root, origin, end)
	CombatEffects.spawn_muzzle_smoke(scene_root, origin, dir)
	var audio := AudioStreamPlayer3D.new()
	audio.name = "AAGunFireAudio"
	audio.stream = SynthAudio.german_fire()
	audio.pitch_scale = 0.72
	audio.volume_db = -1.0
	audio.unit_size = 10.0
	audio.max_distance = 90.0
	scene_root.add_child(audio)
	audio.global_position = origin
	audio.finished.connect(audio.queue_free)
	audio.play()

func _fallback_visual() -> void:
	var base := MeshInstance3D.new()
	base.name = "AAGunFallbackBase"
	var bm := BoxMesh.new()
	bm.size = Vector3(1.6, 0.7, 1.6)
	base.mesh = bm
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.25, 0.29, 0.22)
	base.material_override = m
	base.position = Vector3(0, -0.8, 0)
	_pitch_node.add_child(base)
