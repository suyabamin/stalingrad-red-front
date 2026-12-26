extends Node3D
## Original Il-2-inspired 3D cockpit, built from primitive geometry in code.
## No reference-mod textures are used (see docs/IL2_COCKPIT_ASSET_AUDIT.md).
## Gauges are named and driven by real flight values via update_cockpit().

var needles := {} # name -> Node3D pivot
var stick_node: Node3D
var throttle_lever: Node3D
var pedal_l: Node3D
var pedal_r: Node3D
var horizon_ball: MeshInstance3D
var compass_card: Node3D
var _mats := {}

func _mat(n: String, c: Color, rough: float = 0.8, emission: float = 0.0) -> StandardMaterial3D:
	if _mats.has(n):
		return _mats[n]
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	if emission > 0.0:
		m.emission_enabled = true
		m.emission = c
		m.emission_energy_multiplier = emission
	_mats[n] = m
	return m

func _box(parent: Node3D, pos: Vector3, size: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = mat
	mi.mesh = mesh
	mi.position = pos
	parent.add_child(mi)
	return mi

func _cyl(parent: Node3D, pos: Vector3, r: float, h: float, mat: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = r
	mesh.bottom_radius = r
	mesh.height = h
	mesh.radial_segments = 20
	mesh.material = mat
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

func _ell(parent: Node3D, pos: Vector3, s: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = 0.5
	mesh.height = 1.0
	mesh.radial_segments = 18
	mesh.rings = 10
	mesh.material = mat
	mi.mesh = mesh
	mi.scale = s * 2.0
	mi.position = pos
	parent.add_child(mi)
	return mi

func _label(parent: Node3D, pos: Vector3, text: String, size: int = 48) -> void:
	var l := Label3D.new()
	l.text = text
	l.font_size = size
	l.pixel_size = 0.00055
	l.modulate = Color(0.92, 0.9, 0.8)
	l.outline_size = 6
	l.position = pos
	parent.add_child(l)

## One round gauge: rim, dark face, tick marks, label, needle pivot.
func _gauge(gname: String, pos: Vector3, label: String, radius: float = 0.085) -> void:
	var metal := _mat("metal", Color(0.35, 0.36, 0.37), 0.4)
	var face := _mat("face", Color(0.06, 0.065, 0.07), 0.35)
	var tick := _mat("tick", Color(0.9, 0.88, 0.78), 0.4)
	_cyl(self, pos, radius, 0.035, metal, Vector3(PI / 2 - 0.18, 0, 0))
	_cyl(self, pos + Vector3(0, 0.004, 0.014), radius * 0.86, 0.038, face, Vector3(PI / 2 - 0.18, 0, 0))
	for i in range(9):
		var a := lerpf(2.25, -2.25, float(i) / 8.0)
		var tp := pos + Vector3(-sin(a) * radius * 0.68, cos(a) * radius * 0.68, 0.036)
		var t := _box(self, tp, Vector3(0.008, radius * 0.22, 0.006), tick)
		t.rotation.z = a
	var pivot := Node3D.new()
	pivot.position = pos + Vector3(0, 0, 0.04)
	pivot.rotation.x = -0.18
	add_child(pivot)
	_box(pivot, Vector3(0, radius * 0.42, 0), Vector3(0.013, radius * 0.95, 0.008), _mat("needle", Color(0.95, 0.85, 0.55), 0.4))
	_ell(pivot, Vector3.ZERO, Vector3(0.016, 0.016, 0.01), metal)
	pivot.rotation.z = 2.25
	needles[gname] = pivot
	_label(self, pos + Vector3(0, -radius - 0.028, 0.04), label, 40)

func _ready() -> void:
	name = "Il2Cockpit"
	var tub := _mat("tub", Color(0.24, 0.29, 0.25), 0.85) # Soviet cockpit green-grey
	var panel := _mat("panel", Color(0.09, 0.1, 0.095), 0.55)
	var leather := _mat("leather", Color(0.3, 0.19, 0.11), 0.9)
	var metal := _mat("metal", Color(0.35, 0.36, 0.37), 0.4)
	# armoured tub: side walls, floor, rear bulkhead, coaming
	for sx in [-0.54, 0.54]:
		_box(self, Vector3(sx, 0.4, 0.05), Vector3(0.09, 0.9, 2.1), tub)
		_box(self, Vector3(sx * 0.92, 0.82, 0.05), Vector3(0.16, 0.06, 2.0), tub) # sill
	_box(self, Vector3(0, 0.0, 0.05), Vector3(1.05, 0.08, 2.1), tub)
	_box(self, Vector3(0, 0.55, 1.12), Vector3(1.05, 1.25, 0.09), tub)
	var coaming := _box(self, Vector3(0, 0.76, -0.78), Vector3(0.95, 0.09, 0.4), _mat("coaming", Color(0.15, 0.14, 0.12), 0.95))
	coaming.rotation.x = 0.3
	# seat, armoured back, headrest, harness
	_box(self, Vector3(0, 0.26, 0.72), Vector3(0.6, 0.14, 0.58), leather)
	var back := _box(self, Vector3(0, 0.72, 1.0), Vector3(0.62, 1.0, 0.13), leather)
	back.rotation.x = 0.14
	_box(self, Vector3(0, 1.3, 1.07), Vector3(0.36, 0.3, 0.15), leather)
	for sx in [-0.16, 0.16]:
		var strap := _box(self, Vector3(sx, 0.78, 0.9), Vector3(0.11, 0.88, 0.04), _mat("harness", Color(0.44, 0.39, 0.25), 0.9))
		strap.rotation.x = 0.14
	# instrument panel (slightly tilted), two rows of named gauges
	var dash := _box(self, Vector3(0, 0.68, -0.56), Vector3(1.04, 0.66, 0.09), panel)
	dash.rotation.x = -0.18
	_gauge("airspeed", Vector3(-0.36, 0.88, -0.5), "KM/H")
	_gauge("horizon", Vector3(-0.12, 0.88, -0.5), "HORIZON")
	_gauge("altimeter", Vector3(0.12, 0.88, -0.5), "ALT M")
	_gauge("rpm", Vector3(0.36, 0.88, -0.5), "RPM")
	_gauge("temp", Vector3(-0.36, 0.58, -0.46), "TEMP C", 0.07)
	_gauge("fuel", Vector3(-0.12, 0.58, -0.46), "FUEL", 0.07)
	_gauge("variometer", Vector3(0.12, 0.58, -0.46), "VARIO", 0.07)
	_gauge("ammo", Vector3(0.36, 0.58, -0.46), "AMMO", 0.07)
	# artificial horizon ball behind its gauge face
	horizon_ball = _ell(self, Vector3(-0.12, 0.88, -0.465), Vector3(0.055, 0.055, 0.02), _mat("horizon", Color(0.35, 0.55, 0.75), 0.3))
	# warning lamps: stall / gear / engine
	for i in range(3):
		var cols := [Color(0.9, 0.15, 0.1), Color(0.2, 0.85, 0.3), Color(0.95, 0.7, 0.15)]
		_ell(self, Vector3(-0.16 + i * 0.16, 0.4, -0.5), Vector3(0.03, 0.03, 0.03), _mat("lamp%d" % i, cols[i], 0.3, 0.7))
	# compass on coaming, card rotates with heading
	_ell(self, Vector3(0.38, 0.94, -0.66), Vector3(0.075, 0.075, 0.075), _mat("compass", Color(0.13, 0.16, 0.18), 0.25))
	compass_card = Node3D.new()
	compass_card.position = Vector3(0.38, 0.94, -0.6)
	add_child(compass_card)
	_box(compass_card, Vector3(0, 0, 0), Vector3(0.012, 0.1, 0.01), _mat("needle", Color(0.95, 0.85, 0.55), 0.4))
	_label(self, Vector3(0.38, 0.83, -0.58), "COMPASS", 36)
	# PBP-1 style reflector gunsight, aligned with forward (-Z) fire direction
	_box(self, Vector3(0, 0.96, -0.8), Vector3(0.1, 0.24, 0.18), panel)
	var glass := _box(self, Vector3(0, 1.14, -0.82), Vector3(0.3, 0.34, 0.014), _glass())
	glass.rotation.x = -0.12
	glass.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.085
	torus.outer_radius = 0.1
	torus.material = _mat("reticle", Color(1, 0.55, 0.2), 0.3, 1.6)
	ring.mesh = torus
	ring.position = Vector3(0, 1.14, -0.81)
	ring.rotation.x = PI / 2.0
	add_child(ring)
	_ell(self, Vector3(0, 1.14, -0.81), Vector3(0.014, 0.014, 0.014), _mat("reticle", Color(1, 0.55, 0.2), 0.3, 1.6))
	# control stick (moves with pitch/roll input)
	stick_node = Node3D.new()
	stick_node.position = Vector3(0, 0.06, 0.14)
	add_child(stick_node)
	_cyl(stick_node, Vector3(0, 0.27, 0), 0.034, 0.56, metal)
	var grip := _box(stick_node, Vector3(0, 0.58, 0), Vector3(0.09, 0.2, 0.13), _mat("grip", Color(0.13, 0.11, 0.09), 0.7))
	grip.rotation.x = 0.25
	_box(stick_node, Vector3(0, 0.64, -0.08), Vector3(0.04, 0.1, 0.04), _mat("trigger", Color(0.7, 0.15, 0.1), 0.4))
	# throttle quadrant, left wall (moves with throttle)
	_box(self, Vector3(-0.47, 0.52, -0.02), Vector3(0.12, 0.16, 0.66), panel)
	_label(self, Vector3(-0.4, 0.66, -0.02), "THROTTLE", 34)
	throttle_lever = Node3D.new()
	throttle_lever.position = Vector3(-0.47, 0.56, 0.2)
	add_child(throttle_lever)
	var lever := _cyl(throttle_lever, Vector3(0, 0.12, 0), 0.024, 0.28, metal)
	lever.rotation.x = 0.5
	_ell(throttle_lever, Vector3(0, 0.24, -0.08), Vector3(0.055, 0.055, 0.055), _mat("grip", Color(0.13, 0.11, 0.09), 0.7))
	# rudder pedals (move with yaw input)
	pedal_l = Node3D.new()
	pedal_l.position = Vector3(-0.2, 0.2, -0.5)
	add_child(pedal_l)
	var pl := _box(pedal_l, Vector3.ZERO, Vector3(0.17, 0.27, 0.05), metal)
	pl.rotation.x = -0.45
	pedal_r = Node3D.new()
	pedal_r.position = Vector3(0.2, 0.2, -0.5)
	add_child(pedal_r)
	var pr := _box(pedal_r, Vector3.ZERO, Vector3(0.17, 0.27, 0.05), metal)
	pr.rotation.x = -0.45
	# side consoles, placards, canopy frame + windscreen, mirror
	for sx in [-0.5, 0.5]:
		_box(self, Vector3(sx, 0.64, 0.38), Vector3(0.1, 0.08, 0.95), panel)
		_box(self, Vector3(sx * 0.9, 0.71, 0.2), Vector3(0.02, 0.17, 0.32), _mat("placard", Color(0.8, 0.77, 0.66), 0.6))
	for z in [-0.8, 0.58]:
		_box(self, Vector3(0, 1.52, z), Vector3(1.0, 0.045, 0.06), tub)
		for sx in [-0.51, 0.51]:
			_box(self, Vector3(sx, 1.15, z), Vector3(0.045, 0.76, 0.06), tub)
	var shield := _box(self, Vector3(0, 1.24, -0.86), Vector3(0.9, 0.62, 0.015), _glass())
	shield.rotation.x = 0.28
	shield.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_box(self, Vector3(0, 1.47, -0.74), Vector3(0.2, 0.08, 0.025), metal) # mirror

func _glass() -> StandardMaterial3D:
	if _mats.has("glass"):
		return _mats["glass"]
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.55, 0.72, 0.8, 0.1)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.roughness = 0.08
	m.metallic = 0.35
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_mats["glass"] = m
	return m

func _set_gauge(gname: String, frac: float) -> void:
	if needles.has(gname):
		(needles[gname] as Node3D).rotation.z = lerpf(2.25, -2.25, clampf(frac, 0.0, 1.0))

## v keys: speed_kmh, alt_m, rpm, temp_c, fuel(0-1), vario_ms, ammo_frac,
## heading_deg, pitch_in, roll_in, yaw_in, throttle, bank, pitch_att
func update_cockpit(v: Dictionary) -> void:
	_set_gauge("airspeed", float(v.get("speed_kmh", 0.0)) / 520.0)
	_set_gauge("altimeter", fmod(float(v.get("alt_m", 0.0)), 1000.0) / 1000.0)
	_set_gauge("rpm", float(v.get("rpm", 0.0)) / 2600.0)
	_set_gauge("temp", float(v.get("temp_c", 0.0)) / 140.0)
	_set_gauge("fuel", float(v.get("fuel", 1.0)))
	_set_gauge("variometer", 0.5 + clampf(float(v.get("vario_ms", 0.0)) / 30.0, -0.5, 0.5))
	_set_gauge("ammo", float(v.get("ammo_frac", 1.0)))
	_set_gauge("horizon", 0.5 + clampf(float(v.get("bank", 0.0)), -1.0, 1.0) * 0.5)
	if horizon_ball:
		horizon_ball.rotation.z = clampf(float(v.get("bank", 0.0)), -1.0, 1.0) * 0.9
		horizon_ball.position.y = 0.88 + clampf(float(v.get("pitch_att", 0.0)), -1.0, 1.0) * 0.035
	if compass_card:
		compass_card.rotation.z = -deg_to_rad(float(v.get("heading_deg", 0.0)))
	if stick_node:
		stick_node.rotation.x = clampf(float(v.get("pitch_in", 0.0)), -1.0, 1.0) * 0.32
		stick_node.rotation.z = clampf(float(v.get("roll_in", 0.0)), -1.0, 1.0) * 0.38
	if throttle_lever:
		throttle_lever.position.z = lerpf(0.2, -0.28, clampf(float(v.get("throttle", 0.0)), 0.0, 1.0))
	var yaw := clampf(float(v.get("yaw_in", 0.0)), -1.0, 1.0)
	if pedal_l:
		pedal_l.position.z = -0.5 - yaw * 0.07
	if pedal_r:
		pedal_r.position.z = -0.5 + yaw * 0.07
