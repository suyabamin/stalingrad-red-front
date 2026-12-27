extends Node
## Mission 7 dogfight benchmark: frame time + draw calls + primitives
## in the external chase view over the city. Sandbox software
## rendering numbers are NOT UHD 620 numbers; draw calls/primitives
## are real and comparable before/after a change.
func _ready() -> void:
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().create_timer(0.5).timeout
	m.debug_board_and_start()
	m.throttle = 0.85
	m.speed = 68.0
	m.plane.position = Vector3(-60, 120, -430)
	m.stage = m.Stage.COMBAT
	m._spawn_combat()
	m.external_cam = true
	for i in range(30):
		await get_tree().process_frame
	var frames := 240
	var t0 := Time.get_ticks_msec()
	var draws := 0.0
	var prims := 0.0
	for i in range(frames):
		await get_tree().process_frame
		draws += Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)
		prims += Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)
	var ms := float(Time.get_ticks_msec() - t0) / frames
	print("M7 BENCH frame_ms=%.2f fps=%.1f draw_calls=%.0f primitives=%.0f nodes=%d" % [
		ms, 1000.0 / maxf(ms, 0.01), draws / frames, prims / frames, m.get_child_count()])
	get_tree().quit(0)
