extends CharacterBody3D
class_name TeammateController
## Soviet teammate (mint.gg "World War II Soldier", CC0 1.0,
## 19348 triangles, embedded PBR textures; re-tinted khaki-brown with
## Soviet helmet/red-star/backpack detail overlay in code). Replaced the
## untextured Meshy 6 Lite model the owner rejected as not good enough. Follows the player at an offset, stops and shoots
## visible enemies with his Mosin (tracer/muzzle/sound), can be wounded
## and killed (body falls and stays), and rejoins at the next objective.
## The model is static (arms at sides), so movement is procedural
## bob/sway and the holding arms + rifle are an overlay (model arms
## clipped in the shader, texture preserved).

const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
const SynthAudio = preload("res://scripts/core/synth_audio.gd")

@export var display_name := "Pvt. Volkov"
## "volkov" follows the player; "sentinel" is the uploaded red-star
## sentinel model posted as a stationary guard who aims/fires in
## support and advances to a new guard post at each objective.
@export var visual_variant := "volkov"
@export var guard_mode := false
@export_range(0.5, 10.0, 0.1) var follow_speed := 4.4
@export_range(1.0, 40.0, 0.5) var engage_range := 26.0
@export_range(1, 200, 1) var damage_per_shot := 34
@export_range(0.3, 5.0, 0.1) var fire_interval := 1.5

@onready var health: EnemyHealth = $Health
@onready var visual_root: Node3D = $Visual
@onready var collision_shape: CollisionShape3D = $CollisionShape3D
@onready var name_label: Label3D = $NameLabel

var is_dead := false
var shots_fired := 0
var _player: Node3D
var _target: Node3D
var _scan_timer := 0.0
var _fire_timer := 0.6
var _magazine := 5
var _reload_timer := 0.0
var _bob_time := 0.0
var _moving := false
var _rifle_group: Node3D
var _flash: MeshInstance3D
var _flash_light: OmniLight3D
var _flash_time := 0.0
var _kick := 0.0
var _rng := RandomNumberGenerator.new()
var _stuck_timer := 0.0
var _last_position := Vector3.ZERO
var teleport_count := 0
var guard_post := Vector3.ZERO
var _posted := false
static var _fire_stream: AudioStream

func _ready() -> void:
	add_to_group("teammate")
	_rng.randomize()
	health.died.connect(_on_died)
	name_label.text = display_name
	_setup_visual()
	# Phase 13 root-cause fix: Volkov spawned BEHIND the player
	# (scene pos z=23.4 vs player z=22 facing -Z, follow offset
	# +basis.z = behind) so he was never in view; sprint (8 m/s)
	# outran his 6.1 m/s catch-up and a stuck teammate only
	# teleported past 20 m. Now he starts front-right IN VIEW.
	name_label.visible = true
	name_label.pixel_size = 0.0042
	name_label.modulate = Color(0.65, 1.0, 0.65)
	_find_player()
	if guard_mode:
		_post_guard.call_deferred()
	else:
		_teleport_beside_player()
	_last_position = global_position
	if MissionManager != null:
		MissionManager.objective_started.connect(_on_objective_started)
		MissionManager.mission_started.connect(func(_id): _rejoin())

func _find_player() -> void:
	_player = GameManager.current_player as Node3D
	if not is_instance_valid(_player):
		_player = get_tree().current_scene.get_node_or_null("Player") as Node3D if get_tree().current_scene != null else null

