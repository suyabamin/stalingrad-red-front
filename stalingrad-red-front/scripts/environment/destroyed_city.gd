extends RefCounted
## Phase 10: destroyed-Stalingrad dressing shared by every mission.
## Detailed procedural ruin geometry (window openings, jagged broken tops,
## exposed floor slabs, rubble piles, shell craters, sandbag lines,
## barricades, distant ruined skyline, smoke columns) textured with
## Poly Haven CC0 PBR textures, plus a few Poly Haven CC0 prop models
## (road barrier, cannon, ammo box, military crate, jerrycan, barrel)
## and the existing CC-BY Panzer I wreck. All primitive dressing is
## render-only (existing collision/objectives untouched) and merges in
## the Phase 9 static batcher, so draw calls stay flat.
## No class_name: loaded via preload so the committed global script
## class cache stays valid on a fresh clone.

const MATERIAL_LIBRARY = preload("res://scripts/environment/environment_material_library.gd")
const VFX_MANAGER = preload("res://scripts/effects/vfx_manager.gd")
const GLTF_LOADER = preload("res://scripts/core/gltf_asset_loader.gd")
## Overnight polish: decimated derivatives (barrier 61k->3k faces etc.)
const PROP_DIR := "res://assets/library/derived/props/"
const PROPS := {
	&"barrier": "concrete_road_barrier.glb",
	&"ammo_box": "ammo_box.glb",
	&"cannon": "cannon_01.glb",
	&"crate": "wooden_military_crate.glb",
	&"jerrycan": "metal_jerrycan_green.glb",
	&"barrel": "barrel_03.glb",
}

var _root: Node3D
var _rng := RandomNumberGenerator.new()
var _count := 0

static func dress(root: Node3D, half_width: float, end_z: float, seed_value: int) -> int:
	var city = load("res://scripts/environment/destroyed_city.gd").new()
	city._root = root
	city._rng.seed = seed_value
	city._skyline(half_width, end_z)
	city._facade_detail(half_width, end_z)
	city._rubble_and_craters(half_width, end_z)
	city._sandbags_and_barricades(half_width, end_z)
	city._props(half_width, end_z)
	city._smoke_columns(half_width, end_z)
	city._phase12_details(half_width, end_z)
	city._overnight_detail(half_width, end_z)
	city._street_furniture(half_width, end_z)
	city._facade_life(half_width, end_z)
	city._battlefield_clutter(half_width, end_z)
	city._distant_war(half_width, end_z)
	return city._count

func _mat(key: String) -> StandardMaterial3D:
	return MATERIAL_LIBRARY.get_material(StringName(key))

func _box(label: String, size: Vector3, pos: Vector3, key: String, rot := Vector3.ZERO) -> void:
	_count += 1
	var holder := Node3D.new()
	holder.name = label + str(_count)
	holder.set_meta("vfx_surface", String(VFX_MANAGER.surface_for_material(key)))
	holder.position = pos
	holder.rotation = rot
	_root.add_child(holder)
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.material_override = _mat(key)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(mi)

func _cyl(label: String, radius: float, height: float, pos: Vector3, key: String, rot := Vector3.ZERO) -> void:
	_count += 1
	var holder := Node3D.new()
	holder.name = label + str(_count)
	holder.set_meta("vfx_surface", String(VFX_MANAGER.surface_for_material(key)))
	holder.position = pos
	holder.rotation = rot
	_root.add_child(holder)
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 10
	mi.mesh = mesh
	mi.material_override = _mat(key)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(mi)

func _sphere(label: String, radius: float, pos: Vector3, key: String, squash := Vector3.ONE, rot := Vector3.ZERO) -> void:
	_count += 1
	var holder := Node3D.new()
	holder.name = label + str(_count)
	holder.set_meta("vfx_surface", String(VFX_MANAGER.surface_for_material(key)))
	holder.position = pos
	holder.rotation = rot
	holder.scale = squash
	_root.add_child(holder)
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = 8
	mesh.rings = 4
	mi.mesh = mesh
	mi.material_override = _mat(key)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(mi)

func _torus(label: String, inner: float, outer: float, pos: Vector3, key: String, rot := Vector3.ZERO) -> void:
	_count += 1
	var holder := Node3D.new()
	holder.name = label + str(_count)
	holder.set_meta("vfx_surface", String(VFX_MANAGER.surface_for_material(key)))
	holder.position = pos
	holder.rotation = rot
	_root.add_child(holder)
	var mi := MeshInstance3D.new()
	var mesh := TorusMesh.new()
	mesh.inner_radius = inner
	mesh.outer_radius = outer
	mesh.rings = 10
	mesh.ring_segments = 5
	mi.mesh = mesh
	mi.material_override = _mat(key)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(mi)

func _prop(key: StringName, label: String, pos: Vector3, yaw: float, scale_factor := 1.0) -> void:
	var node: Node3D = GLTF_LOADER.instantiate_gltf(PROP_DIR + PROPS[key])
	if node == null:
		return
	_count += 1
	node.name = label
	node.position = pos
	node.rotation.y = yaw
	node.scale = Vector3.ONE * scale_factor
	GLTF_LOADER._apply_visibility_range(node, 66.0, true)
	_root.add_child(node)

