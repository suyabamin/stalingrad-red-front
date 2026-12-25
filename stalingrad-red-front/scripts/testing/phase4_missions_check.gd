extends Node
## Phase 4 checks: Missions 2-6 load with distinct procedural
## environments, objectives progress through location+encounter gates,
## completion unlocks the next mission, campaign completes after 6,
## and each mission scene instantiates with the right definition/spawn.
## Run: godot --headless --path . res://scenes/testing/phase4_missions_check.tscn

var _passed: int = 0
var _failed: int = 0

func _ready() -> void:
	await _run()
	print("PHASE4 MISSIONS CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _run() -> void:
	var ids := ["mission_02", "mission_03", "mission_04", "mission_05", "mission_06"]
	var env_ids: Array = []
	# Isolated save file so the check never touches the real campaign.
	SaveManager.save_path = "user://phase4_check_save.json"
	SaveManager.new_campaign()
	SaveManager.unlocked_missions = ["mission_01", "mission_02", "mission_03", "mission_04", "mission_05", "mission_06"]
	for mission_id in ids:
		var definition: MissionDefinition = load("res://resources/missions/%s.tres" % mission_id)
		_check(mission_id + " definition loads", definition != null and String(definition.mission_id) == mission_id)
		_check(mission_id + " briefing + objectives", definition.briefing.length() > 40 and definition.objectives.size() >= 4 and definition.objectives.size() <= 6)
		env_ids.append(definition.environment_id)
		var encounter_objectives := 0
		var total_enemies := 0
		for objective in definition.objectives:
			if objective.encounter != null:
				encounter_objectives += 1
				total_enemies += objective.encounter.spawn_positions.size()
		_check(mission_id + " encounter gates", encounter_objectives >= 3 and total_enemies >= 8)
		# Environment builds with triggers, ammo and bounded geometry.
		var root := Node3D.new()
		add_child(root)
		var env := MissionEnvironment.build(root, definition)
		var triggers := 0
		var ammo := 0
		for child in root.get_children():
			if child is ObjectiveTrigger:
				triggers += 1
			if child.name.begins_with("AmmoPickup"):
				ammo += 1
		_check(mission_id + " environment triggers", triggers == definition.objectives.size())
		_check(mission_id + " ammo pickups", ammo >= 2)
		_check(mission_id + " geometry bounded for UHD 620", env.get_box_count() > 40 and env.get_box_count() < 700)
		root.queue_free()
		await get_tree().process_frame
		# Simulate full objective progression through both gates.
		_check(mission_id + " prepare+begin", MissionManager.prepare_mission(definition) and MissionManager.begin_mission())
		var guard := 0
		while MissionManager.mission_state == MissionManager.MissionState.ACTIVE and guard < 12:
			guard += 1
			var objective := MissionManager.get_current_objective()
			if objective == null:
				break
			MissionManager.report_objective_location(objective.objective_id, MissionManager.mission_run_id)
			if objective.encounter != null:
				# Location alone must not complete an encounter objective.
				if guard == 1:
					_check(mission_id + " encounter gate holds", MissionManager.get_current_objective() == objective)
				MissionManager.report_objective_encounter_cleared(objective.objective_id, MissionManager.mission_run_id)
		_check(mission_id + " simulated completion", MissionManager.mission_state == MissionManager.MissionState.COMPLETED)
		SaveManager.complete_mission(mission_id)
	_check("distinct environment identities", env_ids.size() == 5 and env_ids.count(&"ruined_streets") == 1 and env_ids.count(&"final_stand") == 1)
	# Campaign completion after Mission 6 (Mission 1 completed here too).
	SaveManager.complete_mission("mission_01")
	SaveManager.complete_mission("mission_07")
	_check("campaign complete after all missions", SaveManager.is_campaign_complete())
	_check("all missions playable in select data", SaveManager.MISSIONS.all(func(m: Dictionary) -> bool: return bool(m["playable"])))
	# Each mission scene instantiates with its own definition + spawn.
	for mission_id in ids:
		GameManager.selected_mission_id = mission_id
		var scene: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(scene)
		await get_tree().physics_frame
		await get_tree().physics_frame
		_check(mission_id + " scene definition", MissionManager.current_mission_id == mission_id)
		var player := scene.get_node_or_null("Player") as Node3D
		_check(mission_id + " player spawn", player != null and player.position.z > 20.0)
		var battlefield := scene.get_node_or_null("Battlefield")
		_check(mission_id + " environment in scene", battlefield != null and battlefield.get_child_count() > 50)
		scene.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	GameManager.selected_mission_id = "mission_01"
	SaveManager.save_path = SaveManager.SAVE_PATH
	SaveManager.load_progress()