func _physics_process(delta: float) -> void:
	if is_dead:
		return
	if not is_instance_valid(_player):
		_find_player()
		if not is_instance_valid(_player):
			return
	_scan_timer -= delta
	if _scan_timer <= 0.0:
		_scan_timer = 0.3
		_target = _find_target()
	if _reload_timer > 0.0:
		_reload_timer -= delta
		if _reload_timer <= 0.0:
			_magazine = 5
	if guard_mode:
		_guard_physics(delta)
		return
	var desired := _follow_position()
	var to_desired := desired - global_position
	to_desired.y = 0.0
	var dist_player := global_position.distance_to(_player.global_position)
	if dist_player > 14.0:
		_teleport_beside_player()
		return
	# Stuck recovery: trying to reach the follow point but barely
	# moving (wall/rubble) for 1.2 s -> rejoin in view of the player.
	_stuck_timer += delta
	if _stuck_timer >= 1.2:
		var moved := global_position.distance_to(_last_position)
		_last_position = global_position
		_stuck_timer = 0.0
		if moved < 0.18 and to_desired.length() > 3.5 and dist_player > 4.0:
			_teleport_beside_player()
			return
	# Cover-ish: with a visible enemy and already near the player, stop
	# and fight instead of running across the line of fire.
	var fighting := _target != null and dist_player < 7.0
	_moving = false
	if not fighting and to_desired.length() > 1.1:
		var dir := to_desired.normalized()
		# Catch-up sprint beats the player's 8 m/s sprint.
		var speed := follow_speed if to_desired.length() < 5.0 else 8.7
		velocity = Vector3(dir.x * speed, velocity.y - 18.0 * delta, dir.z * speed)
		_face(dir, delta)
		_moving = true
	else:
		velocity = Vector3(0.0, velocity.y - 18.0 * delta, 0.0)
		if _target != null:
			_face((_target.global_position - global_position).normalized(), delta)
		elif dist_player > 1.6:
			_face((_player.global_position - global_position).normalized(), delta)
	if is_on_floor():
		velocity.y = -0.5
	move_and_slide()
	# Shooting.
	if _target != null and _reload_timer <= 0.0:
		_fire_timer -= delta
		if _fire_timer <= 0.0 and _has_los(_target):
			_fire()
	elif _fire_timer < 0.4:
		_fire_timer = 0.4

func _process(delta: float) -> void:
	if is_dead:
		return
	if _moving:
		_bob_time += delta * 9.0
	visual_root.position.y = absf(sin(_bob_time)) * 0.045 if _moving else 0.0
	visual_root.rotation.z = sin(_bob_time) * 0.045 if _moving else 0.0
	visual_root.rotation.x = 0.06 if _moving else 0.0
	if _rifle_group != null:
		var pitch := 0.0 if _target != null else -0.28
		if _reload_timer > 0.0:
			pitch = -0.45
		_kick = move_toward(_kick, 0.0, delta * 0.7)
		_rifle_group.rotation.x = lerpf(_rifle_group.rotation.x, pitch + _kick, clampf(delta * 9.0, 0.0, 1.0))
	if _flash_time > 0.0:
		_flash_time -= delta
		if _flash_time <= 0.0:
			if _flash != null: _flash.visible = false
			if _flash_light != null: _flash_light.visible = false

## Guard post: ahead-left of the player on the route shoulder,
## facing down-route (-Z). Posted at mission/objective start so
## the sentinel covers the next encounter instead of trailing.
func _post_guard() -> void:
	if not is_instance_valid(_player):
		_find_player()
	if not is_instance_valid(_player):
		return
	guard_post = _player.global_position + Vector3(-4.2, 0.1, -16.0)
	global_position = guard_post
	velocity = Vector3.ZERO
	rotation.y = 0.0
	_posted = true
	teleport_count += 1
	_last_position = global_position
	_stuck_timer = 0.0

func _guard_physics(delta: float) -> void:
	# Hold the post: gravity/settle only, aim at the target (or
	# down-route when clear), fire support on the shared timer.
	velocity = Vector3(0.0, velocity.y - 18.0 * delta, 0.0)
	if is_on_floor():
		velocity.y = -0.5
	move_and_slide()
	_moving = false
	if _target != null and is_instance_valid(_target):
		_face((_target.global_position - global_position).normalized(), delta)
	else:
		rotation.y = lerp_angle(rotation.y, 0.0, 3.0 * delta)
	if _target != null and _reload_timer <= 0.0:
		_fire_timer -= delta
		if _fire_timer <= 0.0 and _has_los(_target):
			_fire()
	elif _fire_timer < 0.4:
		_fire_timer = 0.4

func _follow_position() -> Vector3:
	# Front-right of the player, inside the view cone (basis.z is
	# BACKWARD in Godot; Phase 11 used +basis.z = behind the player).
	var basis := _player.global_transform.basis
	return _player.global_position + basis.x * 1.9 - basis.z * 2.6

