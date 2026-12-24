extends Node
## Phase 7 screenshots: grip hands both weapons, switch mid-animation,
## enemy holding/firing STG44, Mission 01 road without yellow frames
## and with the party flag.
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
	_save("phase7_mission01_mosin_grip.png")
	var player = main.get_node_or_null("Player")
	var manager = player.get_node_or_null("WeaponManager") if player != null else null
	if manager != null:
		manager.call("switch_weapon", 2)
		for i in range(7):
			await get_tree().process_frame
		_save("phase7_switch_mid.png")
		for i in range(45):
			await get_tree().process_frame
		_save("phase7_mission01_ppsh_grip.png")
		manager.call("switch_weapon", 1)
		for i in range(50):
			await get_tree().process_frame
	# Enemy close-up holding and firing the STG 44 (spawned for the shot).
	var enemy: Node3D = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	main.add_child(enemy)
	await get_tree().process_frame
	if player != null:
		enemy.set_physics_process(false)
		enemy.global_position = player.global_position + Vector3(0.6, 0.0, -4.0)
		enemy.rotation.y = PI - 0.85
		enemy.set("combat_state", 3) # ATTACK pose: rifle raised level
		enemy.call("_on_fired_visuals")
		for i in range(3):
			await get_tree().process_frame
		_save("phase7_enemy_gun_hands.png")
	enemy.queue_free()
	# Flag view: stand on the road looking at the strongpoint flag.
	if player != null:
		player.global_position = Vector3(-2.0, 1.0, -44.0)
		player.rotation.y = 0.55
		var head = player.get_node_or_null("Head")
		if head != null:
			head.rotation.x = 0.12
		for i in range(20):
			await get_tree().process_frame
		_save("phase7_flag_road.png")
	print("PHASE7 SCREENSHOTS SAVED")
	get_tree().quit(0)

func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("PHASE7 saved ", file_name)
