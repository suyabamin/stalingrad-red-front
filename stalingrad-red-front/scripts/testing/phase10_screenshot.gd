extends Node
## Phase 10 screenshots: destroyed-city dressing in every mission.
func _ready() -> void:
	for mission_id in ["mission_01", "mission_02", "mission_03", "mission_04", "mission_05", "mission_06"]:
		GameManager.selected_mission_id = mission_id
		var main: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(main)
		await get_tree().process_frame
		await get_tree().process_frame
		main.get_node("HUD").call("_on_start_mission_pressed")
		await get_tree().create_timer(1.2).timeout
		for i in 6:
			await get_tree().process_frame
		get_viewport().get_texture().get_image().save_png("user://phase10_" + mission_id + ".png")
		print("PHASE10 saved ", mission_id)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	print("PHASE10 SCREENSHOTS SAVED")
	get_tree().quit(0)
