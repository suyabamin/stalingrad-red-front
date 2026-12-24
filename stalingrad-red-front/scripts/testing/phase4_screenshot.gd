extends Node
## Phase 4 screenshots: one per mission (2-6), from player spawn looking
## down the route after starting the mission.
func _ready() -> void:
	for mission_id in ["mission_02", "mission_03", "mission_04", "mission_05", "mission_06"]:
		GameManager.selected_mission_id = mission_id
		var main: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(main)
		await get_tree().process_frame
		await get_tree().process_frame
		main.get_node("HUD").call("_on_start_mission_pressed")
		for i in range(50):
			await get_tree().process_frame
		get_viewport().get_texture().get_image().save_png("user://phase4_%s.png" % mission_id)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	GameManager.selected_mission_id = "mission_01"
	print("PHASE4 SCREENSHOTS SAVED")
	get_tree().quit(0)
