extends RefCounted
## Mission 4 Factory District overhaul: ONE connected playable district
## built from original procedural 3D geometry (no reference images were
## available in the workspace; see docs/MISSION_04_REFERENCE_ANALYSIS.md).
## Zones along the existing -Z route, matching mission_04 objectives:
##   Soviet frontline (z 22..6) -> industrial street (6..-22) ->
##   factory exterior + courtyard (-22..-34) -> production hall
##   interior (-34..-74) -> railway yard (-74..-96) ->
##   underground bunker strongpoint (-96..-112).
## Central lane stays traversable; cover is offset. Primitive meshes
## merge in the Phase 9/13 static batcher (40 m cells), so draw calls
## stay bounded on UHD 620. No class_name: preload only, so the
## committed global script class cache stays valid on a fresh clone.

const MATERIAL_LIBRARY = preload("res://scripts/environment/environment_material_library.gd")
const COMBAT_EFFECTS = preload("res://scripts/effects/combat_effects.gd")
const VFX_MANAGER = preload("res://scripts/effects/vfx_manager.gd")

var _root: Node3D
var _count: int = 0

static func build(root: Node3D, half_width: float) -> int:
	var district = load("res://scripts/environment/factory_district.gd").new()
	district._root = root
	district._frontline(half_width)
	district._industrial_street(half_width)
	district._factory_exterior(half_width)
	district._production_hall(half_width)
	district._railway_yard(half_width)
	district._bunker(half_width)
	district._industrial_skyline(half_width)
	district._reference_details(half_width)
	return district._count

# ---------------------------------------------------------------- helpers

func _mat(key: String) -> StandardMaterial3D:
	return MATERIAL_LIBRARY.get_material(StringName(key))

func _box(label: String, size: Vector3, pos: Vector3, key: String, collision := false, rot := Vector3.ZERO) -> void:
	_count += 1
	var holder: Node3D = StaticBody3D.new() if collision else Node3D.new()
	holder.name = label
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
	if collision:
		var shape_node := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		shape_node.shape = shape
		(holder as StaticBody3D).add_child(shape_node)

func _cyl(label: String, radius: float, height: float, pos: Vector3, key: String, collision := false, rot := Vector3.ZERO) -> void:
	_count += 1
	var holder: Node3D = StaticBody3D.new() if collision else Node3D.new()
	holder.name = label
	holder.set_meta("vfx_surface", String(VFX_MANAGER.surface_for_material(key)))
	holder.position = pos
	holder.rotation = rot
	_root.add_child(holder)
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 12
	mi.mesh = mesh
	mi.material_override = _mat(key)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(mi)
	if collision:
		var shape_node := CollisionShape3D.new()
		var shape := CylinderShape3D.new()
		shape.radius = radius
		shape.height = height
		shape_node.shape = shape
		(holder as StaticBody3D).add_child(shape_node)

func _label(text: String, pos: Vector3, size := 48) -> void:
	_count += 1
	var sign := Label3D.new()
	sign.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	sign.name = "FactorySign"
	sign.visibility_range_end = 70.0
	sign.text = text
	sign.position = pos
	sign.font_size = size
	sign.pixel_size = 0.01
	sign.modulate = Color(0.91, 0.82, 0.62)
	sign.outline_size = 8
	_root.add_child(sign)

func _window_grid(label: String, x: float, z0: float, z1: float, rows: int, facing: float) -> void:
	# Dark broken window openings on a wall face at x, spanning z0..z1.
	var cols := maxi(2, int(absf(z1 - z0) / 3.2))
	for row in range(rows):
		for col in range(cols):
			if (row * 7 + col * 3) % 5 == 0:
				continue # shelled-out / boarded opening
			var z := z0 + (z1 - z0) * (float(col) + 0.5) / float(cols)
			_box(label, Vector3(0.14, 1.7, 1.5), Vector3(x + facing * 0.05, 2.4 + float(row) * 2.7, z), "window_dark")

func _sandbag_wall(label: String, center: Vector3, length: float, yaw := 0.0) -> void:
	_box(label, Vector3(length, 0.55, 0.8), center + Vector3(0, 0.28, 0), "mud", true, Vector3(0, yaw, 0))
	_box(label + "Top", Vector3(length * 0.94, 0.45, 0.65), center + Vector3(0, 0.78, 0), "earth", false, Vector3(0, yaw, 0))

func _crate_stack(label: String, pos: Vector3) -> void:
	_box(label, Vector3(1.1, 0.8, 1.1), pos + Vector3(0, 0.4, 0), "weathered_wood", true, Vector3(0, 0.2, 0))
	_box(label + "Top", Vector3(0.9, 0.7, 0.9), pos + Vector3(0.15, 1.15, -0.1), "wood", false, Vector3(0, -0.3, 0))

func _barrels(label: String, pos: Vector3) -> void:
	for i in range(3):
		_cyl(label, 0.32, 0.95, pos + Vector3(float(i % 2) * 0.75, 0.48, float(i / 2) * 0.75), "rusted_metal", true)

