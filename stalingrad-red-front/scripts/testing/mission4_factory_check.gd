extends Node
## Mission 4 Factory District overhaul checks: all connected zones
## present, central route traversable (physics ray), objectives intact,
## geometry bounded, static batching collapses draw calls.
## Run: godot --headless --path . res://scenes/testing/mission4_factory_check.tscn

var _passed: int = 0
var _failed: int = 0

func _ready() -> void:
	await _run()
	print("MISSION4 FACTORY CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _run() -> void:
	var definition: MissionDefinition = load("res://resources/missions/mission_04.tres")
	_check("mission_04 definition loads", definition != null and definition.environment_id == &"factory_district")
	SaveManager.unlocked_missions = ["mission_01"]
	_check("mission_04 always unlocked", SaveManager.is_unlocked("mission_04"))
	_check("mission_02 still locked by progression", not SaveManager.is_unlocked("mission_02"))
	var root := Node3D.new()
	add_child(root)
	var env := MissionEnvironment.build(root, definition)
	await get_tree().physics_frame
	await get_tree().physics_frame
	var names: Array = []
	var triggers := 0
	for child in root.get_children():
		names.append(String(child.name))
		if child is ObjectiveTrigger:
			triggers += 1
	for zone in ["ZoneFrontlineParapet", "ZoneFrontlineMedicalPost", "ZoneStreetFacade",
			"ZoneStreetBurnedTruckCab", "ZoneExteriorGateWall", "ZoneCourtyardCrates",
			"ZoneHallWall", "ZoneHallMachine", "ZoneHallConveyor", "ZoneHallGantry",
			"ZoneHallCatwalk", "ZoneHallFurnace", "ZoneRailTrack", "ZoneRailWagonWest",
			"ZoneRailWagonEast", "ZoneRailPlatform", "ZoneBunkerMound", "ZoneBunkerFace",
			"ZoneBunkerEntrance", "ZoneBunkerMGNest", "ZoneBunkerHedgehog",
			"ZoneSkylineFactory", "ZoneSkylineChimney"]:
		_check("zone present " + zone, names.has(zone))
	_check("objective triggers intact", triggers == definition.objectives.size())
	_check("geometry bounded", env.get_box_count() > 200 and env.get_box_count() < 700)
	# Central route must be traversable end to end at chest height.
	var space := root.get_world_3d().direct_space_state
	var query := PhysicsRayQueryParameters3D.create(Vector3(0, 1.2, 24.0), Vector3(0, 1.2, -108.0))
	var hit: Dictionary = space.intersect_ray(query)
	_check("central route clear spawn->rally", hit.is_empty())
	if not hit.is_empty():
		print("  blocked by ", (hit["collider"] as Node).name, " at ", hit["position"])
	# Static batching collapses primitive draw calls into few batches.
	var batcher = load("res://scripts/environment/static_batcher.gd")
	var batches: int = batcher.batch(root)
	_check("static batches created", batches > 0 and batches < 180)
	print("  boxes=", env.get_box_count(), " batches=", batches, " nodes=", root.get_child_count())