func _face(dir: Vector3, delta: float) -> void:
	dir.y = 0.0
	if dir.length_squared() > 0.001:
		rotation.y = lerp_angle(rotation.y, atan2(-dir.x, -dir.z), 6.0 * delta)

func _find_target() -> Node3D:
	var best: Node3D = null
	var best_dist := engage_range
	for node in get_tree().get_nodes_in_group("enemies"):
		var enemy := node as Node3D
		if enemy == null or bool(enemy.get("is_dead")):
			continue
		var d := global_position.distance_to(enemy.global_position)
		if d < best_dist and _has_los(enemy):
			best = enemy
			best_dist = d
	return best

func _has_los(enemy: Node3D) -> bool:
	var origin := global_position + Vector3.UP * 1.45
	var target := enemy.global_position + Vector3.UP * 1.2
	var query := PhysicsRayQueryParameters3D.create(origin, target)
	query.exclude = [get_rid()]
	if is_instance_valid(_player) and _player is CollisionObject3D:
		query.exclude.append((_player as CollisionObject3D).get_rid())
	query.collision_mask = 0xFFFFFFFF
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	return not hit.is_empty() and hit.get("collider") == enemy

func _fire() -> void:
	if _target == null or not is_instance_valid(_target):
		return
	_magazine -= 1
	shots_fired += 1
	_fire_timer = fire_interval * _rng.randf_range(0.85, 1.25)
	_kick = 0.11
	_flash_time = 0.055
	if _flash != null:
		_flash.visible = true
		_flash.rotation.z = randf() * TAU
	if _flash_light != null:
		_flash_light.visible = true
		_flash_light.light_energy = 1.8
	_play_fire_audio()
	var origin := global_position + Vector3.UP * 1.45
	var aim := _target.global_position + Vector3.UP * 1.2
	var dir := (aim - origin).normalized()
	dir += Vector3(_rng.randf_range(-0.02, 0.02), _rng.randf_range(-0.015, 0.015), _rng.randf_range(-0.02, 0.02))
	dir = dir.normalized()
	var query := PhysicsRayQueryParameters3D.create(origin, origin + dir * engage_range * 1.5)
	query.exclude = [get_rid()]
	query.collision_mask = 0xFFFFFFFF
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	var scene_root := get_tree().current_scene
	var muzzle := _flash.global_position if _flash != null else origin
	var end := origin + dir * engage_range
	if not hit.is_empty():
		end = hit.get("position", end)
		var collider: Object = hit.get("collider")
		var hit_enemy: bool = collider != null and collider.is_in_group("enemies")
		CombatEffects.spawn_impact(scene_root, end, hit.get("normal", -dir), hit_enemy, collider)
		if hit_enemy and collider.has_method("apply_damage"):
			collider.call("apply_damage", damage_per_shot)
	CombatEffects.spawn_tracer(scene_root, muzzle, end)
	CombatEffects.spawn_muzzle_smoke(scene_root, muzzle, dir)
	if _magazine <= 0:
		_reload_timer = 2.6

func _play_fire_audio() -> void:
	if _fire_stream == null:
		var path := "res://assets/library/audio/weapons/soviet/mosin_fire.wav"
		_fire_stream = load(path) if ResourceLoader.exists(path) else SynthAudio.mosin_fire()
	var audio := AudioStreamPlayer3D.new()
	audio.name = "TeammateFireAudio"
	audio.stream = _fire_stream
	audio.volume_db = -3.0
	audio.unit_size = 8.0
	audio.max_distance = 60.0
	var root := get_tree().current_scene
	if root == null:
		root = get_tree().root
	root.add_child(audio)
	audio.global_position = global_position + Vector3.UP * 1.45
	audio.finished.connect(audio.queue_free)
	audio.play()

func apply_damage(amount: int) -> void:
	if is_dead or amount <= 0:
		return
	health.apply_damage(amount)
	CombatEffects.spawn_hit_puff(get_tree().current_scene, global_position + Vector3.UP * 1.3)