# ---------------------------------------------------------------- zones

func _frontline(half_width: float) -> void:
	_label("SOVIET FRONTLINE", Vector3(0, 4.6, 20))
	# Trench line the player spawns behind: parapets with crossing gaps,
	# communication trench boards, dugout, medical + radio posts.
	for x in [-10.2, -5.6, 5.6, 10.2]:
		_sandbag_wall("ZoneFrontlineParapet", Vector3(x, 0, 14.0), 4.2)
	_box("ZoneFrontlineTrenchFloor", Vector3(24.0, 0.12, 2.4), Vector3(0, 0.06, 16.2), "earth")
	for i in range(10):
		_box("TrenchBoard", Vector3(1.6, 0.08, 0.5), Vector3(-10.0 + float(i) * 2.2, 0.14, 16.2), "weathered_wood", false, Vector3(0, 0.05 * float(i % 3 - 1), 0))
	# Dugout shelter (west), medical post (east, red cross), radio post.
	_box("ZoneFrontlineDugout", Vector3(4.6, 2.3, 3.4), Vector3(-half_width + 2.8, 1.15, 18.5), "earth", true)
	_box("DugoutRoof", Vector3(5.0, 0.3, 3.8), Vector3(-half_width + 2.8, 2.45, 18.5), "weathered_wood")
	_box("DugoutDoor", Vector3(0.14, 1.8, 1.1), Vector3(-half_width + 5.15, 0.9, 18.5), "window_dark")
	_box("ZoneFrontlineMedicalPost", Vector3(4.2, 2.4, 3.2), Vector3(half_width - 2.6, 1.2, 18.5), "plaster", true)
	_box("MedicalCrossV", Vector3(0.12, 1.3, 0.42), Vector3(half_width - 4.75, 1.7, 18.5), "poster_red")
	_box("MedicalCrossH", Vector3(0.12, 0.42, 1.3), Vector3(half_width - 4.75, 1.7, 18.5), "poster_red")
	_cyl("RadioMast", 0.06, 6.5, Vector3(half_width - 2.0, 3.25, 10.5), "metal")
	_box("RadioAntennaBar", Vector3(1.8, 0.07, 0.07), Vector3(half_width - 2.0, 6.2, 10.5), "metal")
	_crate_stack("FrontlineAmmoCrates", Vector3(-6.5, 0, 10.0))
	_barrels("FrontlineBarrels", Vector3(6.8, 0, 9.0))
	# Barbed wire entanglements flanking the crossing.
	for side in [-1.0, 1.0]:
		for i in range(4):
			var x: float = side * (5.5 + float(i) * 1.9)
			_cyl("WirePost", 0.05, 1.1, Vector3(x, 0.55, 11.5), "dark", false, Vector3(0.12, 0, side * 0.1))
		_cyl("BarbedWire", 0.03, 6.4, Vector3(side * 8.3, 0.85, 11.5), "dark", false, Vector3(0, 0, PI * 0.5))
		_cyl("BarbedWireLow", 0.03, 6.4, Vector3(side * 8.3, 0.45, 11.5), "dark", false, Vector3(0, 0, PI * 0.5))

func _industrial_street(half_width: float) -> void:
	_label("INDUSTRIAL STREET", Vector3(0, 5.2, 2))
	# Brick factory facades both sides, broken caps, window grids,
	# street lamps, a burned-out truck and a timber barricade.
	for side in [-1.0, 1.0]:
		for seg in range(3):
			var z := -2.0 - float(seg) * 8.0
			var h := 7.5 + float((seg + int(side + 1.0)) % 2) * 2.0
			_box("ZoneStreetFacade", Vector3(5.0, h, 7.6), Vector3(side * (half_width + 2.4), h * 0.5, z), "factory_brick" if seg % 2 == 0 else "brick", true)
			_box("StreetFacadeCap", Vector3(4.6, 0.8, 3.2), Vector3(side * (half_width + 2.2), h + 0.35, z - 1.2), "concrete", false, Vector3(0, 0, side * 0.06))
			_window_grid("StreetWindow", side * (half_width - 0.12), z + 3.4, z - 3.4, 2, -side)
		for i in range(2):
			var z := -6.0 - float(i) * 13.0
			_cyl("StreetLampPost", 0.07, 4.6, Vector3(side * (half_width - 1.4), 2.3, z), "dark")
			_box("StreetLampHead", Vector3(0.5, 0.18, 0.3), Vector3(side * (half_width - 1.7), 4.65, z), "dark", false, Vector3(0, 0, side * 0.35))
	# Burned truck wreck as street cover (west lane).
	_box("ZoneStreetBurnedTruckCab", Vector3(2.2, 1.9, 2.0), Vector3(-6.8, 1.25, -13.0), "rusted_metal", true, Vector3(0, 0.18, 0.02))
	_box("BurnedTruckBed", Vector3(2.3, 1.1, 4.6), Vector3(-6.4, 1.05, -16.6), "dark_concrete", true, Vector3(0, 0.18, 0))
	for dz in [-14.6, -18.2]:
		for dx in [-7.6, -5.4]:
			_cyl("TruckWheel", 0.48, 0.3, Vector3(dx, 0.48, dz), "dark", false, Vector3(0, 0, PI * 0.5))
	_cyl("TruckScorch", 3.0, 0.08, Vector3(-6.6, 0.06, -15.5), "burned")
	# Timber barricade east lane + cover blocks.
	for i in range(4):
		_box("StreetBarricadeBeam", Vector3(0.24, 0.24, 5.0), Vector3(6.6, 0.6 + float(i) * 0.38, -19.0), "weathered_wood", true, Vector3(0.1, 0.85, 0.12))
	_box("StreetCover", Vector3(3.0, 1.15, 0.8), Vector3(4.6, 0.58, -8.0), "concrete", true)
	_box("StreetCover", Vector3(3.0, 1.15, 0.8), Vector3(-4.8, 0.58, -21.0), "brick_dark", true)

