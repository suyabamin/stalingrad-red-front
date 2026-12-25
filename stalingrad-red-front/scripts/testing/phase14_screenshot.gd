extends Node
func _save(name: String) -> void:
	var img := get_viewport().get_texture().get_image()
	DirAccess.make_dir_recursive_absolute(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-phase14")
	img.save_png(OS.get_environment("HOME") + "/workspace/your_files/stalingrad-phase14/" + name)
	print("saved ", name)
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(1.0).timeout
	var player = main.get_node("Player")
	player.get_node("Health").maximum_health = 100000
	player.get_node("Health").current_health = 100000
	var director = main.get_node("OverhaulDirector")
	director.explode(Vector3(2, 0.4, 2), 6.5, 10)
	player.rotation.y = 0.25
	await get_tree().create_timer(0.25).timeout
	await RenderingServer.frame_post_draw
	_save("phase14_frontline_squad.png")
	director._artillery_event()
	await get_tree().create_timer(1.75).timeout
	await RenderingServer.frame_post_draw
	_save("phase14_artillery.png")
	get_tree().quit(0)
