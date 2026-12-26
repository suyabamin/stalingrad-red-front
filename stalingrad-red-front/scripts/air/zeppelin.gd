extends Area3D
## Uploaded Zeppelin airship: slow free-flying observation airship
## drifting high over the battlefield (it is a rigid airship with
## gondolas, not a tethered balloon). Shootable: damage -> smoke ->
## fire -> slow descent and burning wreck. License UNKNOWN, see
## docs/AIRCRAFT_ASSET_INVENTORY.md.
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")

var health := 260
var is_dead := false
var _smoke: GPUParticles3D
var _drift := Vector3(2.2, 0.0, -0.7)
var _t := 0.0
var _base_y := 95.0

func _ready() -> void:
	add_to_group("enemy_planes")
	add_to_group("zeppelin")
	collision_layer = 32
	collision_mask = 0
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 6.0
	capsule.height = 40.0
	shape.shape = capsule
	shape.rotation.x = PI * 0.5
	add_child(shape)
	var model := GLTFAssetLoader.instantiate_zeppelin()
	if model != null:
		add_child(model)
	_smoke = GPUParticles3D.new()
	_smoke.name = "ZeppelinSmoke"
	_smoke.amount = 30
	_smoke.lifetime = 2.6
	_smoke.emitting = false
	var pm := ParticleProcessMaterial.new()
	pm.direction = Vector3(0, 1, 0.3)
	pm.spread = 14.0
	pm.initial_velocity_min = 2.0
	pm.initial_velocity_max = 4.5
	pm.scale_min = 1.2
	pm.scale_max = 2.6
	pm.color = Color(0.12, 0.11, 0.10, 0.55)
	_smoke.process_material = pm
	var quad := QuadMesh.new()
	quad.size = Vector2(3.2, 3.2)
	var qm := StandardMaterial3D.new()
	qm.albedo_color = Color(0.12, 0.11, 0.10, 0.5)
	qm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	qm.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	qm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	quad.material = qm
	_smoke.draw_pass_1 = quad
	add_child(_smoke)
	_base_y = global_position.y

func _process(delta: float) -> void:
	_t += delta
	if is_dead:
		if global_position.y > 7.0:
			global_position += Vector3(_drift.x * 0.4, -3.2, _drift.z * 0.4) * delta
			rotation.z = move_toward(rotation.z, 0.16, delta * 0.05)
			if global_position.y <= 7.0:
				global_position.y = 7.0
				var scene_root := get_tree().current_scene
				CombatEffects.spawn_explosion(scene_root, global_position, 0.0, &"aircraft")
				CombatEffects.spawn_wreck_fire(scene_root, global_position + Vector3.UP, 3.4, "WreckFireZeppelin")
		return
	# Wind drift + gentle bob and yaw sway; wraps around the map.
	global_position += _drift * delta
	global_position.y = _base_y + sin(_t * 0.11) * 2.4
	rotation.y = sin(_t * 0.05) * 0.14
	rotation.z = sin(_t * 0.09) * 0.02
	if global_position.x > 260.0:
		global_position.x = -260.0

func apply_damage(amount: int) -> void:
	if is_dead or amount <= 0:
		return
	health -= amount
	CombatEffects.spawn_hit_puff(get_tree().current_scene, global_position)
	if health <= 150 and _smoke != null:
		_smoke.emitting = true
	if health <= 0:
		is_dead = true
		if _smoke != null:
			_smoke.emitting = true
		CombatEffects.spawn_wreck_fire(get_tree().current_scene, global_position, 3.0, "WreckFireZeppelinAir")
