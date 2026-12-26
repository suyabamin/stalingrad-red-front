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
var detail_count := 0 # small detail pieces added (rivets, switches, cables...)
var _rivets: Array[Vector3] = []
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

## One round gauge: rim, dark face, ticks, numbers, bezel screws, needle.
func _gauge(gname: String, pos: Vector3, label: String, radius: float = 0.085, nums: Array = []) -> void:
	var metal := _mat("metal", Color(0.35, 0.36, 0.37), 0.4)
	var face := _mat("face", Color(0.06, 0.065, 0.07), 0.35)
	var tick := _mat("tick", Color(0.9, 0.88, 0.78), 0.4)
	_cyl(self, pos, radius, 0.035, metal, Vector3(PI / 2 - 0.18, 0, 0))
	_cyl(self, pos + Vector3(0, 0.004, 0.014), radius * 0.86, 0.038, face, Vector3(PI / 2 - 0.18, 0, 0))
	for i in range(25): # minor ticks
		var a := lerpf(2.25, -2.25, float(i) / 24.0)
		var major := i % 3 == 0
		var tp := pos + Vector3(-sin(a) * radius * 0.7, cos(a) * radius * 0.7, 0.036)
		var t := _box(self, tp, Vector3(0.007 if major else 0.004, radius * (0.2 if major else 0.1), 0.006), tick)
		t.rotation.z = a
		detail_count += 1
	for i in range(4): # red warning arc at top of scale
		var a := lerpf(-1.7, -2.2, float(i) / 3.0)
		var tp := pos + Vector3(-sin(a) * radius * 0.78, cos(a) * radius * 0.78, 0.036)
		var t := _box(self, tp, Vector3(0.01, radius * 0.14, 0.006), _mat("redmark", Color(0.8, 0.16, 0.1), 0.4))
		t.rotation.z = a
	for i in range(nums.size()): # printed numbers around the dial
		var a := lerpf(2.25, -2.25, float(i) / maxf(1.0, float(nums.size() - 1)))
		_label(self, pos + Vector3(-sin(a) * radius * 0.48, cos(a) * radius * 0.48, 0.04), str(nums[i]), 30)
	for sx in [-1.0, 1.0]: # bezel screws
		for sy in [-1.0, 1.0]:
			_rivets.append(pos + Vector3(sx * radius * 0.92, sy * radius * 0.92, 0.03))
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
	var tub := _mat("tub", Color(0.36, 0.42, 0.3), 0.8) # Soviet cockpit green-grey
	var panel := _mat("panel", Color(0.05, 0.055, 0.05), 0.5)
	var leather := _mat("leather", Color(0.3, 0.19, 0.11), 0.9)
	var metal := _mat("metal", Color(0.35, 0.36, 0.37), 0.4)
	# armoured tub: side walls, floor, rear bulkhead, coaming
	for sx in [-0.54, 0.54]:
		_box(self, Vector3(sx, 0.45, 0.05), Vector3(0.09, 1.05, 2.1), tub)
		_box(self, Vector3(sx * 0.92, 0.98, 0.05), Vector3(0.18, 0.07, 2.0), tub) # sill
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
	var dash := _box(self, Vector3(0, 0.72, -0.56), Vector3(1.14, 0.82, 0.09), panel)
	dash.rotation.x = -0.18
	# centre cluster (reference: airspeed / horizon / climb on top row)
	_gauge("airspeed", Vector3(-0.2, 0.94, -0.5), "KM/H", 0.095, ["0","1","2","3","4","5"])
	_gauge("horizon", Vector3(0.02, 0.94, -0.5), "HORIZON", 0.095)
	_gauge("variometer", Vector3(0.24, 0.94, -0.5), "CLIMB", 0.085, ["-","0","+"])
	_gauge("altimeter", Vector3(-0.2, 0.68, -0.46), "ALT M", 0.08, ["0","2","4","6","8"])
	_gauge("turn", Vector3(0.24, 0.68, -0.46), "TURN", 0.085)
	# left column
	_gauge("oxygen", Vector3(-0.46, 0.9, -0.5), "OXY", 0.062)
	_gauge("clock", Vector3(-0.46, 0.68, -0.46), "CLOCK", 0.07)
	_gauge("trim", Vector3(-0.46, 0.47, -0.43), "TRIM", 0.055)
	# right column (reference: big RPM top right, boost/oil/rad below)
	_gauge("rpm", Vector3(0.47, 0.96, -0.5), "RPM x100", 0.09, ["0","5","10","15","20","25"])
	_gauge("boost", Vector3(0.47, 0.74, -0.46), "BOOST", 0.062)
	_gauge("temp", Vector3(0.4, 0.54, -0.43), "OIL C", 0.055, ["0","70","140"])
	_gauge("radtemp", Vector3(0.53, 0.54, -0.43), "RAD C", 0.055)
	# bottom row
	_gauge("fuel", Vector3(-0.2, 0.44, -0.42), "FUEL", 0.06, ["0","1/2","F"])
	_gauge("ammo", Vector3(0.02, 0.44, -0.42), "AMMO", 0.06, ["0","1/2","F"])
	_gauge("pressure", Vector3(-0.34, 0.44, -0.42), "PRESS", 0.05)
	# placards + switches like reference panel
	for px in [-0.34, 0.36]:
		_box(self, Vector3(px, 1.08, -0.52), Vector3(0.2, 0.07, 0.015), _mat("placard", Color(0.78, 0.74, 0.62), 0.6))
	for i in range(6):
		_ell(self, Vector3(-0.42 + i * 0.17, 0.34, -0.44), Vector3(0.02, 0.02, 0.02), metal)
	# artificial horizon ball behind its gauge face
	horizon_ball = _ell(self, Vector3(0.02, 0.94, -0.465), Vector3(0.06, 0.06, 0.02), _mat("horizon", Color(0.35, 0.55, 0.75), 0.3))
	# warning lamps: stall / gear / engine
	for i in range(3):
		var cols := [Color(0.9, 0.15, 0.1), Color(0.2, 0.85, 0.3), Color(0.95, 0.7, 0.15)]
		_ell(self, Vector3(0.36 + i * 0.09, 0.44, -0.44), Vector3(0.03, 0.03, 0.03), _mat("lamp%d" % i, cols[i], 0.3, 0.7))
	# compass on coaming, card rotates with heading
	_ell(self, Vector3(0, 0.3, -0.34), Vector3(0.075, 0.075, 0.075), _mat("compass", Color(0.13, 0.16, 0.18), 0.25))
	compass_card = Node3D.new()
	compass_card.position = Vector3(0, 0.3, -0.27)
	add_child(compass_card)
	_box(compass_card, Vector3(0, 0, 0), Vector3(0.012, 0.1, 0.01), _mat("needle", Color(0.95, 0.85, 0.55), 0.4))
	_label(self, Vector3(0, 0.19, -0.27), "COMPASS", 32)
	# PBP-1 style reflector gunsight, aligned with forward (-Z) fire direction
	_cyl(self, Vector3(0, 1.12, -0.78), 0.11, 0.16, panel)
	_cyl(self, Vector3(0, 1.0, -0.78), 0.085, 0.14, _mat("grip", Color(0.13, 0.11, 0.09), 0.7))
	_box(self, Vector3(0, 0.9, -0.72), Vector3(0.14, 0.14, 0.22), panel)
	for sx in [-0.13, 0.13]:
		var hood := _box(self, Vector3(sx, 1.3, -0.8), Vector3(0.025, 0.22, 0.16), panel)
		hood.rotation.z = -sx * 1.4
	var glass := _box(self, Vector3(0, 1.3, -0.82), Vector3(0.3, 0.34, 0.014), _glass())
	glass.rotation.x = -0.12
	glass.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.1
	torus.outer_radius = 0.108
	torus.material = _mat("reticle", Color(1, 0.9, 0.6), 0.3, 1.4)
	ring.mesh = torus
	ring.position = Vector3(0, 1.3, -0.81)
	ring.rotation.x = PI / 2.0
	add_child(ring)
	_ell(self, Vector3(0, 1.3, -0.81), Vector3(0.014, 0.014, 0.014), _mat("reticle", Color(1, 0.9, 0.6), 0.3, 1.4))
	# control stick (moves with pitch/roll input)
	stick_node = Node3D.new()
	stick_node.position = Vector3(0, 0.02, -0.02)
	add_child(stick_node)
	_cyl(stick_node, Vector3(0, 0.27, 0), 0.034, 0.56, metal)
	var ring_grip := MeshInstance3D.new()
	var grip_torus := TorusMesh.new()
	grip_torus.inner_radius = 0.085
	grip_torus.outer_radius = 0.115
	grip_torus.material = _mat("grip", Color(0.16, 0.15, 0.14), 0.65)
	ring_grip.mesh = grip_torus
	ring_grip.position = Vector3(0, 0.62, 0)
	ring_grip.rotation.x = 0.35
	stick_node.add_child(ring_grip)
	_box(stick_node, Vector3(0, 0.72, -0.03), Vector3(0.045, 0.1, 0.05), metal)
	_box(stick_node, Vector3(0, 0.66, -0.1), Vector3(0.04, 0.1, 0.04), _mat("trigger", Color(0.7, 0.15, 0.1), 0.4))
	# throttle quadrant, left wall (moves with throttle)
	_box(self, Vector3(-0.47, 0.52, -0.02), Vector3(0.12, 0.16, 0.66), panel)
	_label(self, Vector3(-0.4, 0.66, -0.02), "THROTTLE", 34)
	throttle_lever = Node3D.new()
	throttle_lever.position = Vector3(-0.47, 0.56, 0.2)
	add_child(throttle_lever)
	var lever := _cyl(throttle_lever, Vector3(0, 0.12, 0), 0.024, 0.28, metal)
	lever.rotation.x = 0.5
	_ell(throttle_lever, Vector3(0, 0.24, -0.08), Vector3(0.06, 0.05, 0.09), _mat("yellow", Color(0.85, 0.65, 0.15), 0.5))
	# rudder pedals (move with yaw input)
	pedal_l = Node3D.new()
	pedal_l.position = Vector3(-0.2, 0.2, -0.5)
	add_child(pedal_l)
	var pl := _box(pedal_l, Vector3.ZERO, Vector3(0.19, 0.3, 0.04), tub)
	pl.rotation.x = -0.45
	pedal_r = Node3D.new()
	pedal_r.position = Vector3(0.2, 0.2, -0.5)
	add_child(pedal_r)
	var pr := _box(pedal_r, Vector3.ZERO, Vector3(0.19, 0.3, 0.04), tub)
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
	# arched coaming over panel (reference green arch) + rivets on frame
	for i in range(9):
		var t := float(i) / 8.0
		var ax := lerpf(-0.56, 0.56, t)
		var ay := 1.0 + sin(t * PI) * 0.07
		var seg := _box(self, Vector3(ax, ay, -0.62), Vector3(0.16, 0.05, 0.22), tub)
		seg.rotation.z = cos(t * PI) * 0.28
	for sx in [-0.51, 0.51]:
		for i in range(7):
			_ell(self, Vector3(sx, 0.86 + i * 0.11, -0.8), Vector3(0.016, 0.016, 0.016), metal)
		# side console levers, trim wheel, placard (reference side walls)
		_cyl(self, Vector3(sx * 0.94, 0.52, 0.45), 0.09, 0.04, panel, Vector3(0, 0, PI / 2))
		for i in range(3):
			var lv := _cyl(self, Vector3(sx * 0.92, 0.72, 0.05 + i * 0.22), 0.016, 0.2, metal)
			lv.rotation.x = 0.4
			_ell(self, Vector3(sx * 0.92, 0.82, -0.03 + i * 0.22), Vector3(0.032, 0.032, 0.032), _mat("grip", Color(0.13, 0.11, 0.09), 0.7))
	_box(self, Vector3(0, 1.47, -0.74), Vector3(0.2, 0.08, 0.025), metal) # mirror
	_details()

