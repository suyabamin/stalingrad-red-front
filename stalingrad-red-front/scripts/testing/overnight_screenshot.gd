extends Node
## Overnight polish before/after captures: missions at spawn looking
## down-route. SHOT_PREFIX env var names the files.
func _ready() -> void:
	var prefix := OS.get_environment("SHOT_PREFIX")
	if prefix.is_empty():
		prefix = "overnight"
	for mission_id in ["mission_01", "mission_02", "mission_04", "mission_06"]:
		GameManager.selected_mission_id = mission_id
		var main: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(main)
		await get_tree().process_frame
		await get_tree().process_frame
		var hud = main.get_node_or_null("HUD")
		if hud != null and hud.has_method("_on_start_mission_pressed"):
			hud.call("_on_start_mission_pressed")
		var player = main.get_node_or_null("Player")
		if player != null:
			player.global_position = Vector3(0, 0.1, 18)
			player.rotation.y = 0.0
		var health = main.get_node_or_null("Player/Health")
		if health != null:
			health.maximum_health = 100000
			health.current_health = 100000
		if hud != null:
			hud.visible = false
		for i in 45:
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var img := get_viewport().get_texture().get_image()
		img.save_png("user://%s_%s.png" % [prefix, mission_id])
		print("SHOT ", mission_id)
		main.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	print("SHOTS_DONE")
	get_tree().quit()
