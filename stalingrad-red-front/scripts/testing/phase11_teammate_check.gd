extends Node
## Phase 11: teammate present in all missions, model colored, follows,
## shoots enemies, death fall + respawn on objective.
var _passed := 0
var _failed := 0
func _ready() -> void:
	await _run()
	print("PHASE11 TEAMMATE CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)
func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)
func _run() -> void:
	for mission_id in ["mission_01","mission_02","mission_03","mission_04","mission_05","mission_06"]:
		GameManager.selected_mission_id = mission_id
		var main: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(main)
		await get_tree().process_frame
		await get_tree().process_frame
		var mate = main.get_node_or_null("Teammate")
		_check(mission_id + " teammate present", mate != null)
		_check(mission_id + " teammate model", mate != null and mate.find_child("SovietTeammateVisual", true, false) != null)
		_check(mission_id + " teammate label", mate != null and mate.find_child("NameLabel", true, false) != null)
		main.queue_free()
		await get_tree().process_frame
	# Behaviour in mission 1.
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.8).timeout
	var player = main.get_node("Player")
	var mate = main.get_node("Teammate")
	var encounter = main.find_child("EncounterManager", true, false)
	if encounter != null:
		for child in encounter.get_children():
			child.queue_free()
	await get_tree().physics_frame
	_check("teammate near player", mate.global_position.distance_to(player.global_position) < 6.0)
	# Face count of decimated model.
	var faces := 0
	for node in mate.find_children("*", "MeshInstance3D", true, false):
		var mi := node as MeshInstance3D
		if mi.mesh != null:
			for s in mi.mesh.get_surface_count():
				faces += mi.mesh.surface_get_arrays(s)[Mesh.ARRAY_INDEX].size() / 3 if mi.mesh.surface_get_arrays(s)[Mesh.ARRAY_INDEX] != null else 0
	_check("teammate faces bounded (%d)" % faces, faces > 3000 and faces < 30000)
	# Enemy in front: teammate should shoot it.
	var enemy: Node3D = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	main.add_child(enemy)
	await get_tree().physics_frame
	enemy.global_position = mate.global_position + Vector3(0, 0, -9)
	enemy.rotation.y = PI
	var hp_before: int = enemy.get_node("Health").current_health
	await get_tree().create_timer(4.0).timeout
	_check("teammate fired (%d)" % mate.shots_fired, mate.shots_fired >= 1)
	_check("enemy took teammate damage or died", enemy.get_node("Health").current_health < hp_before or bool(enemy.get("is_dead")))
	# Death + respawn on objective.
	mate.call("apply_damage", 10000)
	await get_tree().create_timer(1.0).timeout
	_check("teammate dead, body stays", bool(mate.get("is_dead")) and is_instance_valid(mate))
	mate.call("_on_objective_started", null, 2, 5)
	await get_tree().physics_frame
	_check("teammate rejoined alive", not bool(mate.get("is_dead")) and mate.get_node("Health").current_health > 0)
	_check("teammate back near player", mate.global_position.distance_to(player.global_position) < 6.0)
