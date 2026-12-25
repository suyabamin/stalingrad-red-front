extends Node
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## VFX checks: surface classification, per-surface impacts, muzzle
## flash/smoke/light, explosion composition, persistent fire, pooling
## caps (particles/lights/marks), no shadow lights, reuse, and a
## persistent fire present in every mission environment (1-6).
## Run: godot --headless --path . res://scenes/testing/vfx_check.tscn
var _passed := 0
var _failed := 0

func _ready() -> void:
	await _run()
	print("VFX CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _named(label: String) -> Node:
	return find_child(label, true, false)

func _run() -> void:
	var world := Node3D.new()
	world.name = "VFXCheckWorld"
	add_child(world)
	await get_tree().process_frame

	# --- surface classification ---
	var metal := StaticBody3D.new()
	metal.name = "FuelBarrel"
	add_child(metal)
	var wood := StaticBody3D.new()
	wood.name = "SupplyCrate"
	add_child(wood)
	var tagged := StaticBody3D.new()
	tagged.name = "Wall"
	tagged.set_meta("vfx_surface", "brick")
	add_child(tagged)
	_check("classify metal by name",
		CombatEffects.classify_surface(metal, Vector3(0, 1, 0), Vector3.BACK, false) == &"metal")
	_check("classify wood by name",
		CombatEffects.classify_surface(wood, Vector3(0, 1, 0), Vector3.BACK, false) == &"wood")
	_check("classify brick by metadata",
		CombatEffects.classify_surface(tagged, Vector3(0, 1, 0), Vector3.BACK, false) == &"brick")
	_check("classify ground by normal",
		CombatEffects.classify_surface(null, Vector3(0, 0.05, 0), Vector3.UP, false) == &"ground")
	_check("classify flesh when enemy hit",
		CombatEffects.classify_surface(metal, Vector3.ZERO, Vector3.UP, true) == &"flesh")
	_check("classify concrete default",
		CombatEffects.classify_surface(null, Vector3(0, 2, 0), Vector3.BACK, false) == &"concrete")

	# --- per-surface impacts spawn their debris ---
	CombatEffects.spawn_impact(world, Vector3(-3, 1, -4), Vector3.BACK, false, metal)
	await get_tree().process_frame
	_check("metal impact sparks", _named("ImpactSparks") != null)
	_check("metal impact ricochet", _named("RicochetStreak") != null)
	_check("metal impact mark", _named("ImpactMark") != null)
	CombatEffects.spawn_impact(world, Vector3(-1, 1, -4), Vector3.BACK, false, wood)
	CombatEffects.spawn_impact(world, Vector3(1, 1, -4), Vector3.BACK, false, tagged)
	CombatEffects.spawn_impact(world, Vector3(3, 0.05, -4), Vector3.UP, false, null)
	CombatEffects.spawn_impact(world, Vector3(0, 1.4, -4), Vector3.BACK, true, null)
	await get_tree().process_frame
	_check("wood splinters", _named("WoodSplinters") != null)
	_check("brick chips", _named("ImpactChips") != null)
	_check("ground dirt clods", _named("DirtClods") != null)
	_check("flesh hit puff", _named("HitPuff") != null)
	_check("impact dust", _named("ImpactDust") != null)

	# --- muzzle flash / smoke / tracer ---
	CombatEffects.spawn_muzzle_flash(world, Vector3(0, 1.5, -2), Vector3.FORWARD, 1.0)
	CombatEffects.spawn_muzzle_smoke(world, Vector3(0.5, 1.5, -2), Vector3.FORWARD)
	CombatEffects.spawn_tracer(world, Vector3(0, 1.5, -2), Vector3(0, 1.2, -12))
	await get_tree().process_frame
	_check("muzzle smoke", _named("MuzzleSmoke") != null)
	_check("muzzle sparks", _named("MuzzleSparks") != null)
	_check("tracer", _named("Tracer") != null)
	var stats: Dictionary = CombatEffects.pool_stats(world)
	_check("muzzle light on", int(stats["transient_lights_on"]) >= 1)

	# --- explosion composition (all kinds share the system) ---
	for kind in [&"grenade", &"shell", &"artillery", &"tank", &"aircraft"]:
		CombatEffects.spawn_explosion(world, Vector3(0, 0.2, -8), 0.0, kind)
	await get_tree().process_frame
	_check("explosion fireball", _named("ExplosionFireball") != null)
	_check("explosion smoke", _named("ExplosionSmoke") != null)
	_check("explosion debris", _named("ExplosionDebris") != null)
	_check("explosion dust ring", _named("ExplosionDustRing") != null)
	_check("explosion sprite", _named("VFXSprite") != null)
	stats = CombatEffects.pool_stats(world)
	print("VFX stats after explosions: ", stats)
	_check("particle budget respected",
		int(stats["live_particles"]) <= int(stats["max_live_particles"]))
	_check("transient light cap", int(stats["transient_lights_on"]) <= 6)
	_check("sprite cap", int(stats["sprites"]) <= 8)

	# --- persistent fire ---
	var fire := CombatEffects.spawn_persistent_fire(world, Vector3(2, 0, -6), 1.0, "CheckFire")
	await get_tree().process_frame
	_check("persistent fire created", fire != null and is_instance_valid(fire))
	_check("fire flame sprite", fire != null and fire.get_node_or_null("FireFlames") != null)
	_check("fire embers", fire != null and fire.get_node_or_null("FireEmbers") != null)
	_check("fire smoke", fire != null and fire.get_node_or_null("FireSmoke") != null)
	var fire_light := fire.get_node_or_null("FireLight") as OmniLight3D if fire != null else null
	_check("fire light no shadow", fire_light != null and not fire_light.shadow_enabled)

	# --- no VFX light casts shadows, ever ---
	var shadow_lights := 0
	for node in world.find_children("*", "OmniLight3D", true, false):
		if (node as OmniLight3D).shadow_enabled:
			shadow_lights += 1
	_check("no shadow-casting vfx lights", shadow_lights == 0)

	# --- pooling: a second heavy wave reuses, caps hold ---
	var emitters_before: int = CombatEffects.pool_stats(world)["emitters"]
	for i in 30:
		CombatEffects.spawn_impact(world, Vector3(randf_range(-4, 4), 1, -5),
			Vector3.BACK, false, metal if i % 2 == 0 else tagged)
	for i in 6:
		CombatEffects.spawn_explosion(world, Vector3(randf_range(-4, 4), 0.2, -9), 1.2)
	await get_tree().process_frame
	stats = CombatEffects.pool_stats(world)
	print("VFX stats after stress wave: ", stats)
	_check("stress particle budget",
		int(stats["live_particles"]) <= int(stats["max_live_particles"]))
	_check("stress light cap", int(stats["transient_lights_on"]) <= 6)
	_check("mark cap", int(stats["marks"]) <= 32)
	_check("emitters bounded", int(stats["emitters"]) <= emitters_before + 40)

	# --- every mission environment has persistent fire ---
	for mission_id in ["mission_01", "mission_02", "mission_03",
			"mission_04", "mission_05", "mission_06"]:
		GameManager.selected_mission_id = mission_id
		var scene: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(scene)
		await get_tree().physics_frame
		await get_tree().physics_frame
		var fires := scene.find_children("PersistentFire*", "Node3D", true, false)
		_check(mission_id + " persistent fire present", fires.size() >= 1)
		scene.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	GameManager.selected_mission_id = "mission_01"
	world.queue_free()