# Distant ruined skyline: tall broken silhouettes with dark window
# openings beyond both corridor edges and behind the far objective.
func _skyline(half_width: float, end_z: float) -> void:
	var tones := ["plaster", "brick_dark", "brick_dark", "dark_concrete"]
	for side in [-1.0, 1.0]:
		var z := 26.0
		while z > end_z - 10.0:
			var depth := _rng.randf_range(9.0, 15.0)
			var h := _rng.randf_range(8.0, 17.0)
			var x: float = side * (half_width + _rng.randf_range(13.0, 22.0))
			var tone: String = tones[_rng.randi() % tones.size()]
			_box("SkylineRuin", Vector3(9.0, h, depth), Vector3(x, h * 0.5, z - depth * 0.5), tone)
			# Jagged broken top: two offset slabs.
			_box("SkylineBrokenTop", Vector3(7.0, _rng.randf_range(0.8, 2.2), depth * 0.45),
				Vector3(x, h + 0.6, z - depth * 0.28), tone, Vector3(0, 0, side * 0.05))
			# Window openings facing the street.
			var floors := int(h / 3.0)
			for floor_i in range(floors):
				for col in range(3):
					if _rng.randf() < 0.35:
						continue
					_box("SkylineWindow", Vector3(0.18, 1.5, 1.05),
						Vector3(x - side * 4.56, 2.2 + float(floor_i) * 3.0, z - depth * 0.5 + (float(col) - 1.0) * depth * 0.28),
						"window_dark")
			z -= depth + _rng.randf_range(1.0, 5.0)
	# Far-end skyline behind the final objective.
	for i in range(6):
		var h := _rng.randf_range(9.0, 16.0)
		var x: float = -half_width - 8.0 + float(i) * (half_width * 2.0 + 16.0) / 5.0
		_box("SkylineRuinFar", Vector3(10.0, h, 8.0), Vector3(x, h * 0.5, end_z - 16.0),
			tones[i % tones.size()])

# Window holes, exposed floor slabs and broken caps along the corridor
# edges so the street reads as bombed apartment blocks, not blank walls.
func _facade_detail(half_width: float, end_z: float) -> void:
	for side in [-1.0, 1.0]:
		var z := 18.0
		while z > end_z + 4.0:
			var seg := _rng.randf_range(8.0, 12.0)
			var h := _rng.randf_range(5.5, 9.5)
			var x: float = side * (half_width + 2.6)
			var tone: String = ["brick", "plaster", "brick_dark"][_rng.randi() % 3]
			_box("RuinedFacade", Vector3(4.6, h, seg), Vector3(x, h * 0.5, z - seg * 0.5), tone)
			_box("FacadeBrokenCap", Vector3(4.2, _rng.randf_range(0.6, 1.6), seg * 0.4),
				Vector3(x, h + 0.4, z - seg * 0.3), "concrete", Vector3(0, 0, side * _rng.randf_range(0.03, 0.1)))
			# Exposed floor slab jutting from the broken face.
			if _rng.randf() < 0.7:
				_box("ExposedFloorSlab", Vector3(2.4, 0.22, seg * 0.5),
					Vector3(x - side * 2.6, h * _rng.randf_range(0.45, 0.75), z - seg * 0.5),
					"dark_concrete", Vector3(0, 0, side * 0.06))
			var floors := int(h / 2.9)
			for floor_i in range(floors):
				for col in range(3):
					if _rng.randf() < 0.3:
						continue
					_box("FacadeWindow", Vector3(0.16, 1.45, 1.0),
						Vector3(x - side * 2.36, 2.0 + float(floor_i) * 2.9, z - seg * 0.5 + (float(col) - 1.0) * seg * 0.3),
						"window_dark")
			z -= seg + _rng.randf_range(0.5, 3.0)

func _rubble_and_craters(half_width: float, end_z: float) -> void:
	# Rubble piles spilling from the facades onto the road shoulders.
	var z := 14.0
	var pile := 0
	while z > end_z + 6.0:
		var side := -1.0 if pile % 2 == 0 else 1.0
		var base_x := side * (half_width - _rng.randf_range(1.2, 2.6))
		for i in range(7):
			var dims := Vector3(_rng.randf_range(0.4, 1.3), _rng.randf_range(0.25, 0.8), _rng.randf_range(0.4, 1.2))
			_box("RubbleChunk", dims,
				Vector3(base_x + _rng.randf_range(-1.4, 1.4), dims.y * 0.5, z + _rng.randf_range(-1.8, 1.8)),
				"rubble" if i % 3 != 0 else "brick_dark",
				Vector3(_rng.randf_range(-0.15, 0.15), _rng.randf() * PI, _rng.randf_range(-0.15, 0.15)))
		# Leaning collapsed slab against the pile.
		_box("CollapsedSlab", Vector3(0.25, 2.6, 1.8), Vector3(base_x, 1.0, z - 1.6),
			"concrete", Vector3(0.1, _rng.randf_range(-0.4, 0.4), side * 0.55))
		z -= _rng.randf_range(11.0, 16.0)
		pile += 1
	# Shell craters: scorched disc, raised rim chunks, scattered debris.
	z = 4.0
	var crater := 0
	while z > end_z + 10.0:
		var side := -1.0 if crater % 2 == 0 else 1.0
		var cx := side * _rng.randf_range(2.5, half_width - 3.0)
		var r := _rng.randf_range(1.6, 2.6)
		_cyl("ShellCrater", r, 0.14, Vector3(cx, 0.1, z), "burned")
		for i in range(8):
			var a := float(i) / 8.0 * TAU
			var dims := Vector3(0.55, 0.32, 0.5)
			_box("CraterRim", dims, Vector3(cx + cos(a) * r, 0.16, z + sin(a) * r),
				"rubble", Vector3(0, a, 0.08))
		z -= _rng.randf_range(17.0, 24.0)
		crater += 1
	# Scattered road debris.
	for i in range(36):
		var dims := Vector3(_rng.randf_range(0.2, 0.6), 0.14, _rng.randf_range(0.2, 0.5))
		_box("RoadDebris", dims,
			Vector3(_rng.randf_range(-half_width + 1.5, half_width - 1.5), 0.14,
				_rng.randf_range(end_z + 6.0, 20.0)),
			"rubble" if i % 2 == 0 else "burned", Vector3(0, _rng.randf() * PI, 0))