func _on_died() -> void:
	if is_dead:
		return
	is_dead = true
	velocity = Vector3.ZERO
	collision_shape.set_deferred("disabled", true)
	collision_layer = 0
	collision_mask = 0
	name_label.visible = false
	# Fall and stay on the ground until the next objective (no vanish).
	var tween := create_tween()
	tween.set_parallel(true)
	tween.tween_property(visual_root, "rotation:x", -1.48, 0.8).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tween.tween_property(visual_root, "position:y", 0.18, 0.8)
	var dust := Timer.new()
	dust.one_shot = true
	dust.wait_time = 0.6
	dust.timeout.connect(func(): CombatEffects.spawn_dust_puff(get_tree().current_scene, global_position + Vector3.UP * 0.15, 1.5))
	add_child(dust)
	dust.start()

func _on_objective_started(_objective, _number: int, _total: int) -> void:
	_rejoin()

## Respawn/rejoin beside the player at mission/objective start.
func _rejoin() -> void:
	if not is_instance_valid(_player):
		_find_player()
	if is_dead:
		is_dead = false
		health.is_dead = false
		health.current_health = health.maximum_health
		collision_shape.set_deferred("disabled", false)
		collision_layer = 16
		collision_mask = 1
		name_label.visible = true
		visual_root.rotation = Vector3.ZERO
		visual_root.position = Vector3.ZERO
		_magazine = 5
		_reload_timer = 0.0
	if guard_mode:
		_post_guard()
	else:
		_teleport_beside_player()

func _teleport_beside_player() -> void:
	if not is_instance_valid(_player):
		return
	var basis := _player.global_transform.basis
	global_position = _player.global_position + basis.x * 1.9 - basis.z * 2.6 + Vector3.UP * 0.1
	velocity = Vector3.ZERO
	teleport_count += 1
	_last_position = global_position
	_stuck_timer = 0.0
	# Face the same way as the player so his rifle points down-range.
	rotation.y = _player.rotation.y

# --- Visual ---------------------------------------------------------------

func _setup_visual() -> void:
	if visual_variant == "sentinel":
		var sentinel := GLTFAssetLoader.instantiate_red_star_sentinel()
		if sentinel != null:
			visual_root.add_child(sentinel)
			_add_sentinel_flash()
			return
		# Fall through to the Volkov visual if the GLB is missing.
	var model := GLTFAssetLoader.instantiate_soviet_teammate()
	if model != null:
		visual_root.add_child(model)
		_clip_model_arms(model)
	else:
		_setup_fallback_visual()
	_add_soviet_details()
	_add_rifle_and_arms()

## The sentinel model already holds its rifle diagonally across
## the chest, so only a muzzle flash/light is added at the barrel
## tip (measured from the thumbnail); no second rifle or arms.
func _add_sentinel_flash() -> void:
	_rifle_group = Node3D.new()
	_rifle_group.name = "SentinelRifleGroup"
	_rifle_group.position = Vector3(-0.25, 1.42, -0.30)
	visual_root.add_child(_rifle_group)
	_flash = MeshInstance3D.new()
	_flash.name = "SentinelMuzzleFlash"
	var flash_mesh := SphereMesh.new()
	flash_mesh.radius = 0.06
	flash_mesh.height = 0.12
	flash_mesh.radial_segments = 8
	flash_mesh.rings = 4
	_flash.mesh = flash_mesh
	var flash_mat := StandardMaterial3D.new()
	flash_mat.albedo_color = Color(1.0, 0.72, 0.25)
	flash_mat.emission_enabled = true
	flash_mat.emission = Color(1.0, 0.55, 0.12)
	flash_mat.emission_energy_multiplier = 3.0
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash.material_override = flash_mat
	_flash.scale = Vector3(1, 1, 2.4)
	_flash.visible = false
	_rifle_group.add_child(_flash)
	_flash_light = OmniLight3D.new()
	_flash_light.name = "SentinelMuzzleLight"
	_flash_light.shadow_enabled = false
	_flash_light.light_color = Color(1.0, 0.62, 0.22)
	_flash_light.visible = false
	_flash_light.omni_range = 7.0
	_flash_light.position = Vector3.ZERO
	_rifle_group.add_child(_flash_light)

