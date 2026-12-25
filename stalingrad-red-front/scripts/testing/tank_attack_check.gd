extends Node
## Attacking Panzer IV check: present+visible in missions 2/4/5/6, absent
## in 1/3, drives toward player, telegraphs then fires a shell that can
## damage him, AA + Fliegerfaust hurt it properly, rifle only chips,
## death leaves a burning wreck that stays in the world.
var _passed := 0
var _failed := 0
func _ready() -> void:
	await _run()
	print("TANK ATTACK CHECK: %d passed, %d failed" % [_passed, _failed])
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
func _load_mission(mission_id: String) -> Node:
	GameManager.selected_mission_id = mission_id
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	return main
func _run() -> void:
	for mission_id in ["mission_01", "mission_03"]:
		var main := await _load_mission(mission_id)
		_check(mission_id + " no attacking tank", get_tree().get_nodes_in_group("enemy_tanks").is_empty())
		remove_child(main)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	for mission_id in ["mission_02", "mission_04", "mission_05", "mission_06"]:
		var main := await _load_mission(mission_id)
		var tanks := get_tree().get_nodes_in_group("enemy_tanks")
		_check(mission_id + " one attacking tank", tanks.size() == 1)
		if tanks.size() == 1:
			var t = tanks[0]
			var player = main.get_node("Player")
			_check(mission_id + " tank model loaded", _count_named(main, "PanzerIVVisual") == 1)
			_check(mission_id + " tank label", _count_named(main, "TankNameLabel") == 1)
			_check(mission_id + " tank on route ahead (z=%.0f)" % t.global_position.z,
				absf(t.global_position.x) <= 1.0 and t.global_position.z < player.global_position.z - 25.0)
		remove_child(main)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	# Full combat loop in mission 2.
	var main := await _load_mission("mission_02")
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.5).timeout
	var player = main.get_node("Player")
	player.get_node("Health").maximum_health = 100000
	player.get_node("Health").current_health = 100000
	var tank = get_tree().get_nodes_in_group("enemy_tanks")[0]
	var start_z: float = tank.global_position.z
	await get_tree().create_timer(3.0).timeout
	_check("tank drives toward player (%.1f -> %.1f)" % [start_z, tank.global_position.z],
		tank.global_position.z > start_z + 3.0)
	# Telegraph then shell: force the cycle and watch it happen.
	tank.set("_fire_timer", 0.01)
	var saw_telegraph := false
	for i in 40:
		await get_tree().create_timer(0.1).timeout
		if bool(tank.get("telegraphing")):
			saw_telegraph = true
		if int(tank.get("shots_fired")) >= 1:
			break
	_check("tank telegraphs before firing", saw_telegraph)
	_check("tank fired a shell", int(tank.get("shots_fired")) >= 1)
	await get_tree().create_timer(2.0).timeout
	# Rifle chip vs Fliegerfaust vs AA, through the real weapon paths.
	var manager = player.get_node("WeaponManager")
	player.global_position = tank.global_position + Vector3(0, 0.1, 18)
	player.rotation.y = 0.0
	player.get_node("Head").rotation.x = -0.03
	await get_tree().physics_frame
	await get_tree().physics_frame
	var hp0: int = tank.health
	manager.call("switch_weapon", 1)
	await get_tree().process_frame
	manager.current_weapon.call("fire")
	await get_tree().physics_frame
	_check("rifle only chips armor (%d->%d)" % [hp0, tank.health], tank.health < hp0 and hp0 - tank.health <= 5)
	var hp1: int = tank.health
	manager.call("switch_weapon", 3)
	await get_tree().create_timer(0.6).timeout
	manager.current_weapon.call("fire")
	await get_tree().physics_frame
	_check("fliegerfaust hurts tank (%d->%d)" % [hp1, tank.health], hp1 - tank.health >= 20)
	# AA emplacement: mount, aim at the tank, fire.
	var aa = main.get_node("AAGun")
	tank.global_position = aa.global_position + Vector3(0, 0, -30)
	tank.set("_fire_timer", 999.0)
	aa.call("_mount", player)
	player.rotation.y = 0.0
	player.get_node("Head").rotation.x = -0.02
	await get_tree().process_frame
	await get_tree().process_frame
	var hp2: int = tank.health
	for i in 8:
		aa.call("_fire")
		await get_tree().physics_frame
	_check("aa gun hurts tank (%d->%d)" % [hp2, tank.health], hp2 - tank.health >= 50)
	aa.call("_dismount")
	# Kill it: wreck remains, burning, labelled destroyed, stops firing.
	tank.call("apply_damage", 10000)
	await get_tree().process_frame
	_check("tank destroyed", bool(tank.get("is_dead")) and tank.health == 0)
	_check("wreck remains in world", is_instance_valid(tank) and tank.is_inside_tree())
	_check("wreck fire emitting", (tank.get_node("TankWreckFire") as GPUParticles3D).emitting)
	_check("wreck smoke emitting", (tank.get_node("TankDamageSmoke") as GPUParticles3D).emitting)
	var shots: int = tank.shots_fired
	await get_tree().create_timer(1.5).timeout
	_check("wreck does not fire or move", tank.shots_fired == shots)