## --- detail pass: rivets, switches, placards, cables, wear (original) ---
func _seg(a: Vector3, b: Vector3, r: float, mat: Material) -> void:
	var d := b - a
	var mi := _cyl(self, (a + b) * 0.5, r, d.length(), mat)
	mi.look_at_from_position((a + b) * 0.5, b, Vector3.UP)
	mi.rotation_degrees.x += 90.0
	detail_count += 1

func _cable(pts: Array, r: float, mat: Material) -> void:
	for i in range(pts.size() - 1):
		_seg(pts[i], pts[i + 1], r, mat)

func _placard(pos: Vector3, size: Vector2, title: String, lines: Array, rot_y: float = 0.0) -> void:
	var holder := Node3D.new()
	holder.position = pos
	holder.rotation.y = rot_y
	add_child(holder)
	_box(holder, Vector3.ZERO, Vector3(size.x, size.y, 0.012), _mat("placard", Color(0.8, 0.77, 0.66), 0.6))
	_label(holder, Vector3(0, size.y * 0.32, 0.012), title, 34)
	for i in range(lines.size()):
		_label(holder, Vector3(0, size.y * 0.05 - i * 0.035, 0.012), str(lines[i]), 26)
	for sx in [-1.0, 1.0]:
		for sy in [-1.0, 1.0]:
			_rivets.append(pos + Vector3(sx * size.x * 0.44, sy * size.y * 0.4, 0.01).rotated(Vector3.UP, rot_y))
	detail_count += 1

