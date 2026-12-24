extends RefCounted
## Loaded via preload (no class_name, so the committed global script
## class cache stays valid on a fresh clone).
## Phase 7: historical battlefield dressing at owner request.
## Procedural German party flag (1935-45 pattern: red field, white
## disc, black hooked cross) hung on a pole/building in German-held
## positions. It is enemy-position dressing in a WWII campaign, shown
## in historical context only, with a slight cloth wave baked into the
## segment offsets. Original geometry; no downloaded asset.

static func build_party_flag(width: float = 2.4, height: float = 1.5) -> Node3D:
	var root := Node3D.new()
	root.name = "GermanPartyFlag"
	var red := _mat(Color(0.62, 0.07, 0.07))
	var white := _mat(Color(0.92, 0.90, 0.86))
	var black := _mat(Color(0.05, 0.05, 0.05))
	var pole_mat := _mat(Color(0.25, 0.20, 0.15))
	# Pole on the left edge, flag flying toward +X.
	_box(root, "FlagPole", Vector3(0.07, height + 2.6, 0.07), Vector3(-width * 0.5 - 0.04, (height + 2.6) * 0.5 - height * 0.5, 0.0), pole_mat)
	_box(root, "FlagFinial", Vector3(0.11, 0.11, 0.11), Vector3(-width * 0.5 - 0.04, height * 0.5 + 2.62, 0.0), black)
	# Cloth: 6 vertical segments with a baked wave so it reads as fabric.
	var segments := 6
	var seg_w := width / float(segments)
	for i in segments:
		var t := float(i) / float(segments - 1)
		var wave_z := sin(t * PI * 1.6) * 0.09 * t
		var droop := -0.10 * t * t
		var seg := _box(root, "FlagCloth%d" % i, Vector3(seg_w + 0.012, height, 0.025),
			Vector3(-width * 0.5 + seg_w * (float(i) + 0.5), droop, wave_z), red)
		seg.rotation.y = cos(t * PI * 1.6) * 0.16 * t
	# White disc on both faces.
	for side in [-1.0, 1.0]:
		var disc := MeshInstance3D.new()
		disc.name = "FlagDisc"
		var cyl := CylinderMesh.new()
		cyl.top_radius = height * 0.34
		cyl.bottom_radius = height * 0.34
		cyl.height = 0.035
		cyl.radial_segments = 28
		disc.mesh = cyl
		disc.material_override = white
		disc.rotation.x = PI * 0.5
		disc.position = Vector3(0.0, -0.03, side * 0.028)
		root.add_child(disc)
		_add_hooked_cross(root, height, side, black)
	return root

static func _add_hooked_cross(root: Node3D, height: float, side: float, black: Material) -> void:
	# Hooked cross built from bars, rotated 45 degrees as on the flag.
	var cross := Node3D.new()
	cross.name = "FlagCross"
	cross.position = Vector3(0.0, -0.03, side * 0.052)
	cross.rotation.z = PI * 0.25
	if side < 0.0:
		cross.scale.x = -1.0
	root.add_child(cross)
	var arm := height * 0.52
	var bar := height * 0.105
	var hook := height * 0.24
	_box(cross, "CrossV", Vector3(bar, arm, 0.02), Vector3.ZERO, black)
	_box(cross, "CrossH", Vector3(arm, bar, 0.02), Vector3.ZERO, black)
	# Four hooks at the arm ends.
	_box(cross, "HookT", Vector3(hook, bar, 0.02), Vector3(hook * 0.5 - bar * 0.5, arm * 0.5 - bar * 0.5, 0.0), black)
	_box(cross, "HookB", Vector3(hook, bar, 0.02), Vector3(-hook * 0.5 + bar * 0.5, -arm * 0.5 + bar * 0.5, 0.0), black)
	_box(cross, "HookR", Vector3(bar, hook, 0.02), Vector3(arm * 0.5 - bar * 0.5, -hook * 0.5 + bar * 0.5, 0.0), black)
	_box(cross, "HookL", Vector3(bar, hook, 0.02), Vector3(-arm * 0.5 + bar * 0.5, hook * 0.5 - bar * 0.5, 0.0), black)

static func _mat(color: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.95
	return m

static func _box(parent: Node3D, label: String, size: Vector3, at: Vector3, material: Material) -> MeshInstance3D:
	var instance := MeshInstance3D.new()
	instance.name = label
	var box := BoxMesh.new()
	box.size = size
	instance.mesh = box
	instance.material_override = material
	instance.position = at
	parent.add_child(instance)
	return instance