func _clip_model_arms(root: Node) -> void:
	if root is MeshInstance3D:
		var mi := root as MeshInstance3D
		for surface in mi.mesh.get_surface_count():
			var src := mi.mesh.surface_get_material(surface) as StandardMaterial3D
			var shader := Shader.new()
			shader.code = """
shader_type spatial;
render_mode diffuse_lambert, specular_schlick_ggx;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform vec3 tint = vec3(1.08, 0.94, 0.72);
varying vec3 local_pos;
void vertex() { local_pos = VERTEX; }
void fragment() {
	if (abs(local_pos.x) > 0.235 && local_pos.y < 0.58 && local_pos.y > -0.38) {
		discard;
	}
	ALBEDO = texture(albedo_tex, UV).rgb * tint;
	ROUGHNESS = 0.92;
}
"""
			var mat := ShaderMaterial.new()
			mat.shader = shader
			if src != null and src.albedo_texture != null:
				mat.set_shader_parameter("albedo_tex", src.albedo_texture)
			mi.set_surface_override_material(surface, mat)
	for child in root.get_children():
		_clip_model_arms(child)

## Soviet identity overlay: SSh-40 style helmet dome over the model
## helmet, red star on the chest, rolled greatcoat + backpack.
func _add_soviet_details() -> void:
	var khaki := _mat(Color(0.36, 0.35, 0.22))
	var canvas := _mat(Color(0.45, 0.42, 0.30))
	var helmet := MeshInstance3D.new()
	helmet.name = "SovietHelmet"
	var dome := SphereMesh.new()
	dome.radius = 0.145
	dome.height = 0.24
	dome.radial_segments = 16
	dome.rings = 8
	helmet.mesh = dome
	helmet.material_override = khaki
	helmet.scale = Vector3(1.0, 0.68, 1.08)
	helmet.position = Vector3(0, 1.75, 0.01)
	visual_root.add_child(helmet)
	var star := MeshInstance3D.new()
	star.name = "RedStar"
	var star_mesh := PrismMesh.new()
	star_mesh.size = Vector3(0.07, 0.07, 0.012)
	star.mesh = star_mesh
	star.material_override = _mat(Color(0.72, 0.10, 0.08))
	star.rotation.z = PI * 0.25
	star.position = Vector3(-0.11, 1.42, -0.145)
	visual_root.add_child(star)
	var pack := MeshInstance3D.new()
	pack.name = "Backpack"
	var pack_mesh := BoxMesh.new()
	pack_mesh.size = Vector3(0.34, 0.42, 0.16)
	pack.mesh = pack_mesh
	pack.material_override = canvas
	pack.position = Vector3(0, 1.22, 0.20)
	visual_root.add_child(pack)
	var roll := MeshInstance3D.new()
	roll.name = "GreatcoatRoll"
	var roll_mesh := CylinderMesh.new()
	roll_mesh.top_radius = 0.075
	roll_mesh.bottom_radius = 0.075
	roll_mesh.height = 0.42
	roll_mesh.radial_segments = 10
	roll.mesh = roll_mesh
	roll.material_override = khaki
	roll.rotation.z = PI * 0.5
	roll.position = Vector3(0, 1.48, 0.21)
	visual_root.add_child(roll)