func _toggle(pos: Vector3, on: bool) -> void:
	_cyl(self, pos, 0.016, 0.02, _mat("metal", Color(0.35, 0.36, 0.37), 0.4), Vector3(PI / 2 - 0.18, 0, 0))
	var lever := _cyl(self, pos + Vector3(0, 0.018 if on else -0.018, 0.035), 0.007, 0.055, _mat("steel", Color(0.6, 0.62, 0.64), 0.3))
	lever.rotation.x = 0.9 if on else 2.2
	_ell(self, pos + Vector3(0, 0.04 if on else -0.04, 0.055), Vector3(0.013, 0.013, 0.013), _mat("grip", Color(0.13, 0.11, 0.09), 0.7))
	detail_count += 1

func _details() -> void:
	var tub := _mat("tub", Color(0.36, 0.42, 0.3), 0.8)
	var dark := _mat("panel", Color(0.05, 0.055, 0.05), 0.5)
	var metal := _mat("metal", Color(0.35, 0.36, 0.37), 0.4)
	var steel := _mat("steel", Color(0.6, 0.62, 0.64), 0.3)
	var rubber := _mat("rubber", Color(0.1, 0.1, 0.1), 0.95)
	var copper := _mat("copper", Color(0.55, 0.32, 0.16), 0.45)
	var worn := _mat("worn", Color(0.52, 0.5, 0.42), 0.9) # chipped paint / scuffs
	var scuff := _mat("scuff", Color(0.16, 0.15, 0.13), 0.95)
	# panel perimeter screws + placards with printed warnings
	for i in range(11):
		_rivets.append(Vector3(-0.52 + i * 0.104, 1.11, -0.55))
		_rivets.append(Vector3(-0.52 + i * 0.104, 0.33, -0.43))
	for i in range(6):
		_rivets.append(Vector3(-0.55, 0.4 + i * 0.13, -0.46))
		_rivets.append(Vector3(0.55, 0.4 + i * 0.13, -0.46))
	_placard(Vector3(-0.34, 1.08, -0.53), Vector2(0.2, 0.08), "MAX SPEED", ["DIVE 650 KM/H"])
	_placard(Vector3(0.36, 1.08, -0.53), Vector2(0.2, 0.08), "WARNING", ["GEAR DOWN < 220"])
	_placard(Vector3(-0.46, 0.33, -0.42), Vector2(0.16, 0.07), "MAGNETO", ["1  2  BOTH"])
	# toggle switch rows + circuit breakers under the gauges
	var sw_labels := ["PITOT", "LIGHTS", "RADIO", "PUMP", "GUNS", "BOMBS"]
	for i in range(6):
		var x := -0.42 + i * 0.17
		_toggle(Vector3(x, 0.27, -0.42), i % 2 == 0)
		_label(self, Vector3(x, 0.2, -0.42), sw_labels[i], 24)
	for i in range(8):
		_cyl(self, Vector3(0.3 + (i % 4) * 0.07, 0.3 - (i / 4) * 0.07, -0.42), 0.018, 0.025, rubber, Vector3(PI / 2 - 0.18, 0, 0))
		detail_count += 1
	_label(self, Vector3(0.4, 0.16, -0.42), "FUSES", 24)
	# gunsight detail: dials, knobs, cable, reticle cross lines
	for sx in [-0.09, 0.09]:
		_cyl(self, Vector3(sx, 1.02, -0.7), 0.035, 0.03, steel, Vector3(0, 0, PI / 2))
		for i in range(6):
			_rivets.append(Vector3(sx, 1.02 + sin(i * TAU / 6.0) * 0.03, -0.7 + cos(i * TAU / 6.0) * 0.03))
	_label(self, Vector3(0, 0.98, -0.6), "SIGHT", 26)
	_cable([Vector3(0.06, 0.95, -0.72), Vector3(0.18, 0.8, -0.62), Vector3(0.3, 0.55, -0.5), Vector3(0.42, 0.35, -0.44)], 0.012, rubber)
	var ret := _mat("reticle", Color(1, 0.9, 0.6), 0.3, 1.4)
	_box(self, Vector3(0, 1.3, -0.805), Vector3(0.2, 0.004, 0.004), ret)
	_box(self, Vector3(0, 1.3, -0.805), Vector3(0.004, 0.2, 0.004), ret)
	# stick boot gaiter rings + floor ribs, heel plates, wear
	for i in range(4):
		_cyl(self, Vector3(0, 0.05 + i * 0.045, -0.02), 0.11 - i * 0.018, 0.04, rubber)
	for i in range(7):
		_box(self, Vector3(-0.42 + i * 0.14, 0.045, 0.1), Vector3(0.05, 0.012, 1.7), scuff)
		detail_count += 1
	for sx in [-0.2, 0.2]:
		_box(self, Vector3(sx, 0.05, -0.32), Vector3(0.24, 0.015, 0.34), worn)
		for i in range(4): # pedal ribs + toe strap
			_box(self, Vector3(sx, 0.1 + i * 0.08, -0.56 + i * 0.035), Vector3(0.17, 0.02, 0.02), steel)
		_box(self, Vector3(sx, 0.34, -0.44), Vector3(0.18, 0.05, 0.02), _mat("leather", Color(0.3, 0.19, 0.11), 0.9))
	_seg(Vector3(-0.2, 0.16, -0.48), Vector3(0.2, 0.16, -0.48), 0.02, steel) # pedal torque tube
	# side walls: ribs, cables, pipes, oxygen hose, radio, map case
	for sx in [-0.49, 0.49]:
		for i in range(5):
			_box(self, Vector3(sx, 0.48, -0.75 + i * 0.42), Vector3(0.03, 0.95, 0.05), tub)
			detail_count += 1
		_cable([Vector3(sx, 0.88, -0.8), Vector3(sx, 0.82, -0.2), Vector3(sx, 0.86, 0.4), Vector3(sx, 0.8, 0.95)], 0.014, rubber)
		_cable([Vector3(sx, 0.78, -0.8), Vector3(sx, 0.74, 0.0), Vector3(sx, 0.78, 0.95)], 0.01, copper)
		for i in range(9): # cable clamps
			_rivets.append(Vector3(sx, 0.85, -0.75 + i * 0.21))
		for i in range(6): # paint wear patches on sills
			_box(self, Vector3(sx * 0.92, 1.02, -0.8 + i * 0.34), Vector3(0.13, 0.008, 0.12), worn)
			detail_count += 1
	# oxygen hose (corrugated rings) right wall + regulator box
	for i in range(10):
		var t := float(i) / 9.0
		_cyl(self, Vector3(0.46, lerpf(0.95, 0.55, t), lerpf(-0.45, 0.25, t)), 0.032, 0.035, rubber, Vector3(0.9, 0, 0))
		detail_count += 1
	_box(self, Vector3(0.47, 0.98, -0.5), Vector3(0.08, 0.14, 0.14), dark)
	_label(self, Vector3(0.42, 0.98, -0.5), "O2", 30)
	# radio box + knobs left rear, map case right rear
	_box(self, Vector3(-0.46, 0.42, 0.78), Vector3(0.1, 0.34, 0.42), dark)
	for i in range(3):
		_cyl(self, Vector3(-0.4, 0.52 - i * 0.11, 0.68), 0.032, 0.03, steel, Vector3(0, 0, PI / 2))
	_label(self, Vector3(-0.4, 0.64, 0.78), "RADIO", 26)
	_box(self, Vector3(0.47, 0.45, 0.72), Vector3(0.06, 0.4, 0.34), _mat("leather", Color(0.3, 0.19, 0.11), 0.9))
	_box(self, Vector3(0.435, 0.55, 0.72), Vector3(0.015, 0.2, 0.26), _mat("placard", Color(0.8, 0.77, 0.66), 0.6))
	# throttle quadrant: gate slots + mixture/prop levers with colour knobs
	for i in range(5):
		_box(self, Vector3(-0.47, 0.605, -0.24 + i * 0.13), Vector3(0.13, 0.012, 0.03), steel)
	var knob_cols := [Color(0.75, 0.18, 0.12), Color(0.2, 0.35, 0.75)]
	for i in range(2):
		var lv := _cyl(self, Vector3(-0.47, 0.62, 0.32 + i * 0.16), 0.016, 0.24, metal)
		lv.rotation.x = 0.45
		_ell(self, Vector3(-0.47, 0.74, 0.26 + i * 0.16), Vector3(0.045, 0.04, 0.07), _mat("knob%d" % i, knob_cols[i], 0.5))
	_label(self, Vector3(-0.4, 0.62, 0.4), "MIX PROP", 24)
	# seat detail: cushion seams, parachute pack, harness buckle + adjusters
	for i in range(3):
		_box(self, Vector3(-0.18 + i * 0.18, 0.34, 0.72), Vector3(0.02, 0.02, 0.52), scuff)
	_box(self, Vector3(0, 0.42, 0.9), Vector3(0.46, 0.34, 0.12), _mat("harness", Color(0.44, 0.39, 0.25), 0.9))
	_box(self, Vector3(0, 0.62, 0.83), Vector3(0.11, 0.11, 0.035), steel) # buckle
	for sx in [-0.16, 0.16]:
		_box(self, Vector3(sx, 0.95, 0.9), Vector3(0.13, 0.09, 0.03), steel)
	_placard(Vector3(0, 1.32, 0.98), Vector2(0.3, 0.1), "IL-2", ["NO STEP"])
	# canopy rails, sliding handle, latch, windscreen bolts, mirror bracket
	for sx in [-0.52, 0.52]:
		_box(self, Vector3(sx, 1.04, 0.1), Vector3(0.035, 0.03, 1.9), steel)
		for i in range(8):
			_rivets.append(Vector3(sx, 1.06, -0.75 + i * 0.24))
		_seg(Vector3(sx, 1.12, 0.42), Vector3(sx, 1.12, 0.62), 0.014, steel)
	_box(self, Vector3(0.3, 1.06, -0.68), Vector3(0.1, 0.04, 0.16), metal) # latch
	for i in range(9):
		_rivets.append(Vector3(-0.42 + i * 0.105, 1.5, -0.82))
	_seg(Vector3(0, 1.52, -0.8), Vector3(0, 1.44, -0.75), 0.012, steel)
	# compass cardinal letters
	_label(self, Vector3(0, 0.39, -0.26), "N", 28)
	_label(self, Vector3(0.09, 0.3, -0.26), "E", 28)
	_label(self, Vector3(-0.09, 0.3, -0.26), "W", 28)
	# flush rivets/screws as ONE MultiMesh (performance)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	var sm := SphereMesh.new()
	sm.radius = 0.011
	sm.height = 0.022
	sm.radial_segments = 8
	sm.rings = 4
	sm.material = steel
	mm.mesh = sm
	mm.instance_count = _rivets.size()
	for i in range(_rivets.size()):
		mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, _rivets[i]))
	var mmi := MultiMeshInstance3D.new()
	mmi.name = "CockpitRivets"
	mmi.multimesh = mm
	add_child(mmi)
	detail_count += _rivets.size()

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
	_set_gauge("boost", clampf(float(v.get("throttle", 0.0)), 0.0, 1.0))
	_set_gauge("radtemp", float(v.get("temp_c", 0.0)) / 160.0)
	_set_gauge("oxygen", clampf(1.0 - float(v.get("alt_m", 0.0)) / 6000.0, 0.0, 1.0))
	_set_gauge("clock", fmod(float(v.get("heading_deg", 0.0)), 360.0) / 360.0)
	_set_gauge("trim", 0.5 + clampf(float(v.get("pitch_in", 0.0)), -1.0, 1.0) * 0.4)
	_set_gauge("turn", 0.5 + clampf(float(v.get("bank", 0.0)), -1.0, 1.0) * 0.5)
	_set_gauge("pressure", clampf(float(v.get("rpm", 0.0)) / 3000.0, 0.0, 1.0))
	if horizon_ball:
		horizon_ball.rotation.z = clampf(float(v.get("bank", 0.0)), -1.0, 1.0) * 0.9
		horizon_ball.position.y = 0.94 + clampf(float(v.get("pitch_att", 0.0)), -1.0, 1.0) * 0.035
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
