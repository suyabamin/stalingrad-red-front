extends Node
## Screenshots: destroyed tank burning with smoke column (Mission 2),
## crashed aircraft wreck fire + smoke (Mission 1).
func _ready() -> void:
	GameManager.selected_mission_id = "mission_02"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.5).timeout
	var player = main.get_node("Player")
	player.get_node("Health").maximum_health = 100000
	player.get_node("Health").current_health = 100000
	var encounter = main.find_child("EncounterManager", true, false)
	if encounter != null:
		for child in encounter.get_children():
			child.queue_free()
	var tank = get_tree().get_nodes_in_group("enemy_tanks")[0]
	player.global_position = Vector3(5.5, 0.1, -1)
	player.rotation.y = 0.45
	player.get_node("Head").rotation.x = 0.10
	tank.global_position = Vector3(-1.0, 0, -12)
	tank.call("apply_damage", 10000)
	await get_tree().create_timer(5.0).timeout # smoke column develops
	await RenderingServer.frame_post_draw
	_save("wreck_tank_fire_smoke.png")
	# Crashed aircraft ahead, burning.
	var plane = get_tree().get_nodes_in_group("enemy_planes")[0]
	plane.call("apply_damage", 10000)
	plane.global_position = player.global_position + Vector3(1, 2.5, -30)
	plane.set("_velocity", Vector3(0, -5, 3))
	player.rotation.y = 0.18
	player.get_node("Head").rotation.x = 0.12
	await get_tree().create_timer(3.2).timeout
	await RenderingServer.frame_post_draw
	_save("wreck_plane_fire_smoke.png")
	print("WRECK FIRE SCREENSHOTS SAVED")
	get_tree().quit(0)

func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("saved ", file_name)
