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
	city._distant_city_ring(half_width, end_z)
	city._facade_detail(half_width, end_z)
	city._rubble_and_craters(half_width, end_z)
	city._sandbags_and_barricades(half_width, end_z)
	city._props(half_width, end_z)
	city._smoke_columns(half_width, end_z)
	city._phase12_details(half_width, end_z)
	city._overnight_detail(half_width, end_z)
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
	var tones := ["plaster", "brick_dark", "factory_brick", "dark_concrete"]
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

# Second, taller city row behind the skyline + landmarks (church
# tower, factory chimneys, silo) so missions 1-6 sit inside a real
# city, not a single row of ruins. Render-only, static-batched.
func _distant_city_ring(half_width: float, end_z: float) -> void:
	var tones := ["brick_dark"]
	for side in [-1.0, 1.0]:
		var z := 30.0
		while z > end_z - 30.0:
			var depth := _rng.randf_range(12.0, 20.0)
			var h := _rng.randf_range(14.0, 30.0)
			var x: float = side * (half_width + _rng.randf_range(34.0, 46.0))
			var tone: String = tones[_rng.randi() % tones.size()]
			_box("CityRingBuilding", Vector3(13.0, h, depth), Vector3(x, h * 0.5, z - depth * 0.5), tone)
			_box("CityRingRoof", Vector3(13.8, 1.2, depth + 0.8), Vector3(x, h + 0.6, z - depth * 0.5), "brick_dark")
			if _rng.randf() < 0.5:
				_box("CityRingChimney", Vector3(1.4, 3.6, 1.4),
					Vector3(x + _rng.randf_range(-3, 3), h + 2.4, z - depth * 0.5), "brick_dark")
			z -= depth + _rng.randf_range(3.0, 9.0)
	# Far skyline row behind the final objective, taller.
	for i in range(9):
		var h := _rng.randf_range(15.0, 32.0)
		var x: float = -half_width - 26.0 + float(i) * (half_width * 2.0 + 52.0) / 8.0
		_box("CityRingFar", Vector3(14.0, h, 10.0), Vector3(x, h * 0.5, end_z - 38.0), tones[i % tones.size()])
		_box("CityRingFarRoof", Vector3(14.8, 1.2, 10.8), Vector3(x, h + 0.6, end_z - 38.0), "brick_dark")
	# Landmarks: church tower left, factory chimneys + silo right.
	_box("CityChurchTower", Vector3(7.0, 30.0, 7.0), Vector3(-half_width - 30.0, 15.0, end_z * 0.55), "brick_dark")
	_box("CityChurchSpire", Vector3(5.0, 11.0, 5.0), Vector3(-half_width - 30.0, 35.5, end_z * 0.55), "dark_concrete", Vector3(0, 0.78, 0))
	_box("CityChurchNave", Vector3(11.0, 11.0, 20.0), Vector3(-half_width - 30.0, 5.5, end_z * 0.55 - 14.0), "brick_dark")
	for i in range(3):
		_cyl("CityFactoryChimney", 1.9, 42.0 - i * 6.0,
			Vector3(half_width + 38.0 + i * 9.0, (42.0 - i * 6.0) * 0.5, end_z * 0.45 - i * 16.0), "brick_dark")
	_box("CityFactoryHall", Vector3(16.0, 13.0, 44.0), Vector3(half_width + 40.0, 6.5, end_z * 0.45 - 8.0), "brick_dark")
	_cyl("CitySilo", 5.5, 30.0, Vector3(half_width + 34.0, 15.0, end_z * 0.8), "brick_dark")
	_cyl("CitySilo", 5.5, 26.0, Vector3(half_width + 46.0, 13.0, end_z * 0.8), "brick_dark")

# Window holes, exposed floor slabs and broken caps along the corridor
# edges so the street reads as bombed apartment blocks, not blank walls.
func _facade_detail(half_width: float, end_z: float) -> void:
	for side in [-1.0, 1.0]:
		var z := 18.0
		while z > end_z + 4.0:
			var seg := _rng.randf_range(8.0, 12.0)
			var h := _rng.randf_range(5.5, 9.5)
			var x: float = side * (half_width + 2.6)
			var tone: String = ["brick", "plaster", "factory_brick"][_rng.randi() % 3]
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