func _sandbags_and_barricades(half_width: float, end_z: float) -> void:
	# Sandbag lines (capsule rows read as stacked bags) with a crossing gap.
	var z := -2.0
	var line := 0
	while z > end_z + 14.0:
		var gap_x := _rng.randf_range(-3.0, 3.0)
		for row in range(3):
			var x: float = -half_width + 2.0
			while x < half_width - 1.6:
				if absf(x - gap_x) > 1.7:
					_count += 1
					var holder := Node3D.new()
					holder.name = "Sandbag" + str(_count)
					holder.position = Vector3(x, 0.28 + float(row) * 0.34, z + (0.12 if row % 2 == 0 else -0.12))
					holder.rotation.y = _rng.randf_range(-0.12, 0.12)
					_root.add_child(holder)
					var mi := MeshInstance3D.new()
					var mesh := CapsuleMesh.new()
					mesh.radius = 0.24
					mesh.height = 0.95
					mesh.radial_segments = 8
					mi.mesh = mesh
					mi.rotation.z = PI * 0.5
					mi.material_override = _mat("mud")
					mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
					holder.add_child(mi)
				x += 0.92
		z -= _rng.randf_range(24.0, 32.0)
		line += 1
	# Timber-and-rubble barricades across side lanes.
	for entry in [[-half_width + 3.4, -20.0], [half_width - 3.4, -46.0], [-half_width + 3.4, -72.0]]:
		if entry[1] < end_z + 8.0:
			continue
		for i in range(4):
			_box("BarricadeBeam", Vector3(0.22, 0.22, 4.6),
				Vector3(entry[0] + _rng.randf_range(-0.5, 0.5), 0.7 + float(i) * 0.35, entry[1]),
				"weathered_wood", Vector3(_rng.randf_range(-0.3, 0.3), _rng.randf_range(0.7, 1.1), 0.15))

func _props(half_width: float, end_z: float) -> void:
	# CC0 prop models on the shoulders, clear of the central lane.
	_prop(&"barrier", "RoadBarrierA", Vector3(-half_width + 2.6, 0.0, -14.0), 0.25)
	_prop(&"barrier", "RoadBarrierB", Vector3(half_width - 2.6, 0.0, -58.0), -0.2)
	_prop(&"cannon", "FieldCannon", Vector3(half_width - 3.2, 0.0, -36.0), -2.25)
	_prop(&"ammo_box", "AmmoBoxA", Vector3(-half_width + 2.2, 0.0, -26.0), 0.6)
	_prop(&"ammo_box", "AmmoBoxB", Vector3(half_width - 2.2, 0.0, -66.0), -0.4)
	_prop(&"crate", "MilitaryCrateA", Vector3(-half_width + 2.4, 0.0, -50.0), 0.35)
	_prop(&"crate", "MilitaryCrateB", Vector3(half_width - 2.4, 0.0, -84.0), -0.5)
	_prop(&"jerrycan", "JerrycanA", Vector3(-half_width + 2.0, 0.0, -8.0), 0.8)
	_prop(&"barrel", "BarrelA", Vector3(half_width - 2.3, 0.0, -22.0), 0.0)
	_prop(&"barrel", "BarrelB", Vector3(-half_width + 2.3, 0.0, -78.0), 1.2)
	# Knocked-out Panzer I wreck (CC-BY, already in the project) as a
	# street landmark in every mission.
	var tank: Node3D = GLTF_LOADER.instantiate_panzer_i()
	if tank != null:
		_count += 1
		tank.name = "DestroyedCityPanzerWreck"
		tank.position = Vector3(-half_width + 3.6, 0.0, maxf(end_z + 26.0, -88.0))
		tank.rotation_degrees = Vector3(0, 128, 0)
		_root.add_child(tank)
		# Scorch patch under the wreck.
		_cyl("TankScorch", 3.4, 0.1, tank.position + Vector3(0, 0.08, 0), "burned")

func _smoke_columns(half_width: float, end_z: float) -> void:
	# Three slow smoke columns over the ruins (cheap CPU particles,
	# distance-culled by visibility range).
	var spots := [
		Vector3(-half_width - 9.0, 6.0, -30.0),
		Vector3(half_width + 10.0, 7.0, -64.0),
		Vector3(-half_width - 7.0, 6.0, maxf(end_z + 18.0, -92.0)),
	]
	for spot in spots:
		_count += 1
		var particles := CPUParticles3D.new()
		particles.name = "RuinSmokeColumn" + str(_count)
		particles.position = spot
		particles.amount = 16
		particles.lifetime = 7.0
		particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
		particles.emission_sphere_radius = 1.6
		particles.direction = Vector3(0.18, 1.0, 0.05)
		particles.spread = 7.0
		particles.initial_velocity_min = 0.9
		particles.initial_velocity_max = 1.5
		particles.gravity = Vector3.ZERO
		particles.scale_amount_min = 2.2
		particles.scale_amount_max = 4.2
		particles.color = Color(0.16, 0.15, 0.14, 0.34)
		particles.visibility_range_end = 130.0
		particles.fixed_fps = 15
		particles.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var quad := QuadMesh.new()
		quad.size = Vector2(3.2, 3.2)
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color = Color(0.16, 0.15, 0.14, 0.34)
		mat.albedo_texture = MATERIAL_LIBRARY.load_texture_runtime("res://assets/textures/environment/particle_soft.png")
		mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		quad.material = mat
		particles.mesh = quad
		_root.add_child(particles)