func _factory_exterior(half_width: float) -> void:
	# Main factory gate wall across the route with a wide central gate,
	# arched window rows, factory sign, courtyard with crates/barrels.
	_label("ТРАКТОРНЫЙ ЗАВОД", Vector3(0, 8.6, -25.4), 64)
	for side in [-1.0, 1.0]:
		_box("ZoneExteriorGateWall", Vector3(half_width - 3.0, 9.5, 1.0), Vector3(side * (3.0 + (half_width - 3.0) * 0.5), 4.75, -26.0), "factory_brick", true)
		_box("GateTower", Vector3(2.2, 11.5, 2.2), Vector3(side * 4.1, 5.75, -26.0), "brick_dark", true)
		_box("GateTowerCap", Vector3(2.6, 0.6, 2.6), Vector3(side * 4.1, 11.8, -26.0), "concrete")
	_box("GateLintel", Vector3(8.6, 3.2, 1.0), Vector3(0, 7.9, -26.0), "factory_brick", true)
	_box("GateBrokenRoof", Vector3(10.0, 0.5, 3.4), Vector3(-3.0, 10.1, -27.2), "dark_concrete", false, Vector3(0.08, 0, 0.04))
	# Gate wall window openings facing the street (+Z face).
	for side in [-1.0, 1.0]:
		for row in range(2):
			for col in range(3):
				_box("GateWindow", Vector3(1.6, 2.0, 0.14), Vector3(side * (6.2 + float(col) * 2.9), 3.2 + float(row) * 3.1, -25.45), "window_dark")
	# Courtyard between gate and hall.
	_label("FACTORY COURTYARD", Vector3(0, 4.8, -30))
	_crate_stack("ZoneCourtyardCrates", Vector3(-7.5, 0, -30.5))
	_crate_stack("CourtyardCratesB", Vector3(8.2, 0, -32.0))
	_barrels("CourtyardBarrels", Vector3(6.9, 0, -29.0))
	_sandbag_wall("CourtyardSandbags", Vector3(-5.2, 0, -33.0), 4.6)
	_sandbag_wall("CourtyardSandbagsB", Vector3(5.4, 0, -30.0), 4.6)
	_cyl("CourtyardCrater", 2.2, 0.12, Vector3(2.8, 0.07, -31.5), "burned")
	# Water tower silhouette in the courtyard corner.
	_cyl("WaterTowerTank", 1.9, 3.2, Vector3(-half_width + 2.2, 8.6, -31.0), "rusted_metal")
	_cyl("WaterTowerRoof", 2.05, 0.7, Vector3(-half_width + 2.2, 10.5, -31.0), "dark_concrete")
	for dx in [-1.3, 1.3]:
		for dz in [-1.3, 1.3]:
			_cyl("WaterTowerLeg", 0.09, 7.2, Vector3(-half_width + 2.2 + dx, 3.6, -31.0 + dz), "metal")

func _machine(pos: Vector3, yaw: float) -> void:
	# Lathe/press machine: base, bed, drum, motor, control panel, pipe.
	var fwd := Vector3(sin(yaw), 0, cos(yaw))
	var right := Vector3(cos(yaw), 0, -sin(yaw))
	_box("ZoneHallMachine", Vector3(2.6, 1.15, 4.6), pos + Vector3(0, 0.58, 0), "rusted_metal", true, Vector3(0, yaw, 0))
	_box("MachineBed", Vector3(1.5, 0.5, 4.9), pos + Vector3(0, 1.4, 0), "metal", false, Vector3(0, yaw, 0))
	_cyl("MachineDrum", 0.62, 1.7, pos + fwd * 1.5 + Vector3(0, 1.75, 0), "metal", false, Vector3(PI * 0.5, yaw, 0))
	_box("MachineMotor", Vector3(1.1, 1.0, 1.3), pos - fwd * 1.7 + Vector3(0, 1.65, 0), "dark_concrete", false, Vector3(0, yaw, 0))
	_box("MachinePanel", Vector3(0.18, 1.1, 0.9), pos + right * 1.45 + Vector3(0, 1.25, 0), "dark", false, Vector3(0, yaw, 0))
	_cyl("MachinePipe", 0.11, 3.4, pos - right * 1.1 + Vector3(0, 2.6, 0), "metal")

