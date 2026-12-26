extends Node
func _save(name: String) -> void:
	var img := get_viewport().get_texture().get_image()
	DirAccess.make_dir_recursive_absolute(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-dogfight")
	img.save_png(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-dogfight/" + name)
	print("SAVED ", name)
func _ready() -> void:
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().create_timer(0.6).timeout
	m.player_pos = Vector3(12, 2.9, 57)
	m.walk_yaw = 0.62
	m.walk_pitch = -0.09
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("mission7_airbase.png")
	m.debug_board_and_start()
	m.throttle = 0.8
	m.speed = 55.0
	m.plane.position = Vector3(0, 60, -260)
	m.external_cam = false
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("mission7_cockpit.png")
	m.stage = m.Stage.COMBAT
	m._spawn_combat()
	m.external_cam = true
	for entry in m.ai_planes:
		var n := entry["node"] as Node3D
		if entry["faction"] == "german":
			n.position = m.plane.position + Vector3(randf_range(-45, 45), randf_range(2, 18), -110)
		else:
			n.position = m.plane.position + Vector3(-30 if randf() > 0.5 else 30, 4, -25)
	for entry in m.ai_planes:
		if entry["faction"] == "german":
			entry["vel"] = Vector3(18, 0, 55)
			break
	for i in range(14):
		m._fire_projectile(m.plane.position + Vector3(-2.6 if i % 2 == 0 else 2.6, 0, -8 - i * 7), Vector3(0, 0, -560), "soviet", "player")
	await get_tree().create_timer(0.07).timeout
	await RenderingServer.frame_post_draw
	_save("dogfight_external.png")
	m.external_cam = false
	m.stage = m.Stage.RETURN
	m.plane.position = Vector3(0, 9, -60)
	m.plane.rotation = Vector3.ZERO
	m.speed = 38.0
	m.throttle = 0.15
	m.gear_down = true
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("mission7_landing.png")
	get_tree().quit(0)
