extends Node
## All missions unlocked + objective direction HUD + screenshots.
## Run: godot --path . res://scenes/testing/direction_unlock_check.tscn

var _passed := 0
var _failed := 0

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _ready() -> void:
	SaveManager.new_campaign()
	for mission in SaveManager.MISSIONS:
		_check("%s unlocked" % mission["id"], SaveManager.is_unlocked(mission["id"]))
	_check("unknown mission not unlocked", not SaveManager.is_unlocked("mission_99"))
	var dir := OS.get_environment("HOME") + "/workspace/your_files/stalingrad-direction"
	DirAccess.make_dir_recursive_absolute(dir)
	var menu: Node = load("res://scenes/ui/main_menu.tscn").instantiate()
	add_child(menu)
	for i in range(15):
		await get_tree().process_frame
	menu.call("show_screen", "missions")
	for i in range(10):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(dir + "/mission_select_all_unlocked.png")
	menu.queue_free()
	await get_tree().process_frame
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	for i in range(10):
		await get_tree().process_frame
	var hud: Node = main.get_node("HUD")
	_check("briefing explains how to complete", "HOW TO COMPLETE" in hud.briefing_objectives.text)
	hud.call("_on_start_mission_pressed")
	for i in range(45):
		await get_tree().process_frame
	_check("direction label visible", hud.direction_label.visible)
	_check("direction shows objective and distance", "OBJECTIVE 1/5" in hud.direction_label.text and "m" in hud.direction_label.text)
	_check("direction tells player what to do", "kill all enemies" in hud.direction_label.text)
	print("DIRECTION TEXT: ", hud.direction_label.text.replace("\n", " | "))
	get_viewport().get_texture().get_image().save_png(dir + "/hud_direction.png")
	print("DIRECTION UNLOCK CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)
