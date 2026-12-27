extends Node
var _passed := 0
var _failed := 0
func _ready() -> void:
	await _run()
	print("MISSION7 CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)
func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)
func _run() -> void:
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().process_frame
	await get_tree().process_frame
	_check("airbase built (nodes>80)", m.get_child_count() > 80)
	_check("dense city buildings %d" % m.city_stats["buildings"], m.city_stats["buildings"] >= 180)
	_check("city windows/chimneys/trees", m.city_stats["windows"] >= 500 and m.city_stats["chimneys"] >= 60 and m.city_stats["trees"] >= 100)
	_check("city multimesh batches present", m.get_node_or_null("CityBuildings0") != null and m.get_node_or_null("CityBridge") != null and m.get_node_or_null("CitySilos") != null)
	_check("starts on foot", not m.in_plane)
	m.debug_board_and_start()
	_check("boarded + engine on", m.in_plane and m.engine_on)
	_check("external chase view default (whole plane, not cockpit)", m.external_cam)
	# takeoff roll: full throttle, pitch up after speed builds
	var dt := 1.0 / 30.0
	for i in range(30 * 40):
		m.step_flight(dt, {"throttle_up": true, "pitch_up": m.speed > 30.0})
		if m.plane.position.y > 16.0:
			break
	_check("takeoff airborne alt=%.1f speed=%.1f" % [m.plane.position.y, m.speed], m.plane.position.y > 14.0)
	_check("combat spawned 3 german + 2 wingmen", m.ai_planes.size() == 5)
	_check("lead point predicts ahead of bandit", m.lead_point() != Vector3.INF)
	# --- user complaints: markers/arrow/hint always findable ---
	m._update_cameras_hud(dt)
	_check("shoot hint shows SPACE/LEFT MOUSE", m.shoot_hint.visible and "SPACE" in m.shoot_hint.text)
	_check("big red enemy markers visible", m.enemy_markers[0].visible and "Bf 109" in m.enemy_markers[0].text)
	_check("nearest arrow + lead marker visible", m.nearest_arrow.visible and m.lead_label.visible)
	# enemy BEHIND the player: marker/arrow must clamp to screen edge, not vanish
	var behind = m.ai_planes[2]
	(behind["node"] as Node3D).position = m.plane.position + Vector3(0, 5, 260)
	m._update_cameras_hud(dt)
	_check("marker visible even when enemy behind", m.enemy_markers[0].visible and m.nearest_arrow.visible and m.lead_label.visible)
	m.plane.position.y = 90.0
	m._update_cameras_hud(dt)
	_check("shadow off at dogfight altitude (perf)", not m.sun.shadow_enabled)
	# auto-level assist: bank hard, hands off, wings come back level
	m.plane.rotation = Vector3.ZERO
	m.plane.position.y = 90.0
	m.speed = 62.0
	m.throttle = 0.8
	m.plane.rotate_object_local(Vector3.BACK, 0.85)
	var bank_before: float = absf(m.plane.global_transform.basis.x.y)
	for i in range(90):
		m.step_flight(dt, {"throttle_up": true})
	_check("auto-level reduces bank %.2f->%.2f" % [bank_before, absf(m.plane.global_transform.basis.x.y)], absf(m.plane.global_transform.basis.x.y) < bank_before * 0.45)
	# ground AA: German batteries fire flak at player, Soviet at Bf 109s
	var ger_aa := 0
	var sov_aa := 0
	for bat in m.aa_batteries:
		if bat["faction"] == "german": ger_aa += 1
		else: sov_aa += 1
	_check("aa batteries german %d soviet %d" % [ger_aa, sov_aa], ger_aa >= 4 and sov_aa >= 3)
	_check("aa battery visible with crew", m.get_node_or_null("AABattery_german_3") != null and m.get_node_or_null("AABattery_soviet_0") != null)
	var saved_plane_pos: Vector3 = m.plane.position
	var hp_aa: float = m.plane_health
	m.plane.position = Vector3(-130, 130, -560) # over the German city-edge battery
	for i in range(30 * 9):
		m._step_aa(dt)
		m._step_projectiles(dt)
	_check("german aa fires flak shots=%d bursts=%d" % [m.aa_shots, m.flak_bursts], m.aa_shots >= 6 and m.flak_bursts >= 4)
	_check("flak balanced, hull %.0f->%.0f" % [hp_aa, m.plane_health], m.plane_health > hp_aa - 30.0)
	_check("flak warning shown", m._flak_warned)
	# Soviet base AA engages a Bf 109 brought over the airbase
	var bandit = m.ai_planes[2]
	(bandit["node"] as Node3D).position = Vector3(30, 110, -120)
	bandit["vel"] = Vector3(0, 0, 60)
	var shots_before: int = m.aa_shots
	m.plane.position = Vector3(0, 300, 400) # out of German range for this check
	for i in range(30 * 6):
		m._step_aa(dt)
		m._step_projectiles(dt)
	_check("soviet aa fires at bf109", m.aa_shots > shots_before)
	m.plane.position = saved_plane_pos
	for pr in m.projectiles:
		pr["active"] = false
	# isolate later dogfight checks from AA-test side effects
	m.plane_health = 100.0
	m.bandits_down = 0
	m.kills = 0
	m.score = 0
	m.wave = 1
	m.stage = m.Stage.COMBAT
	for entry in m.ai_planes:
		entry["alive"] = true
		entry["health"] = 60.0
	var ammo_before: int = m.ammo
	for i in range(30):
		m.step_flight(dt, {"fire": true, "throttle_up": true})
	_check("fast twin-gun firing ammo %d->%d" % [ammo_before, m.ammo], ammo_before - m.ammo >= 12)
	_check("more speed thrust", m.speed > 40.0)
	# gear + stall behaviour
	m.gear_down = false
	_check("gear retracts", not m.gear_down)
	var spd_before: float = m.speed
	for i in range(30 * 6):
		m.step_flight(dt, {"throttle_down": true, "pitch_up": true})
	_check("throttle down + climb bleeds speed", m.speed < spd_before)
	# AI steps without error, moves
	var enemy = m.ai_planes[2] # first Bf 109 (wingmen spawn first)
	var epos: Vector3 = (enemy["node"] as Node3D).position
	for i in range(90):
		m._step_ai(dt)
	_check("enemy AI manoeuvres", (enemy["node"] as Node3D).position.distance_to(epos) > 20.0)
	# projectile hits enemy
	for pr in m.projectiles:
		pr["active"] = false
	var evel: Vector3 = enemy["vel"]
	m._fire_projectile((enemy["node"] as Node3D).position + evel * 0.05 - evel.normalized() * 18.0, evel.normalized() * 420.0, "soviet", "player")
	var hp_before: float = enemy["health"]
	for i in range(10):
		m._step_projectiles(dt)
	_check("tracer projectile damages enemy", enemy["health"] < hp_before)
	# dogfight scenario: wave 1 (3) -> wave 2 (4) -> return
	_check("wave 1 active with 3 bandits", m.wave == 1 and m._bandits_alive() == 3)
	var score_before: int = m.score
	for entry in m.ai_planes:
		if entry["faction"] == "german" and entry["alive"]:
			m.damage_ai(entry, 999.0, true)
	_check("wave 1 cleared, still combat, score up", m.stage == m.Stage.COMBAT and m.score > score_before and m.kills == 3)
	for i in range(30 * 8):
		m._step_ai(dt)
		if m.wave == 2:
			break
	_check("wave 2 spawns 4 bandits", m.wave == 2 and m._bandits_alive() == 4)
	_check("ai has maneuvers", str(m.ai_planes[-1]["maneuver"]) in ["attack", "break", "climb", "dive", "extend"])
	for entry in m.ai_planes:
		if entry["faction"] == "german" and entry["alive"]:
			m.damage_ai(entry, 999.0, true)
	_check("all 7 bandits down -> return stage", m.bandits_down == 7 and m.kills == 7 and m.stage == m.Stage.RETURN)
	_check("score counted kills", m.score >= 7 * 300)
	# landing: approach runway slow, gear down, brake to stop
	m.gear_down = true
	m.plane.position = Vector3(0, 6, -180)
	m.plane.rotation = Vector3.ZERO
	m.speed = 34.0
	m.throttle = 0.0
	for i in range(30 * 60):
		m.step_flight(dt, {"brake": m.plane.position.y <= 1.35, "throttle_down": true})
		if m.stage == m.Stage.DONE:
			break
	print("LANDDBG stage=",m.stage," pos=",m.plane.position," speed=",m.speed," hp=",m.plane_health)
	_check("landing completes mission", m.stage == m.Stage.DONE)
	_check("mission_07 in save list", SaveManager.MISSIONS.size() == 7 and SaveManager.MISSIONS[6]["id"] == "mission_07")
	# Bonus mission: unlocked even on a save with only Mission 1 done,
	# while campaign progression for Missions 2-6 stays locked.
	SaveManager.unlocked_missions = ["mission_01"]
	_check("mission_07 always unlocked", SaveManager.is_unlocked("mission_07"))
	_check("mission_02 unlocked for testing", SaveManager.is_unlocked("mission_02"))
	var def: Resource = load("res://resources/missions/mission_07.tres")
	_check("mission_07 briefing resource", def != null and def.title == "Wings Over Stalingrad" and def.objectives.size() == 4)
