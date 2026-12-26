extends Node
## Detail pass 2026-12-26 check: new dressing exists in missions,
## static batches stay bounded, nothing existing was removed.
var _pass := 0
var _fail := 0
func _check(cond: bool, label: String) -> void:
	if cond:
		_pass += 1
		print("PASS ", label)
	else:
		_fail += 1
		print("FAIL ", label)
func _count_named(root: Node, prefix: String) -> int:
	var n := 0
	for node in root.find_children(prefix + "*", "Node3D", true, false):
		n += 1
	return n
func _ready() -> void:
	for mission_id in ["mission_01", "mission_02", "mission_04", "mission_06"]:
		GameManager.selected_mission_id = mission_id
		var main: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(main)
		await get_tree().process_frame
		await get_tree().process_frame
		var hud = main.get_node_or_null("HUD")
		if hud != null and hud.has_method("_on_start_mission_pressed"):
			hud.call("_on_start_mission_pressed")
		for i in 10:
			await get_tree().process_frame
		_check(_count_named(main, "CurbStone") > 20, mission_id + " curbs present")
		_check(_count_named(main, "ManholeCover") >= 3, mission_id + " manholes present")
		_check(_count_named(main, "Drainpipe") >= 4, mission_id + " drainpipes present")
		_check(_count_named(main, "BalconySlab") >= 3, mission_id + " balconies present")
		_check(_count_named(main, "ShellCasing") >= 40, mission_id + " shell casings present")
		_check(_count_named(main, "HedgehogBeam") >= 9, mission_id + " hedgehogs present")
		_check(_count_named(main, "SnowDrift") >= 15, mission_id + " snow drifts present")
		_check(_count_named(main, "GrainElevator") >= 1, mission_id + " grain elevator landmark")
		_check(_count_named(main, "BarrageBalloon") >= 2, mission_id + " barrage balloons present")
		# Existing content must still be there (nothing removed).
		_check(main.find_child("RoadBarrierA", true, false) != null, mission_id + " existing props intact")
		_check(main.find_child("Integrated_t34", true, false) != null or mission_id in ["mission_02", "mission_04"], mission_id + " integrated assets intact")
		var batches := main.find_children("StaticBatch_*", "MeshInstance3D", true, false).size()
		_check(batches > 10 and batches < 220, mission_id + " static batches bounded (%d)" % batches)
		print("DETAIL ", mission_id, " batches=", batches)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	print("DETAIL_PASS_CHECK %d/%d" % [_pass, _pass + _fail])
	get_tree().quit(1 if _fail > 0 else 0)
