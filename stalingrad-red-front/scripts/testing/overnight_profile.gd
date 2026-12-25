extends Node
func _ready() -> void:
	Engine.max_fps = 0
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	var hud = main.get_node_or_null("HUD")
	if hud != null and hud.has_method("_on_start_mission_pressed"):
		hud.call("_on_start_mission_pressed")
	for i in 20:
		await get_tree().process_frame
	var rows: Array = []
	var stack: Array[Node] = [main]
	var total_prims := 0
	var visible_meshes := 0
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		for c in n.get_children():
			stack.append(c)
		if n is MeshInstance3D:
			var mi := n as MeshInstance3D
			if mi.mesh == null or not mi.is_visible_in_tree():
				continue
			visible_meshes += 1
			var prims := 0
			for s in mi.mesh.get_surface_count():
				var arr := mi.mesh.surface_get_arrays(s)
				if arr.size() > Mesh.ARRAY_INDEX and arr[Mesh.ARRAY_INDEX] != null:
					prims += (arr[Mesh.ARRAY_INDEX] as PackedInt32Array).size() / 3
				elif arr.size() > Mesh.ARRAY_VERTEX and arr[Mesh.ARRAY_VERTEX] != null:
					prims += (arr[Mesh.ARRAY_VERTEX] as PackedVector3Array).size() / 3
			total_prims += prims
			rows.append([prims, str(main.get_path_to(mi)), mi.mesh.get_surface_count()])
	rows.sort_custom(func(a, b): return a[0] > b[0])
	var casters := {}
	var stack2: Array[Node] = [main]
	while not stack2.is_empty():
		var n2: Node = stack2.pop_back()
		for c2 in n2.get_children():
			stack2.append(c2)
		if n2 is GeometryInstance3D and (n2 as GeometryInstance3D).cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_OFF and n2.is_visible_in_tree():
			var key := n2.get_class()
			casters[key] = int(casters.get(key, 0)) + 1
	print("CASTERS ", casters)
	print("PROFILE visible_meshes=%d total_prims_all=%d drawcalls=%d prims_frame=%d" % [visible_meshes, total_prims, int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)), int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME))])
	for i in mini(35, rows.size()):
		print("TOP %d prims surf=%d %s" % [rows[i][0], rows[i][2], rows[i][1]])
	get_tree().quit()