func _production_hall(half_width: float) -> void:
	_label("PRODUCTION HALL", Vector3(0, 6.2, -36))
	# Hall shell: side walls with clerestory windows, steel pillars,
	# roof trusses + broken roof slabs, machinery rows, conveyor,
	# overhead gantry crane, east catwalk, furnace glow at far end.
	for side in [-1.0, 1.0]:
		_box("ZoneHallWall", Vector3(0.8, 9.0, 40.0), Vector3(side * (half_width - 0.4), 4.5, -54.0), "factory_brick", true)
		_window_grid("HallWindow", side * (half_width - 0.85), -38.0, -70.0, 2, -side)
		for i in range(5):
			var z := -38.0 - float(i) * 8.0
			_box("HallPillar", Vector3(0.85, 9.0, 0.85), Vector3(side * 8.6, 4.5, z), "dark_concrete", true)
			_box("PillarBase", Vector3(1.25, 0.7, 1.25), Vector3(side * 8.6, 0.35, z), "concrete", true)
	for i in range(5):
		var z := -38.0 - float(i) * 8.0
		_box("RoofTruss", Vector3(half_width * 2.0 - 1.0, 0.45, 0.4), Vector3(0, 8.7, z), "metal")
		_box("TrussDiagonal", Vector3(9.0, 0.22, 0.22), Vector3(-5.5, 8.15, z), "metal", false, Vector3(0, 0, 0.16))
		_box("TrussDiagonal", Vector3(9.0, 0.22, 0.22), Vector3(5.5, 8.15, z), "metal", false, Vector3(0, 0, -0.16))
		# Broken roof slabs: alternating coverage, holes let light in.
		if i % 2 == 0:
			_box("BrokenRoofSlab", Vector3(11.0, 0.28, 7.4), Vector3(-6.0, 9.15, z - 4.0), "dark_concrete", false, Vector3(0.02, 0, 0.03))
		else:
			_box("BrokenRoofSlab", Vector3(11.0, 0.28, 7.4), Vector3(6.0, 9.15, z - 4.0), "dark_concrete", false, Vector3(-0.02, 0, -0.03))
	# Machinery rows both sides, central aisle + cover.
	for i in range(4):
		var z := -42.0 - float(i) * 8.5
		_machine(Vector3(-9.6, 0, z), 0.06 * float(i % 2))
		_machine(Vector3(9.6, 0, z - 4.0), PI + 0.05 * float(i % 2))
		_box("HallCover", Vector3(3.2, 1.15, 0.8), Vector3(4.4 if i % 2 == 0 else -4.4, 0.58, z - 2.0), "metal", true)
	# Conveyor line west with rollers and crates on top.
	_box("ZoneHallConveyor", Vector3(1.7, 0.32, 34.0), Vector3(-6.2, 1.3, -56.0), "dark_concrete", true)
	for i in range(8):
		_cyl("ConveyorRoller", 0.14, 1.6, Vector3(-6.2, 1.52, -41.0 - float(i) * 4.2), "metal", false, Vector3(0, 0, PI * 0.5))
		_box("ConveyorLeg", Vector3(0.24, 1.3, 0.24), Vector3(-6.2, 0.65, -41.0 - float(i) * 4.2), "metal")
	_crate_stack("ConveyorCrates", Vector3(-6.2, 1.45, -48.0))
	# Overhead gantry crane spanning the hall.
	_box("ZoneHallGantry", Vector3(19.0, 0.8, 1.1), Vector3(0, 7.4, -58.0), "rusted_metal")
	_box("GantryCab", Vector3(1.8, 1.7, 1.8), Vector3(5.5, 6.4, -58.0), "dark_concrete")
	_cyl("GantryCable", 0.03, 3.6, Vector3(-2.5, 5.6, -58.0), "dark")
	_box("GantryHookBlock", Vector3(0.7, 0.9, 0.7), Vector3(-2.5, 3.6, -58.0), "metal")
	# East catwalk with railing + stairs (visual, above machine row).
	_box("ZoneHallCatwalk", Vector3(1.6, 0.18, 30.0), Vector3(11.2, 4.4, -54.0), "metal")
	for i in range(8):
		_cyl("CatwalkRailPost", 0.035, 1.0, Vector3(10.5, 4.95, -41.0 - float(i) * 3.8), "metal")
	_cyl("CatwalkRail", 0.035, 30.0, Vector3(10.5, 5.45, -54.0), "metal", false, Vector3(PI * 0.5, 0, 0))
	for step in range(7):
		_box("CatwalkStair", Vector3(1.4, 0.16, 0.7), Vector3(11.2, 0.5 + float(step) * 0.62, -36.5 - float(step) * 0.75), "metal")
	# Furnace at hall far end with ember glow + chimney pipe.
	_box("ZoneHallFurnace", Vector3(5.5, 4.6, 3.4), Vector3(-8.8, 2.3, -72.5), "brick_dark", true)
	_box("FurnaceMouth", Vector3(2.2, 1.7, 0.2), Vector3(-8.8, 1.35, -70.75), "poster_red")
	_cyl("FurnaceStack", 0.55, 6.0, Vector3(-8.8, 7.4, -72.5), "rusted_metal")
	# Hanging work lamps.
	for i in range(4):
		var z := -42.0 - float(i) * 9.0
		_cyl("LampCable", 0.02, 1.6, Vector3(0, 7.9, z), "dark")
		_cyl("HallLamp", 0.34, 0.3, Vector3(0, 7.05, z), "poster_cream")

