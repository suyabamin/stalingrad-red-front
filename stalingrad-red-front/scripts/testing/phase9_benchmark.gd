extends Node
## Phase 9 benchmark: per-mission frame time + render counters.
## Run under xvfb (llvmpipe software GL): absolute ms are NOT UHD 620
## numbers, but before/after ratios and draw-call/node counts are real.
## Prints one BENCH line per mission, then quits.

const MISSIONS := ["mission_01", "mission_02", "mission_03", "mission_04", "mission_05", "mission_06"]
const WARMUP_FRAMES := 15
const MEASURE_FRAMES := 90

func _ready() -> void:
	Engine.max_fps = 0
	for mission_id in MISSIONS:
		await _bench_mission(mission_id)
	print("BENCH_DONE")
	get_tree().quit()

func _bench_mission(mission_id: String) -> void:
	print("BENCH_START ", mission_id)
	GameManager.selected_mission_id = mission_id
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	var hud = main.get_node_or_null("HUD")
	if hud != null and hud.has_method("_on_start_mission_pressed"):
		hud.call("_on_start_mission_pressed")
	var health = main.get_node_or_null("Player/Health")
	if health != null:
		health.maximum_health = 100000
		health.current_health = 100000
	for i in WARMUP_FRAMES:
		await get_tree().process_frame
	var counts := _count(main)
	var times: Array[float] = []
	var draw_calls := 0.0
	var primitives := 0.0
	var objects := 0.0
	var proc_ms := 0.0
	var phys_ms := 0.0
	var last := Time.get_ticks_usec()
	for i in MEASURE_FRAMES:
		await get_tree().process_frame
		var now := Time.get_ticks_usec()
		times.append(float(now - last) / 1000.0)
		last = now
		draw_calls = maxf(draw_calls, Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
		primitives = maxf(primitives, Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME))
		objects = maxf(objects, Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME))
		proc_ms = maxf(proc_ms, Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0)
		phys_ms = maxf(phys_ms, Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000.0)
	times.sort()
	var total := 0.0
	for t in times:
		total += t
	var avg := total / times.size()
	var median: float = times[times.size() / 2]
	var p95: float = times[int(times.size() * 0.95)]
	var p99: float = times[int(times.size() * 0.99)]
	print("BENCH %s avg=%.2f median=%.2f p95=%.2f p99=%.2f max=%.2f fps=%.1f drawcalls=%d prims=%d objects=%d nodes=%d meshinst=%d surfaces=%d particles=%d lights=%d bodies=%d labels3d=%d proc_ms=%.2f phys_ms=%.2f" % [
		mission_id, avg, median, p95, p99, times[-1], 1000.0 / avg,
		int(draw_calls), int(primitives), int(objects),
		counts.nodes, counts.meshinst, counts.surfaces, counts.particles,
		counts.lights, counts.bodies, counts.labels, proc_ms, phys_ms])
	main.queue_free()
	await get_tree().process_frame
	await get_tree().process_frame

func _count(root: Node) -> Dictionary:
	var c := {"nodes": 0, "meshinst": 0, "surfaces": 0, "particles": 0, "lights": 0, "bodies": 0, "labels": 0}
	var stack: Array[Node] = [root]
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		c.nodes += 1
		if n is MeshInstance3D:
			c.meshinst += 1
			var mi := n as MeshInstance3D
			if mi.mesh != null:
				c.surfaces += mi.mesh.get_surface_count()
		elif n is CPUParticles3D or n is GPUParticles3D:
			c.particles += 1
		elif n is Light3D:
			c.lights += 1
		elif n is PhysicsBody3D:
			c.bodies += 1
		elif n is Label3D:
			c.labels += 1
		for child in n.get_children():
			stack.append(child)
	return c
