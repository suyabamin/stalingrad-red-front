extends Node
## Uploaded-character integration check: LowpolySoldier enemy
## variant, panzergrenadier assault variant, red-star sentinel
## friendly guard NPC, mission 1-6 spawn distribution, FPS arms
## asset + visible player grip hands.
## Run: godot --headless --path . res://scenes/testing/character_integration_check.tscn

const LOADER = preload("res://scripts/core/gltf_asset_loader.gd")
const ENCOUNTERS = preload("res://scripts/missions/mission_encounter_manager.gd")

var _passed := 0
var _failed := 0

func _ready() -> void:
	await _run()
	print("CHARACTER INTEGRATION CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _aabb(root: Node) -> AABB:
	var result := AABB()
	var first := true
	for mi in root.find_children("*", "MeshInstance3D", true, false):
		var m := mi as MeshInstance3D
		if m.mesh == null:
			continue
		var world: AABB = m.global_transform * m.mesh.get_aabb()
		if first:
			result = world
			first = false
		else:
			result = result.merge(world)
	return result

func _run() -> void:
	# --- Loader variants -------------------------------------------
	var lowpoly := LOADER.instantiate_lowpoly_soldier()
	_check("lowpoly soldier loads", lowpoly != null)
	if lowpoly != null:
		add_child(lowpoly)
		var skels := lowpoly.find_children("*", "Skeleton3D", true, false)
		_check("lowpoly 49-bone skeleton", skels.size() == 1
			and (skels[0] as Skeleton3D).get_bone_count() == 49)
		_check("lowpoly meshes present",
			lowpoly.find_children("*", "MeshInstance3D", true, false).size() >= 2)
		lowpoly.queue_free()
	var panzer := LOADER.instantiate_panzergrenadier()
	_check("panzergrenadier loads", panzer != null)
	if panzer != null:
		add_child(panzer)
		await get_tree().process_frame
		var box := _aabb(panzer)
		_check("panzergrenadier scaled to ~1.8m (h=%.2f)" % box.size.y,
			box.size.y > 1.65 and box.size.y < 1.95)
		panzer.queue_free()
	var sentinel_model := LOADER.instantiate_red_star_sentinel()
	_check("red-star sentinel loads", sentinel_model != null)
	if sentinel_model != null:
		add_child(sentinel_model)
		await get_tree().process_frame
		var sbox := _aabb(sentinel_model)
		_check("sentinel scaled to ~1.8m (h=%.2f)" % sbox.size.y,
			sbox.size.y > 1.65 and sbox.size.y < 1.95)
		_check("sentinel feet at y=0 (min=%.2f)" % sbox.position.y,
			absf(sbox.position.y) < 0.12)
		sentinel_model.queue_free()

	# --- FPS arms asset + visible grip hands -----------------------
	var arms := LOADER.instantiate_fps_arms()
	_check("fps arms FBX loads", arms != null)
	if arms != null:
		var askels := arms.find_children("*", "Skeleton3D", true, false)
		_check("fps arms 62-bone rig", askels.size() == 1
			and (askels[0] as Skeleton3D).get_bone_count() == 62)
		arms.free()
	var camera := Camera3D.new()
	add_child(camera)
	var shooter := CharacterBody3D.new()
	var shape := CollisionShape3D.new()
	shape.shape = CapsuleShape3D.new()
	shooter.add_child(shape)
	add_child(shooter)
	var weapon: Node = load("res://scenes/weapons/mosin_nagant.tscn").instantiate()
	camera.add_child(weapon)
	weapon.configure(camera, shooter)
	var grip_hands: Node = weapon.find_child("GripHands", true, false)
	_check("player grip hands visible in viewmodel", grip_hands != null
		and grip_hands.find_children("*", "MeshInstance3D", true, false).size() >= 4)
	weapon.queue_free()
	camera.queue_free()
	shooter.queue_free()

	# --- Mission 1-6 spawn distribution ----------------------------
	for n in range(1, 7):
		var mission_id := "mission_0%d" % n
		var table: Array = ENCOUNTERS.spawn_table_for(mission_id)
		var visuals := {}
		var assault_ok := true
		for i in mini(4, table.size()):
			visuals[table[i][1]] = true
		for entry in table:
			if entry[0] == "assault" and entry[1] != "panzergrenadier":
				assault_ok = false
		_check(mission_id + " first4 has all 3 enemy models",
			visuals.has("wehrmacht") and visuals.has("lowpoly")
			and visuals.has("panzergrenadier"))
		_check(mission_id + " assault always panzergrenadier", assault_ok)

	# --- Enemy variants build with holding arms --------------------
	var enemy_scene: PackedScene = load("res://scenes/enemies/infantry_enemy.tscn")
	var variants := [["rifleman", "wehrmacht", "GermanSoldierVisual"],
		["rifleman", "lowpoly", "LowpolySoldierVisual"],
		["assault", "panzergrenadier", "PanzergrenadierVisual"]]
	for v in variants:
		var enemy: Node3D = enemy_scene.instantiate()
		enemy.set("role", v[0])
		enemy.set("visual_variant", v[1])
		add_child(enemy)
		await get_tree().process_frame
		_check(v[1] + " enemy visual present",
			enemy.find_child(v[2], true, false) != null)
		_check(v[1] + " holding arms on rifle",
			enemy.find_child("HoldingArms", true, false) != null)
		_check(v[1] + " rifle group present",
			enemy.find_child("RifleGroup", true, false) != null)
		if v[0] == "assault":
			_check("assault stats hp95/fast burst",
				enemy.get_node("Health").maximum_health == 95
				and enemy.get("running_speed") > 4.0
				and enemy.call("_burst_size") == 5)
		enemy.queue_free()
		await get_tree().process_frame

	# --- Sentinel guard NPC aims and fires -------------------------
	var player := Node3D.new()
	player.name = "Player"
	player.position = Vector3(4.2, 0, 16)
	add_child(player)
	var ground := StaticBody3D.new()
	var gshape := CollisionShape3D.new()
	var gbox := BoxShape3D.new()
	gbox.size = Vector3(60, 1, 60)
	gshape.shape = gbox
	gshape.position.y = -0.5
	ground.add_child(gshape)
	add_child(ground)
	var sentinel: Node3D = load("res://scenes/teammate/teammate_soldier.tscn").instantiate()
	sentinel.set("display_name", "Zorynka - Red Star Sentinel")
	sentinel.set("visual_variant", "sentinel")
	sentinel.set("guard_mode", true)
	sentinel.set("engage_range", 34.0)
	sentinel.set("damage_per_shot", 26)
	sentinel.set("fire_interval", 0.5)
	add_child(sentinel)
	var target: Node3D = enemy_scene.instantiate()
	target.set("role", "assault")
	target.set("visual_variant", "panzergrenadier")
	add_child(target)
	target.position = Vector3(0, 0, -10)
	await get_tree().create_timer(3.5).timeout
	_check("sentinel visual present",
		sentinel.find_child("RedStarSentinelVisual", true, false) != null)
	_check("sentinel no duplicate rifle/arms overlay",
		sentinel.find_child("TeammateHoldingArms", true, false) == null
		and sentinel.find_child("SentinelMuzzleFlash", true, false) != null)
	_check("sentinel posted at guard post (pos=%s)" % str(sentinel.global_position),
		sentinel.global_position.distance_to(Vector3(0, 0.1, 0)) < 1.5)
	_check("sentinel fired support shots (%d)" % int(sentinel.get("shots_fired")),
		int(sentinel.get("shots_fired")) >= 1)
	_check("sentinel damaged target (hp=%d)" % int(target.get_node("Health").current_health),
		int(target.get_node("Health").current_health)
		< int(target.get_node("Health").maximum_health))
