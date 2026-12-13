extends "res://scripts/testing/phase3_first_person_mosin_grip.gd"

const OUT_DIR := "res://docs/asset_readiness_previews/phase3/recovery_step5a"
const WELD_SCALE := 100000.0

var gallery_root: Node3D
var original_arrays: Array
var components: Array[Dictionary] = []
var original_material: Material
var derived_fixed: MeshInstance3D
var derived_bolt: MeshInstance3D

func _ready() -> void:
	call_deferred("_run")

func _run() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUT_DIR))
	_setup_environment()
	_setup_viewmodel()
	_cache_bones()
	_apply_pose(PoseMode.READY_HOLD)
	gallery_root = Node3D.new()
	gallery_root.name = "TemporaryComponentGallery"
	stage.add_child(gallery_root)
	var mesh_instance := mosin_mesh_inst
	if mesh_instance == null or mesh_instance.mesh == null:
		push_error("Mosin mesh node could not be loaded")
		get_tree().quit(1)
		return
	original_arrays = mesh_instance.mesh.surface_get_arrays(0)
	original_material = mosin_mat
	print("SOURCE_ROOT_TRANSFORM=", mosin_root.transform, " MESH_LOCAL_TRANSFORM=", mesh_instance.transform, " MESH_AABB=", mesh_instance.mesh.get_aabb())
	_analyze_components()
	_write_inventory()
	viewmodel_mount.visible = false
	await _build_gallery(8, 10, 2.65, 0.30, 0.19)
	await _capture("component_isolation_gallery_all.png")
	await _build_gallery(4, 3, 2.55, 1.10, 0.62, 12)
	await _capture("component_isolation_gallery_largest12.png")
	gallery_root.visible = false
	viewmodel_mount.visible = true
	camera.projection = Camera3D.PROJECTION_PERSPECTIVE
	_apply_pose(PoseMode.READY_HOLD)
	camera.transform = Transform3D.IDENTITY
	camera.fov = 68.0
	viewmodel_mount.transform = Transform3D.IDENTITY
	_set_mosin_textures("2k")
	_build_split_candidate(mesh_instance, components[6])
	await _save_derived_scene()
	mosin_mesh_inst.visible = false
	var bolt_center: Vector3 = derived_bolt.global_transform * components[6].centroid
	camera.fov = 30.0
	camera.look_at_from_position(bolt_center + Vector3(0.18, 0.12, 0.22), bolt_center, Vector3.UP)
	derived_fixed.visible = true
	derived_bolt.visible = true
	await _capture("derived_reassembled_step4_grip.png")
	derived_bolt.visible = false
	await _capture("derived_receiver_without_candidate_bolt.png")
	derived_fixed.visible = false
	derived_bolt.visible = true
	await _capture("candidate_bolt_in_step4_frame.png")
	print("GEOMETRY_DIAGNOSTIC_COMPLETE components=", components.size())
	get_tree().quit()

func _find_root(parent: PackedInt32Array, value: int) -> int:
	var root := value
	while parent[root] != root:
		parent[root] = parent[parent[root]]
		root = parent[root]
	return root

func _union(parent: PackedInt32Array, a: int, b: int) -> void:
	var ra := _find_root(parent, a)
	var rb := _find_root(parent, b)
	if ra != rb:
		parent[rb] = ra

