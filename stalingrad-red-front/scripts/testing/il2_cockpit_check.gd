extends Node
## Il-2 cockpit check: named live gauges, stick/pedals/throttle, fuel/temp.
var _p := 0
var _f := 0
func _check(label: String, ok: bool) -> void:
	if ok:
		_p += 1
		print("PASS ", label)
	else:
		_f += 1
		print("FAIL ", label)
func _ready() -> void:
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().process_frame
	await get_tree().process_frame
	var cp = m.cockpit
	_check("cockpit built", cp != null)
	for g in ["airspeed", "altimeter", "rpm", "temp", "fuel", "variometer", "ammo", "horizon"]:
		_check("gauge " + g, cp.needles.has(g))
	_check("stick/pedals/throttle exist", cp.stick_node != null and cp.pedal_l != null and cp.throttle_lever != null)
	m.debug_board_and_start()
	m.throttle = 0.8
	m.speed = 60.0
	var fuel0: float = m.fuel
	for i in range(60):
		m.step_flight(0.1, {"pitch_up": true, "roll_right": true, "yaw_left": true})
	m._update_cameras_hud(0.016)
	_check("fuel burns", m.fuel < fuel0)
	_check("engine temp rises", m.engine_temp > 20.0)
	_check("airspeed needle moved", absf((cp.needles["airspeed"] as Node3D).rotation.z - 2.25) > 0.5)
	_check("stick responds to input", absf(cp.stick_node.rotation.x) > 0.1 and absf(cp.stick_node.rotation.z) > 0.1)
	_check("pedal responds to yaw", absf(cp.pedal_l.position.z + 0.5) > 0.03)
	_check("throttle lever forward", cp.throttle_lever.position.z < 0.0)
	_check("cockpit camera current", m.cockpit_cam.current)
	_check("cockpit detail pieces >300", cp.detail_count > 300)
	_check("rivets multimesh present", cp.get_node_or_null("CockpitRivets") != null)
	print("IL2 COCKPIT CHECK: %d passed, %d failed" % [_p, _f])
	get_tree().quit(0 if _f == 0 else 1)
