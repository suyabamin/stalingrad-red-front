extends Node
func _save(name: String) -> void:
	var img := get_viewport().get_texture().get_image()
	DirAccess.make_dir_recursive_absolute(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-mission7-detail")
	img.save_png(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-mission7-detail/" + name)
	print("SAVED ", name)
func _ready() -> void:
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().create_timer(0.6).timeout
	# spawn view: Yak, ground equipment, hangars, revetments
	m.player_pos = Vector3(14, 2.9, 58)
	m.walk_yaw = 0.62
	m.walk_pitch = -0.09
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("mission7_detail_airbase.png")
	# runway view: edge lamps, thresholds, telephone line, tower
	m.player_pos = Vector3(18, 3.2, 86)
	m.walk_yaw = 0.12
	m.walk_pitch = -0.06
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("mission7_detail_runway.png")
	get_tree().quit(0)