func _analyze_components() -> void:
	var vertices: PackedVector3Array = original_arrays[Mesh.ARRAY_VERTEX]
	var indices: PackedInt32Array = original_arrays[Mesh.ARRAY_INDEX]
	var parent := PackedInt32Array()
	parent.resize(vertices.size())
	var position_owner: Dictionary = {}
	for i in range(vertices.size()):
		parent[i] = i
		var p: Vector3 = vertices[i]
		var key := Vector3i(roundi(p.x * WELD_SCALE), roundi(p.y * WELD_SCALE), roundi(p.z * WELD_SCALE))
		if position_owner.has(key):
			_union(parent, i, int(position_owner[key]))
		else:
			position_owner[key] = i
	for i in range(0, indices.size(), 3):
		_union(parent, indices[i], indices[i + 1])
		_union(parent, indices[i + 1], indices[i + 2])
	var by_root: Dictionary = {}
	for tri in range(0, indices.size(), 3):
		var a: int = indices[tri]
		var root := _find_root(parent, a)
		if not by_root.has(root):
			by_root[root] = {"indices": PackedInt32Array(), "vertex_set": {}, "min": Vector3(INF, INF, INF), "max": Vector3(-INF, -INF, -INF), "sum": Vector3.ZERO}
		var component: Dictionary = by_root[root]
		for corner in range(3):
			var vi: int = indices[tri + corner]
			component.indices.append(vi)
			if not component.vertex_set.has(vi):
				component.vertex_set[vi] = true
				var p: Vector3 = vertices[vi]
				component.min = component.min.min(p)
				component.max = component.max.max(p)
				component.sum += p
		component.triangles = component.get("triangles", 0) + 1
	for root in by_root:
		var c: Dictionary = by_root[root]
		c["root"] = root
		c["vertices"] = c.vertex_set.size()
		c["centroid"] = c.sum / float(c.vertices)
		c["dimensions"] = c.max - c.min
		components.append(c)
	components.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.triangles > b.triangles)
	for i in range(components.size()):
		components[i]["id"] = i + 1
	print("WELDED_COMPONENT_COUNT=", components.size(), " WELD_TOLERANCE_SOURCE_UNITS=0.00001 TRIANGLES=", indices.size() / 3, " VERTICES=", vertices.size())

func _write_inventory() -> void:
	var lines := PackedStringArray(["id,triangles,index_vertices,min_x,min_y,min_z,max_x,max_y,max_z,centroid_x,centroid_y,centroid_z,dim_x,dim_y,dim_z"])
	for c in components:
		var mn: Vector3 = c.min
		var mx: Vector3 = c.max
		var ce: Vector3 = c.centroid
		var dm: Vector3 = c.dimensions
		lines.append("%d,%d,%d,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f" % [c.id, c.triangles, c.vertices, mn.x, mn.y, mn.z, mx.x, mx.y, mx.z, ce.x, ce.y, ce.z, dm.x, dm.y, dm.z])
	var f := FileAccess.open(OUT_DIR.path_join("component_inventory.csv"), FileAccess.WRITE)
	f.store_string("\n".join(lines))
	f.close()


func _make_index_mesh(indices: PackedInt32Array) -> ArrayMesh:
	var arrays: Array = original_arrays.duplicate()
	arrays[Mesh.ARRAY_INDEX] = indices
	var result := ArrayMesh.new()
	result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	result.surface_set_material(0, original_material)
	return result

func _build_split_candidate(source_mesh: MeshInstance3D, bolt_component: Dictionary) -> void:
	var all_indices: PackedInt32Array = original_arrays[Mesh.ARRAY_INDEX]
	var bolt_index_set: Dictionary = {}
	for index in bolt_component.indices:
		bolt_index_set[index] = true
	var fixed_indices := PackedInt32Array()
	for index in all_indices:
		if not bolt_index_set.has(index):
			fixed_indices.append(index)
	var bolt_mesh := _make_index_mesh(bolt_component.indices)
	var fixed_mesh := _make_index_mesh(fixed_indices)
	var parent_node := source_mesh.get_parent()
	print("SOURCE_MESH_PARENT=", parent_node.name, " PARENT_TRANSFORM=", parent_node.transform)
	derived_fixed = MeshInstance3D.new()
	derived_fixed.name = "ReceiverAndFixedMosinGeometry"
	derived_fixed.mesh = fixed_mesh
	derived_fixed.material_override = original_material
	derived_fixed.transform = source_mesh.transform
	parent_node.add_child(derived_fixed)
	derived_bolt = MeshInstance3D.new()
	derived_bolt.name = "BoltAssembly_ExtractedComponent07"
	derived_bolt.mesh = bolt_mesh
	derived_bolt.material_override = original_material
	derived_bolt.transform = source_mesh.transform
	parent_node.add_child(derived_bolt)
	derived_fixed.set_meta("source_component_id", bolt_component.id)
	derived_fixed.set_meta("triangles", fixed_indices.size() / 3)
	derived_bolt.set_meta("source_component_id", bolt_component.id)
	derived_bolt.set_meta("triangles", bolt_component.triangles)

