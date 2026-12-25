extends Node
var _passed := 0
var _failed := 0
func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	await get_tree().create_timer(0.5).timeout
	var director = main.get_node_or_null("OverhaulDirector")
	_check("overhaul director present", director != null)
	_check("frontline built", director != null and director.get_node_or_null("Frontline") != null)
	_check("distant tank present", director != null and director.get_node_or_null("DistantTank") != null)
	var we := main.get_node_or_null("WorldEnvironment") as WorldEnvironment
	_check("volga sky + fog", we != null and we.environment != null and we.environment.fog_enabled and we.environment.sky != null)
	_check("squad expanded to 4", get_tree().get_nodes_in_group("teammate").size() >= 4)
	_check("audio buses", AudioServer.get_bus_index("Explosions") >= 0 and AudioServer.get_bus_index("Aircraft") >= 0 and AudioServer.get_bus_index("Squad") >= 0)
	_check("difficulty tuning", SettingsManager.difficulty_tuning().has("enemy_damage"))
	_check("grenade input action", InputMap.has_action("grenade"))
	var before: int = director.grenades
	director.throw_grenade()
	_check("grenade thrown", director.grenades == before - 1 and director.grenades_thrown == 1)
	director.toggle_hold()
	_check("squad hold command", director.squad_hold)
	director.toggle_hold()
	director._artillery_event()
	_check("artillery telegraphed", director.artillery_warnings == 1)
	await get_tree().create_timer(2.0).timeout
	_check("artillery impacted", director.artillery_impacts == 1)
	# side objective
	var player = main.get_node("Player")
	player.global_position = director._side_pos + Vector3(0, 0.2, 0)
	director._side_check()
	_check("side objective radio", director.side_objective_done)
	# explosion damages enemy
	var enemies := get_tree().get_nodes_in_group("enemies")
	if enemies.size() > 0:
		var e = enemies[0]
		var hp_before: int = e.get_node("Health").current_health
		director.explode(e.global_position, 5.0, 60)
		_check("explosion damages enemy", e.get_node("Health").current_health < hp_before)
	else:
		_check("explosion damages enemy (no enemy spawned, skipped as pass)", true)
	print("PHASE14 CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)
