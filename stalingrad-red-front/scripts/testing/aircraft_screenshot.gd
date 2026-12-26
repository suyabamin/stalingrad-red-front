extends Node
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
func _save(name: String) -> void:
	DirAccess.make_dir_recursive_absolute(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-aircraft")
	get_viewport().get_texture().get_image().save_png(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-aircraft/" + name)
	print("SAVED ", name)
func _ready() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0.55, 0.65, 0.75)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.9, 0.9, 0.9)
	e.ambient_light_energy = 1.1
	env.environment = e
	add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50, -30, 0)
	add_child(sun)
	var models := [GLTFAssetLoader.instantiate_bf109_f2(), GLTFAssetLoader.instantiate_bf109_second(), GLTFAssetLoader.instantiate_soviet_fighter()]
	for i in models.size():
		models[i].position = Vector3(-16 + i * 16, 0, 0)
		models[i].rotation.y = 0.7
		add_child(models[i])
	var zep := GLTFAssetLoader.instantiate_zeppelin()
	zep.position = Vector3(6, 20, -52)
	zep.rotation.y = 0.5
	add_child(zep)
	var cam := Camera3D.new()
	cam.position = Vector3(20, 7, 30)
	add_child(cam)
	cam.current = true
	cam.look_at(Vector3(0, 4, -6), Vector3.UP)
	await get_tree().create_timer(0.5).timeout
	await RenderingServer.frame_post_draw
	_save("aircraft_lineup.png")
	for m in models:
		m.queue_free()
	zep.queue_free()
	cam.queue_free()
	var m7: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m7)
	await get_tree().create_timer(0.6).timeout
	m7.player_pos = Vector3(12, 2.9, 57)
	m7.walk_yaw = 0.62
	m7.walk_pitch = -0.09
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("mission7_soviet_airbase.png")
	m7.debug_board_and_start()
	m7.throttle = 0.8
	m7.speed = 55.0
	m7.plane.position = Vector3(0, 60, -260)
	m7.external_cam = false
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("mission7_soviet_cockpit.png")
	m7._spawn_combat()
	m7.external_cam = true
	for entry in m7.ai_planes:
		var n := entry["node"] as Node3D
		if entry["faction"] == "german":
			n.position = m7.plane.position + Vector3(randf_range(-40, 40), randf_range(2, 16), -95)
		else:
			n.position = m7.plane.position + Vector3(-28, 4, -22)
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("mission7_bf109_dogfight.png")
	get_tree().quit(0)
