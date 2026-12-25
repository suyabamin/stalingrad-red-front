extends Node3D
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## VFX screenshots on a small test range: firing (muzzle flash + tracer
## + metal impact), surface impacts, explosion, persistent barrel fire.
## Run (windowed or xvfb): godot --path . res://scenes/testing/vfx_screenshot.tscn
## Saves vfx_firing.png / vfx_impact.png / vfx_explosion.png / vfx_fire.png
## to user:// (path printed).

var _camera: Camera3D

func _ready() -> void:
	_build_range()
	await get_tree().process_frame
	await get_tree().process_frame

	# 1) Firing: muzzle flash + tracer into the metal barrel.
	_camera.global_position = Vector3(3.6, 2.1, 1.4)
	_camera.look_at(Vector3(0.2, 1.0, -5.5))
	var muzzle := Vector3(1.15, 1.5, -0.7)
	var hit := Vector3(1.8, 0.85, -5.6)
	CombatEffects.spawn_muzzle_flash(self, muzzle, (hit - muzzle).normalized(), 1.3)
	CombatEffects.spawn_tracer(self, muzzle, hit)
	var barrel := get_node_or_null("MetalBarrel")
	CombatEffects.spawn_impact(self, hit, Vector3(0.3, 0.2, 1).normalized(), false, barrel)
	await _wait(0.02)
	CombatEffects.spawn_muzzle_flash(self, muzzle, (hit - muzzle).normalized(), 1.6)
	await RenderingServer.frame_post_draw
	_save("vfx_firing.png")

	# 2) Surface impacts: brick / concrete / wood / metal / ground.
	_camera.global_position = Vector3(0.0, 1.8, 1.5)
	_camera.look_at(Vector3(0.0, 1.0, -6.0))
	await _wait(0.9)
	var panels := [["BrickWall", -3.6, -5.7], ["ConcreteWall", -1.8, -5.7],
		["WoodCrate", 0.0, -5.2], ["MetalBarrel", 1.8, -5.6]]
	for entry in panels:
		var node := get_node_or_null(entry[0])
		CombatEffects.spawn_impact(self, Vector3(entry[1], 1.15, entry[2]),
			Vector3.BACK, false, node)
	CombatEffects.spawn_impact(self, Vector3(3.4, 0.05, -4.6), Vector3.UP, false, null)
	await _wait(0.10)
	_save("vfx_impact.png")

	# 3) Explosion (tank shell scale).
	_camera.global_position = Vector3(4.5, 2.6, 3.5)
	_camera.look_at(Vector3(0.0, 1.0, -7.0))
	await _wait(1.2)
	CombatEffects.spawn_explosion(self, Vector3(0.0, 0.15, -7.0), 0.0, &"tank")
	await _wait(0.28)
	_save("vfx_explosion.png")
	await _wait(0.55)
	_save("vfx_explosion_smoke.png")

	# 4) Persistent fire on barrels + wreck.
	_camera.global_position = Vector3(3.4, 2.1, -1.8)
	_camera.look_at(Vector3(0.2, 0.9, -8.0))
	await _wait(1.6)
	_save("vfx_fire.png")
	print("VFX SCREENSHOTS SAVED to ", ProjectSettings.globalize_path("user://"))
	get_tree().quit(0)

func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout
	await RenderingServer.frame_post_draw

func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("VFX saved ", file_name)

func _build_range() -> void:
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48.0, -32.0, 0.0)
	sun.light_energy = 1.15
	add_child(sun)
	var env := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color(0.55, 0.60, 0.66)
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.62, 0.64, 0.68)
	environment.ambient_light_energy = 0.75
	environment.fog_enabled = true
	environment.fog_light_color = Color(0.55, 0.60, 0.66)
	environment.fog_density = 0.008
	env.environment = environment
	add_child(env)
	_camera = Camera3D.new()
	_camera.fov = 62.0
	add_child(_camera)
	_camera.current = true

	_box("Ground", Vector3(30, 0.2, 30), Vector3(0, -0.1, -6), Color(0.42, 0.38, 0.31), "ground")
	_box("BrickWall", Vector3(1.7, 2.6, 0.5), Vector3(-3.6, 1.3, -6.0), Color(0.55, 0.30, 0.22), "brick")
	_box("ConcreteWall", Vector3(1.7, 2.6, 0.5), Vector3(-1.8, 1.3, -6.0), Color(0.62, 0.61, 0.58), "concrete")
	_box("WoodCrate", Vector3(1.5, 1.5, 1.5), Vector3(0.0, 0.75, -6.0), Color(0.48, 0.35, 0.20), "wood")
	_barrel("MetalBarrel", Vector3(1.8, 0.55, -6.0), Color(0.32, 0.36, 0.33))
	_barrel("BurningBarrelA", Vector3(-1.2, 0.55, -7.6), Color(0.38, 0.24, 0.16))
	_barrel("BurningBarrelB", Vector3(-0.2, 0.55, -8.2), Color(0.30, 0.28, 0.26))
	_box("WreckHull", Vector3(2.6, 1.0, 4.6), Vector3(2.4, 0.5, -8.6), Color(0.28, 0.30, 0.26), "metal")
	_box("RuinWallL", Vector3(0.6, 5.0, 9.0), Vector3(-6.5, 2.5, -7.0), Color(0.58, 0.48, 0.40), "brick")
	_box("RuinWallR", Vector3(0.6, 4.0, 9.0), Vector3(6.5, 2.0, -7.0), Color(0.55, 0.52, 0.48), "concrete")
	_box("Backdrop", Vector3(16, 6, 0.6), Vector3(0, 3, -12.5), Color(0.50, 0.44, 0.38), "brick")

func _ready_fires() -> void:
	pass

func _notification(what: int) -> void:
	if what == NOTIFICATION_READY:
		CombatEffects.spawn_persistent_fire(self, Vector3(-1.2, 1.05, -7.6), 1.0, "PersistentFireBarrelA")
		CombatEffects.spawn_persistent_fire(self, Vector3(-0.2, 1.05, -8.2), 0.8, "PersistentFireBarrelB")
		CombatEffects.spawn_persistent_fire(self, Vector3(2.4, 0.95, -8.6), 1.7, "PersistentFireWreck")

func _box(label: String, size: Vector3, at: Vector3, color: Color, surface: String) -> void:
	var body := StaticBody3D.new()
	body.name = label
	body.set_meta("vfx_surface", surface)
	body.position = at
	var mesh_instance := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.95
	mesh.material = material
	mesh_instance.mesh = mesh
	body.add_child(mesh_instance)
	var shape_node := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	shape_node.shape = shape
	body.add_child(shape_node)
	add_child(body)

func _barrel(label: String, at: Vector3, color: Color) -> void:
	var body := StaticBody3D.new()
	body.name = label
	body.set_meta("vfx_surface", "metal")
	body.position = at
	var mesh_instance := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = 0.36
	mesh.bottom_radius = 0.36
	mesh.height = 1.1
	mesh.radial_segments = 16
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.8
	material.metallic = 0.25
	mesh.material = material
	mesh_instance.mesh = mesh
	body.add_child(mesh_instance)
	var shape_node := CollisionShape3D.new()
	var shape := CylinderShape3D.new()
	shape.radius = 0.36
	shape.height = 1.1
	shape_node.shape = shape
	body.add_child(shape_node)
	add_child(body)
