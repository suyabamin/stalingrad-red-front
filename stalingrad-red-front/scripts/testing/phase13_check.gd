extends Node
var _passed := 0
var _failed := 0
func _ready() -> void:
	await _run()
	print("PHASE13 CHECK: %d passed, %d failed" % [_passed, _failed])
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
	var health = player.get_node("Health")
	health.maximum_health = 100000
	health.current_health = 100000
	# --- Teammate visible beside/in front of player at start ---
	var mate = main.get_node("Teammate")
	var to_mate: Vector3 = mate.global_position - player.global_position
	var forward: Vector3 = -player.global_transform.basis.z
	_check("volkov in front of player (dot %.2f)" % to_mate.normalized().dot(forward), to_mate.normalized().dot(forward) > 0.45)
	_check("volkov close (%.1fm)" % to_mate.length(), to_mate.length() < 4.5)
	_check("volkov name label visible", mate.get_node("NameLabel").visible and mate.get_node("NameLabel").text == "Pvt. Volkov")
	_check("volkov visual present", _count_named(mate, "SovietTeammateVisual") == 1)
	# Left behind -> catch-up teleport.
	mate.global_position = player.global_position + Vector3(0, 0, 40)
	await get_tree().create_timer(0.4).timeout
	_check("volkov catch-up teleport (%.1fm)" % mate.global_position.distance_to(player.global_position),
		mate.global_position.distance_to(player.global_position) < 5.0)
	# --- Hand AA slot 3 ---
	var manager = player.get_node("WeaponManager")
	manager.call("switch_weapon", 3)
	await get_tree().create_timer(0.6).timeout
	_check("slot3 fliegerfaust equipped", manager.current_weapon.data.weapon_name == "Fliegerfaust")
	_check("flak tubes built", _count_named(manager.current_weapon, "FlakTube") == 9)
	_check("flak ammo 9/18", manager.current_weapon.loaded_ammo() == 9 and manager.current_weapon.reserve_ammo == 18)
	# Aim up at a plane and fire: pellets must damage it.
	var plane = get_tree().get_nodes_in_group("enemy_planes")[0]
	plane.global_position = player.global_position + Vector3(0, 22, -42)
	plane.set("_velocity", Vector3(0, 0, 0.01))
	plane.set("_state", "climb")
	player.rotation.y = 0.0
	player.get_node("Head").rotation.x = 0.48
	await get_tree().physics_frame
	var plane_hp: int = plane.health
	for i in 6:
		manager.current_weapon.fire_cooldown = 0.0
		manager.call("_fire_current_weapon")
		await get_tree().physics_frame
	_check("flak damaged plane (%d->%d)" % [plane_hp, plane.health], plane.health < plane_hp)
	_check("flak ammo spent", manager.current_weapon.loaded_ammo() == 3)
	_check("flak bursts spawned", _count_named(self, "FlakBurst") >= 1)
	# AA emplacement refill.
	var reserve_before: int = manager.call("get_flak_reserve")
	var aa = main.get_node("AAGun")
	aa.call("_mount", player)
	_check("aa emplacement refills flak (+18)", int(manager.call("get_flak_reserve")) == reserve_before + 18)
	aa.call("_dismount")
	# --- Plane smooth flight + balanced damage ---
	plane.set("health", 100)
	plane.set("is_dead", false)
	plane.global_position = player.global_position + Vector3(-30, 34, -90)
	plane.set("_velocity", Vector3(8, -3, 30))
	plane.set("_state", "approach")
	# Isolate plane damage: remove ground enemies, park plane 2 far away.
	for child in main.find_child("EncounterManager", true, false).get_children():
		child.queue_free()
	get_tree().get_nodes_in_group("enemy_planes")[1].global_position = player.global_position + Vector3(0, 60, 400)
	await get_tree().process_frame
	var hp_before: int = health.current_health
	var max_turn_rate := 0.0
	var last_dir: Vector3 = (plane.get("_velocity") as Vector3).normalized()
	var last_ticks := Time.get_ticks_msec()
	var saw_bank := false
	for i in 200:
		await get_tree().process_frame
		var now := Time.get_ticks_msec()
		var dt := maxf(float(now - last_ticks) / 1000.0, 0.001)
		last_ticks = now
		var dir: Vector3 = (plane.get("_velocity") as Vector3).normalized()
		max_turn_rate = maxf(max_turn_rate, last_dir.angle_to(dir) / dt)
		last_dir = dir
		if absf(float(plane.get("bank_angle"))) > 0.08:
			saw_bank = true
	_check("plane smooth turn (max %.2f rad/s)" % max_turn_rate, max_turn_rate < 1.4)
	_check("plane banks in turns", saw_bank)
	_check("plane strafed (shots %d)" % plane.shots_fired, plane.shots_fired >= 1)
	var plane_damage: int = hp_before - health.current_health
	_check("plane damage balanced (%d total, cap 8/pass)" % plane_damage, plane_damage <= 24 and int(plane.get("damage_this_pass")) <= 8)
	_check("engine audio layered loop", plane.get_node("PlaneEngineAudio").stream != null and plane.get_node("PlaneEngineAudio").stream.loop_mode == AudioStreamWAV.LOOP_FORWARD)
	# --- Enemy roles (fresh instances; encounter was cleared above) ---
	var enemy_scene: PackedScene = load("res://scenes/enemies/infantry_enemy.tscn")
	var officer = enemy_scene.instantiate()
	officer.set("role", "officer")
	add_child(officer)
	officer.global_position = player.global_position + Vector3(-3, 0.1, -9)
	var mp40 = enemy_scene.instantiate()
	mp40.set("role", "mp40")
	add_child(mp40)
	mp40.global_position = player.global_position + Vector3(3, 0.1, -9)
	await get_tree().process_frame
	_check("roles assigned", str(officer.get("role")) == "officer" and str(mp40.get("role")) == "mp40")
	if officer != null:
		_check("officer hp 110 + gear", officer.get_node("Health").maximum_health == 110 and _count_named(officer, "OfficerBinoculars") == 1)
	if mp40 != null:
		_check("mp40 gun + pouches + mag 32", _count_named(mp40, "ProceduralMP40") == 1 and mp40.magazine_capacity == 32)
	# Reposition (cover/flank) triggers under fire.
	var any_enemy = officer
	if any_enemy != null:
		any_enemy.global_position = player.global_position + Vector3(2, 0.1, -10)
		any_enemy.call("_start_reposition")
		_check("enemy cover/flank reposition", bool(any_enemy.get("_repositioning")) or int(any_enemy.get("reposition_count")) >= 1)
	# --- Perf defaults ---
	SettingsManager.quality_index = 1
	SettingsManager.apply_all()
	_check("medium render scale 1.0 sharp", is_equal_approx(get_viewport().scaling_3d_scale, 1.0))
	_check("static batches chunked", _count_named(main, "StaticBatch_") >= 8)
