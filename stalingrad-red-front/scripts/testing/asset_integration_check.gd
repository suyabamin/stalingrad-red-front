extends Node
var _passed := 0
var _failed := 0
func _ready() -> void:
	await _run()
	print("ASSET INTEGRATION CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)
func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)
func _count_integrated(root: Node) -> int:
	var total := 0
	var stack: Array[Node] = [root]
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		if str(n.name).begins_with("Integrated_"):
			total += 1
		for child in n.get_children():
			stack.append(child)
	return total
func _run() -> void:
	# Aircraft orientation: model nose must point -Z (flight forward).
	var loader = load("res://scripts/core/gltf_asset_loader.gd")
	var plane: Node3D = loader.instantiate_fighter_plane()
	_check("fighter plane loads", plane != null)
	if plane != null:
		add_child(plane)
		var model := plane.get_node("Model") as Node3D
		_check("fighter nose turned to -Z (rotation.y=PI)", absf(absf(model.rotation.y) - PI) < 0.01)
		plane.queue_free()
	# Derived assets exist and load.
	for key in ["t34", "panzer-iv", "rubble-pile-a", "pillbox", "wall-brick",
			"car-wreck", "barrel-fire", "lamppost", "red-star-sentinel", "mp40", "panzergrenadier"]:
		var path: String = "res://assets/library/derived/integrated/" + key + ".glb"
		_check("derived loads " + key, loader.instantiate_gltf(path) != null)
	# Mission 1 integration + strafing plane nose along velocity.
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.8).timeout
	_check("mission1 integrated props >=4", _count_integrated(main) >= 4)
	var planes := get_tree().get_nodes_in_group("enemy_planes")
	_check("strafing planes exist", planes.size() >= 1)
	if planes.size() >= 1:
		var p = planes[0]
		p.set("_velocity", Vector3(0, 0, 30))
		await get_tree().create_timer(1.2).timeout
		var nose: Vector3 = -p.global_transform.basis.z.normalized()
		var vel: Vector3 = p.get("_velocity")
		print("nose ", nose, " vel ", vel.normalized())
		_check("plane nose along velocity (dot>0.9)", nose.dot(vel.normalized()) > 0.9)
