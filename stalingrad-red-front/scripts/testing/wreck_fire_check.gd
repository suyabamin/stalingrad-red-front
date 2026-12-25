extends Node
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## Wreck fire checks: destroyed tank + crashed plane spawn minutes-long
## flames, dense smoke column (CC0 smoke-puff sprites + particles),
## embers, flicker light; wreck stays in world.
## Run: godot --headless --path . res://scenes/testing/wreck_fire_check.tscn
var _passed := 0
var _failed := 0

func _ready() -> void:
	await _run()
	print("WRECK FIRE CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _count_named(root: Node, label: String) -> int:
	var n := 0
	for node in root.find_children("*", "", true, false):
		if label in String(node.name):
			n += 1
	return n

func _run() -> void:
	# --- unit: wreck fire composition ---
	var world := Node3D.new()
	world.name = "WreckCheckWorld"
	add_child(world)
	var fire := CombatEffects.spawn_wreck_fire(world, Vector3(0, 1, -8), 2.3, "WreckFireCheck")
	await get_tree().create_timer(0.6).timeout
	_check("wreck fire created", fire != null and is_instance_valid(fire))
	_check("flame sprite (CC0 fire sheet)", fire.get_node_or_null("FireFlames") != null)
	_check("extra flame points", _count_named(fire, "WreckFlamesExtra") == 2)
	_check("smoke column particles", fire.get_node_or_null("WreckSmokeColumn") != null)
	_check("smoke column emitting",
		(fire.get_node("WreckSmokeColumn") as CPUParticles3D).emitting)
	_check("cc0 smoke-puff sprites", _count_named(fire, "WreckSmokePuff") == 4)
	var puff_alpha := 0.0
	for node in fire.find_children("*", "Sprite3D", true, false):
		if "WreckSmokePuff" in String(node.name):
			puff_alpha = maxf(puff_alpha, (node as Sprite3D).modulate.a)
	_check("smoke puffs visible (alpha>0.1)", puff_alpha > 0.1)
	_check("embers", _count_named(fire, "FireEmbers") >= 1)
	var light := fire.get_node_or_null("FireLight") as OmniLight3D
	_check("flicker light no shadow", light != null and not light.shadow_enabled)
	# Still burning after time passes (not a one-shot).
	await get_tree().create_timer(2.0).timeout
	_check("still burning seconds later", is_instance_valid(fire)
		and (fire.get_node("WreckSmokeColumn") as CPUParticles3D).emitting)

	# --- integration: tank death + plane crash in a real mission ---
	GameManager.selected_mission_id = "mission_02"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.5).timeout
	var player = main.get_node("Player")
	player.get_node("Health").maximum_health = 100000
	player.get_node("Health").current_health = 100000
	var tank = get_tree().get_nodes_in_group("enemy_tanks")[0]
	tank.global_position = player.global_position + Vector3(0, 0, -14)
	tank.call("apply_damage", 10000)
	await get_tree().create_timer(0.8).timeout
	_check("tank wreck fire spawned", _count_named(self, "WreckFireTank") == 1)
	_check("tank wreck smoke column", _count_named(self, "WreckSmokeColumn") >= 1)
	var plane = get_tree().get_nodes_in_group("enemy_planes")[0]
	plane.call("apply_damage", 10000)
	plane.global_position = player.global_position + Vector3(-4, 3, -24)
	plane.set("_velocity", Vector3(0, -6, 4))
	await get_tree().create_timer(1.6).timeout
	_check("plane wreck fire spawned", _count_named(self, "WreckFirePlane") == 1)
	_check("two wreck smoke columns", _count_named(self, "WreckSmokeColumn") >= 2)
	var stats: Dictionary = CombatEffects.pool_stats(main)
	_check("particle budget respected",
		int(stats["live_particles"]) <= int(stats["max_live_particles"]))
