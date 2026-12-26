extends Node
## Uploaded aircraft + zeppelin integration check.
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
var _passed := 0
var _failed := 0
func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)
func _span(root: Node3D) -> Vector3:
	var aabb := AABB()
	var first := true
	for node in root.find_children("*", "MeshInstance3D", true, false):
		var mi := node as MeshInstance3D
		var box: AABB = mi.global_transform * mi.get_aabb()
		aabb = box if first else aabb.merge(box)
		first = false
	return aabb.size
func _ready() -> void:
	var f2 := GLTFAssetLoader.instantiate_bf109_f2()
	var second := GLTFAssetLoader.instantiate_bf109_second()
	var soviet := GLTFAssetLoader.instantiate_soviet_fighter()
	var zep := GLTFAssetLoader.instantiate_zeppelin()
	for m in [f2, second, soviet, zep]:
		if m != null:
			add_child(m)
	await get_tree().process_frame
	_check("bf109 f2 loads", f2 != null)
	_check("bf109 second loads", second != null)
	_check("soviet fighter loads", soviet != null)
	_check("zeppelin loads (no ground plane)", zep != null and _span(zep).y < 20.0)
	if f2 != null:
		var s := _span(f2)
		_check("bf109 f2 span ~9.9m (%.1f)" % s.x, s.x > 8.5 and s.x < 11.5)
		_check("bf109 f2 prop pivot", f2.find_child("Prop", true, false) != null)
	if soviet != null:
		var s2 := _span(soviet)
		_check("soviet span ~10m (%.1f)" % s2.x, s2.x > 8.5 and s2.x < 11.5)
		_check("soviet prop pivot", soviet.find_child("Prop", true, false) != null)
	if zep != null:
		var s3 := _span(zep)
		_check("zeppelin length ~44m (%.1f)" % s3.z, s3.z > 34.0 and s3.z < 55.0)
	# Mission 7 uses downloaded models + zeppelin present
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().process_frame
	await get_tree().process_frame
	_check("mission7 player is downloaded soviet", m.plane.find_child("SovietFighterVisual", true, false) != null)
	_check("mission7 zeppelin present", m.get_node_or_null("Zeppelin") != null)
	m.debug_board_and_start()
	m.plane.position = Vector3(0, 80, -300)
	m._spawn_combat()
	await get_tree().process_frame
	var german_visuals := 0
	for entry in m.ai_planes:
		var n := entry["node"] as Node3D
		if entry["faction"] == "german" and (n.find_child("Bf109F2Visual", true, false) != null or n.find_child("Bf109SecondVisual", true, false) != null):
			german_visuals += 1
	_check("mission7 german ai are bf109 models (%d/3)" % german_visuals, german_visuals == 3)
	# Zeppelin damage -> smoke -> dead
	var z = m.get_node_or_null("Zeppelin")
	if z != null:
		z.apply_damage(150)
		_check("zeppelin smoke when damaged", z.health == 110)
		z.apply_damage(200)
		_check("zeppelin dies", z.is_dead)
	print("AIRCRAFT CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)