func _wagon(label: String, pos: Vector3, key: String) -> void:
	# Railway freight wagon: body, sliding door, roof, bogies, wheels.
	_box(label, Vector3(9.0, 2.7, 2.9), pos + Vector3(0, 2.15, 0), key, true)
	_box(label + "Roof", Vector3(9.3, 0.35, 3.1), pos + Vector3(0, 3.68, 0), "dark_concrete")
	_box(label + "Door", Vector3(2.2, 2.1, 0.14), pos + Vector3(0.6, 2.0, 1.5), "dark")
	_box(label + "DoorB", Vector3(2.2, 2.1, 0.14), pos + Vector3(-0.6, 2.0, -1.5), "dark")
	for dx in [-3.4, 3.4]:
		_box(label + "Bogie", Vector3(2.0, 0.6, 2.2), pos + Vector3(dx, 0.62, 0), "dark", true)
		for wx in [-0.65, 0.65]:
			for wz in [-0.75, 0.75]:
				_cyl(label + "Wheel", 0.42, 0.18, pos + Vector3(dx + wx, 0.42, wz), "metal", false, Vector3(PI * 0.5, 0, 0))

func _railway_yard(half_width: float) -> void:
	_label("RAILWAY YARD", Vector3(0, 5.4, -76))
	# Two track pairs crossing the route, wagons parked east/west with a
	# central crossing gap, loading platform, signal gantry, buffers.
	for track_z in [-82.0, -90.0]:
		for dz in [-0.75, 0.75]:
			_box("ZoneRailTrack", Vector3(half_width * 2.0 + 14.0, 0.14, 0.12), Vector3(0, 0.16, track_z + dz), "metal")
		for i in range(17):
			_box("RailSleeper", Vector3(0.34, 0.09, 2.3), Vector3(-half_width - 5.0 + float(i) * 2.3, 0.07, track_z), "weathered_wood")
	_wagon("ZoneRailWagonWest", Vector3(-9.5, 0, -82.0), "rusted_metal")
	_wagon("ZoneRailWagonEast", Vector3(10.5, 0, -90.0), "dark_concrete")
	_wagon("ZoneRailWagonFar", Vector3(-11.0, 0, -90.0), "brick_dark")
	# Loading platform + crates east, signal gantry over crossing.
	_box("ZoneRailPlatform", Vector3(7.0, 0.9, 3.4), Vector3(half_width - 3.6, 0.45, -86.0), "concrete", true)
	_crate_stack("PlatformCrates", Vector3(half_width - 4.2, 0.9, -85.0))
	_barrels("PlatformBarrels", Vector3(half_width - 2.6, 0.9, -87.4))
	for side in [-1.0, 1.0]:
		_cyl("SignalPost", 0.09, 6.4, Vector3(side * 5.6, 3.2, -86.0), "metal")
	_box("SignalGantry", Vector3(11.6, 0.35, 0.35), Vector3(0, 6.3, -86.0), "metal")
	_box("SignalLampRed", Vector3(0.34, 0.34, 0.2), Vector3(-1.6, 5.8, -86.0), "poster_red")
	_box("SignalLampCream", Vector3(0.34, 0.34, 0.2), Vector3(1.6, 5.8, -86.0), "poster_cream")
	# Buffer stops + scattered rail equipment.
	for entry in [[-5.5, -78.0], [6.0, -94.0]]:
		_box("BufferStop", Vector3(2.2, 1.1, 0.5), Vector3(entry[0], 0.75, entry[1]), "rusted_metal", true, Vector3(0.25, 0, 0))
	_sandbag_wall("RailSandbags", Vector3(-4.8, 0, -86.5), 4.4)
	_sandbag_wall("RailSandbagsB", Vector3(4.9, 0, -79.5), 4.4)