func _mat(color: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.95
	return m

func _limb(parent: Node3D, label: String, from: Vector3, to: Vector3, radius: float, material: Material) -> void:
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
	var dir := (to - from).normalized()
	if dir.length() > 0.001:
		limb.transform.basis = Basis(Quaternion(Vector3.UP, dir))
	parent.add_child(limb)

func _ball(parent: Node3D, label: String, at: Vector3, radius: float, material: Material) -> void:
	var ball := MeshInstance3D.new()
	ball.name = label
	var sphere := SphereMesh.new()
	sphere.radius = radius
	sphere.height = radius * 2.0
	sphere.radial_segments = 10
	sphere.rings = 6
	ball.mesh = sphere
	ball.material_override = material
	ball.position = at
	parent.add_child(ball)

func _add_rifle_and_arms() -> void:
	var uniform := _mat(Color(0.42, 0.40, 0.27))
	var skin := _mat(Color(0.76, 0.57, 0.43))
	var wood := _mat(Color(0.32, 0.21, 0.12))
	var metal := _mat(Color(0.15, 0.16, 0.17))
	_rifle_group = Node3D.new()
	_rifle_group.name = "TeammateRifleGroup"
	_rifle_group.position = Vector3(0.17, 1.38, -0.05)
	visual_root.add_child(_rifle_group)
	var stock := MeshInstance3D.new()
	stock.name = "TeammateRifleStock"
	var stock_mesh := BoxMesh.new()
	stock_mesh.size = Vector3(0.055, 0.10, 0.72)
	stock.mesh = stock_mesh
	stock.material_override = wood
	stock.position = Vector3(0, -0.03, -0.22)
	_rifle_group.add_child(stock)
	var barrel := MeshInstance3D.new()
	barrel.name = "TeammateRifleBarrel"
	var barrel_mesh := CylinderMesh.new()
	barrel_mesh.top_radius = 0.015
	barrel_mesh.bottom_radius = 0.015
	barrel_mesh.height = 0.55
	barrel_mesh.radial_segments = 8
	barrel.mesh = barrel_mesh
	barrel.material_override = metal
	barrel.rotation.x = PI * 0.5
	barrel.position = Vector3(0, 0.03, -0.72)
	_rifle_group.add_child(barrel)
	_flash = MeshInstance3D.new()
	_flash.name = "TeammateMuzzleFlash"
	var flash_mesh := SphereMesh.new()
	flash_mesh.radius = 0.06
	flash_mesh.height = 0.12
	flash_mesh.radial_segments = 8
	flash_mesh.rings = 4
	_flash.mesh = flash_mesh
	var flash_mat := StandardMaterial3D.new()
	flash_mat.albedo_color = Color(1.0, 0.72, 0.25)
	flash_mat.emission_enabled = true
	flash_mat.emission = Color(1.0, 0.55, 0.12)
	flash_mat.emission_energy_multiplier = 3.0
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_flash.material_override = flash_mat
	_flash.scale = Vector3(1, 1, 2.4)
	_flash.position = Vector3(0, 0.03, -1.02)
	_flash.visible = false
	_rifle_group.add_child(_flash)
	_flash_light = OmniLight3D.new()
	_flash_light.name = "TeammateMuzzleLight"
	_flash_light.shadow_enabled = false
	_flash_light.light_color = Color(1.0, 0.62, 0.22)
	_flash_light.visible = false
	_flash_light.omni_range = 7.0
	_flash_light.position = _flash.position
	_rifle_group.add_child(_flash_light)
	# Holding arms: right hand on grip, left hand under forestock.
	var arms := Node3D.new()
	arms.name = "TeammateHoldingArms"
	_rifle_group.add_child(arms)
	_limb(arms, "RightArm", Vector3(0.05, 0.08, 0.10), Vector3(0.16, -0.24, 0.08), 0.052, uniform)
	_limb(arms, "RightForearm", Vector3(0.16, -0.24, 0.08), Vector3(0.02, -0.10, -0.06), 0.044, uniform)
	_ball(arms, "RightHand", Vector3(0.0, -0.08, -0.08), 0.045, skin)
	_limb(arms, "LeftArm", Vector3(-0.40, 0.08, 0.10), Vector3(-0.30, -0.26, -0.18), 0.052, uniform)
	_limb(arms, "LeftForearm", Vector3(-0.30, -0.26, -0.18), Vector3(-0.03, -0.10, -0.48), 0.044, uniform)
	_ball(arms, "LeftHand", Vector3(0.0, -0.08, -0.52), 0.045, skin)
	preload("res://scripts/environment/static_batcher.gd").merge_subtree(arms, 30.0)

func _setup_fallback_visual() -> void:
	var uniform := _mat(Color(0.42, 0.40, 0.27))
	var torso := MeshInstance3D.new()
	torso.name = "TeammateFallbackTorso"
	var mesh := BoxMesh.new()
	mesh.size = Vector3(0.46, 1.05, 0.26)
	torso.mesh = mesh
	torso.material_override = uniform
	torso.position = Vector3(0, 0.95, 0)
	visual_root.add_child(torso)
