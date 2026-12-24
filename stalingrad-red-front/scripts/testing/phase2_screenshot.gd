extends Node
func _ready() -> void:
	var menu: Node = load("res://scenes/ui/main_menu.tscn").instantiate()
	add_child(menu)
	for i in range(20):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase2_main_menu.png")
	menu.call("show_screen", "missions")
	for i in range(10):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase2_mission_select.png")
	menu.call("show_screen", "settings")
	for i in range(10):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase2_settings.png")
	print("PHASE2 SCREENSHOTS SAVED")
	get_tree().quit(0)