## Phase 12: street detail — leaning power poles with sagging wires,
## propaganda posters, puddles, scattered bricks/paper, tram rails.
func _phase12_details(half_width: float, end_z: float) -> void:
	for side in [-1.0, 1.0]:
		for i in 4:
			var z := -12.0 - float(i) * 26.0
			if z < end_z + 6.0:
				continue
			var x: float = side * (half_width - 1.2)
			var lean := _rng.randf_range(-0.06, 0.10)
			_cyl("PowerPole", 0.09, 7.2, Vector3(x, 3.6, z), "dark", Vector3(lean, 0, side * 0.05))
			_box("PoleCrossarm", Vector3(1.7, 0.09, 0.09), Vector3(x, 6.7, z), "dark", Vector3(0, 0, lean))
			if i < 3:
				for w in 3:
					var wx: float = x + (float(w) - 1.0) * 0.7
					for seg in 4:
						var t0 := float(seg) / 4.0
						var sag := sin(t0 * PI) * 0.55
						_cyl("SaggingWire", 0.016, 6.6, Vector3(wx, 6.65 - sag, z - 13.0 + float(seg) * 6.5 - 3.25), "dark", Vector3(PI * 0.5 + (0.09 if seg < 2 else -0.09), 0, 0))
	# Posters on facades (red/cream planes, original shapes only).
	for i in 8:
		var side: float = -1.0 if i % 2 == 0 else 1.0
		_box("PropagandaPoster", Vector3(0.06, 1.5, 1.05), Vector3(side * (half_width + 0.55), 1.7, -16.0 - float(i) * 11.0), "poster_red" if i % 3 != 0 else "poster_cream", Vector3(0, 0, _rng.randf_range(-0.04, 0.04)))
	# Puddles reflecting the sky.
	for i in 7:
		_cyl("StreetPuddle", _rng.randf_range(0.8, 1.7), 0.02, Vector3(_rng.randf_range(-half_width + 2.0, half_width - 2.0), 0.03, -10.0 - float(i) * 13.0), "puddle")
	# Tram rails down the street.
	for side in [-0.75, 0.75]:
		_box("TramRail", Vector3(0.09, 0.05, absf(end_z) + 30.0), Vector3(side - 2.6, 0.04, (end_z + 24.0) * 0.5), "dark")
	for i in 16:
		_box("TramSleeper", Vector3(2.1, 0.05, 0.32), Vector3(-2.6, 0.025, 16.0 - float(i) * 7.0), "dark", Vector3(0, _rng.randf_range(-0.03, 0.03), 0))
	# Scattered bricks and paper sheets.
	for i in 46:
		var bx := _rng.randf_range(-half_width + 1.0, half_width - 1.0)
		var bz := _rng.randf_range(end_z + 8.0, 18.0)
		if i % 3 == 0:
			_box("ScatteredPaper", Vector3(0.34, 0.012, 0.46), Vector3(bx, 0.04, bz), "poster_cream", Vector3(0, _rng.randf_range(0, TAU), 0))
		else:
			_box("ScatteredBrick", Vector3(0.24, 0.11, 0.12), Vector3(bx, 0.06, bz), "brick", Vector3(_rng.randf_range(-0.3, 0.3), _rng.randf_range(0, TAU), 0))


## Overnight polish detail: scorch/ash ground patches, rubble spill at
## facade bases, leaning charred beams and broken window frames.
## All primitive + batched, so the extra detail costs ~0 draw calls.
func _overnight_detail(half_width: float, end_z: float) -> void:
	# Scorch and pale ash/snow-dusting patches break up the flat ground.
	for i in 26:
		var px := _rng.randf_range(-half_width + 1.5, half_width - 1.5)
		var pz := _rng.randf_range(end_z + 10.0, 4.0)
		var r := _rng.randf_range(1.0, 2.6)
		_cyl("ScorchPatch", r, 0.03, Vector3(px, 0.025, pz), "burned" if i % 3 != 0 else "dark_concrete")
	# Rubble spill tongues running from facade bases into the street.
	for i in 18:
		var side: float = -1.0 if i % 2 == 0 else 1.0
		var bz := _rng.randf_range(end_z + 12.0, 16.0)
		for j in 5:
			var t := float(j) / 5.0
			var bx: float = side * (half_width - 0.4 - t * _rng.randf_range(1.5, 3.2))
			var s := _rng.randf_range(0.35, 0.9) * (1.0 - t * 0.5)
			_box("RubbleSpill", Vector3(s, s * 0.55, s), Vector3(bx, s * 0.26, bz + _rng.randf_range(-1.2, 1.2)), "rubble", Vector3(0, _rng.randf_range(0, TAU), 0))
	# Charred beams leaning on facades / across rubble.
	for i in 14:
		var side2: float = -1.0 if i % 2 == 0 else 1.0
		var bz2 := _rng.randf_range(end_z + 14.0, 14.0)
		_box("CharredBeam", Vector3(0.16, _rng.randf_range(3.2, 5.2), 0.2), Vector3(side2 * (half_width - 1.1), 1.5, bz2), "dark", Vector3(_rng.randf_range(-0.15, 0.15), 0, side2 * _rng.randf_range(0.35, 0.6)))
	# Broken window frames: pale cross bars inside dark openings.
	for i in 22:
		var side3: float = -1.0 if i % 2 == 0 else 1.0
		var wz := _rng.randf_range(end_z + 16.0, 12.0)
		var wy := _rng.randf_range(2.2, 6.4)
		var wx: float = side3 * (half_width + 0.62)
		_box("WindowFrameV", Vector3(0.07, 1.5, 0.09), Vector3(wx, wy, wz), "weathered_wood")
		_box("WindowFrameH", Vector3(0.07, 0.09, 1.05), Vector3(wx, wy, wz), "weathered_wood")
	# Hanging shop signs, tilted, on the street shoulders.
	for i in 8:
		var side4: float = -1.0 if i % 2 == 0 else 1.0
		var sz := -8.0 - float(i) * 13.0
		if sz < end_z + 8.0:
			continue
		_box("SignBracket", Vector3(0.9, 0.06, 0.06), Vector3(side4 * (half_width - 0.2), 3.1, sz), "dark")
		_box("HangingSign", Vector3(0.05, 0.85, 1.15), Vector3(side4 * (half_width - 0.62), 2.55, sz), "rusted_metal" if i % 2 == 0 else "poster_red", Vector3(0, 0, _rng.randf_range(-0.09, 0.09)))