func _bunker(half_width: float) -> void:
	_label("BUNKER STRONGPOINT", Vector3(0, 5.0, -98))
	# Earth-covered concrete bunker west with entrance corridor, MG nest
	# east, anti-tank hedgehogs, final sandbag line before rally point.
	_box("ZoneBunkerMound", Vector3(9.0, 3.4, 7.0), Vector3(-8.6, 1.7, -104.0), "earth", true)
	_box("ZoneBunkerFace", Vector3(7.6, 2.9, 0.7), Vector3(-8.6, 1.45, -100.4), "concrete", true)
	_box("BunkerFiringSlit", Vector3(3.4, 0.55, 0.16), Vector3(-8.6, 1.95, -100.0), "window_dark")
	_box("ZoneBunkerEntrance", Vector3(1.7, 2.3, 0.18), Vector3(-5.6, 1.15, -100.0), "window_dark")
	_box("BunkerEntranceFrame", Vector3(2.3, 0.4, 0.5), Vector3(-5.6, 2.5, -100.1), "dark_concrete")
	# Entrance trench walls guiding into the bunker door.
	_box("BunkerTrenchWall", Vector3(0.5, 1.25, 4.6), Vector3(-7.1, 0.63, -98.2), "earth", true)
	_box("BunkerTrenchWallB", Vector3(0.5, 1.25, 4.6), Vector3(-4.1, 0.63, -98.2), "earth", true)
	_cyl("BunkerVent", 0.22, 1.6, Vector3(-10.5, 4.0, -105.0), "metal")
	# MG nest east: sandbag ring + tripod gun silhouette.
	_sandbag_wall("ZoneBunkerMGNest", Vector3(7.6, 0, -102.0), 5.2)
	_sandbag_wall("MGNestSide", Vector3(5.3, 0, -103.8), 3.6, PI * 0.5)
	_box("MGGunBody", Vector3(0.32, 0.4, 1.7), Vector3(7.6, 1.25, -102.6), "dark")
	_cyl("MGBarrel", 0.045, 1.1, Vector3(7.6, 1.32, -101.4), "metal", false, Vector3(PI * 0.5, 0, 0))
	for dx in [-0.45, 0.45]:
		_cyl("MGTripodLeg", 0.04, 1.15, Vector3(7.6 + dx, 0.58, -102.3), "metal", false, Vector3(0, 0, dx * 0.7))
	# Anti-tank hedgehogs + final line.
	for i in range(6):
		var x := -7.5 + float(i) * 3.0
		if absf(x) < 1.8:
			continue
		_box("ZoneBunkerHedgehog", Vector3(0.28, 1.9, 0.28), Vector3(x, 0.85, -97.5), "metal", true, Vector3(0.55, 0, 0.55))
		_box("HedgehogCross", Vector3(0.28, 1.9, 0.28), Vector3(x, 0.85, -97.5), "metal", false, Vector3(-0.55, 0, -0.55))
	_sandbag_wall("FinalSandbags", Vector3(-5.4, 0, -108.5), 5.0)
	_sandbag_wall("FinalSandbagsB", Vector3(5.6, 0, -108.5), 5.0)
	_crate_stack("BunkerCrates", Vector3(half_width - 2.4, 0, -106.0))
	_barrels("BunkerBarrels", Vector3(-half_width + 2.2, 0, -98.5))

func _industrial_skyline(half_width: float) -> void:
	# Distant industrial skyline: factory blocks + tall chimneys with
	# smoke, beyond both walls and behind the bunker (visual only).
	var blocks := [
		[-30.0, -18.0, 15.0], [31.0, -40.0, 19.0], [-32.0, -66.0, 13.0],
		[30.0, -88.0, 16.0], [-24.0, -122.0, 18.0], [18.0, -126.0, 14.0],
		[0.0, -134.0, 21.0],
	]
	for entry in blocks:
		_box("ZoneSkylineFactory", Vector3(17.0, entry[2], 13.0), Vector3(entry[0], entry[2] * 0.5, entry[1]), "brick_dark")
		_box("SkylineBrokenTop", Vector3(13.0, 1.8, 8.0), Vector3(entry[0] + 1.5, entry[2] + 0.8, entry[1] - 1.0), "dark_concrete", false, Vector3(0, 0, 0.05))
	for entry in [[-26.0, -30.0, 30.0], [27.0, -56.0, 36.0], [-28.0, -96.0, 27.0], [12.0, -130.0, 38.0]]:
		_cyl("ZoneSkylineChimney", 1.9, entry[2], Vector3(entry[0], entry[2] * 0.5, entry[1]), "factory_brick")
		_cyl("ChimneyBand", 2.0, 1.2, Vector3(entry[0], entry[2] - 2.2, entry[1]), "dark_concrete")
		_smoke(Vector3(entry[0], entry[2] + 1.0, entry[1]))
	# Overhead pipe bridge crossing behind the hall.
	_cyl("PipeBridge", 0.42, half_width * 2.0 + 26.0, Vector3(0, 11.5, -76.0), "rusted_metal", false, Vector3(0, 0, PI * 0.5))
	for side in [-1.0, 1.0]:
		_box("PipeBridgeSupport", Vector3(0.7, 11.5, 0.7), Vector3(side * (half_width + 4.0), 5.75, -76.0), "metal")

