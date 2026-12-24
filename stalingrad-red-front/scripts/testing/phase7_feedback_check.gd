extends Node
## Phase 7 checks: grip hands, smooth switch, enemy gun in hands,
## no yellow objective frames, party flag present.
var _passed := 0
var _failed := 0

func _ready() -> void:
	await _run()
	print("PHASE7 FEEDBACK CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _run() -> void:
	# Grip hands with fingers on both weapons.
	for scene_path in ["res://scenes/weapons/mosin_nagant.tscn", "res://scenes/weapons/ppsh_41.tscn"]:
		var weapon: Node = load(scene_path).instantiate()
		add_child(weapon)
		await get_tree().process_frame
		var hands := weapon.find_child("GripHands", true, false)
		_check(scene_path.get_file() + " grip hands", hands != null)
		_check(scene_path.get_file() + " right hand fingers", hands != null and hands.find_child("Finger3_2", true, false) != null)
		_check(scene_path.get_file() + " sleeves", hands != null and hands.find_child("RightSleeve", true, false) != null and hands.find_child("LeftSleeve", true, false) != null)
		weapon.queue_free()
		await get_tree().process_frame
	# Objective marker: ground ring, no tall frame boxes.
	var trigger: Node = load("res://scenes/missions/objective_trigger.tscn").instantiate()
	add_child(trigger)
	await get_tree().process_frame
	_check("objective ground ring", trigger.find_child("ObjectiveGroundRing", true, false) != null)
	var tall := false
	for m in trigger.find_children("*", "MeshInstance3D", true, false):
		var aabb: AABB = (m as MeshInstance3D).get_aabb()
		if aabb.size.y > 1.0:
			tall = true
	_check("objective has no tall yellow frame", not tall)
	trigger.queue_free()
	# Flag builder geometry.
	var flag_builder = load("res://scripts/environment/flag_builder.gd")
	var flag: Node3D = flag_builder.build_party_flag()
	add_child(flag)
	await get_tree().process_frame
	_check("party flag cloth", flag.find_child("FlagCloth0", true, false) != null)
	_check("party flag disc", flag.find_child("FlagDisc", true, false) != null)
	_check("party flag cross", flag.find_child("FlagCross", true, false) != null)
	flag.queue_free()
	# Enemy gun forward + holding hands.
	var enemy: Node = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	add_child(enemy)
	await get_tree().process_frame
	var stg := enemy.find_child("DownloadedSTG44", true, false) as Node3D
	_check("enemy STG44 present", stg != null)
	_check("enemy STG44 muzzle forward", stg != null and stg.rotation.y > 1.4)
	_check("enemy grip hand", enemy.find_child("RightGripHand", true, false) != null)
	_check("enemy foregrip hand", enemy.find_child("LeftForegripHand", true, false) != null)
	_check("enemy holding arms", enemy.find_child("LeftHoldingArm", true, false) != null)
	enemy.queue_free()
	await get_tree().process_frame
	# Smooth switch: starts lowering, swaps mid-way, ends equipped.
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	for i in range(10):
		await get_tree().process_frame
	var player = main.get_node_or_null("Player")
	var manager = player.get_node_or_null("WeaponManager") if player != null else null
	_check("weapon manager present", manager != null)
	if manager != null:
		manager.call("switch_weapon", 2)
		_check("switch animating", bool(manager.call("is_switching")))
		var lowered := false
		for i in range(90):
			await get_tree().process_frame
			if manager.current_weapon != null and manager.current_weapon.position.y < -0.30:
				lowered = true
			if not bool(manager.call("is_switching")):
				break
		_check("switch lowered weapon", lowered)
		_check("switch finished on PPSh", manager.current_weapon != null and manager.current_weapon.data.weapon_name.begins_with("PPSH"))
		_check("switch settled position", manager.current_weapon != null and manager.current_weapon.position.distance_to(Vector3(0.22, -0.22, -0.38)) < 0.02)
	# Flag in Mission 01 scene.
	_check("mission01 party flag", main.find_child("GermanPartyFlag", true, false) != null)