## Detail pass 2026-12-26 (user: more graphics detail, remove nothing).
## Everything below is additive render-only primitive dressing; the
## static batcher merges it per material/cell, so draw calls stay flat
## and the adaptive quality governor keeps its budget.

# Street furniture: curbs, manholes, drain grates, tilted pavement
# slabs, track marks, duckboards, ground cables, snow/ash drifts.
func _street_furniture(half_width: float, end_z: float) -> void:
	# Curb stones along both shoulders, some knocked out of line.
	for side in [-1.0, 1.0]:
		var z := 20.0
		while z > end_z + 6.0:
			if _rng.randf() > 0.18:
				var tilt := _rng.randf_range(-0.05, 0.05) if _rng.randf() > 0.25 else _rng.randf_range(0.2, 0.45)
				_box("CurbStone", Vector3(0.28, 0.22, 1.9),
					Vector3(side * (half_width - 0.55) + _rng.randf_range(-0.06, 0.06), 0.11, z - 0.95),
					"concrete" if _rng.randf() > 0.3 else "dark_concrete",
					Vector3(0, _rng.randf_range(-0.04, 0.04), side * tilt))
			z -= 2.0
	# Manhole covers with raised rims.
	for i in 7:
		var mz := 8.0 - float(i) * 15.0
		if mz < end_z + 8.0:
			continue
		var mx := _rng.randf_range(-half_width + 3.0, half_width - 3.0)
		_cyl("ManholeCover", 0.42, 0.05, Vector3(mx, 0.045, mz), "metal")
		_torus("ManholeRim", 0.36, 0.45, Vector3(mx, 0.06, mz), "rusted_metal", Vector3(PI * 0.5, 0, 0))
	# Drain grates: dark recess with iron slats.
	for i in 8:
		var side2: float = -1.0 if i % 2 == 0 else 1.0
		var gz := 2.0 - float(i) * 13.0
		if gz < end_z + 8.0:
			continue
		var gx: float = side2 * (half_width - 1.05)
		_box("DrainRecess", Vector3(0.7, 0.04, 1.1), Vector3(gx, 0.03, gz), "dark")
		for s in 5:
			_box("DrainSlat", Vector3(0.66, 0.05, 0.09), Vector3(gx, 0.055, gz - 0.44 + float(s) * 0.22), "metal")
	# Tilted / heaved pavement slabs on the shoulders.
	for i in 26:
		var side3: float = -1.0 if i % 2 == 0 else 1.0
		_box("PavementSlab", Vector3(_rng.randf_range(0.9, 1.5), 0.09, _rng.randf_range(0.9, 1.4)),
			Vector3(side3 * _rng.randf_range(half_width - 2.2, half_width - 0.9), 0.07, _rng.randf_range(end_z + 10.0, 18.0)),
			"concrete" if i % 3 != 0 else "dark_concrete",
			Vector3(_rng.randf_range(-0.14, 0.14), _rng.randf_range(0, TAU), _rng.randf_range(-0.14, 0.14)))
	# Vehicle track / tyre marks: paired dark strips with breaks.
	for lane in [-3.4, 3.8]:
		var tz := 18.0
		while tz > end_z + 10.0:
			var seg_len := _rng.randf_range(5.0, 9.0)
			for off in [-0.75, 0.75]:
				_box("TrackMark", Vector3(0.42, 0.02, seg_len),
					Vector3(lane + off + _rng.randf_range(-0.15, 0.15), 0.02, tz - seg_len * 0.5), "burned")
			tz -= seg_len + _rng.randf_range(2.0, 6.0)
	# Duckboard paths: plank runs over the mud near the shoulders.
	for i in 5:
		var side4: float = -1.0 if i % 2 == 0 else 1.0
		var dx: float = side4 * (half_width - 2.9)
		var dz := -4.0 - float(i) * 19.0
		if dz < end_z + 12.0:
			continue
		for p in 9:
			_box("DuckboardPlank", Vector3(1.15, 0.05, 0.34),
				Vector3(dx + _rng.randf_range(-0.05, 0.05), 0.06, dz - float(p) * 0.42),
				"weathered_wood", Vector3(0, _rng.randf_range(-0.06, 0.06), 0))
	# Field telephone cable snaking along the ground.
	for i in 3:
		var side5: float = -1.0 if i % 2 == 0 else 1.0
		var cx: float = side5 * (half_width - 1.7)
		var cz := 14.0 - float(i) * 34.0
		for seg in 10:
			_cyl("GroundCable", 0.025, 3.2,
				Vector3(cx + sin(float(seg) * 0.9) * 0.5, 0.05, cz - float(seg) * 3.1),
				"dark", Vector3(PI * 0.5, sin(float(seg) * 0.9) * 0.16, 0))
	# Snow/ash drifts banked against walls and rubble (Nov 1942 cold).
	for i in 30:
		var side6: float = -1.0 if i % 2 == 0 else 1.0
		var r := _rng.randf_range(0.7, 1.6)
		_sphere("SnowDrift", r,
			Vector3(side6 * _rng.randf_range(half_width - 1.6, half_width - 0.3), 0.02, _rng.randf_range(end_z + 10.0, 18.0)),
			"plaster", Vector3(1.0, _rng.randf_range(0.16, 0.28), _rng.randf_range(0.8, 1.5)),
			Vector3(0, _rng.randf_range(0, TAU), 0))
	# Frozen puddle sheen patches.
	for i in 9:
		_cyl("IcePatch", _rng.randf_range(0.6, 1.3), 0.015,
			Vector3(_rng.randf_range(-half_width + 2.5, half_width - 2.5), 0.035, _rng.randf_range(end_z + 12.0, 14.0)),
			"puddle")