func _save_derived_scene() -> void:
	var output_dir := "res://assets/library/derived/mosin_nagant"
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(output_dir))
	var root := Node3D.new()
	root.name = "MosinNagantBoltGeometrySplit"
	var parent_node := derived_fixed.get_parent()
	var container: Node3D = root
	if parent_node != mosin_root:
		var inner := Node3D.new()
		inner.name = parent_node.name
		inner.transform = parent_node.transform
		root.add_child(inner)
		inner.owner = root
		container = inner
	var fixed_copy := MeshInstance3D.new()
	fixed_copy.name = derived_fixed.name
	fixed_copy.mesh = derived_fixed.mesh
	fixed_copy.material_override = original_material
	fixed_copy.transform = derived_fixed.transform
	container.add_child(fixed_copy)
	fixed_copy.owner = root
	var bolt_copy := MeshInstance3D.new()
	bolt_copy.name = derived_bolt.name
	bolt_copy.mesh = derived_bolt.mesh
	bolt_copy.material_override = original_material
	bolt_copy.transform = derived_bolt.transform
	container.add_child(bolt_copy)
	bolt_copy.owner = root
	var packed := PackedScene.new()
	var pack_error := packed.pack(root)
	if pack_error != OK:
		push_error("Derived scene pack failed: %s" % error_string(pack_error))
		return
	var save_error := ResourceSaver.save(packed, output_dir.path_join("mosin_bolt_geometry_split.tscn"))
	print("DERIVED_SCENE_SAVE_ERROR=", save_error, " FIXED_TRIANGLES=", fixed_indices_count(), " BOLT_TRIANGLES=", components[6].triangles)
	root.free()

func fixed_indices_count() -> int:
	var indices: PackedInt32Array = derived_fixed.mesh.surface_get_arrays(0)[Mesh.ARRAY_INDEX]
	return indices.size() / 3

func _build_gallery(columns: int, rows: int, ortho_size: float, tile_width: float, tile_height: float, limit: int = -1) -> void:
	for child in gallery_root.get_children():
		child.queue_free()
	await get_tree().process_frame
	var count := components.size() if limit < 0 else mini(limit, components.size())
	var rotation := Basis.from_euler(Vector3(0.0, PI * 0.5, 0.0))
	for i in range(count):
		var c: Dictionary = components[i]
		var arrays: Array = original_arrays.duplicate()
		arrays[Mesh.ARRAY_INDEX] = c.indices
		var component_mesh := ArrayMesh.new()
		component_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		component_mesh.custom_aabb = AABB(c.min, c.dimensions)
		var mi := MeshInstance3D.new()
		mi.mesh = component_mesh
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color.from_hsv(float(i) / maxf(float(count), 1.0), 0.76, 0.95)
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mi.material_override = mat
		var dims: Vector3 = c.dimensions
		var screen_width := maxf(dims.z, 0.001)
		var screen_height := maxf(dims.y, 0.001)
		var scale_factor := minf(tile_width * 0.76 / screen_width, tile_height * 0.62 / screen_height)
		var row := i / columns
		var col := i % columns
		var center := Vector3((float(col) - float(columns - 1) * 0.5) * tile_width, (float(rows - 1) * 0.5 - float(row)) * tile_height, 0.0)
		var b := rotation.scaled(Vector3.ONE * scale_factor)
		mi.transform = Transform3D(b, center - b * c.centroid)
		gallery_root.add_child(mi)
		var label := Label3D.new()
		label.text = "#%02d  %dT" % [c.id, c.triangles]
		label.font_size = 32
		label.pixel_size = 0.001
		label.position = center + Vector3(0.0, -tile_height * 0.42, 0.08)
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.modulate = Color(0.96, 0.96, 0.93)
		gallery_root.add_child(label)
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = ortho_size
	camera.position = Vector3(0.0, 0.0, 5.0)
	camera.look_at(Vector3.ZERO, Vector3.UP)

func _capture(filename: String) -> void:
	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var image := get_viewport().get_texture().get_image()
	if image == null:
		push_error("Could not capture diagnostic image: " + filename)
		return
	var path := ProjectSettings.globalize_path(OUT_DIR.path_join(filename))
	var err := image.save_png(path)
	print("CAPTURED=", path, " size=", image.get_size(), " err=", err)
