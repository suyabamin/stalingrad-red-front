extends Node
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.8).timeout
	var player = main.get_node("Player")
	player.get_node("Health").maximum_health = 100000
	player.get_node("Health").current_health = 100000
	var head: Node3D = player.get_node("Head")
	# 1) Integrated T-34 beside route (placed x=-(11-2.6), z=-34).
	player.global_position = Vector3(-1.0, 1.0, -27.0)
	player.rotation.y = 0.95
	head.rotation.x = -0.05
	await get_tree().create_timer(0.5).timeout
	await RenderingServer.frame_post_draw
	_save("assets_mission1_t34.png")
	# 2) Strafing plane side profile: nose must lead velocity (+X here).
	var plane = get_tree().get_nodes_in_group("enemy_planes")[0]
	plane.global_position = player.global_position + Vector3(-16, 14, -34)
	plane.set("_velocity", Vector3(30, -2, 4))
	plane.set("_state", "climb")
	player.rotation.y = 0.0
	head.rotation.x = 0.32
	await get_tree().create_timer(0.55).timeout
	await RenderingServer.frame_post_draw
	_save("assets_plane_orientation.png")
	print("ASSET SCREENSHOTS SAVED")
	get_tree().quit(0)
func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("saved ", file_name)