# Facade life: drainpipes, broken balconies, shutters, sills, cornices,
# torn awnings, doorways with steps, house plates, chimneys, antennas.
func _facade_life(half_width: float, end_z: float) -> void:
	for side in [-1.0, 1.0]:
		var fx: float = side * (half_width + 0.35)
		var z := 14.0
		while z > end_z + 10.0:
			# Drainpipe with elbow shoe at the base.
			_cyl("Drainpipe", 0.07, _rng.randf_range(4.5, 7.5), Vector3(fx, 2.8, z), "rusted_metal")
			_cyl("DrainpipeShoe", 0.07, 0.7, Vector3(fx - side * 0.18, 0.35, z), "rusted_metal", Vector3(0, 0, side * 0.7))
			# Cornice strip and window sills.
			_box("Cornice", Vector3(0.22, 0.18, _rng.randf_range(3.0, 5.0)), Vector3(fx, _rng.randf_range(5.6, 7.6), z - 3.0), "plaster")
			for s in 3:
				_box("WindowSill", Vector3(0.3, 0.09, 1.25),
					Vector3(fx - side * 0.05, 1.25 + float(s) * 2.9, z - 2.0 - float(s) * 1.6), "concrete")
			# Half-open / fallen shutters beside a window.
			var wy := _rng.randf_range(2.0, 5.0)
			_box("ShutterOpen", Vector3(0.05, 1.45, 0.5), Vector3(fx - side * 0.22, wy, z - 4.6), "olive", Vector3(0, side * _rng.randf_range(0.5, 1.1), 0))
			_box("ShutterFallen", Vector3(0.05, 1.45, 0.5), Vector3(fx - side * 1.1, 0.35, z - 5.3), "olive", Vector3(0.4, _rng.randf_range(0, TAU), 1.2))
			z -= _rng.randf_range(13.0, 19.0)
		# Broken balconies: slab, bent rails, fallen rail on the street.
		for i in 5:
			var bz := -6.0 - float(i) * 21.0 - (0.0 if side < 0.0 else 9.0)
			if bz < end_z + 10.0:
				continue
			var by := _rng.randf_range(3.4, 5.6)
			_box("BalconySlab", Vector3(1.25, 0.14, 2.6), Vector3(side * (half_width - 0.25), by, bz), "dark_concrete", Vector3(0, 0, side * _rng.randf_range(0.03, 0.12)))
			for r in 6:
				_cyl("BalconyRail", 0.02, 0.85, Vector3(side * (half_width - 0.85), by + 0.45, bz - 1.2 + float(r) * 0.48), "metal", Vector3(_rng.randf_range(-0.15, 0.15), 0, 0))
			_box("BalconyRailTop", Vector3(0.05, 0.05, 2.6), Vector3(side * (half_width - 0.85), by + 0.88, bz), "metal", Vector3(0.06, 0, 0))
			_box("FallenRail", Vector3(0.05, 0.05, 2.2), Vector3(side * (half_width - 1.8), 0.12, bz + 1.8), "metal", Vector3(0, _rng.randf_range(0, TAU), 0.2))
		# Doorways: dark inset, stone steps, broken door leaning nearby,
		# house-number plate and a torn shop awning frame.
		for i in 5:
			var dz := -2.0 - float(i) * 23.0 - (7.0 if side < 0.0 else 0.0)
			if dz < end_z + 10.0:
				continue
			_box("DoorwayDark", Vector3(0.18, 2.5, 1.25), Vector3(side * (half_width + 0.45), 1.25, dz), "dark")
			_box("DoorStep", Vector3(0.85, 0.16, 1.5), Vector3(side * (half_width - 0.1), 0.08, dz), "concrete")
			_box("DoorStepHigh", Vector3(0.55, 0.16, 1.35), Vector3(side * (half_width + 0.12), 0.24, dz), "dark_concrete")
			_box("BrokenDoor", Vector3(0.06, 2.2, 1.05), Vector3(side * (half_width - 0.75), 0.95, dz + 1.5), "weathered_wood", Vector3(0, _rng.randf_range(-0.4, 0.4), side * 0.38))
			_box("HousePlate", Vector3(0.05, 0.32, 0.45), Vector3(side * (half_width + 0.32), 2.35, dz - 1.0), "poster_cream")
			# Torn awning: frame bars + one hanging canvas flap.
			_box("AwningBar", Vector3(1.15, 0.05, 0.05), Vector3(side * (half_width - 0.15), 3.05, dz - 3.4), "metal", Vector3(0, 0, side * 0.35))
			_box("AwningBar", Vector3(1.15, 0.05, 0.05), Vector3(side * (half_width - 0.15), 3.05, dz - 5.6), "metal", Vector3(0, 0, side * 0.35))
			_box("AwningCanvas", Vector3(0.04, 0.9, 1.1), Vector3(side * (half_width - 0.62), 2.55, dz - 4.5), "olive", Vector3(0, 0, side * _rng.randf_range(0.1, 0.3)))
		# Chimneys and roof antennas above the facade line.
		for i in 7:
			var cz := 10.0 - float(i) * 16.0 - (5.0 if side > 0.0 else 0.0)
			if cz < end_z + 6.0:
				continue
			var ch := _rng.randf_range(1.2, 2.2)
			_box("ChimneyStack", Vector3(0.75, ch, 0.75), Vector3(side * (half_width + 2.8), 8.6 + ch * 0.4, cz), "brick_dark", Vector3(0, 0, side * _rng.randf_range(0.0, 0.06)))
			_box("ChimneyCap", Vector3(0.95, 0.16, 0.95), Vector3(side * (half_width + 2.8), 8.6 + ch * 0.4 + ch * 0.5, cz), "concrete")
			_cyl("RoofAntenna", 0.025, 2.6, Vector3(side * (half_width + 2.2), 10.2, cz - 4.0), "dark", Vector3(_rng.randf_range(-0.12, 0.12), 0, _rng.randf_range(-0.12, 0.12)))
			_box("AntennaCross", Vector3(0.04, 0.04, 1.3), Vector3(side * (half_width + 2.2), 11.2, cz - 4.0), "dark")

