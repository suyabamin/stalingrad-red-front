extends RefCounted
class_name MissionEnvironment
## Procedural, original environments for Missions 2-6. Each mission gets a
## distinct layout identity built from shared materials and primitive
## geometry only (no downloaded/unknown-license assets). Routes run along
## -Z like Mission 01 so objective triggers, encounters, checkpoints and
## the navigation corridor reuse the existing data-driven architecture.

const OBJECTIVE_TRIGGER: PackedScene = preload("res://scenes/missions/objective_trigger.tscn")
const MATERIAL_LIBRARY = preload("res://scripts/environment/environment_material_library.gd")
const AMMO_PICKUP_SCRIPT = preload("res://scripts/interaction/ammo_pickup.gd")
const FLAG_BUILDER = preload("res://scripts/environment/flag_builder.gd")
const DESTROYED_CITY = preload("res://scripts/environment/destroyed_city.gd")

# Route geometry per mission: half-width of the playable corridor and the
# far end of the route. Objective trigger positions live in the mission
# resources and must stay inside these bounds.
const ROUTES := {
	&"ruined_streets": {"half_width": 11.0, "end_z": -104.0},
	&"house_of_resistance": {"half_width": 9.0, "end_z": -96.0},
	&"factory_district": {"half_width": 13.0, "end_z": -112.0},
	&"encirclement": {"half_width": 16.0, "end_z": -120.0},
	&"final_stand": {"half_width": 12.0, "end_z": -100.0},
}

var _root: Node3D
var _definition: MissionDefinition
var _half_width: float = 11.0
var _end_z: float = -104.0
var _box_count: int = 0

static func build(root: Node3D, definition: MissionDefinition) -> MissionEnvironment:
	var env := MissionEnvironment.new()
	env._root = root
	env._definition = definition
	var route: Dictionary = ROUTES.get(definition.environment_id, {"half_width": 11.0, "end_z": -104.0})
	env._half_width = float(route["half_width"])
	env._end_z = float(route["end_z"])
	env._build_ground()
	match definition.environment_id:
		&"ruined_streets":
			env._build_ruined_streets()
		&"house_of_resistance":
			env._build_house()
		&"factory_district":
			env._build_factory()
		&"encirclement":
			env._build_encirclement()
		&"final_stand":
			env._build_final_stand()
		_:
			env._build_ruined_streets()
	# Phase 7: German party flag at the far (German-held) end.
	var flag := FLAG_BUILDER.build_party_flag(2.8, 1.75)
	flag.position = Vector3(-env._half_width + 2.2, 3.2, env._end_z + 14.0)
	flag.rotation.y = 0.3
	root.add_child(flag)
	# Phase 10: destroyed-city dressing over every mission route.
	DESTROYED_CITY.dress(root, env._half_width, env._end_z, 1942 + int(absf(env._end_z)))
	env._build_perimeter()
	env._build_navigation()
	env._build_objective_triggers()
	env._add_ammo_pickups()
	return env

func get_box_count() -> int:
	return _box_count

# ---------------------------------------------------------------- helpers

func _material(key: String) -> StandardMaterial3D:
	return MATERIAL_LIBRARY.get_material(StringName(key))

func _box(label: String, size: Vector3, position: Vector3, material_key: String, collision := true, rotation := Vector3.ZERO) -> void:
	_box_count += 1
	var holder: Node3D = StaticBody3D.new() if collision else Node3D.new()
	holder.name = label
	_root.add_child(holder)
	holder.position = position
	holder.rotation = rotation
	var mesh_instance := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh_instance.mesh = mesh
	mesh_instance.material_override = _material(material_key)
	holder.add_child(mesh_instance)
	if collision:
		var shape_node := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		shape_node.shape = shape
		(holder as StaticBody3D).add_child(shape_node)

func _cylinder(label: String, radius: float, height: float, position: Vector3, material_key: String, collision := true) -> void:
	_box_count += 1
	var holder: Node3D = StaticBody3D.new() if collision else Node3D.new()
	holder.name = label
	_root.add_child(holder)
	holder.position = position
	var mesh_instance := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 12
	mesh_instance.mesh = mesh
	mesh_instance.material_override = _material(material_key)
	holder.add_child(mesh_instance)
	if collision:
		var shape_node := CollisionShape3D.new()
		var shape := CylinderShape3D.new()
		shape.radius = radius
		shape.height = height
		shape_node.shape = shape
		(holder as StaticBody3D).add_child(shape_node)

