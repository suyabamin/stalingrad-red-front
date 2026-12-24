extends Node
## Phase 6 screenshots: downloaded viewmodels (Mosin/PPSh), enemy soldier
## model and Mission 01 battlefield props.
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	for i in range(25):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase6_mission01_mosin.png")
	var player = main.get_node_or_null("Player")
	if player != null:
		var manager = player.get_node_or_null("WeaponManager")
		if manager != null:
			manager.call("switch_weapon", 2)
	for i in range(15):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase6_mission01_ppsh.png")
	# Face an enemy up close for the soldier model shot.
	var enemies := get_tree().get_nodes_in_group("enemies")
	if enemies.is_empty():
		enemies = main.find_children("*", "CharacterBody3D", true, false)
	print("PHASE6 enemies found: ", enemies.size())
	for e in enemies:
		print("PHASE6 node: ", e.name, " ", e.get_class())
	print("PHASE6 SCREENSHOTS SAVED")
	get_tree().quit(0)
