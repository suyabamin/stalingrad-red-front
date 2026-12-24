extends Node
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(1.0).timeout
	var player = main.get_node("Player")
	var mate = main.get_node("Teammate")
	var encounter = main.find_child("EncounterManager", true, false)
	if encounter != null:
		for child in encounter.get_children():
			child.queue_free()
	var head: Node3D = player.get_node_or_null("Head")
	if head != null:
		head.rotation.y = -0.5
		head.rotation.x = -0.05
	mate.global_position = player.global_position + Vector3(2.0, 0, -2.6)
	mate.rotation.y = PI + 0.4
	var enemy: Node3D = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	main.add_child(enemy)
	await get_tree().physics_frame
	enemy.global_position = player.global_position + Vector3(0.5, 0, -11)
	enemy.rotation.y = PI
	await get_tree().create_timer(2.2).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("user://phase11_teammate_firing.png")
	print("PHASE11 SCREENSHOT SAVED shots=", mate.shots_fired)
	get_tree().quit(0)
