extends Node
func _ready() -> void:
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	var hud: Node = main.get_node("HUD")
	hud.call("_on_start_mission_pressed")
	for i in range(45):
		await get_tree().process_frame
	var img := get_viewport().get_texture().get_image()
	img.save_png("user://phase1_screenshot.png")
	print("SCREENSHOT SAVED ", img.get_size())
	get_tree().quit(0)
