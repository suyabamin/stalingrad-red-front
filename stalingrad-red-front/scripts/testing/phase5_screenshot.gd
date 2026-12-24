extends Node
## Phase 5 screenshots: main menu, credits, and gameplay for Missions 1-6
## from player spawn after starting each mission.
func _ready() -> void:
	var menu: Node = load("res://scenes/ui/main_menu.tscn").instantiate()
	add_child(menu)
	for i in range(30):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase5_main_menu.png")
	menu.call("show_screen", "credits")
	for i in range(20):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase5_credits.png")
	menu.queue_free()
	await get_tree().process_frame
	await get_tree().process_frame
	for mission_id in ["mission_01", "mission_02", "mission_03", "mission_04", "mission_05", "mission_06"]:
		GameManager.selected_mission_id = mission_id
		var main: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(main)
		await get_tree().process_frame
		await get_tree().process_frame
		main.get_node("HUD").call("_on_start_mission_pressed")
		for i in range(60):
			await get_tree().process_frame
		get_viewport().get_texture().get_image().save_png("user://phase5_%s.png" % mission_id)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	GameManager.selected_mission_id = "mission_01"
	print("PHASE5 SCREENSHOTS SAVED")
	get_tree().quit(0)
