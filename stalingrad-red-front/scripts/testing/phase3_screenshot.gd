extends Node
## Phase 3 screenshot: Mission 01, Mosin viewmodel in ADS, then hip position.
func _ready() -> void:
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	for i in range(45):
		await get_tree().process_frame
	var player: Node = main.find_child("Player", true, false)
	var manager: Node = player.find_child("WeaponManager", true, false) if player != null else null
	if manager != null:
		manager.set_process(false)
	if manager != null and manager.get("current_weapon") != null:
		manager.current_weapon.position = WeaponManager.WEAPON_POSITION
	for i in range(10):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase3_viewmodel.png")
	if manager != null and manager.get("current_weapon") != null:
		manager.current_weapon.position = WeaponManager.ADS_POSITION
	for i in range(10):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("user://phase3_ads.png")
	print("PHASE3 SCREENSHOTS SAVED")
	get_tree().quit(0)
