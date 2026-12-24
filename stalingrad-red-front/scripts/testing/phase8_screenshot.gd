extends Node
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## Phase 8 screenshots in NORMAL gameplay view (default FOV 80 hip,
## real ADS FOV): Mosin hip/ADS, PPSh hip, enemy firing front 3/4,
## impact sparks + hit marker, death body resting on the ground.
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(1.2).timeout
	var player = main.get_node_or_null("Player")
	var health = main.get_node_or_null("Player/Health")
	if health != null:
		health.maximum_health = 100000
		health.current_health = 100000
	# Clear spawned mission enemies so posed shots are clean.
	var encounter = main.find_child("EncounterManager", true, false)
	if encounter != null:
		for child in encounter.get_children():
			child.queue_free()
	var manager = player.get_node_or_null("WeaponManager") if player != null else null
	var cam: Camera3D = player.find_child("Camera3D", true, false)
	var head: Node3D = player.get_node_or_null("Head")
	await _frames(5)
	_save("phase8_mosin_hip.png")
	# ADS: real ADS position + Mosin ads_fov, manager paused so the
	# pose is exactly what aiming produces.
	if manager != null:
		manager.set_process(false)
		manager.current_weapon.position = WeaponManager.ADS_POSITION
	if cam != null:
		cam.fov = 58.0
	await _frames(6)
	_save("phase8_mosin_ads.png")
	if cam != null:
		cam.fov = 80.0
	if manager != null:
		manager.current_weapon.position = WeaponManager.WEAPON_POSITION
		manager.set_process(true)
		manager.call("switch_weapon", 2)
		await get_tree().create_timer(0.8).timeout
	_save("phase8_ppsh_hip.png")
	# Enemy front 3/4, firing at the player (tracer + smoke + flash).
	var enemy: Node3D = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	main.add_child(enemy)
	await _frames(3)
	enemy.set_physics_process(false)
	var nav = enemy.get_node_or_null("NavigationAgent3D")
	if nav != null:
		nav.avoidance_enabled = false
	enemy.global_position = player.global_position + Vector3(-0.35, 0.0, -3.4)
	enemy.rotation.y = PI - 0.55
	enemy.set("combat_state", 3)
	await get_tree().create_timer(0.7).timeout
	enemy.call("_on_fired_visuals")
	var flash: Node3D = enemy.find_child("EnemyMuzzleFlash", true, false)
	if flash != null:
		var ground_hit: Vector3 = player.global_position + Vector3(-0.7, 0.05, -0.9)
		CombatEffects.spawn_tracer(main, flash.global_position, ground_hit)
		CombatEffects.spawn_impact(main, ground_hit, Vector3.UP, false)
		CombatEffects.spawn_muzzle_smoke(main, flash.global_position,
			(ground_hit - flash.global_position).normalized())
	await RenderingServer.frame_post_draw
	_save("phase8_enemy_firing.png")
	# Impact sparks + hit marker: shoot the enemy with the PPSh.
	if manager != null:
		manager.set_process(false)
		manager.current_weapon.position = WeaponManager.WEAPON_POSITION
	if head != null:
		head.rotation.x = 0.02
	enemy.global_position = player.global_position + Vector3(0.0, 0.0, -4.2)
	enemy.rotation.y = PI
	await get_tree().physics_frame
	await get_tree().physics_frame
	if manager != null and manager.current_weapon != null:
		manager.current_weapon.fire()
	await RenderingServer.frame_post_draw
	_save("phase8_impact_hitmarker.png")
	# Ground impact burst close to the camera (enemy stepped aside).
	enemy.global_position = player.global_position + Vector3(2.2, 0.0, -4.5)
	if head != null:
		head.rotation.x = -0.52
	await get_tree().physics_frame
	if manager != null and manager.current_weapon != null:
		manager.current_weapon.fire()
	await RenderingServer.frame_post_draw
	_save("phase8_impact_spark.png")
	# Death: body falls and rests on the ground, rifle beside it.
	if head != null:
		head.rotation.x = -0.24
	enemy.global_position = player.global_position + Vector3(-0.55, 0.0, -3.6)
	enemy.rotation.y = PI - 0.35
	await _frames(3)
	enemy.call("apply_damage", 1000)
	await get_tree().create_timer(1.6).timeout
	_save("phase8_death_body.png")
	print("PHASE8 SCREENSHOTS SAVED")
	get_tree().quit(0)

func _frames(count: int) -> void:
	for i in range(count):
		await get_tree().process_frame

func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("PHASE8 saved ", file_name)
