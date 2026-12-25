extends RefCounted
## Loaded via preload (no class_name, so the committed global script
## class cache stays valid on a fresh clone).
## Phase 9 performance: merge the procedural static geometry (hundreds of
## individual BoxMesh/CylinderMesh MeshInstance3D nodes, one draw call each)
## into one ArrayMesh per material. Collision bodies are untouched; the
## original mesh instances are hidden, not freed, so node lookups and the
## Phase 4/7 checks that count boxes keep working.
##
## Only primitive meshes with a material_override are batched. Downloaded
## GLTF models (ArrayMesh), flags, pickups, enemies and anything under a
## node with a script are left alone.

static func batch(root: Node3D) -> int:
	if root == null or not root.is_inside_tree():
		return 0
	var by_material: Dictionary = {}
	var originals: Array[MeshInstance3D] = []
	_collect(root, root, by_material, originals)
	if originals.size() < 8:
		return 0
	var root_inverse := root.global_transform.affine_inverse()
	var batches := 0
	# Phase 13: chunk merged geometry into 40 m cells per material so
	# frustum + visibility-range culling can skip whole street
	# sections. Before, one mesh per material spanned the whole route
	# with extra_cull_margin=16384 (always drawn: ~580k prims/frame
	# at spawn in the headless benchmark).
	const CELL := 40.0
	for material in by_material.keys():
		var entries: Array = by_material[material]
		if entries.size() < 2:
			continue
		var cells: Dictionary = {}
		for entry in entries:
			var mi: MeshInstance3D = entry
			var gp := mi.global_position
			var key := Vector2i(floori(gp.x / CELL), floori(gp.z / CELL))
			if not cells.has(key):
				cells[key] = []
			cells[key].append(mi)
		for key in cells.keys():
			var cell_entries: Array = cells[key]
			var tool := SurfaceTool.new()
			tool.begin(Mesh.PRIMITIVE_TRIANGLES)
			tool.set_material(material)
			for entry in cell_entries:
				var mi: MeshInstance3D = entry
				tool.append_from(mi.mesh, 0, root_inverse * mi.global_transform)
				mi.visible = false
			var merged := MeshInstance3D.new()
			merged.name = "StaticBatch_%d" % batches
			merged.mesh = tool.commit()
			merged.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			merged.visibility_range_end = 72.0
			merged.visibility_range_end_margin = 10.0
			root.add_child(merged)
			batches += 1
	return batches

static func _collect(node: Node, root: Node3D, by_material: Dictionary, originals: Array[MeshInstance3D]) -> void:
	for child in node.get_children():
		# Never batch inside scripted subtrees (encounters, pickups,
		# flags, triggers): their meshes may move or toggle.
		if child.get_script() != null:
			continue
		if child is MeshInstance3D:
			var mi := child as MeshInstance3D
			if mi.visible and mi.material_override != null and _is_primitive(mi.mesh):
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				var key: Material = mi.material_override
				if not by_material.has(key):
					by_material[key] = []
				by_material[key].append(mi)
				originals.append(mi)
		_collect(child, root, by_material, originals)

static func _is_primitive(mesh: Mesh) -> bool:
	return mesh is BoxMesh or mesh is CylinderMesh or mesh is PrismMesh \
		or mesh is SphereMesh or mesh is CapsuleMesh or mesh is PlaneMesh \
		or mesh is QuadMesh or mesh is TorusMesh

## Overnight polish: merge a small procedural subtree (enemy/teammate
## holding arms + finger segments, viewmodel grip hands: ~36 meshes
## each) into one ArrayMesh per material. Originals are hidden, not
## freed, so name-based checks keep working; draw calls drop from
## ~36 to ~3 per character/weapon.
static func merge_subtree(root: Node3D, visibility_end := 0.0) -> int:
	if root == null:
		return 0
	var by_material: Dictionary = {}
	var stack: Array[Node] = [root]
	while not stack.is_empty():
		var node: Node = stack.pop_back()
		for child in node.get_children():
			stack.append(child)
		if node is MeshInstance3D and node != root:
			var mi := node as MeshInstance3D
			if mi.visible and mi.material_override != null and _is_primitive(mi.mesh):
				if not by_material.has(mi.material_override):
					by_material[mi.material_override] = []
				by_material[mi.material_override].append(mi)
	var merged_count := 0
	for material in by_material.keys():
		var entries: Array = by_material[material]
		if entries.size() < 2:
			continue
		var tool := SurfaceTool.new()
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		tool.set_material(material)
		for entry in entries:
			var mi: MeshInstance3D = entry
			tool.append_from(mi.mesh, 0, _relative_transform(root, mi))
			mi.visible = false
		var merged := MeshInstance3D.new()
		merged.name = "MergedDetail_%d" % merged_count
		merged.mesh = tool.commit()
		merged.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if visibility_end > 0.0:
			merged.visibility_range_end = visibility_end
			merged.visibility_range_end_margin = 3.0
		root.add_child(merged)
		merged_count += 1
	return merged_count

static func _relative_transform(root: Node3D, node: Node3D) -> Transform3D:
	var result := Transform3D.IDENTITY
	var current: Node = node
	while current != null and current != root:
		if current is Node3D:
			result = (current as Node3D).transform * result
		current = current.get_parent()
	return result
