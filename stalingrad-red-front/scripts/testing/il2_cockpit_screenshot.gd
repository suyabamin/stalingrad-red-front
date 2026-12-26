extends Node
func _ready() -> void:
	var m: Node = load("res://scenes/missions/mission_07_wings.tscn").instantiate()
	add_child(m)
	await get_tree().process_frame
	await get_tree().process_frame
	m.debug_board_and_start()
	m.throttle = 0.75
	m.speed = 55.0
	m.plane.position = Vector3(0, 60, -200)
	for i in range(30):
		m.step_flight(0.05, {"pitch_up": true})
	m._update_cameras_hud(0.016)
	await get_tree().create_timer(0.4).timeout
	await RenderingServer.frame_post_draw
	DirAccess.make_dir_recursive_absolute(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-il2-cockpit")
	get_viewport().get_texture().get_image().save_png(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-il2-cockpit/il2_cockpit.png")
	print("SAVED il2_cockpit.png")
	get_tree().quit()
