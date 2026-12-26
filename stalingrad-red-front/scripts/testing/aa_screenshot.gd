extends Node
func _ready() -> void:
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().create_timer(0.6).timeout
	m.debug_board_and_start()
	m.stage = m.Stage.COMBAT
	m._spawn_combat()
	m.external_cam = true
	m.throttle = 0.85
	m.speed = 72.0
	m.plane.position = Vector3(-108, 62, -398)
	m.plane.rotation = Vector3(0, 0.35, -0.18)
	for entry in m.ai_planes:
		var n := entry["node"] as Node3D
		if entry["faction"] == "german":
			n.position = m.plane.position + Vector3(randf_range(-70, 70), randf_range(0, 25), -150)
			entry["vel"] = Vector3(10, 0, 65)
		else:
			n.position = m.plane.position + Vector3(-38, 6, -30)
			entry["vel"] = Vector3(0, 0, -72)
	# let German AA batteries open fire: tracers + flak bursts in frame
	for i in range(30 * 4):
		m._step_aa(1.0 / 30.0)
		m._step_projectiles(1.0 / 30.0)
	await get_tree().create_timer(0.25).timeout
	for i in range(30):
		m._step_aa(1.0 / 30.0)
		m._step_projectiles(1.0 / 30.0)
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	DirAccess.make_dir_recursive_absolute(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-aa")
	img.save_png(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-aa/aa_flak_dogfight.png")
	print("SAVED aa_flak_dogfight.png shots=", m.aa_shots, " bursts=", m.flak_bursts)
	get_tree().quit(0)