func _label(text: String, position: Vector3) -> void:
	var sign := Label3D.new()
	sign.visibility_range_end = 55.0
	sign.text = text
	sign.position = position
	sign.font_size = 48
	sign.pixel_size = 0.008
	sign.modulate = Color(0.91, 0.78, 0.54)
	sign.outline_size = 8
	_root.add_child(sign)

func _cover_row(z: float, material_key: String, gap_x: float) -> void:
	# Two cover blocks with a readable gap so the route never dead-ends.
	_box("CoverBlock", Vector3(3.2, 1.15, 0.7), Vector3(gap_x - 4.4, 0.58, z), material_key)
	_box("CoverBlock", Vector3(3.2, 1.15, 0.7), Vector3(gap_x + 4.4, 0.58, z), material_key)

func _rubble(z_start: float, count: int, spacing: float) -> void:
	var tones := ["concrete", "dark_concrete", "brick_dark"]
	for i in range(count):
		var side := -1.0 if i % 2 == 0 else 1.0
		var x := side * (_half_width - 2.2 - float(i % 3) * 0.7)
		var dims := Vector3(0.7 + float(i % 3) * 0.3, 0.35 + float(i % 3) * 0.22, 0.65 + float(i % 4) * 0.2)
		_box("Rubble", dims, Vector3(x, dims.y * 0.5, z_start - float(i) * spacing), tones[i % tones.size()], true, Vector3(0.06, float(i) * 0.51, 0.03))

# ---------------------------------------------------------------- shared

func _build_ground() -> void:
	var length := 34.0 - _end_z + 16.0
	var center_z := (34.0 + _end_z - 16.0) * 0.5
	_box("MissionGround", Vector3(_half_width * 2.0 + 26.0, 1.0, length), Vector3(0, -0.5, center_z), "earth")
	_box("MissionRoad", Vector3(_half_width * 1.15, 0.1, length - 10.0), Vector3(0, 0.05, center_z), "road", false)

func _build_perimeter() -> void:
	# Invisible-feeling bounds: low ruined walls at the corridor edges and
	# a solid end wall behind the final objective.
	var length := 34.0 - _end_z
	var center_z := (34.0 + _end_z) * 0.5
	for side in [-1.0, 1.0]:
		_box("PerimeterWall", Vector3(1.0, 3.2, length), Vector3(side * (_half_width + 0.5), 1.6, center_z), "brick_dark")
	_box("EndWall", Vector3(_half_width * 2.0 + 2.0, 4.0, 1.0), Vector3(0, 2.0, _end_z - 2.0), "brick_dark")
	_box("StartWall", Vector3(_half_width * 2.0 + 2.0, 4.0, 1.0), Vector3(0, 2.0, 33.0), "brick_dark")

func _build_navigation() -> void:
	var w := _half_width - 0.8
	var nav_mesh := NavigationMesh.new()
	nav_mesh.vertices = PackedVector3Array([
		Vector3(-w, 0.08, _end_z), Vector3(-w, 0.08, 32.0),
		Vector3(w, 0.08, 32.0), Vector3(w, 0.08, _end_z),
	])
	nav_mesh.polygons = [PackedInt32Array([0, 1, 2, 3])]
	var region := NavigationRegion3D.new()
	region.name = "MissionNavigation"
	region.navigation_mesh = nav_mesh
	_root.add_child(region)

func _build_objective_triggers() -> void:
	for index in range(_definition.objectives.size()):
		var trigger := OBJECTIVE_TRIGGER.instantiate() as ObjectiveTrigger
		if trigger == null:
			push_error("Mission objective trigger scene has the wrong root type.")
			return
		var objective := _definition.objectives[index]
		trigger.name = "ObjectiveTrigger%02d" % (index + 1)
		trigger.objective_id = objective.objective_id
		trigger.marker_label = "OBJECTIVE %d" % (index + 1)
		trigger.position = objective.trigger_position
		_root.add_child(trigger)

func _add_ammo_pickups() -> void:
	var objectives := _definition.objectives
	for index in range(objectives.size()):
		if index % 2 != 0:
			continue
		var pos := objectives[index].trigger_position
		var pickup := StaticBody3D.new()
		pickup.name = "AmmoPickup%02d" % (index + 1)
		pickup.set_script(AMMO_PICKUP_SCRIPT)
		pickup.position = Vector3(clampf(pos.x + 4.5, -_half_width + 1.5, _half_width - 1.5), 0.0, pos.z + 3.0)
		_root.add_child(pickup)

# ---------------------------------------------------------------- missions

