extends Node
## Phase 10 checks: destroyed-city dressing present in every mission,
## CC0 prop models load, smoke columns exist, draw-call batches bounded.
var _passed := 0
var _failed := 0

func _ready() -> void:
	await _run()
	print("PHASE10 CITY CHECK: %d passed, %d failed" % [_passed, _failed])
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
	for mission_id in ["mission_01", "mission_02", "mission_03", "mission_04", "mission_05", "mission_06"]:
		GameManager.selected_mission_id = mission_id
		var main: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(main)
		await get_tree().process_frame
		await get_tree().process_frame
		_check(mission_id + " skyline ruins", _count_named(main, "SkylineRuin") >= 8)
		_check(mission_id + " facade windows", _count_named(main, "FacadeWindow") >= 10)
		_check(mission_id + " rubble chunks", _count_named(main, "RubbleChunk") >= 20)
		_check(mission_id + " shell craters", _count_named(main, "ShellCrater") >= 2)
		_check(mission_id + " sandbags", _count_named(main, "Sandbag") >= 30)
		_check(mission_id + " smoke columns", _count_named(main, "RuinSmokeColumn") == 3)
		_check(mission_id + " CC0 cannon prop", _count_named(main, "FieldCannon") == 1)
		_check(mission_id + " CC0 barriers", _count_named(main, "RoadBarrier") == 2)
		_check(mission_id + " panzer wreck", _count_named(main, "DestroyedCityPanzerWreck") == 1)
		var batches := _count_named(main, "StaticBatch_")
		_check(mission_id + " batches bounded (%d)" % batches, batches >= 4 and batches <= 170)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	# CC0 textures wired into materials. Phase 10.1: go through the
	# material library (runtime image loading) so this also passes on a
	# fresh clone with no editor import cache (.godot/imported).
	for key in ["brick", "concrete", "road", "earth", "rubble"]:
		var mat: StandardMaterial3D = EnvironmentMaterialLibrary.get_material(StringName(key))
		_check(key + " uses Poly Haven CC0 texture",
			mat != null and mat.albedo_texture != null
			and mat.albedo_texture.get_width() > 0
			and mat.albedo_texture.resource_path.contains("polyhaven"))
