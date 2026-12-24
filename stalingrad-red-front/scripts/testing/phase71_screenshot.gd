extends Node
## Phase 7.1 close-ups: player left hand on forestock (Mosin/PPSh),
## enemy hands. FOV zoomed so contact is verifiable.
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	for i in range(30):
		await get_tree().process_frame
	var health = main.get_node_or_null("Player/Health")
	if health != null:
		health.maximum_health = 100000
		health.current_health = 100000
	var player = main.get_node_or_null("Player")
	var cam: Camera3D = player.find_child("Camera3D", true, false)
	if cam != null:
		cam.fov = 38.0
	for i in range(5):
		await get_tree().process_frame
	_save("phase71_mosin_hand_closeup.png")
	var manager = player.get_node_or_null("WeaponManager") if player != null else null
	if manager != null:
		manager.call("switch_weapon", 2)
		for i in range(60):
			await get_tree().process_frame
		_save("phase71_ppsh_hand_closeup.png")
		manager.call("switch_weapon", 1)
		for i in range(60):
			await get_tree().process_frame
	if cam != null:
		cam.fov = 55.0
	var enemy: Node3D = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	main.add_child(enemy)
	await get_tree().process_frame
	if player != null:
		enemy.set_physics_process(false)
		enemy.global_position = player.global_position + Vector3(0.35, 0.0, -2.4)
		enemy.rotation.y = PI - 0.5
		enemy.set("combat_state", 3)
		enemy.call("_on_fired_visuals")
		for i in range(3):
			await get_tree().process_frame
		_save("phase71_enemy_hands_closeup.png")
	print("PHASE71 SCREENSHOTS SAVED")
	get_tree().quit(0)

func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("PHASE71 saved ", file_name)
