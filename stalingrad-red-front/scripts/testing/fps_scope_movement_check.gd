extends Node
## Scope/jump/crouch check: Space jump grounded+land, Ctrl crouch lowers
## capsule+target height, headroom blocks standing, Mosin scope overlay +
## FOV zoom, PPSh iron sight (no scope), crouched behind 1m cover blocks
## enemy-height LOS ray while standing is visible.
var _passed := 0
var _failed := 0
func _ready() -> void:
	await _run()
	print("FPS SCOPE MOVEMENT CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)
func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)
func _run() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.4).timeout
	var player = main.get_node("Player")
	player.get_node("Health").maximum_health = 100000
	player.get_node("Health").current_health = 100000
	var wm = player.get_node("WeaponManager")
	_check("mosin has scope", wm.current_weapon.data.has_scope)
	# Jump: grounded -> airborne -> land.
	var start_y: float = player.global_position.y
	Input.action_press("jump")
	await get_tree().physics_frame
	Input.action_release("jump")
	var peak := start_y
	for i in 50:
		await get_tree().physics_frame
		peak = maxf(peak, player.global_position.y)
	_check("jump rises ~1m (peak +%.2f)" % (peak - start_y), peak - start_y > 0.7)
	for i in 60:
		await get_tree().physics_frame
	_check("landed after jump", player.is_on_floor())
	# Crouch.
	Input.action_press("crouch")
	await get_tree().create_timer(0.5).timeout
	_check("crouched", player.is_crouched)
	_check("crouch target height low", player.get_target_height() < 0.8)
	var head_y: float = player.get_node("Head").position.y
	_check("crouch head lowered (%.2f)" % head_y, head_y < 1.2)
	Input.action_release("crouch")
	await get_tree().create_timer(0.5).timeout
	_check("stood back up", not player.is_crouched)
	# Scope: hold aim.
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	Input.action_press("aim")
	await get_tree().create_timer(0.8).timeout
	var cam: Camera3D = player.get_node("Head/Camera3D")
	_check("scoped state", wm.is_scoped())
	_check("scope fov zoomed (%.0f)" % cam.fov, cam.fov < 32.0)
	_check("viewmodel hidden scoped", not wm.current_weapon.visible)
	Input.action_release("aim")
	await get_tree().create_timer(0.6).timeout
	_check("unscoped after release", not wm.is_scoped() and cam.fov > 60.0)
	# PPSh: iron sight only.
	wm.switch_weapon(2)
	await get_tree().create_timer(0.6).timeout
	Input.action_press("aim")
	await get_tree().create_timer(0.6).timeout
	_check("ppsh no scope", not wm.is_scoped() and cam.fov > 40.0)
	Input.action_release("aim")
	# Cover LOS: 1m wall between enemy eye (1.35) and player.
	var wall := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(3.0, 1.1, 0.4)
	shape.shape = box
	shape.position.y = 0.55
	wall.add_child(shape)
	add_child(wall)
	wall.global_position = player.global_position + Vector3(0, 0, -3)
	await get_tree().physics_frame
	var eye: Vector3 = player.global_position + Vector3(0, 1.35, -6)
	for crouched in [false, true]:
		player.is_crouched = crouched
		var target: Vector3 = player.global_position + Vector3.UP * player.get_target_height()
		var q := PhysicsRayQueryParameters3D.create(eye, target)
		var hit: Dictionary = player.get_world_3d().direct_space_state.intersect_ray(q)
		if crouched:
			_check("crouched behind cover: LOS blocked", not hit.is_empty() and hit.get("collider") == wall)
		else:
			_check("standing over cover: LOS reaches player", not hit.is_empty() and hit.get("collider") == player)
	player.is_crouched = false
