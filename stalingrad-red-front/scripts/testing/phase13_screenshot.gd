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
	# 1) Teammate visible beside player from player view.
	head.rotation.x = -0.02
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	_save("phase13_teammate_visible.png")
	# 2) Plane strafing overhead.
	var plane = get_tree().get_nodes_in_group("enemy_planes")[0]
	var plane2 = get_tree().get_nodes_in_group("enemy_planes")[1]
	plane.global_position = player.global_position + Vector3(-5, 12, -36)
	plane.set("_velocity", Vector3(5, -4, 30))
	plane.set("_state", "approach")
	plane2.global_position = player.global_position + Vector3(18, 28, -85)
	plane2.set("_velocity", Vector3(-4, -2, 28))
	plane2.set("_state", "approach")
	head.rotation.x = 0.30
	await get_tree().create_timer(0.9).timeout
	await RenderingServer.frame_post_draw
	_save("phase13_plane_strafing.png")
	# 3) Hand AA firing up at plane.
	var manager = player.get_node("WeaponManager")
	manager.call("switch_weapon", 3)
	await get_tree().create_timer(0.6).timeout
	plane.global_position = player.global_position + Vector3(0, 20, -40)
	plane.set("_velocity", Vector3(6, 0, 2))
	plane.set("_state", "climb")
	player.rotation.y = 0.0
	head.rotation.x = 0.46
	await get_tree().physics_frame
	for i in 4:
		manager.current_weapon.fire_cooldown = 0.0
		manager.call("_fire_current_weapon")
		await get_tree().physics_frame
	await RenderingServer.frame_post_draw
	_save("phase13_hand_aa_firing.png")
	# 4) Enemies closeup (roles): place encounter enemies in a row.
	var encounter = main.find_child("EncounterManager", true, false)
	var idx := 0
	for child in encounter.get_children():
		if child.is_in_group("enemies"):
			child.global_position = player.global_position + Vector3(-2.6 + float(idx) * 2.6, 0.1, -6.5)
			child.rotation.y = PI
			child.set_physics_process(false)
			idx += 1
	head.rotation.x = 0.0
	await get_tree().create_timer(0.5).timeout
	await RenderingServer.frame_post_draw
	_save("phase13_enemies_closeup.png")
	print("PHASE13 SCREENSHOTS SAVED enemies=", idx)
	get_tree().quit(0)
func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("saved ", file_name)
