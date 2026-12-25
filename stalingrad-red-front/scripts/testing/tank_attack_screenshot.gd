extends Node
## Screenshots: Panzer IV attacking down the street (telegraph glow +
## shell), then the burning wreck after destruction. Mission 2.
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
	# Let it drive in, then catch the telegraph + first shell.
	player.global_position = Vector3(6.5, 0.1, -1)
	player.rotation.y = 0.62
	player.get_node("Head").rotation.x = -0.02
	tank.global_position = Vector3(-1.0, 0, -11)
	tank.set("_fire_timer", 0.8)
	await get_tree().create_timer(1.55).timeout # telegraph glow up
	await RenderingServer.frame_post_draw
	_save("tank_attacking_telegraph.png")
	await get_tree().create_timer(0.75).timeout # shell in flight
	await RenderingServer.frame_post_draw
	_save("tank_attacking_shell.png")
	# Destroy it close ahead: burning wreck.
	tank.global_position = Vector3(-1.0, 0, -9)
	tank.call("apply_damage", 10000)
	await get_tree().create_timer(1.4).timeout
	await RenderingServer.frame_post_draw
	_save("tank_destroyed_wreck.png")
	print("TANK SCREENSHOTS SAVED")
	get_tree().quit(0)
func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("saved ", file_name)
