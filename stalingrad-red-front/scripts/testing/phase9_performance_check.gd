extends Node
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## Phase 9 checks: static batching present, effect nodes actually free
## themselves (timer autostart bug), render scale / fps cap settings,
## downscaled textures, particle caps.
## Run: godot --headless --path . res://scenes/testing/phase9_performance_check.tscn
var _passed := 0
var _failed := 0

func _ready() -> void:
	await _run()
	print("PHASE9 PERFORMANCE CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _run() -> void:
	for mission_id in ["mission_01", "mission_02", "mission_06"]:
		GameManager.selected_mission_id = mission_id
		var main: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(main)
		await get_tree().process_frame
		await get_tree().process_frame
		var batches := 0
		var hidden := 0
		for node in main.find_children("StaticBatch_*", "MeshInstance3D", true, false):
			batches += 1
			_check(mission_id + " batch mesh has geometry",
				(node as MeshInstance3D).mesh != null
				and (node as MeshInstance3D).mesh.get_surface_count() >= 1)
		var stack: Array[Node] = [main]
		while not stack.is_empty():
			var n: Node = stack.pop_back()
			if n is MeshInstance3D and not (n as MeshInstance3D).visible:
				hidden += 1
			for child in n.get_children():
				stack.append(child)
		_check(mission_id + " static batches built (%d)" % batches, batches >= 4)
		_check(mission_id + " originals hidden (%d)" % hidden, hidden >= 40)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame

	# Effect cleanup: spawn impacts, wait past lifetimes, nodes must be gone.
	var holder := Node3D.new()
	holder.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(holder)
	for i in 5:
		CombatEffects.spawn_impact(holder, Vector3(i, 1, 0), Vector3.UP, false)
		CombatEffects.spawn_tracer(holder, Vector3.ZERO, Vector3(0, 1, -10))
		CombatEffects.spawn_muzzle_smoke(holder, Vector3.ZERO, Vector3.FORWARD)
	await get_tree().process_frame
	var spawned := holder.get_child_count()
	_check("effects spawned (%d)" % spawned, spawned >= 15)
	await get_tree().create_timer(2.0).timeout
	# VFX pooling: effect nodes are kept for reuse but must be idle
	# (not emitting / not visible) and bounded, never accumulating.
	var remaining := 0
	var active := 0
	for child in holder.get_children():
		if child.name in ["ImpactSparks", "ImpactDust", "MuzzleSmoke", "Tracer", "ImpactFlash"]:
			remaining += 1
			if child is CPUParticles3D and (child as CPUParticles3D).emitting:
				active += 1
			if child is MeshInstance3D and (child as MeshInstance3D).visible:
				active += 1
	_check("pooled effects idle after lifetime (active %d)" % active, active == 0)
	_check("pooled effect nodes bounded (remaining %d)" % remaining, remaining <= 20)
	holder.queue_free()

	# Settings: Medium render scale + 60 fps cap.
	SettingsManager.quality_index = 1
	SettingsManager.apply_all()
	_check("medium render scale 0.75 (phase13)", is_equal_approx(get_viewport().scaling_3d_scale, 0.75))
	_check("fps capped at 60", Engine.max_fps == 60)
	SettingsManager.quality_index = 0
	SettingsManager.apply_all()
	_check("low render scale 0.55 (phase13)", is_equal_approx(get_viewport().scaling_3d_scale, 0.55))
	SettingsManager.quality_index = 1
	SettingsManager.apply_all()

	# Downscaled textures on disk.
	for path in [
		"res://assets/library/characters/german/wehrmacht_soldier/textures/Wermarcht_normal.png",
		"res://assets/models/phase_5b/rubble_pile_game_ready__2k_pbr/textures/Rubble_Pile_PBR_normal.jpeg",
		"res://assets/library/environment/rubble/city_ruins_environment/textures/conc_baseColor.png",
	]:
		var img := Image.load_from_file(path)
		_check("texture <=1024 " + path.get_file(),
			img != null and maxi(img.get_width(), img.get_height()) <= 1024)
