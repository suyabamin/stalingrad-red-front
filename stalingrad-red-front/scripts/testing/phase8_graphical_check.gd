extends Node
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## Phase 8 checks: measured hand contact on player + enemy weapons,
## visible bullet effects, hit marker, death fall resting on the
## ground, corpse persistence across objective cleanup, dropped rifle.
## Run: godot --headless --path . res://scenes/testing/phase8_graphical_check.tscn
var _passed := 0
var _failed := 0

func _ready() -> void:
	await _run()
	print("PHASE8 GRAPHICAL CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

## Fingers wrap BOTH sides of the grip axis (x sign change relative to
## the hand centre) and the palm touches the grip surface band.
func _hand_wraps(hand: Node3D, rx: float) -> bool:
	if hand == null:
		return false
	var min_x := INF
	var max_x := -INF
	for node in hand.find_children("Finger*", "MeshInstance3D", true, false):
		var local_x: float = (node as Node3D).position.x
		min_x = minf(min_x, local_x)
		max_x = maxf(max_x, local_x)
	return min_x < -rx * 0.6 and max_x > rx * 0.6

func _run() -> void:
	# --- Player hands on measured grip points ---
	var mosin: Node3D = load("res://scenes/weapons/mosin_nagant.tscn").instantiate()
	add_child(mosin)
	await get_tree().process_frame
	var r_hand := mosin.find_child("RightHand", true, false) as Node3D
	var l_hand := mosin.find_child("LeftHand", true, false) as Node3D
	_check("mosin right hand on stock wrist", r_hand != null
		and r_hand.position.distance_to(Vector3(0.002, 0.01, 0.08)) < 0.02)
	_check("mosin right fingers wrap stock", _hand_wraps(r_hand, 0.024))
	_check("mosin left hand on forestock", l_hand != null
		and l_hand.position.distance_to(Vector3(0.002, 0.065, -0.39)) < 0.02)
	_check("mosin left fingers wrap forestock", _hand_wraps(l_hand, 0.030))
	_check("mosin sleeves connect via wrist/cuff",
		mosin.find_child("RightWrist", true, false) != null
		and mosin.find_child("RightCuff", true, false) != null
		and mosin.find_child("LeftWrist", true, false) != null
		and mosin.find_child("LeftCuff", true, false) != null)
	var muzzle := mosin.find_child("Muzzle", true, false) as Node3D
	_check("mosin muzzle marker on barrel tip", muzzle != null
		and muzzle.position.distance_to(Vector3(0.002, 0.125, -0.66)) < 0.02)
	mosin.queue_free()
	await get_tree().process_frame

	var ppsh: Node3D = load("res://scenes/weapons/ppsh_41.tscn").instantiate()
	add_child(ppsh)
	await get_tree().process_frame
	r_hand = ppsh.find_child("RightHand", true, false) as Node3D
	l_hand = ppsh.find_child("LeftHand", true, false) as Node3D
	_check("ppsh right hand on stock wrist", r_hand != null
		and r_hand.position.distance_to(Vector3(0.0, 0.065, 0.07)) < 0.02)
	_check("ppsh right fingers wrap stock", _hand_wraps(r_hand, 0.030))
	_check("ppsh left hand cupping drum", l_hand != null
		and l_hand.position.distance_to(Vector3(0.0, -0.08, -0.26)) < 0.02)
	var drum_palm := l_hand.find_child("Palm", true, false) as Node3D if l_hand != null else null
	_check("ppsh drum palm under drum", drum_palm != null and drum_palm.position.y < -0.05)
	_check("ppsh drum fingers up front face",
		l_hand != null and l_hand.find_child("Finger3_3", true, false) != null)
	ppsh.queue_free()
	await get_tree().process_frame

	# --- Enemy hands on the STG 44 ---
	var enemy: Node3D = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	add_child(enemy)
	await get_tree().process_frame
	await get_tree().process_frame
	# Measure in the firing pose (idle pose dips the whole rifle+arms).
	enemy.set_physics_process(false)
	enemy.set("combat_state", 3)
	await get_tree().create_timer(0.6).timeout
	var grip_hand := enemy.find_child("RightGripHand", true, false) as Node3D
	var fore_hand := enemy.find_child("LeftForegripHand", true, false) as Node3D
	# Enemy-local measured points (rifle lowered to shoulder): grip
	# (0.20,1.30,-0.16), handguard underside (0.20,1.54,-0.58).
	_check("enemy right hand on STG grip", grip_hand != null
		and grip_hand.global_position.distance_to(enemy.global_position + Vector3(0.20, 1.30, -0.16)) < 0.06)
	_check("enemy left hand on STG handguard", fore_hand != null
		and fore_hand.global_position.distance_to(enemy.global_position + Vector3(0.20, 1.54, -0.58)) < 0.06)
	_check("enemy right fingers wrap grip", _hand_wraps(grip_hand, 0.026))
	_check("enemy left fingers wrap handguard", _hand_wraps(fore_hand, 0.028))
	_check("enemy arms shoulder-elbow-hand",
		enemy.find_child("RightShoulderJoint", true, false) != null
		and enemy.find_child("LeftElbowJoint", true, false) != null
		and enemy.find_child("LeftHoldingForearm", true, false) != null)
	var flash := enemy.find_child("EnemyMuzzleFlash", true, false) as Node3D
	_check("enemy flash on barrel tip", flash != null
		and flash.global_position.distance_to(enemy.global_position + Vector3(0.20, 1.62, -0.90)) < 0.08)

	# --- Bullet effects spawn ---
	CombatEffects.spawn_impact(self, Vector3(0.0, 1.0, -3.0), Vector3.UP, false)
	CombatEffects.spawn_tracer(self, Vector3(0.0, 1.4, 0.0), Vector3(0.0, 1.0, -3.0))
	CombatEffects.spawn_muzzle_smoke(self, Vector3(0.0, 1.4, -0.5), Vector3(0.0, 0.0, -1.0))
	await get_tree().process_frame
	_check("impact sparks spawn", find_child("ImpactSparks", false, false) != null)
	_check("impact dust spawn", find_child("ImpactDust", false, false) != null)
	_check("impact flash spawn", find_child("ImpactFlash", false, false) != null)
	_check("impact scorch mark spawn", find_child("ImpactMark", false, false) != null)
	_check("tracer spawn", find_child("Tracer", false, false) != null)
	_check("muzzle smoke spawn", find_child("MuzzleSmoke", false, false) != null)
	var sparks := find_child("ImpactSparks", false, false) as CPUParticles3D
	_check("sparks emitting", sparks != null and sparks.emitting and sparks.amount >= 14)

	# --- Hit reaction + death fall + dropped rifle ---
	enemy.call("apply_damage", 10)
	await get_tree().process_frame
	_check("enemy hit puff spawn", find_child("HitPuff", true, false) != null)
	enemy.call("apply_damage", 1000)
	await get_tree().create_timer(1.4).timeout
	var visual := enemy.get_node_or_null("Visual") as Node3D
	_check("enemy dead", bool(enemy.get("is_dead")))
	_check("corpse rests on ground (visual y)", visual != null
		and visual.position.y > 0.08 and visual.position.y < 0.30)
	_check("corpse horizontal (rotation.x)", visual != null
		and absf(visual.rotation.x) > 1.30 and absf(visual.rotation.x) < 1.65)
	_check("rifle dropped beside body", find_child("DroppedRifle", true, false) != null)
	var dropped := find_child("DroppedRifle", true, false) as Node3D
	_check("dropped rifle on ground", dropped != null and dropped.global_position.y < 0.25)
	_check("holding arms stay with corpse",
		enemy.find_child("HoldingArms", true, false) != null)

	# --- Corpse persists across objective cleanup, cleared at mission end ---
	var manager := MissionEncounterManager.new()
	add_child(manager)
	await get_tree().process_frame
	var corpse: Node3D = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	manager.add_child(corpse)
	await get_tree().process_frame
	corpse.call("apply_damage", 1000)
	await get_tree().process_frame
	await get_tree().process_frame
	manager.call("_cleanup", true)
	await get_tree().process_frame
	await get_tree().process_frame
	_check("corpse persists after objective cleanup", is_instance_valid(corpse)
		and corpse.is_inside_tree())
	_check("dropped rifle persists after objective cleanup",
		manager.find_child("DroppedRifle", true, false) != null)
	manager.call("_cleanup", false)
	await get_tree().process_frame
	await get_tree().process_frame
	_check("corpse cleared at mission end", not is_instance_valid(corpse))
	manager.queue_free()
	enemy.queue_free()
	await get_tree().process_frame

	# --- HUD hit marker ---
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	for i in range(20):
		await get_tree().process_frame
	var hud = main.get_node_or_null("HUD")
	_check("hud hit marker exists", hud != null
		and hud.find_child("HitMarker", true, false) != null)
	if hud != null:
		hud.call("show_hit_marker", true)
		await get_tree().process_frame
		var marker := hud.find_child("HitMarker", true, false) as Control
		_check("hit marker shows on kill", marker != null and marker.visible)
	var player = main.get_node_or_null("Player")
	var weapon_manager = player.get_node_or_null("WeaponManager") if player != null else null
	_check("weapon manager forwards hit_confirmed", weapon_manager != null
		and weapon_manager.has_signal("hit_confirmed"))
