extends Node
func _ready() -> void:
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().create_timer(0.6).timeout
	m.debug_board_and_start()
	m.throttle = 0.85
	m.speed = 62.0
	m.plane.position = Vector3(0, 90, -300)
	m.stage = m.Stage.COMBAT
	m._spawn_combat()
	m.score = 640
	m.kills = 2
	m.bandits_down = 2
	# stage the furball around the player
	var offsets := [Vector3(-30, 8, -78), Vector3(26, 13, -98), Vector3(4, 3, -62)]
	var gi := 0
	for entry in m.ai_planes:
		var n := entry["node"] as Node3D
		if entry["faction"] == "german":
			n.position = m.plane.position + offsets[gi]
			n.rotation.y = 0.25 - gi * 0.2
			if gi == 0:
				entry["health"] = 25.0 # smoking
			gi += 1
		else:
			n.position = m.plane.position + Vector3(-34 if entry["name"] == "Orlov" else 34, 3, -30)
	# tracer streams both ways
	for i in range(8):
		m._fire_projectile(m.plane.position + Vector3(randf_range(-2, 2), randf_range(-1, 1), -16 - i * 13), Vector3(0, 2, -420), "soviet", "player")
	for i in range(6):
		m._fire_projectile(m.plane.position + Vector3(24 - i * 2, 14 - i, -130 + i * 14), Vector3(-30, -6, 400), "german", "Bf 109")
	m.external_cam = true
	m._radio("Orlov: Bandits ahead, high! Tally-ho, Volkov!")
	await get_tree().create_timer(0.35).timeout
	await RenderingServer.frame_post_draw
	DirAccess.make_dir_recursive_absolute(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-dogfight")
	get_viewport().get_texture().get_image().save_png(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-dogfight/dogfight_wave1.png")
	print("SAVED dogfight_wave1.png")
	get_tree().quit(0)
