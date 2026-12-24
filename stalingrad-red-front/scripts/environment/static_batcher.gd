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
	for material in by_material.keys():
		var entries: Array = by_material[material]
		if entries.size() < 2:
			continue
		var tool := SurfaceTool.new()
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		tool.set_material(material)
		for entry in entries:
			var mi: MeshInstance3D = entry
			tool.append_from(mi.mesh, 0, root_inverse * mi.global_transform)
			mi.visible = false
		var merged := MeshInstance3D.new()
		merged.name = "StaticBatch_%d" % batches
		merged.mesh = tool.commit()
		merged.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		# One merged mesh spans the whole route; keep it always drawn
		# instead of paying per-instance culling for hundreds of boxes.
		merged.extra_cull_margin = 16384.0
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