func _build_ruined_streets() -> void:
	_label("THE RUINED STREETS", Vector3(0, 5.6, 18))
	var tones := ["brick", "concrete", "brick_dark", "dark_concrete"]
	for section in range(7):
		var z := 8.0 - float(section) * 15.0
		for side in [-1.0, 1.0]:
			var h := 6.5 + float((section + int(side + 1.0)) % 3) * 1.4
			_box("StreetFacade", Vector3(7.0, h, 12.0), Vector3(side * (_half_width + 3.6), h * 0.5, z), tones[(section + int(side + 1.0)) % tones.size()])
			_box("BrokenCap", Vector3(4.5, 0.9, 2.6), Vector3(side * (_half_width + 2.4), h + 0.45, z - 1.5), "concrete", true, Vector3(0, 0, side * 0.07))
		_cover_row(z - 6.0, "concrete" if section % 2 == 0 else "brick_dark", -2.5 if section % 2 == 0 else 2.5)
	# Wrecked tram silhouette across the mid-street (original primitive build).
	_box("TramBody", Vector3(3.0, 2.6, 9.0), Vector3(-5.2, 1.55, -52), "rusted_metal")
	_box("TramRoof", Vector3(3.2, 0.35, 9.2), Vector3(-5.2, 3.0, -52), "dark_concrete")
	for dz in [-3.4, 3.4]:
		_cylinder("TramWheel", 0.5, 0.35, Vector3(-5.2, 0.5, -52 + dz), "metal")
	_rubble(12.0, 22, 4.6)

func _build_house() -> void:
	_label("HOUSE OF RESISTANCE", Vector3(0, 5.6, 18))
	# A defended apartment block: sequential rooms with alternating door
	# gaps, interior cover, a stairwell visual and a courtyard at the end.
	var room_z := [6.0, -14.0, -34.0, -54.0, -74.0]
	for i in range(room_z.size()):
		var z: float = room_z[i]
		var door_x := -4.5 if i % 2 == 0 else 4.5
		# Cross wall with a door gap at door_x.
		var left_w := (door_x - 1.4) + _half_width
		var right_w := _half_width - (door_x + 1.4)
		_box("RoomWall", Vector3(left_w, 4.2, 0.6), Vector3(-_half_width + left_w * 0.5, 2.1, z), "brick")
		_box("RoomWall", Vector3(right_w, 4.2, 0.6), Vector3(_half_width - right_w * 0.5, 2.1, z), "brick")
		_box("DoorLintel", Vector3(2.8, 1.4, 0.6), Vector3(door_x, 3.5, z), "brick_dark")
		# Interior cover: overturned furniture blocks and a fallen beam.
		_box("RoomCover", Vector3(2.6, 1.05, 0.8), Vector3(-door_x * 0.7, 0.53, z - 6.0), "weathered_wood")
		_box("RoomCover", Vector3(0.8, 1.3, 2.4), Vector3(door_x * 0.55, 0.65, z - 11.0), "concrete")
		_box("FallenBeam", Vector3(0.3, 0.3, 5.5), Vector3(0, 0.35, z - 8.5), "wood", true, Vector3(0.05, 0.35, 0.04))
		# Upper-storey shell above each room (visual identity, no fake access).
		_box("UpperShell", Vector3(_half_width * 2.0, 0.5, 0.6), Vector3(0, 6.4, z), "brick_dark", false)
	for side in [-1.0, 1.0]:
		_box("HouseSideWall", Vector3(0.6, 7.0, 96.0), Vector3(side * _half_width, 3.5, -38), "brick")
	# Stairwell visual beside the third room.
	for step in range(8):
		_box("StairStep", Vector3(2.2, 0.28, 0.9), Vector3(_half_width - 1.6, 0.14 + float(step) * 0.32, -40.0 - float(step) * 0.95), "concrete")
	_rubble(16.0, 12, 7.0)

func _build_factory() -> void:
	_label("FACTORY DISTRICT", Vector3(0, 6.4, 18))
	# Industrial hall: pillar rows, machinery blocks, conveyor line,
	# chimneys and a gantry visual over the route.
	for row in range(6):
		var z := 2.0 - float(row) * 18.0
		for side in [-1.0, 1.0]:
			_box("FactoryPillar", Vector3(1.1, 8.5, 1.1), Vector3(side * 7.5, 4.25, z), "dark_concrete")
			_box("MachineBlock", Vector3(3.4, 1.7, 5.5), Vector3(side * 9.8, 0.85, z - 7.0), "rusted_metal")
			_cylinder("MachineDrum", 0.85, 2.4, Vector3(side * 6.2, 1.2, z - 12.0), "metal")
		_box("GantryBeam", Vector3(16.5, 0.6, 0.8), Vector3(0, 7.6, z), "metal", false)
		_cover_row(z - 9.0, "metal", 3.0 if row % 2 == 0 else -3.0)
	# Conveyor line down the west side.
	_box("Conveyor", Vector3(1.6, 0.35, 78.0), Vector3(-10.8, 1.25, -42), "dark_concrete")
	for i in range(9):
		_box("ConveyorLeg", Vector3(0.25, 1.25, 0.25), Vector3(-10.8, 0.63, -6.0 - float(i) * 9.0), "metal")
	# Chimneys outside the hall walls.
	for entry in [[-17.0, -24.0, 17.0], [17.5, -58.0, 21.0], [-17.5, -88.0, 14.0]]:
		_cylinder("Chimney", 1.7, entry[2], Vector3(entry[0], entry[2] * 0.5, entry[1]), "brick_dark", false)
	_rubble(14.0, 16, 6.4)

