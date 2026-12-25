extends Node
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(0.8).timeout
	var player = main.get_node("Player")
	var mate = main.get_node("Teammate")
	var encounter = main.find_child("EncounterManager", true, false)
	if encounter != null:
		for child in encounter.get_children():
			child.queue_free()
	mate.global_position = player.global_position + Vector3(-0.7, 0, -2.4)
	mate.rotation.y = PI
	var head: Node3D = player.get_node_or_null("Head")
	if head != null:
		head.rotation.y = 0.0
		head.rotation.x = -0.08
	await get_tree().create_timer(0.6).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("user://volkov_closeup.png")
	print("VOLKOV CLOSEUP SAVED")
	get_tree().quit(0)