func _smoke(pos: Vector3) -> void:
	_count += 1
	var particles := CPUParticles3D.new()
	particles.name = "FactoryChimneySmoke"
	particles.position = pos
	particles.amount = 14
	particles.lifetime = 8.0
	particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	particles.emission_sphere_radius = 1.3
	particles.direction = Vector3(0.22, 1.0, 0.04)
	particles.spread = 6.0
	particles.initial_velocity_min = 1.1
	particles.initial_velocity_max = 1.8
	particles.gravity = Vector3.ZERO
	particles.scale_amount_min = 2.4
	particles.scale_amount_max = 4.6
	particles.color = Color(0.17, 0.16, 0.15, 0.32)
	particles.visibility_range_end = 150.0
	particles.fixed_fps = 15
	particles.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var quad := QuadMesh.new()
	quad.size = Vector2(3.6, 3.6)
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = Color(0.17, 0.16, 0.15, 0.32)
	mat.albedo_texture = MATERIAL_LIBRARY.load_texture_runtime("res://assets/textures/environment/particle_soft.png")
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	quad.material = mat
	particles.mesh = quad
	_root.add_child(particles)

# Reference-matched details (2026-12-25, from the 8 inspected images in
# docs/reference_images/): broken chimney pair + rusted gate doors +
# shell hole (exterior), T-34 wreck + ammo crates (courtyard), pipe
# bridge + canvas truck + log pile (street), log revetment + Maxim MG
# (frontline), flat wagon + burning barrels (hall), command-room
# alcove (bunker interior), silos + blast furnace + Volga (skyline).
func _reference_details(half_width: float) -> void:
	# Exterior: broken + intact brick chimney pair behind gate wall.
	_cyl("RefBrokenChimney", 1.5, 13.0, Vector3(-7.0, 6.5, -33.0), "factory_brick")
	_cyl("RefBrokenChimneyRim", 1.62, 0.9, Vector3(-7.0, 13.2, -33.0), "brick_dark")
	_cyl("RefTallChimney", 1.5, 20.0, Vector3(6.5, 10.0, -34.0), "factory_brick")
	_smoke(Vector3(6.5, 20.6, -34.0))
	# Rusted double gate doors swung open + shell hole in facade.
	_box("RefGateDoorL", Vector3(0.16, 4.6, 2.9), Vector3(-3.6, 2.3, -24.2), "rusted_metal", true, Vector3(0, 0.85, 0))
	_box("RefGateDoorR", Vector3(0.16, 4.6, 2.9), Vector3(3.6, 2.3, -24.2), "rusted_metal", true, Vector3(0, -0.85, 0))
	_cyl("RefShellHole", 1.35, 0.18, Vector3(-9.5, 2.2, -25.42), "window_dark", false, Vector3(PI * 0.5, 0, 0))
	_box("RefMineCart", Vector3(1.5, 0.9, 1.1), Vector3(7.8, 0.75, -23.5), "rusted_metal", true, Vector3(0, 0.4, 0))
	# Courtyard T-34 wreck (original procedural): hull, tracks, turret.
	_box("RefT34Hull", Vector3(2.9, 1.05, 6.0), Vector3(-6.4, 1.0, -31.0), "olive", true, Vector3(0, 0.5, 0.02))
	_box("RefT34Turret", Vector3(1.9, 0.8, 2.5), Vector3(-6.2, 1.95, -31.6), "olive", true, Vector3(0, 0.85, 0))
	_cyl("RefT34Barrel", 0.08, 3.6, Vector3(-4.9, 2.05, -33.4), "dark", false, Vector3(PI * 0.5 - 0.06, 0.85, 0))
	for dx in [-1.25, 1.25]:
		_box("RefT34Track", Vector3(0.62, 0.95, 6.2), Vector3(-6.4 + dx, 0.55, -31.0), "dark", true, Vector3(0, 0.5, 0))
	for i in range(3):
		_box("RefAmmoCrate", Vector3(1.25, 0.42, 0.62), Vector3(4.9, 0.22 + float(i) * 0.44, -27.8), "olive", i == 0, Vector3(0, 0.25 * float(i - 1), 0))
	# Street: overhead pipe bridge, canvas-covered truck, log pile.
	_cyl("RefStreetPipeBridge", 0.38, half_width * 2.0 + 8.0, Vector3(0, 7.6, -17.5), "rusted_metal", false, Vector3(0, 0, PI * 0.5))
	_box("RefPipeBridgeTruss", Vector3(half_width * 2.0 + 8.0, 0.3, 0.3), Vector3(0, 6.9, -17.5), "metal")
	for side in [-1.0, 1.0]:
		_box("RefPipeBridgeLeg", Vector3(0.55, 7.6, 0.55), Vector3(side * (half_width - 0.8), 3.8, -17.5), "metal", true)
	_box("RefCanvasTruckCab", Vector3(2.1, 1.85, 1.9), Vector3(7.4, 1.2, -10.5), "olive", true, Vector3(0, -0.12, 0))
	_box("RefCanvasTruckBed", Vector3(2.25, 1.75, 3.9), Vector3(7.7, 1.55, -13.6), "mud", true, Vector3(0, -0.12, 0))
	for i in range(5):
		_cyl("RefLogPile", 0.17, 3.4, Vector3(5.6 + float(i % 3) * 0.38, 0.2 + float(i / 3) * 0.34, -16.2), "weathered_wood", i == 0, Vector3(PI * 0.5, 0.2, 0))
	# Frontline: log revetment + wheeled Maxim MG + log dugout roof.
	for i in range(6):
		_cyl("RefLogRevetment", 0.16, 9.0, Vector3(-8.0, 0.25 + float(i) * 0.3, 12.6), "weathered_wood", false, Vector3(0, 0, PI * 0.5))
		_cyl("RefLogRevetmentR", 0.16, 9.0, Vector3(8.0, 0.25 + float(i) * 0.3, 12.6), "weathered_wood", false, Vector3(0, 0, PI * 0.5))
	_box("RefMaximShield", Vector3(1.15, 0.95, 0.1), Vector3(-4.6, 0.95, 12.9), "olive", true)
	_cyl("RefMaximBarrel", 0.05, 1.25, Vector3(-4.6, 1.12, 12.2), "dark", false, Vector3(PI * 0.5, 0, 0))
	for dx in [-0.62, 0.62]:
		_cyl("RefMaximWheel", 0.42, 0.09, Vector3(-4.6 + dx, 0.42, 13.15), "dark", false, Vector3(0, 0, PI * 0.5))
	for i in range(5):
		_cyl("RefDugoutLogRoof", 0.17, 4.8, Vector3(-half_width + 2.8, 2.72, 17.1 + float(i) * 0.7), "weathered_wood", false, Vector3(0, 0, PI * 0.5))
	# Hall: flat wagon on rails inside + burning barrels.
	_box("RefHallFlatWagon", Vector3(2.7, 0.5, 7.5), Vector3(6.4, 0.85, -62.0), "weathered_wood", true)
	for dz in [-2.6, 2.6]:
		for dx in [-0.85, 0.85]:
			_cyl("RefHallWagonWheel", 0.4, 0.16, Vector3(6.4 + dx, 0.4, -62.0 + dz), "metal", false, Vector3(0, 0, PI * 0.5))
	for entry in [[-4.9, -46.0], [5.2, -70.0]]:
		_cyl("RefBurningBarrel", 0.34, 0.95, Vector3(entry[0], 0.48, entry[1]), "rusted_metal", true)
		COMBAT_EFFECTS.spawn_persistent_fire(_root,
			Vector3(entry[0], 0.95, entry[1]), 0.95, "PersistentFireFactoryBarrel")
	# Bunker interior command-room alcove (open front facing route):
	# concrete shell, ceiling pipes, table + map + red flag, lamp, crates.
	_box("RefBunkerRoomBack", Vector3(0.6, 3.6, 7.0), Vector3(half_width - 0.3, 1.8, -105.0), "concrete", true)
	_box("RefBunkerRoomRoof", Vector3(5.4, 0.5, 7.4), Vector3(half_width - 2.7, 3.85, -105.0), "dark_concrete", true)
	for dz in [-3.4, 3.4]:
		_box("RefBunkerRoomSide", Vector3(5.4, 3.6, 0.5), Vector3(half_width - 2.7, 1.8, -105.0 + dz), "concrete", true)
	_cyl("RefBunkerPipe", 0.14, 6.8, Vector3(half_width - 1.6, 3.35, -105.0), "rusted_metal", false, Vector3(PI * 0.5, 0, 0))
	_box("RefCommandTable", Vector3(1.1, 0.12, 2.6), Vector3(half_width - 2.2, 0.95, -105.0), "weathered_wood", true)
	_box("RefCommandMap", Vector3(0.08, 1.25, 1.7), Vector3(half_width - 0.68, 2.1, -104.2), "poster_cream")
	_box("RefRedFlag", Vector3(0.08, 0.95, 1.35), Vector3(half_width - 0.68, 2.25, -106.3), "poster_red")
	_cyl("RefBunkerLamp", 0.16, 0.3, Vector3(half_width - 2.6, 3.15, -105.0), "poster_cream")
	_crate_stack("RefBunkerRoomCrates", Vector3(half_width - 4.4, 0, -107.6))
	_label("СКЛАД Б/П", Vector3(half_width - 5.6, 2.6, -101.4), 40)
	# Skyline: concrete silos, blast-furnace tower, Volga river plane.
	for i in range(3):
		_cyl("RefSilo", 2.6, 19.0, Vector3(34.0 + float(i) * 5.6, 9.5, -74.0), "concrete")
	_box("RefBlastFurnace", Vector3(7.0, 17.0, 7.0), Vector3(-34.0, 8.5, -52.0), "rusted_metal")
	_box("RefBlastFurnaceTop", Vector3(4.5, 6.0, 4.5), Vector3(-34.0, 20.0, -52.0), "dark_concrete")
	_cyl("RefFurnacePipe", 0.8, 16.0, Vector3(-29.5, 13.0, -52.0), "metal", false, Vector3(0, 0, 0.7))
	_box("RefVolgaRiver", Vector3(46.0, 0.3, 190.0), Vector3(half_width + 48.0, -0.1, -60.0), "water")
