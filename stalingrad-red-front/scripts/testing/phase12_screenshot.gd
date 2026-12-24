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
	var encounter = main.find_child("EncounterManager", true, false)
	if encounter != null:
		for child in encounter.get_children():
			child.queue_free()
	var head: Node3D = player.get_node("Head")
	var plane = get_tree().get_nodes_in_group("enemy_planes")[0]
	var plane2 = get_tree().get_nodes_in_group("enemy_planes")[1]
	plane.global_position = player.global_position + Vector3(-6, 20, -52)
	plane.set("_velocity", Vector3(4, -5, 30))
	plane.set("_state", "approach")
	plane2.global_position = player.global_position + Vector3(16, 30, -80)
	plane2.set("_velocity", Vector3(-3, -3, 28))
	plane2.set("_state", "approach")
	head.rotation.x = 0.34
	await get_tree().create_timer(1.5).timeout
	await RenderingServer.frame_post_draw
	_save("phase12_planes_strafing.png")
	# AA gun manned view firing at plane.
	var aa = main.get_node("AAGun")
	aa.call("_mount", player)
	plane.global_position = aa.global_position + Vector3(0, 17, -42)
	plane.set("_velocity", Vector3(6, 0, 0))
	plane.set("_state", "climb")
	player.rotation.y = 0.0
	head.rotation.x = 0.40
	await get_tree().process_frame
	await get_tree().process_frame
	for i in 5:
		aa.call("_fire")
	await RenderingServer.frame_post_draw
	_save("phase12_aa_gun_firing.png")
	# Shootdown: plane crashes ahead, wreck burning.
	plane.call("apply_damage", 10000)
	plane.global_position = player.global_position + Vector3(-3, 7, -26)
	plane.set("_velocity", Vector3(2, -4, 10))
	head.rotation.x = 0.05
	await get_tree().create_timer(2.4).timeout
	await RenderingServer.frame_post_draw
	_save("phase12_plane_shotdown.png")
	print("PHASE12 SCREENSHOTS SAVED")
	get_tree().quit(0)
func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("saved ", file_name)