# Battlefield clutter: casings, crates, helmets, wire, hedgehogs,
# warning signs, stretcher, packs, coal, firewood, cart wheels.
func _battlefield_clutter(half_width: float, end_z: float) -> void:
	# Spent shell-casing piles near firing positions.
	for i in 10:
		var side: float = -1.0 if i % 2 == 0 else 1.0
		var px: float = side * _rng.randf_range(half_width - 3.4, half_width - 1.6)
		var pz := _rng.randf_range(end_z + 14.0, 12.0)
		for c in 9:
			_cyl("ShellCasing", 0.022, 0.11,
				Vector3(px + _rng.randf_range(-0.35, 0.35), 0.05, pz + _rng.randf_range(-0.35, 0.35)),
				"rusted_metal", Vector3(PI * 0.5, _rng.randf_range(0, TAU), 0))
	# Ammunition crate stacks with olive lids and stencilled bands.
	for i in 8:
		var side2: float = -1.0 if i % 2 == 0 else 1.0
		var px2: float = side2 * (half_width - 2.0)
		var pz2 := -6.0 - float(i) * 13.0
		if pz2 < end_z + 10.0:
			continue
		var yaw := _rng.randf_range(-0.3, 0.3)
		for level in 2:
			_box("AmmoCrateStack", Vector3(0.85, 0.34, 0.5), Vector3(px2, 0.2 + float(level) * 0.36, pz2), "weathered_wood", Vector3(0, yaw + float(level) * 0.12, 0))
			_box("AmmoCrateLid", Vector3(0.89, 0.07, 0.54), Vector3(px2, 0.4 + float(level) * 0.36, pz2), "olive", Vector3(0, yaw + float(level) * 0.12, 0))
		_box("AmmoCrateBand", Vector3(0.87, 0.1, 0.52), Vector3(px2, 0.2, pz2), "poster_red", Vector3(0, yaw, 0))
	# Dropped helmets, packs and greatcoat rolls.
	for i in 14:
		var hx := _rng.randf_range(-half_width + 2.0, half_width - 2.0)
		var hz := _rng.randf_range(end_z + 12.0, 16.0)
		_sphere("DroppedHelmet", 0.17, Vector3(hx, 0.09, hz), "olive", Vector3(1.0, 0.62, 1.08), Vector3(_rng.randf_range(-0.5, 0.5), _rng.randf_range(0, TAU), 0))
		if i % 2 == 0:
			_cyl("GreatcoatRoll", 0.16, 0.72, Vector3(hx + 0.5, 0.16, hz + 0.3), "olive", Vector3(PI * 0.5, _rng.randf_range(0, TAU), 0))
			_box("DroppedPack", Vector3(0.42, 0.3, 0.3), Vector3(hx - 0.45, 0.15, hz - 0.25), "olive", Vector3(0, _rng.randf_range(0, TAU), 0.15))
	# Barbed-wire coils on leaning posts across the side lanes.
	for i in 6:
		var side3: float = -1.0 if i % 2 == 0 else 1.0
		var wx: float = side3 * (half_width - 3.6)
		var wz := -14.0 - float(i) * 16.0
		if wz < end_z + 10.0:
			continue
		for coil in 3:
			_torus("BarbedWireCoil", 0.42, 0.5, Vector3(wx, 0.52, wz + float(coil) * 0.85 - 0.85), "metal", Vector3(0, 0.15, 0))
		_cyl("WirePost", 0.045, 1.25, Vector3(wx, 0.6, wz - 1.5), "dark", Vector3(0.12, 0, side3 * 0.1))
		_cyl("WirePost", 0.045, 1.25, Vector3(wx, 0.6, wz + 1.5), "dark", Vector3(-0.1, 0, side3 * -0.08))
	# Anti-tank hedgehogs: three crossed steel beams.
	for i in 6:
		var side4: float = -1.0 if i % 2 == 0 else 1.0
		var hx2: float = side4 * _rng.randf_range(3.6, half_width - 3.2)
		var hz2 := -18.0 - float(i) * 15.0
		if hz2 < end_z + 12.0:
			continue
		_box("HedgehogBeam", Vector3(0.18, 2.3, 0.18), Vector3(hx2, 0.75, hz2), "rusted_metal", Vector3(0.72, 0, 0.72))
		_box("HedgehogBeam", Vector3(0.18, 2.3, 0.18), Vector3(hx2, 0.75, hz2), "rusted_metal", Vector3(-0.72, 0, 0.72))
		_box("HedgehogBeam", Vector3(0.18, 2.3, 0.18), Vector3(hx2, 0.75, hz2), "metal", Vector3(0.72, 0, -0.72))
	# Mine warning signs: post with red/white board.
	for i in 6:
		var side5: float = -1.0 if i % 2 == 0 else 1.0
		var sx: float = side5 * (half_width - 1.5)
		var sz := -10.0 - float(i) * 17.0
		if sz < end_z + 10.0:
			continue
		_cyl("WarningPost", 0.035, 1.15, Vector3(sx, 0.57, sz), "weathered_wood", Vector3(0, 0, side5 * 0.07))
		_box("WarningBoard", Vector3(0.05, 0.42, 0.62), Vector3(sx, 1.12, sz), "poster_cream", Vector3(0, side5 * 0.2, 0))
		_box("WarningStripe", Vector3(0.055, 0.13, 0.62), Vector3(sx, 1.12, sz), "poster_red", Vector3(0, side5 * 0.2, 0))
	# Field stretcher, wire spools, coal piles, firewood stacks.
	for i in 4:
		var side6: float = -1.0 if i % 2 == 0 else 1.0
		var px3: float = side6 * (half_width - 2.6)
		var pz3 := -22.0 - float(i) * 24.0
		if pz3 < end_z + 12.0:
			continue
		_box("StretcherCanvas", Vector3(0.6, 0.05, 2.1), Vector3(px3, 0.32, pz3), "olive", Vector3(0, 0.25, 0.03))
		for off in [-0.34, 0.34]:
			_cyl("StretcherPole", 0.03, 2.5, Vector3(px3 + off, 0.3, pz3), "weathered_wood", Vector3(PI * 0.5, 0.25, 0))
		# Cable spool beside it.
		_cyl("SpoolCore", 0.3, 0.55, Vector3(px3 - side6 * 1.3, 0.42, pz3 + 1.6), "dark", Vector3(0, 0, PI * 0.5))
		_cyl("SpoolFlange", 0.46, 0.07, Vector3(px3 - side6 * 1.3 - 0.3, 0.42, pz3 + 1.6), "weathered_wood", Vector3(0, 0, PI * 0.5))
		_cyl("SpoolFlange", 0.46, 0.07, Vector3(px3 - side6 * 1.3 + 0.3, 0.42, pz3 + 1.6), "weathered_wood", Vector3(0, 0, PI * 0.5))
	for i in 7:
		var side7: float = -1.0 if i % 2 == 0 else 1.0
		var cx2: float = side7 * (half_width - 1.9)
		var cz2 := -16.0 - float(i) * 14.0
		if cz2 < end_z + 10.0:
			continue
		_sphere("CoalPile", _rng.randf_range(0.7, 1.0), Vector3(cx2, 0.05, cz2), "dark", Vector3(1.0, 0.5, 1.0))
		for log_i in 6:
			_cyl("FirewoodLog", 0.09, 0.95,
				Vector3(cx2 - side7 * 1.5, 0.1 + float(log_i / 3) * 0.18, cz2 + (float(log_i % 3) - 1.0) * 0.2),
				"weathered_wood", Vector3(0, 0, PI * 0.5))
	# Leaning cart wheels with spokes.
	for i in 5:
		var side8: float = -1.0 if i % 2 == 0 else 1.0
		var wx2: float = side8 * (half_width - 1.3)
		var wz2 := -28.0 - float(i) * 18.0
		if wz2 < end_z + 10.0:
			continue
		_torus("CartWheel", 0.52, 0.62, Vector3(wx2, 0.62, wz2), "weathered_wood", Vector3(0, side8 * 0.25, side8 * 0.14))
		for spoke in 4:
			_box("CartSpoke", Vector3(0.05, 1.1, 0.05), Vector3(wx2, 0.62, wz2), "weathered_wood",
				Vector3(0, side8 * 0.25, float(spoke) * PI * 0.25))
		_cyl("CartHub", 0.11, 0.22, Vector3(wx2, 0.62, wz2), "rusted_metal", Vector3(0, 0, PI * 0.5))

