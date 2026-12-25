extends Node
## Mission 4 screenshots from fixed viewpoints per zone.
func _ready() -> void:
	GameManager.selected_mission_id = "mission_04"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(1.0).timeout
	var player := main.get_node("Player") as Node3D
	var shots := [
		["frontline", Vector3(0, 0.1, 24), 0.0],
		["street_gate", Vector3(0, 0.1, -14), 0.0],
		["courtyard", Vector3(0, 0.1, -29), 0.0],
		["hall", Vector3(0, 0.1, -40), 0.0],
		["railway", Vector3(0, 0.1, -76), 0.0],
		["bunker", Vector3(0, 0.1, -94), 0.0],
	]
	for shot in shots:
		player.global_position = shot[1]
		player.rotation.y = shot[2]
		await get_tree().create_timer(0.45).timeout
		for i in 4:
			await get_tree().process_frame
		get_viewport().get_texture().get_image().save_png("user://mission4_" + shot[0] + ".png")
		print("MISSION4 saved ", shot[0])
	print("MISSION4 SCREENSHOTS SAVED")
	get_tree().quit(0)