func _build_encirclement() -> void:
	_label("ENCIRCLEMENT", Vector3(0, 5.6, 18))
	# Open steppe battlefield: trench lines, earth berms, scattered
	# wreck silhouettes and long sight lines. Wider corridor, bigger waves.
	for line in range(5):
		var z := -2.0 - float(line) * 22.0
		# Trench parapet segments with crossing gaps.
		for seg in range(4):
			var x := -12.0 + float(seg) * 8.0
			if seg == line % 4:
				continue
			_box("TrenchParapet", Vector3(6.4, 1.05, 0.9), Vector3(x, 0.53, z), "mud")
		_box("TrenchFloor", Vector3(30.0, 0.12, 2.2), Vector3(0, 0.06, z + 1.6), "earth", false)
	for entry in [[-9.0, -30.0, 0.4], [10.0, -62.0, -0.3], [-7.0, -92.0, 0.9]]:
		# Knocked-out armoured vehicle silhouette (original primitives).
		_box("WreckHull", Vector3(3.1, 1.15, 6.2), Vector3(entry[0], 0.85, entry[1]), "rusted_metal", true, Vector3(0, entry[2], 0.03))
		_box("WreckTurret", Vector3(1.9, 0.85, 2.4), Vector3(entry[0], 1.85, entry[1] - 0.4), "dark_concrete", true, Vector3(0, entry[2] + 0.5, 0))
		_cylinder("WreckBarrel", 0.09, 3.4, Vector3(entry[0] + 1.6, 1.9, entry[1] - 2.6), "metal", false)
	for i in range(14):
		var side := -1.0 if i % 2 == 0 else 1.0
		_box("EarthBerm", Vector3(3.6, 0.8, 1.4), Vector3(side * (5.0 + float(i % 3) * 2.4), 0.4, -8.0 - float(i) * 7.6), "earth", true, Vector3(0, side * 0.18, 0))
	_rubble(16.0, 18, 6.8)

func _build_final_stand() -> void:
	_label("THE FINAL STAND", Vector3(0, 5.6, 18))
	# Layered defensive position: sandbag lines, a strongpoint building,
	# anti-tank obstacles and a final rally courtyard.
	for line in range(4):
		var z := -6.0 - float(line) * 20.0
		for seg in range(3):
			var x := -7.5 + float(seg) * 7.5
			if seg == (line + 1) % 3:
				continue
			_box("SandbagLine", Vector3(5.6, 1.15, 0.85), Vector3(x, 0.58, z), "mud")
			_box("SandbagTop", Vector3(5.2, 0.4, 0.7), Vector3(x, 1.35, z), "earth")
	for i in range(10):
		var side := -1.0 if i % 2 == 0 else 1.0
		_box("AntiTankObstacle", Vector3(0.35, 1.7, 0.35), Vector3(side * (3.5 + float(i % 3) * 2.2), 0.85, -16.0 - float(i) * 8.2), "metal", true, Vector3(0.5, 0, side * 0.5))
	# Strongpoint: two-storey shell with firing-step cover inside.
	_box("StrongpointBack", Vector3(15.0, 6.5, 0.7), Vector3(0, 3.25, -88), "brick")
	for side in [-1.0, 1.0]:
		_box("StrongpointSide", Vector3(0.7, 6.5, 12.0), Vector3(side * 7.5, 3.25, -82), "brick")
		_box("FiringStep", Vector3(4.2, 1.0, 0.8), Vector3(side * 4.2, 0.5, -80), "concrete")
	_box("StrongpointRoofSlab", Vector3(15.0, 0.5, 5.0), Vector3(0, 6.7, -85.5), "dark_concrete", false, Vector3(0.04, 0, 0.02))
	_rubble(14.0, 20, 5.2)
