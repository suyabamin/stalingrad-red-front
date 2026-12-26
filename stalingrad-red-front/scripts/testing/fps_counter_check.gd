extends Node
## FPS counter check: label exists in mission HUD, shows a real number,
## F3 toggles it off and back on. Saves a screenshot with it visible.
var passed := 0
var failed := 0

func _check(name: String, ok: bool) -> void:
	if ok:
		passed += 1
		print("PASS ", name)
	else:
		failed += 1
		print("FAIL ", name)

func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	var hud = main.get_node_or_null("HUD")
	if hud != null and hud.has_method("_on_start_mission_pressed"):
		hud.call("_on_start_mission_pressed")
	var counter = main.find_child("FpsCounter", true, false)
	_check("fps counter node in HUD", counter != null)
	var label: Label = counter.get_node_or_null("FpsLabel") if counter != null else null
	_check("fps label exists", label != null)
	_check("fps label visible by default", label != null and label.visible)
	for i in 60:
		await get_tree().process_frame
	_check("fps label shows number", label != null and label.text.begins_with("FPS ") and not label.text.contains("--"))
	print("FPS_LABEL_TEXT ", label.text if label != null else "none")
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	img.save_png("user://fps_counter_mission01.png")
	# F3 toggles off, then back on.
	var ev := InputEventKey.new()
	ev.keycode = KEY_F3
	ev.pressed = true
	counter.call("_unhandled_input", ev)
	_check("F3 hides counter", label != null and not label.visible)
	counter.call("_unhandled_input", ev)
	_check("F3 shows counter again", label != null and label.visible)
	print("FPS_COUNTER_CHECK %d/%d" % [passed, passed + failed])
	get_tree().quit(0 if failed == 0 else 1)