# Distant war: grain-elevator landmark, barrage balloons, flak puffs,
# far factory chimneys — silhouettes that sell the scale of the city.
func _distant_war(half_width: float, end_z: float) -> void:
	# Grain elevator + silos far behind the final objective.
	var gx := half_width + 26.0
	var gz := end_z - 34.0
	_box("GrainElevator", Vector3(14.0, 30.0, 12.0), Vector3(gx, 15.0, gz), "dark_concrete")
	_box("GrainElevatorTop", Vector3(10.0, 6.0, 9.0), Vector3(gx, 32.0, gz), "brick_dark", Vector3(0, 0, 0.03))
	for s in 4:
		_cyl("GrainSilo", 2.6, 22.0, Vector3(gx - 12.0 + float(s) * 5.4, 11.0, gz + 9.0), "plaster")
	# Far factory chimneys on the opposite side.
	for i in 3:
		var cx: float = -half_width - 24.0 - float(i) * 7.0
		var cz := -30.0 - float(i) * 28.0
		_cyl("FarChimney", 1.5, 26.0, Vector3(cx, 13.0, cz), "brick_dark")
		_cyl("FarChimneyBand", 1.62, 1.4, Vector3(cx, 24.5, cz), "poster_cream")
	# Barrage balloons tethered over the ruins.
	for i in 3:
		var side: float = -1.0 if i % 2 == 0 else 1.0
		var bx: float = side * (half_width + _rng.randf_range(16.0, 30.0))
		var bz := -24.0 - float(i) * 34.0
		var by := _rng.randf_range(30.0, 40.0)
		_sphere("BarrageBalloon", 3.4, Vector3(bx, by, bz), "olive", Vector3(1.0, 0.82, 2.1), Vector3(0, _rng.randf_range(0, TAU), 0.05))
		_box("BalloonFin", Vector3(0.14, 2.6, 2.2), Vector3(bx, by - 0.4, bz + 6.4), "olive")
		_cyl("BalloonCable", 0.03, by, Vector3(bx, by * 0.5, bz), "dark", Vector3(0.05, 0, side * 0.04))
	# Frozen flak bursts high over the city.
	for i in 12:
		var fx := _rng.randf_range(-half_width - 30.0, half_width + 30.0)
		var fz := _rng.randf_range(end_z - 20.0, 10.0)
		var fy := _rng.randf_range(44.0, 60.0)
		_sphere("FlakPuff", _rng.randf_range(0.8, 1.4), Vector3(fx, fy, fz), "dark_concrete",
			Vector3(1.25, 0.75, 1.25), Vector3(0, _rng.randf_range(0, TAU), 0))
