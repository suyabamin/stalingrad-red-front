extends Node3D
## Screenshots: character lineup (Wehrmacht / LowpolySoldier /
## panzergrenadier assault / red-star sentinel / Volkov), then
## Mission 1 player view (sentinel guard post ahead-left, Volkov
## front-right, Mosin grip hands visible).

func _ready() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0.52, 0.58, 0.64)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.92, 0.92, 0.92)
	e.ambient_light_energy = 0.85
	env.environment = e
	add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.1
	add_child(sun)
	var ground := MeshInstance3D.new()
	var gm := PlaneMesh.new()
	gm.size = Vector2(40, 40)
	ground.mesh = gm
	var gmat := StandardMaterial3D.new()
	gmat.albedo_color = Color(0.38, 0.36, 0.33)
	ground.material_override = gmat
	add_child(ground)
	var player := Node3D.new()
	player.name = "Player"
	player.position = Vector3(0, 0, 30)
	add_child(player)

	var enemy_scene: PackedScene = load("res://scenes/enemies/infantry_enemy.tscn")
	var lineup := [["officer", "wehrmacht", "Wehrmacht officer"],
		["rifleman", "lowpoly", "LowpolySoldier"],
		["assault", "panzergrenadier", "Panzergrenadier assault"]]
	for i in lineup.size():
		var enemy: Node3D = enemy_scene.instantiate()
		enemy.set("role", lineup[i][0])
		enemy.set("visual_variant", lineup[i][1])
		add_child(enemy)
		enemy.position = Vector3(-3.4 + float(i) * 1.7, 0, 0)
		enemy.set_physics_process(false)
		enemy.rotation.y = PI  # face the camera (+Z)
		_label(lineup[i][2], enemy.position + Vector3(0, 2.15, 0))
	var mate_scene: PackedScene = load("res://scenes/teammate/teammate_soldier.tscn")
	var sentinel: Node3D = mate_scene.instantiate()
	sentinel.set("display_name", "Zorynka - Red Star Sentinel")
	sentinel.set("visual_variant", "sentinel")
	sentinel.set("guard_mode", true)
	add_child(sentinel)
	await get_tree().process_frame  # let the deferred guard post run
	# Guard post is player + (-4.2, 0.1, -16); place player so the
	# post lands in the lineup, then move the dummy away.
	player.position = Vector3(5.9, 0, 16)
	sentinel.call("_post_guard")
	sentinel.rotation.y = PI
	var volkov: Node3D = mate_scene.instantiate()
	add_child(volkov)
	volkov.position = Vector3(3.4, 0, 0)
	volkov.set_physics_process(false)
	sentinel.set_physics_process(false)
	volkov.rotation.y = PI
	player.position = Vector3(0, 0, 30)

	var cam := Camera3D.new()
	cam.position = Vector3(0, 1.5, 5.8)
	add_child(cam)
	cam.current = true
	cam.look_at(Vector3(0, 0.95, 0))
	await get_tree().create_timer(0.8).timeout
	await RenderingServer.frame_post_draw
	_save("characters_lineup.png")

	# Mission 1 player view.
	for child in get_children():
		child.queue_free()
	await get_tree().process_frame
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	main.get_node("HUD").call("_on_start_mission_pressed")
	await get_tree().create_timer(1.2).timeout
	var p = main.get_node("Player")
	p.get_node("Health").maximum_health = 100000
	p.get_node("Health").current_health = 100000
	var head: Node3D = p.get_node("Head")
	p.rotation.y = 0.34
	head.rotation.x = -0.04
	await get_tree().create_timer(0.6).timeout
	await RenderingServer.frame_post_draw
	_save("characters_mission1_player_view.png")
	# Close view of the sentinel guard post.
	var s = main.get_node("Sentinel")
	p.global_position = s.global_position + Vector3(1.6, 0.1, 4.2)
	p.rotation.y = -0.35
	head.rotation.x = -0.06
	await get_tree().create_timer(0.6).timeout
	await RenderingServer.frame_post_draw
	_save("characters_sentinel_guard_post.png")
	print("CHARACTER SCREENSHOTS SAVED")
	get_tree().quit(0)

func _label(text: String, at: Vector3) -> void:
	var label := Label3D.new()
	label.text = text
	label.position = at
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.pixel_size = 0.0035
	label.font_size = 48
	label.modulate = Color(1, 1, 1)
	label.outline_size = 8
	add_child(label)

func _save(file_name: String) -> void:
	get_viewport().get_texture().get_image().save_png("user://" + file_name)
	print("saved ", file_name)
