extends Node
var _passed := 0
var _failed := 0
func _ready() -> void:
	await _run()
	print("PHASE12 AIR CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)
func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)
func _count_named(root: Node, prefix: String) -> int:
	var total := 0
	var stack: Array[Node] = [root]
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		if prefix in str(n.name):
			total += 1
		for child in n.get_children():
			stack.append(child)
	return total
func _run() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.8).timeout
	var player = main.get_node("Player")
	player.get_node("Health").maximum_health = 100000
	player.get_node("Health").current_health = 100000
	_check("two planes", get_tree().get_nodes_in_group("enemy_planes").size() >= 2)
	_check("plane model loaded", _count_named(main, "Bf109F2Visual") + _count_named(main, "Bf109SecondVisual") == 2)
	_check("aa gun present", main.get_node_or_null("AAGun") != null)
	_check("aa gun model", _count_named(main, "AAGunVisual") == 1)
	_check("power poles", _count_named(main, "PowerPole") >= 4)
	_check("sagging wires", _count_named(main, "SaggingWire") >= 12)
	_check("posters", _count_named(main, "PropagandaPoster") >= 6)
	_check("puddles", _count_named(main, "StreetPuddle") >= 5)
	_check("tram rails", _count_named(main, "TramRail") == 2)
	_check("scattered detail", _count_named(main, "ScatteredBrick") + _count_named(main, "ScatteredPaper") >= 30)
	# Plane strafes: place close, let it fire.
	var plane = get_tree().get_nodes_in_group("enemy_planes")[0]
	plane.global_position = player.global_position + Vector3(0, 26, -46)
	plane.set("_velocity", Vector3(0, -6, 30))
	plane.set("_state", "approach")
	await get_tree().create_timer(3.2).timeout
	_check("plane fired strafing (%d)" % plane.shots_fired, plane.shots_fired >= 1)
	# AA gun: mount, aim at plane, fire until damaged.
	var aa = main.get_node("AAGun")
	aa.call("_mount", player)
	_check("aa manned", bool(aa.get("manned")))
	plane.global_position = aa.global_position + Vector3(0, 18, -40)
	plane.set("_velocity", Vector3.ZERO)
	plane.set("_state", "climb")
	player.rotation.y = 0.0
	player.get_node("Head").rotation.x = 0.42
	await get_tree().process_frame
	await get_tree().process_frame
	plane.health = 500  # phase13: AA bursts can kill a 100hp plane before the wreck test
	var hp_before: int = plane.health
	for i in 12:
		aa.call("_fire")
		await get_tree().physics_frame
	_check("aa fired", aa.shots_fired >= 12)
	_check("plane damaged by aa (%d->%d)" % [hp_before, plane.health], plane.health < hp_before)
	# Shoot it down.
	plane.call("apply_damage", 10000)
	_check("plane crashing", bool(plane.get("is_dead")))
	plane.global_position.y = 2.0
	await get_tree().create_timer(1.6).timeout
	_check("plane wreck on ground", str(plane.get("_state")) == "wreck" and plane.global_position.y <= 1.3)
	_check("wreck fire", _count_named(self, "WreckFirePlane") >= 1)
	aa.call("_dismount")
	_check("aa dismounted", not bool(aa.get("manned")))
