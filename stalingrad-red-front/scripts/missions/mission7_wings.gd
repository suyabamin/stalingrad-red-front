extends Node3D
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## Mission 7: Wings Over Stalingrad. Self-contained playable air-combat
## mission: walk the Soviet airbase, board a Yak-1-style fighter, start
## engine, taxi, take off, dogfight Bf 109-style fighters with wingmen,
## return and land. Native GDScript flight controller (Jaysestic could not
## be verified as an available Godot framework - see docs).
## Aircraft are original procedural models (no downloaded model had a
## verified CC0/CC-BY license available in this pass).

const SynthAudio = preload("res://scripts/core/synth_audio.gd")

enum Stage { BOARD, TAKEOFF, COMBAT, RETURN, DONE, DEAD }

var stage: int = Stage.BOARD
var in_plane := false
var engine_on := false
var throttle := 0.0
var speed := 0.0 # m/s forward
var sink := 0.0
var gear_down := true
var brake := false
var plane_health := 100.0
var ammo := 600
var kills := 0
var external_cam := false
var radio_text := ""
var _fire_cd := 0.0
var _radio_t := 0.0
var _combat_spawned := false
var _stall := false

var plane: Node3D
var prop: MeshInstance3D
var cockpit_cam: Camera3D
var chase_cam: Camera3D
var walk_cam: Camera3D
var player_pos := Vector3(14, 1.7, 58)
var walk_yaw := 0.6
var walk_pitch := -0.05
var hud: Label
var objective_label: Label
var radio_label: Label
var overlay: Label
var engine_audio: AudioStreamPlayer
var gun_audio: AudioStreamPlayer
var ai_planes: Array = [] # dicts: node,speed,health,faction,fire_cd,smoke,alive
var projectiles: Array = [] # pooled dicts: node,vel,life,faction,active
var _mats := {}
var cockpit_group: Node3D
var stick_node: Node3D
var throttle_lever: Node3D
var gauge_needles: Array = []
var airbase_detail_count := 0

func _mat(name: String, color: Color, rough: float = 0.85) -> StandardMaterial3D:
	if _mats.has(name):
		return _mats[name]
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	_mats[name] = m
	return m

func _box(parent: Node3D, pos: Vector3, size: Vector3, mat: Material, rot_y: float = 0.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = mat
	mi.mesh = mesh
	mi.position = pos
	mi.rotation.y = rot_y
	parent.add_child(mi)
	return mi

func _cyl(parent: Node3D, pos: Vector3, radius: float, height: float, mat: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 12
	mesh.material = mat
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

func _taper(parent: Node3D, pos: Vector3, r_top: float, r_bot: float, height: float, mat: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = r_top
	mesh.bottom_radius = r_bot
	mesh.height = height
	mesh.radial_segments = 16
	mesh.material = mat
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

func _ellipsoid(parent: Node3D, pos: Vector3, scale_v: Vector3, mat: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = 0.5
	mesh.height = 1.0
	mesh.radial_segments = 18
	mesh.rings = 10
	mesh.material = mat
	mi.mesh = mesh
	mi.scale = scale_v * 2.0
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

func _glass_mat() -> StandardMaterial3D:
	if _mats.has("glasspane"):
		return _mats["glasspane"]
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.55, 0.72, 0.8, 0.1)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.roughness = 0.08
	m.metallic = 0.35
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_mats["glasspane"] = m
	return m


func _ready() -> void:
	_build_environment()
	_build_airbase()
	_build_airbase_detail()
	plane = _build_fighter(Color(0.32, 0.38, 0.28), Color(0.55, 0.58, 0.5), true)
	plane.position = Vector3(0, 1.2, 40)
	add_child(plane)
	# parked fighters
	for i in range(3):
		var p := _build_fighter(Color(0.32, 0.38, 0.28), Color(0.55, 0.58, 0.5), true)
		p.position = Vector3(-34 - i * 14, 1.2, 20 - i * 26)
		p.rotation.y = 0.4 + i * 0.2
		add_child(p)
	_build_cameras()
	_build_hud()
	_build_audio()
	_build_projectile_pool()
	_set_objective("Walk to your Yak-1 and press E to board")
	_radio("Tower: Volkov, your Yak is fuelled and armed. Good hunting.")
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _build_environment() -> void:
	var we := WorldEnvironment.new()
	var env := Environment.new()
	# Overnight polish: same dawn-overcast sky/fog/grade as the
	# campaign missions instead of a flat colour background.
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.3, 0.43, 0.6)
	sky_mat.sky_horizon_color = Color(0.76, 0.68, 0.56)
	sky_mat.sky_curve = 0.12
	sky_mat.ground_bottom_color = Color(0.1, 0.1, 0.09)
	sky_mat.ground_horizon_color = Color(0.4, 0.37, 0.32)
	sky_mat.sun_angle_max = 18.0
	sky_mat.sun_curve = 0.06
	var sky := Sky.new()
	sky.sky_material = sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.4
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.fog_enabled = true
	env.fog_light_color = Color(0.52, 0.5, 0.45)
	env.fog_density = 0.0009
	env.fog_sky_affect = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.0
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.09
	env.adjustment_saturation = 0.82
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-38, -30, 0)
	sun.light_color = Color(1, 0.86, 0.7)
	sun.light_energy = 1.35
	sun.shadow_normal_bias = 0.8
	sun.shadow_blur = 1.3
	sun.directional_shadow_max_distance = 160.0
	sun.shadow_enabled = true
	add_child(sun)
	# ground (snow-dusted steppe)
	_box(self, Vector3(0, -0.5, -400), Vector3(2400, 1, 2400), _mat("ground", Color(0.42, 0.44, 0.4)))
	# Volga river to the east
	_box(self, Vector3(330, 0.02, -400), Vector3(190, 0.1, 2200), _mat("river", Color(0.2, 0.32, 0.42), 0.25))
	# runway along -Z
	_box(self, Vector3(0, 0.06, -140), Vector3(26, 0.12, 440), _mat("runway", Color(0.23, 0.23, 0.24)))
	for i in range(22):
		_box(self, Vector3(0, 0.14, 60 - i * 20), Vector3(0.7, 0.05, 7), _mat("stripe", Color(0.85, 0.85, 0.8)))
	# taxiway + apron
	_box(self, Vector3(-28, 0.05, 30), Vector3(34, 0.1, 90), _mat("apron", Color(0.35, 0.35, 0.34)))
	# Stalingrad skyline + smoke far north
	var rng := RandomNumberGenerator.new()
	rng.seed = 1942
	for i in range(46):
		var x := -420.0 + i * 19.0 + rng.randf_range(-5, 5)
		var h := rng.randf_range(14, 52)
		_box(self, Vector3(x, h * 0.5, -980 + rng.randf_range(-70, 70)), Vector3(rng.randf_range(12, 26), h, 16), _mat("city", Color(0.32, 0.31, 0.3)))
	for i in range(9):
		var smoke_mat := StandardMaterial3D.new()
		smoke_mat.albedo_color = Color(0.16, 0.15, 0.15, 0.45)
		smoke_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_cyl(self, Vector3(-360 + i * 90, 85, -950 + rng.randf_range(-50, 50)), rng.randf_range(9, 17), 170, smoke_mat)

func _build_airbase() -> void:
	var brick := _mat("brick", Color(0.45, 0.3, 0.24))
	var wood := _mat("wood", Color(0.42, 0.32, 0.2))
	var dark := _mat("dark", Color(0.2, 0.2, 0.2))
	var sand := _mat("sand", Color(0.55, 0.5, 0.38))
	# hangars
	for i in range(3):
		var z := 46 - i * 52
		_box(self, Vector3(-72, 5, z), Vector3(34, 10, 40), brick)
		_box(self, Vector3(-72, 11.2, z), Vector3(36, 2.4, 42), dark)
		_box(self, Vector3(-54.5, 4, z), Vector3(1, 8, 26), _mat("hangardoor", Color(0.25, 0.28, 0.25)))
	# control tower
	_box(self, Vector3(42, 9, 66), Vector3(8, 18, 8), brick)
	_box(self, Vector3(42, 19.5, 66), Vector3(11, 3, 11), _mat("glass", Color(0.35, 0.5, 0.55), 0.2))
	_box(self, Vector3(42, 21.6, 66), Vector3(12, 1, 12), dark)
	_cyl(self, Vector3(42, 27, 66), 0.12, 10, dark)
	# barracks, command, radio station
	_box(self, Vector3(58, 3, 20), Vector3(22, 6, 12), wood)
	_box(self, Vector3(58, 6.8, 20), Vector3(24, 1.6, 14), dark)
	_box(self, Vector3(-58, 3, 84), Vector3(18, 6, 12), brick)
	_cyl(self, Vector3(-48, 12, 84), 0.15, 24, dark)
	# fuel storage + drums
	for i in range(8):
		_cyl(self, Vector3(52 + (i % 4) * 3.2, 1.1, -28 + (i / 4) * 3.2), 1.1, 2.2, _mat("fuel", Color(0.3, 0.35, 0.22)))
	_cyl(self, Vector3(66, 3, -24), 3.4, 6, _mat("tank", Color(0.45, 0.47, 0.45)), Vector3(0, 0, PI / 2))
	# ammo crates, sandbag AA position, searchlight
	for i in range(6):
		_box(self, Vector3(-24 + (i % 3) * 2.4, 0.8, 62 + (i / 3) * 2.4), Vector3(2, 1.6, 2), wood)
	for i in range(10):
		_box(self, Vector3(30 + cos(i * TAU / 10.0) * 6, 0.7, -6 + sin(i * TAU / 10.0) * 6), Vector3(3.4, 1.4, 1.4), sand, -i * TAU / 10.0)
	_cyl(self, Vector3(30, 1.6, -6), 1.1, 1.6, dark, Vector3(PI / 3, 0, 0))
	# perimeter fence posts
	for i in range(30):
		_box(self, Vector3(-95 + i * 6.5, 1.1, 105), Vector3(0.25, 2.2, 0.25), wood)
	# ground crew figures
	for pos in [Vector3(6, 0, 34), Vector3(-6, 0, 48), Vector3(-30, 0, 16), Vector3(38, 0, 58), Vector3(-52, 0, 44)]:
		_figure(pos, Color(0.35, 0.36, 0.26))
	# windsock
	_cyl(self, Vector3(22, 4, 78), 0.12, 8, dark)
	_cyl(self, Vector3(24, 7.6, 78), 0.55, 4, _mat("sock", Color(0.8, 0.45, 0.15)), Vector3(0, 0, PI / 2))

var _detail_batches := {}

func _queue_detail(kind: String, pos: Vector3, scale_v: Vector3, rot: Vector3, mat: Material, shadow: bool) -> void:
	var key := kind + "|" + str(mat.get_instance_id()) + "|" + str(shadow)
	if not _detail_batches.has(key):
		_detail_batches[key] = {"kind": kind, "mat": mat, "shadow": shadow, "transforms": []}
	_detail_batches[key]["transforms"].append(Transform3D(Basis.from_euler(rot).scaled(scale_v), pos))
	airbase_detail_count += 1

func _dbox(pos: Vector3, size: Vector3, mat: Material, rot_y: float = 0.0, shadow: bool = false, rot: Vector3 = Vector3.ZERO) -> void:
	_queue_detail("box", pos, size, rot + Vector3(0, rot_y, 0), mat, shadow)

func _dcyl(pos: Vector3, radius: float, height: float, mat: Material, rot: Vector3 = Vector3.ZERO, shadow: bool = false) -> void:
	_queue_detail("cyl", pos, Vector3(radius * 2.0, height, radius * 2.0), rot, mat, shadow)

## Detail dressing is merged into one MultiMesh per material/kind so
## hundreds of props cost a handful of draw calls on the UHD 620.
func _flush_detail_batches() -> void:
	for key in _detail_batches:
		var batch: Dictionary = _detail_batches[key]
		var mesh: PrimitiveMesh
		if batch["kind"] == "box":
			var bm := BoxMesh.new()
			bm.size = Vector3.ONE
			mesh = bm
		else:
			var cm := CylinderMesh.new()
			cm.top_radius = 0.5
			cm.bottom_radius = 0.5
			cm.height = 1.0
			cm.radial_segments = 12
			mesh = cm
		mesh.material = batch["mat"]
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = mesh
		var transforms: Array = batch["transforms"]
		mm.instance_count = transforms.size()
		for i in range(transforms.size()):
			mm.set_instance_transform(i, transforms[i])
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = mm
		mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if batch["shadow"] else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mmi)
	_detail_batches.clear()

## Detail pass (additive only): runway/taxiway markings and lamps,
## hangar facades, revetments and camouflage for parked fighters,
## ground equipment, tower/barracks dressing, fuel/ammo clutter,
## telephone line, fence wire and distant barrage balloons/flak.
## Everything is render-only dressing outside the runway and taxi
## path; no existing airbase content or gameplay is changed.
func _build_airbase_detail() -> void:
	var white := _mat("detailwhite", Color(0.86, 0.85, 0.8))
	var yellow := _mat("detailyellow", Color(0.78, 0.62, 0.2))
	var red := _mat("detailred", Color(0.62, 0.12, 0.1))
	var wood := _mat("wood", Color(0.42, 0.32, 0.2))
	var dark := _mat("dark", Color(0.2, 0.2, 0.2))
	var sand := _mat("sand", Color(0.55, 0.5, 0.38))
	var steel := _mat("detailsteel", Color(0.4, 0.42, 0.43), 0.4)
	var snow := _mat("detailsnow", Color(0.82, 0.84, 0.85))
	var oil := _mat("detailoil", Color(0.08, 0.08, 0.09), 0.25)
	var puddle := _mat("detailpuddle", Color(0.22, 0.34, 0.44), 0.12)
	var olive := _mat("detailolive", Color(0.32, 0.38, 0.24))
	var lamp := StandardMaterial3D.new()
	lamp.albedo_color = Color(1.0, 0.82, 0.45)
	lamp.emission_enabled = true
	lamp.emission = Color(1.0, 0.72, 0.3)
	lamp.emission_energy_multiplier = 2.2
	var lit := StandardMaterial3D.new()
	lit.albedo_color = Color(1.0, 0.78, 0.42)
	lit.emission_enabled = true
	lit.emission = Color(1.0, 0.68, 0.28)
	lit.emission_energy_multiplier = 1.4
	var camo := StandardMaterial3D.new()
	camo.albedo_color = Color(0.3, 0.38, 0.24, 0.55)
	camo.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	camo.cull_mode = BaseMaterial3D.CULL_DISABLED
	var smoke := StandardMaterial3D.new()
	smoke.albedo_color = Color(0.3, 0.3, 0.3, 0.4)
	smoke.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	# --- runway: edge markers, lamps, thresholds, tyre marks ---
	for i in range(12):
		var z := 72.0 - i * 38.0
		for sx in [-14.6, 14.6]:
			_dbox(Vector3(sx, 0.45, z), Vector3(0.35, 0.9, 0.35), white)
			_dbox(Vector3(sx, 0.98, z), Vector3(0.42, 0.18, 0.42), lamp)
	for tz in [76.0, -356.0]:
		for i in range(6):
			_dbox(Vector3(-10.0 + i * 4.0, 0.15, tz), Vector3(2.2, 0.06, 9.0), white)
	for i in range(9):
		var z := 40.0 - i * 34.0
		_dbox(Vector3(-2.3, 0.135, z), Vector3(0.55, 0.03, 22.0), oil)
		_dbox(Vector3(2.3, 0.135, z - 9.0), Vector3(0.55, 0.03, 22.0), oil)
	# taxiway centreline from apron to the player's Yak
	for i in range(7):
		_dbox(Vector3(-24.0 + i * 3.6, 0.13, 44.0 - i * 0.7), Vector3(2.2, 0.04, 0.35), yellow)
	for i in range(6):
		_dbox(Vector3(-28.0, 0.13, 66.0 - i * 13.0), Vector3(0.35, 0.04, 7.0), yellow)
	# snow drifts and frozen puddles around apron and runway edges
	for i in range(14):
		var drift := _ellipsoid(self, Vector3(-18.0 + (i % 2) * 36.0, 0.12, 62.0 - i * 27.0), Vector3(2.6, 0.35, 1.1), snow)
		drift.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		airbase_detail_count += 1
	for pos in [Vector3(-19, 0.12, 52), Vector3(19, 0.12, 8), Vector3(-20, 0.12, -38), Vector3(24, 0.12, 64), Vector3(-38, 0.12, 74)]:
		_dcyl(pos, 1.6, 0.05, puddle)
	# --- hangar facades: door ribs, windows, roof ribs, red star ---
	for i in range(3):
		var z := 46.0 - i * 52.0
		for j in range(7):
			_dbox(Vector3(-53.9, 4.0, z - 12.0 + j * 4.0), Vector3(0.22, 8.0, 0.35), steel)
		_dbox(Vector3(-53.9, 8.15, z), Vector3(0.25, 0.4, 26.5), steel)
		_dbox(Vector3(-53.9, 0.25, z), Vector3(0.25, 0.5, 26.5), dark)
		for j in range(4):
			_dbox(Vector3(-54.2, 9.0, z - 15.0 + j * 10.0), Vector3(0.3, 1.3, 2.2), lit)
		for j in range(5):
			_dbox(Vector3(-72.0, 12.55, z - 16.0 + j * 8.0), Vector3(36.5, 0.28, 0.7), steel)
		_dbox(Vector3(-53.8, 6.6, z), Vector3(0.18, 2.4, 2.4), red, 0.0, false, Vector3(PI / 4.0, 0, 0))
		_dbox(Vector3(-50.0, 1.0, z + 16.0), Vector3(2.2, 2.0, 2.2), wood, 0.2, true)
		_dbox(Vector3(-50.0, 3.0, z + 16.0), Vector3(1.8, 1.8, 1.8), wood, -0.15, true)
		_dcyl(Vector3(-47.5, 1.0, z - 16.0), 0.85, 2.0, olive, Vector3.ZERO, true)
		_dcyl(Vector3(-45.6, 1.0, z - 15.2), 0.85, 2.0, olive, Vector3.ZERO, true)
	# --- revetments + camouflage nets for the parked fighters ---
	for i in range(3):
		var cx := -34.0 - i * 14.0
		var cz := 20.0 - i * 26.0
		for row in range(2):
			_dbox(Vector3(cx - 9.5, 0.65 + row * 1.15, cz), Vector3(1.6, 1.2, 15.0), sand, 0.0, true)
			_dbox(Vector3(cx, 0.65 + row * 1.15, cz + 8.5), Vector3(17.0, 1.2, 1.6), sand, 0.0, true)
			_dbox(Vector3(cx, 0.65 + row * 1.15, cz - 8.5), Vector3(17.0, 1.2, 1.6), sand, 0.0, true)
		for px in [-8.0, 8.0]:
			for pz in [-7.5, 7.5]:
				_dcyl(Vector3(cx + px, 2.6, cz + pz), 0.09, 5.2, wood)
		_dbox(Vector3(cx, 5.1, cz), Vector3(17.0, 0.08, 15.5), camo, 0.0, false, Vector3(0, 0, 0.05))
		_dbox(Vector3(cx + 6.5, 0.8, cz + 5.5), Vector3(2.0, 1.6, 2.0), wood, 0.3, true)
		_dcyl(Vector3(cx + 6.5, 0.35, cz - 5.0), 1.5, 0.07, oil)
	# --- ground equipment around the player's Yak ---
	for j in range(5):
		_dbox(Vector3(5.6, 0.5 + j * 0.55, 41.5), Vector3(1.1, 0.12, 0.3), steel)
	_dbox(Vector3(5.1, 1.5, 41.5), Vector3(0.14, 3.0, 0.14), steel)
	_dbox(Vector3(6.1, 1.5, 41.5), Vector3(0.14, 3.0, 0.14), steel)
	_dbox(Vector3(-5.5, 0.75, 35.0), Vector3(2.6, 1.1, 1.5), olive, 0.25, true)
	for wx in [-6.4, -4.6]:
		_dcyl(Vector3(wx, 0.38, 35.8), 0.38, 0.22, dark, Vector3(PI / 2.0, 0, 0))
	_dbox(Vector3(-5.5, 1.45, 35.0), Vector3(1.7, 0.35, 1.0), wood, 0.25)
	for pos in [Vector3(-1.8, 0.28, 36.2), Vector3(1.8, 0.28, 36.2), Vector3(-1.8, 0.28, 44.5), Vector3(1.8, 0.28, 44.5)]:
		_dbox(pos, Vector3(0.9, 0.55, 0.7), wood, 0.0, true)
	_dcyl(Vector3(3.8, 0.14, 47.0), 1.7, 0.06, oil)
	_dbox(Vector3(-49.0, 1.5, 58.0), Vector3(0.28, 3.2, 0.7), wood, 0.0, false, Vector3(0, 0, 0.45))
	# --- AA position: shield, twin barrels, extra sandbags, ammo ---
	_dbox(Vector3(30.0, 1.5, -9.2), Vector3(3.6, 2.2, 0.25), olive, 0.0, true)
	for bx in [29.4, 30.6]:
		_dcyl(Vector3(bx, 2.6, -8.6), 0.11, 3.6, dark, Vector3(PI / 3.2, 0, 0))
	for i in range(8):
		_dbox(Vector3(24.5 + i * 1.55, 0.55, -13.5), Vector3(1.5, 1.1, 1.3), sand, 0.0, true)
	for i in range(4):
		_dbox(Vector3(35.5, 0.65, -11.0 + i * 1.7), Vector3(1.6, 1.3, 1.5), wood, 0.12 * i, true)
	# --- control tower: mullions, railing, stairs, antenna, flag ---
	for j in range(5):
		_dbox(Vector3(36.4, 19.5, 61.5 + j * 2.25), Vector3(0.25, 3.0, 0.3), dark)
		_dbox(Vector3(47.6, 19.5, 61.5 + j * 2.25), Vector3(0.25, 3.0, 0.3), dark)
	for j in range(6):
		_dbox(Vector3(37.0 + j * 2.0, 18.6, 60.2), Vector3(0.14, 1.4, 0.14), steel)
	_dbox(Vector3(42.0, 19.35, 60.2), Vector3(11.0, 0.14, 0.14), steel)
	for j in range(7):
		_dbox(Vector3(47.5, 0.6 + j * 1.05, 72.0 - j * 1.15), Vector3(2.4, 0.35, 1.2), wood)
	_dbox(Vector3(42.0, 29.5, 66.0), Vector3(4.2, 0.14, 0.14), dark)
	_dbox(Vector3(42.0, 27.5, 66.0), Vector3(3.0, 0.14, 0.14), dark)
	_dcyl(Vector3(35.0, 5.0, 74.0), 0.11, 10.0, steel)
	for j in range(3):
		_dbox(Vector3(36.6 + j * 1.55, 9.3 - j * 0.18, 74.0), Vector3(1.6, 1.9 - j * 0.25, 0.08), red, 0.16 * j)
	# --- barracks / command: lit windows, chimneys, woodpile ---
	for j in range(5):
		_dbox(Vector3(49.5 + j * 4.2, 3.4, 13.8), Vector3(1.7, 1.8, 0.25), lit)
	_dbox(Vector3(58.0, 2.2, 13.8), Vector3(1.8, 4.4, 0.3), dark)
	_dbox(Vector3(64.0, 8.4, 20.0), Vector3(1.1, 2.6, 1.1), _mat("brick", Color(0.45, 0.3, 0.24)), 0.0, true)
	for j in range(3):
		var puff := _ellipsoid(self, Vector3(64.0 + j * 0.8, 10.4 + j * 1.5, 20.0), Vector3(0.9 + j * 0.5, 0.7 + j * 0.35, 0.9 + j * 0.5), smoke)
		puff.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		airbase_detail_count += 1
	for j in range(6):
		_dcyl(Vector3(46.5, 0.45 + (j / 3) * 0.85, 24.0 + (j % 3) * 1.0), 0.42, 3.2, wood, Vector3(0, 0, PI / 2.0), true)
	for j in range(4):
		_dbox(Vector3(-64.5 + j * 4.3, 3.4, 90.2), Vector3(1.7, 1.8, 0.25), lit)
	_dbox(Vector3(-58.0, 8.2, 84.0), Vector3(1.0, 2.4, 1.0), _mat("brick", Color(0.45, 0.3, 0.24)), 0.0, true)
	_dbox(Vector3(-44.0, 1.7, 90.0), Vector3(3.4, 2.4, 0.25), wood)
	_dbox(Vector3(-44.0, 1.9, 90.2), Vector3(2.8, 1.7, 0.1), white)
	_dbox(Vector3(-44.0, 2.45, 90.28), Vector3(2.8, 0.45, 0.06), red)
	# --- fuel point: pump, hose, warning sign, drum rims ---
	_dbox(Vector3(58.0, 1.0, -18.0), Vector3(1.6, 2.0, 1.2), red, 0.0, true)
	_dbox(Vector3(58.0, 1.5, -17.35), Vector3(1.0, 0.8, 0.1), white)
	for j in range(5):
		_dcyl(Vector3(56.0 - j * 1.7, 0.22, -16.5 + sin(j * 1.2) * 0.7), 0.17, 1.9, dark, Vector3(0, 0.5, PI / 2.0))
	_dcyl(Vector3(62.0, 2.6, -18.0), 0.1, 5.2, steel)
	_dbox(Vector3(62.0, 4.6, -18.0), Vector3(2.0, 1.3, 0.12), white)
	_dbox(Vector3(62.0, 4.95, -17.92), Vector3(2.0, 0.5, 0.06), red)
	for i in range(8):
		_dcyl(Vector3(52.0 + (i % 4) * 3.2, 2.24, -28.0 + (i / 4) * 3.2), 1.14, 0.12, steel)
	# --- telephone line east of the runway, with sagging wires ---
	for i in range(6):
		var z := 84.0 - i * 52.0
		_dcyl(Vector3(26.0, 4.2, z), 0.16, 8.4, wood, Vector3.ZERO, true)
		_dbox(Vector3(26.0, 7.9, z), Vector3(3.0, 0.22, 0.22), wood)
		if i < 5:
			for wx in [24.7, 27.3]:
				for seg in range(3):
					_dbox(Vector3(wx, 7.85 - (0.55 if seg == 1 else 0.25), z - 8.7 - seg * 17.3), Vector3(0.045, 0.045, 17.6), dark, 0.0, false, Vector3(0.035 if seg == 0 else (-0.035 if seg == 2 else 0.0), 0, 0))
	# --- perimeter fence wire and gate ---
	for wy in [1.15, 1.75, 2.25]:
		_dbox(Vector3(0.0, wy, 105.0), Vector3(192.0, 0.045, 0.045), steel)
	_dbox(Vector3(16.0, 1.2, 105.0), Vector3(6.5, 2.4, 0.18), olive)
	_dbox(Vector3(16.0, 2.0, 105.15), Vector3(5.6, 0.5, 0.08), white)
	# --- distant war: barrage balloons and flak puffs ---
	for pos in [Vector3(-260, 120, -520), Vector3(180, 145, -640), Vector3(-90, 105, -760)]:
		var balloon := _ellipsoid(self, pos, Vector3(9, 6, 16), olive)
		balloon.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		airbase_detail_count += 1
		_dcyl(Vector3(pos.x, pos.y * 0.5, pos.z), 0.05, pos.y, dark)
	for i in range(10):
		var flak := _ellipsoid(self, Vector3(-300.0 + i * 65.0, 150.0 + (i % 3) * 28.0, -820.0 - (i % 2) * 90.0), Vector3(7, 5, 7), smoke)
		flak.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		airbase_detail_count += 1

	_flush_detail_batches()

func _figure(pos: Vector3, color: Color) -> void:
	var body := MeshInstance3D.new()
	var cap := CapsuleMesh.new()
	cap.radius = 0.32
	cap.height = 1.7
	cap.material = _mat("crew" + str(color), color)
	body.mesh = cap
	body.position = pos + Vector3(0, 0.9, 0)
	add_child(body)

## Original procedural fighter, detailed pass: Yak-1-style (soviet=true,
## green camo, red stars) or Bf 109-style (grey-green mottling, yellow
## nose, Balkenkreuz). Tapered fuselage, glass canopy with frames,
## 3-blade prop + spinner, exhaust stacks, gear doors, panel lines,
## camo patches, nav lights, antenna wire.
func _build_fighter(body_color: Color, wing_color: Color, soviet: bool) -> Node3D:
	var root := Node3D.new()
	var body := _mat("fbody" + str(body_color), body_color, 0.55)
	var wing := _mat("fwing" + str(wing_color), wing_color, 0.6)
	var camo := _mat("fcamo" + str(soviet), body_color.darkened(0.32) if soviet else Color(0.3, 0.36, 0.3), 0.62)
	var underside := _mat("funder" + str(soviet), Color(0.62, 0.68, 0.66) if soviet else Color(0.58, 0.64, 0.68), 0.65)
	var dark := _mat("fdark", Color(0.13, 0.13, 0.13), 0.5)
	var metal := _mat("fmetal", Color(0.42, 0.44, 0.45), 0.35)
	var line := _mat("fline", Color(0.1, 0.11, 0.1), 0.7)
	# --- fuselage: smooth tapered segments, nose at -Z ---
	_ellipsoid(root, Vector3(0, -0.08, -2.55), Vector3(0.52, 0.54, 1.25), body) # engine cowling
	_ellipsoid(root, Vector3(0, -0.18, -0.35), Vector3(0.5, 0.46, 1.35), body)
	_taper(root, Vector3(0, 0.12, 2.3), 0.2, 0.5, 3.2, body, Vector3(PI / 2, 0, 0))
	_taper(root, Vector3(0, 0.26, 4.6), 0.07, 0.22, 1.7, body, Vector3(PI / 2, 0, 0))
	_ellipsoid(root, Vector3(0, 0.34, 2.1), Vector3(0.28, 0.3, 1.25), body) # spine behind canopy
	# cowling panel rings + top gun troughs
	for z in [-3.25, -2.35, -1.35]:
		_taper(root, Vector3(0, 0, z), 0.615, 0.615, 0.045, line, Vector3(PI / 2, 0, 0))
	for sx in [-0.24, 0.24]:
		_box(root, Vector3(sx, 0.56, -2.5), Vector3(0.13, 0.1, 1.5), camo)
		_cyl(root, Vector3(sx, 0.58, -3.45), 0.035, 0.55, dark, Vector3(PI / 2, 0, 0)) # cowl gun
	# chin intake + radiator bath
	_box(root, Vector3(0, -0.58, -2.5), Vector3(0.52, 0.3, 1.1), camo)
	_box(root, Vector3(0, -0.52, 0.7), Vector3(0.72, 0.26, 1.5), camo)
	# exhaust stacks (3 per side, angled back)
	for sx in [-1.0, 1.0]:
		for i in range(3):
			_cyl(root, Vector3(sx * 0.6, 0.16 - i * 0.05, -2.95 + i * 0.34), 0.055, 0.5, _mat("exhaust", Color(0.3, 0.2, 0.14), 0.45), Vector3(PI / 2.35, 0, sx * 0.35))
	# --- spinner + 3-blade prop ---
	var nose_color := Color(0.78, 0.62, 0.1) if not soviet else Color(0.55, 0.13, 0.1)
	_taper(root, Vector3(0, 0, -3.78), 0.06, 0.42, 0.85, _mat("nose" + str(nose_color), nose_color, 0.4), Vector3(-PI / 2, 0, 0))
	var prop_node := Node3D.new()
	prop_node.name = "Prop"
	prop_node.position = Vector3(0, 0, -4.02)
	root.add_child(prop_node)
	for i in range(3):
		var holder := Node3D.new()
		holder.rotation.z = i * TAU / 3.0
		prop_node.add_child(holder)
		var blade := _box(holder, Vector3(0, 0.82, 0), Vector3(0.21, 1.55, 0.055), dark)
		blade.rotation.y = 0.42 # pitch twist
		_box(holder, Vector3(0, 1.5, 0.01), Vector3(0.22, 0.22, 0.06), _mat("proptip", Color(0.85, 0.7, 0.15), 0.5))
	# --- canopy: transparent glass + frames + headrest ---
	var canopy := _ellipsoid(root, Vector3(0, 0.66, 0.05), Vector3(0.42, 0.4, 1.05), _glass_mat())
	canopy.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_box(root, Vector3(0, 0.52, -0.78), Vector3(0.78, 0.5, 0.08), _glass_mat()).rotation.x = -0.5 # windscreen
	for z in [-0.72, -0.05, 0.62]:
		_box(root, Vector3(0, 0.98, z), Vector3(0.72, 0.07, 0.09), body) # frame arch top
		for sx in [-0.4, 0.4]:
			_box(root, Vector3(sx, 0.72, z), Vector3(0.07, 0.55, 0.09), body)
	_ellipsoid(root, Vector3(0, 0.78, 0.95), Vector3(0.2, 0.3, 0.42), camo) # armoured headrest fairing
	# --- wings: centre section + tapered outer panels with dihedral ---
	_box(root, Vector3(0, -0.34, -0.7), Vector3(3.4, 0.17, 2.0), wing)
	for sx in [-1.0, 1.0]:
		var panel := _box(root, Vector3(sx * 3.55, -0.2, -0.62), Vector3(3.9, 0.13, 1.62), wing)
		panel.rotation.z = sx * 0.055
		panel.rotation.y = sx * -0.045 # slight sweep
		_ellipsoid(root, Vector3(sx * 5.45, -0.08, -0.55), Vector3(0.42, 0.075, 0.78), wing) # rounded tip
		_box(root, Vector3(sx * 3.55, -0.29, -0.62), Vector3(3.85, 0.04, 1.55), underside) # pale underside
		# aileron + flap hinge lines, cannon fairing
		_box(root, Vector3(sx * 4.1, -0.11, 0.12), Vector3(2.5, 0.035, 0.05), line)
		_box(root, Vector3(sx * 1.95, -0.23, 0.22), Vector3(1.7, 0.035, 0.05), line)
		_ellipsoid(root, Vector3(sx * 2.15, -0.16, -1.15), Vector3(0.16, 0.13, 0.55), camo)
		_cyl(root, Vector3(sx * 2.15, -0.14, -1.85), 0.04, 0.8, dark, Vector3(PI / 2, 0, 0)) # wing cannon
		# nav light: red port / green starboard
		var nav := _ellipsoid(root, Vector3(sx * 5.72, -0.06, -0.55), Vector3(0.09, 0.09, 0.16), _mat("nav" + str(sx), Color(0.9, 0.12, 0.1) if sx < 0 else Color(0.1, 0.85, 0.3), 0.3))
		(nav.mesh.material as StandardMaterial3D).emission_enabled = true
		(nav.mesh.material as StandardMaterial3D).emission = (nav.mesh.material as StandardMaterial3D).albedo_color
	# camo patches on wings + fuselage top
	var patch_rng := RandomNumberGenerator.new()
	patch_rng.seed = 7 if soviet else 109
	for i in range(9):
		var px := patch_rng.randf_range(-4.9, 4.9)
		var patch := _box(root, Vector3(px, -0.115 + absf(px) * 0.028, patch_rng.randf_range(-1.35, 0.05)), Vector3(patch_rng.randf_range(0.8, 1.7), 0.03, patch_rng.randf_range(0.5, 0.95)), camo)
		patch.rotation.y = patch_rng.randf_range(-0.7, 0.7)
	for i in range(4):
		for sx in [-1.0, 1.0]:
			var patch2 := _box(root, Vector3(sx * (0.5 - i * 0.07), 0.18 - i * 0.03, -2.4 + i * 1.6), Vector3(0.04, 0.34, 0.95), camo)
			patch2.rotation.x = patch_rng.randf_range(-0.4, 0.4)
	# --- tail: tapered tailplane, fin + rudder ---
	for sx in [-1.0, 1.0]:
		var tp := _box(root, Vector3(sx * 0.95, 0.36, 5.0), Vector3(1.95, 0.1, 0.95), wing)
		tp.rotation.y = sx * -0.1
		_ellipsoid(root, Vector3(sx * 1.92, 0.36, 5.05), Vector3(0.3, 0.06, 0.45), wing)
	var fin := _box(root, Vector3(0, 0.95, 5.15), Vector3(0.11, 1.45, 1.15), body)
	fin.rotation.x = 0.14
	_box(root, Vector3(0, 0.92, 5.62), Vector3(0.13, 1.3, 0.06), line) # rudder hinge
	_box(root, Vector3(0, 1.52, 5.3), Vector3(0.13, 0.34, 0.8), _mat("tailband", Color(0.78, 0.62, 0.1) if not soviet else Color(0.72, 0.1, 0.08), 0.55))
	# --- landing gear: angled struts, hubs, doors, tailwheel ---
	for sx in [-1.0, 1.0]:
		var strut := _cyl(root, Vector3(sx * 1.62, -0.82, -0.95), 0.085, 1.05, metal)
		strut.rotation.z = sx * 0.13
		_cyl(root, Vector3(sx * 1.72, -1.28, -0.95), 0.44, 0.3, dark, Vector3(0, 0, PI / 2))
		_cyl(root, Vector3(sx * 1.72, -1.28, -0.95), 0.2, 0.34, metal, Vector3(0, 0, PI / 2))
		var door := _box(root, Vector3(sx * 1.48, -0.85, -0.95), Vector3(0.05, 0.95, 0.62), camo)
		door.rotation.z = sx * 0.13
	_cyl(root, Vector3(0, -0.42, 5.35), 0.2, 0.15, dark, Vector3(0, 0, PI / 2))
	_cyl(root, Vector3(0, -0.18, 5.3), 0.05, 0.45, metal)
	# pitot tube + antenna mast/wire
	_cyl(root, Vector3(-3.4, -0.34, -1.75), 0.03, 0.85, metal, Vector3(PI / 2, 0, 0))
	_cyl(root, Vector3(0, 1.12, 1.75), 0.03, 0.7, dark)
	var wire := _cyl(root, Vector3(0, 1.38, 3.6), 0.008, 3.7, line, Vector3(PI / 2 - 0.06, 0, 0))
	wire.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# --- markings ---
	if soviet:
		for sx in [-3.7, 3.7]: # wing-top red stars with white outline
			_cyl(root, Vector3(sx, -0.085, -0.62), 0.58, 0.03, _mat("starw", Color(0.88, 0.87, 0.82), 0.6))
			_cyl(root, Vector3(sx, -0.07, -0.62), 0.5, 0.035, _mat("star", Color(0.75, 0.09, 0.07), 0.55))
			for a in range(5):
				var spike := _box(root, Vector3(sx + sin(a * TAU / 5.0) * 0.3, -0.05, -0.62 + cos(a * TAU / 5.0) * 0.3), Vector3(0.17, 0.03, 0.42), _mat("star", Color(0.75, 0.09, 0.07), 0.55))
				spike.rotation.y = a * TAU / 5.0
		for sx in [-1.0, 1.0]: # fuselage stars
			_cyl(root, Vector3(sx * 0.42, 0.22, 2.7), 0.42, 0.04, _mat("starw", Color(0.88, 0.87, 0.82), 0.6), Vector3(0, 0, PI / 2))
			_cyl(root, Vector3(sx * 0.44, 0.22, 2.7), 0.36, 0.045, _mat("star", Color(0.75, 0.09, 0.07), 0.55), Vector3(0, 0, PI / 2))
	else:
		for sx in [-3.7, 3.7]: # Balkenkreuz wing top
			_box(root, Vector3(sx, -0.085, -0.62), Vector3(1.25, 0.03, 0.34), _mat("crossw", Color(0.87, 0.87, 0.84), 0.6))
			_box(root, Vector3(sx, -0.085, -0.62), Vector3(0.34, 0.03, 1.25), _mat("crossw", Color(0.87, 0.87, 0.84), 0.6))
			_box(root, Vector3(sx, -0.07, -0.62), Vector3(1.05, 0.035, 0.2), _mat("crossb", Color(0.07, 0.07, 0.07), 0.6))
			_box(root, Vector3(sx, -0.07, -0.62), Vector3(0.2, 0.035, 1.05), _mat("crossb", Color(0.07, 0.07, 0.07), 0.6))
		for sx in [-1.0, 1.0]: # fuselage crosses + yellow theatre band
			_box(root, Vector3(sx * 0.43, 0.22, 2.7), Vector3(0.04, 0.3, 1.0), _mat("crossw", Color(0.87, 0.87, 0.84), 0.6))
			_box(root, Vector3(sx * 0.43, 0.22, 2.7), Vector3(0.04, 1.0, 0.3), _mat("crossw", Color(0.87, 0.87, 0.84), 0.6))
			_box(root, Vector3(sx * 0.45, 0.22, 2.7), Vector3(0.045, 0.18, 0.85), _mat("crossb", Color(0.07, 0.07, 0.07), 0.6))
			_box(root, Vector3(sx * 0.45, 0.22, 2.7), Vector3(0.045, 0.85, 0.18), _mat("crossb", Color(0.07, 0.07, 0.07), 0.6))
		_taper(root, Vector3(0, 0.18, 3.85), 0.31, 0.35, 0.5, _mat("tailband", Color(0.78, 0.62, 0.1), 0.55), Vector3(PI / 2, 0, 0))
	return root

func _build_cameras() -> void:
	walk_cam = Camera3D.new()
	walk_cam.fov = 72
	add_child(walk_cam)
	cockpit_cam = Camera3D.new()
	cockpit_cam.fov = 74
	cockpit_cam.position = Vector3(0, 1.14, 0.58)
	plane.add_child(cockpit_cam)
	_build_cockpit()
	chase_cam = Camera3D.new()
	chase_cam.fov = 68
	add_child(chase_cam)
	walk_cam.current = true

## Detailed Yak-1 cockpit: tub, seat, instrument panel with live needles,
## gunsight, stick, throttle quadrant, pedals, canopy frames, mirror.
func _build_cockpit() -> void:
	cockpit_group = Node3D.new()
	cockpit_group.name = "Cockpit"
	plane.add_child(cockpit_group)
	var tub := _mat("cockpit_tub", Color(0.23, 0.27, 0.24), 0.8)
	var panel := _mat("dash", Color(0.1, 0.11, 0.1), 0.55)
	var leather := _mat("seat", Color(0.32, 0.2, 0.12), 0.85)
	var metal := _mat("fmetal", Color(0.42, 0.44, 0.45), 0.35)
	# tub walls, floor, coaming
	for sx in [-0.52, 0.52]:
		_box(cockpit_group, Vector3(sx, 0.42, 0.1), Vector3(0.09, 0.85, 1.9), tub)
	_box(cockpit_group, Vector3(0, 0.02, 0.1), Vector3(1.0, 0.08, 1.9), tub)
	var coaming := _box(cockpit_group, Vector3(0, 0.73, -0.74), Vector3(0.92, 0.09, 0.34), _mat("coaming", Color(0.16, 0.15, 0.13), 0.9))
	coaming.rotation.x = 0.32
	# seat + back + headrest + harness straps
	_box(cockpit_group, Vector3(0, 0.28, 0.72), Vector3(0.62, 0.14, 0.6), leather)
	var seat_back := _box(cockpit_group, Vector3(0, 0.72, 1.0), Vector3(0.62, 0.95, 0.14), leather)
	seat_back.rotation.x = 0.16
	_box(cockpit_group, Vector3(0, 1.28, 1.08), Vector3(0.34, 0.3, 0.16), leather)
	for sx in [-0.16, 0.16]:
		var strap := _box(cockpit_group, Vector3(sx, 0.78, 0.9), Vector3(0.11, 0.85, 0.04), _mat("harness", Color(0.45, 0.4, 0.26), 0.9))
		strap.rotation.x = 0.16
	# instrument panel
	var dash := _box(cockpit_group, Vector3(0, 0.7, -0.54), Vector3(1.0, 0.62, 0.1), panel)
	dash.rotation.x = -0.18
	gauge_needles.clear()
	var gauge_cols := [Color(0.82, 0.8, 0.72), Color(0.75, 0.78, 0.8), Color(0.85, 0.75, 0.6)]
	for row in range(3):
		for col in range(3):
			var gx := -0.34 + col * 0.34
			var gy := 0.92 - row * 0.2
			var gz := -0.48 + row * 0.038
			_cyl(cockpit_group, Vector3(gx, gy, gz), 0.088, 0.035, metal, Vector3(PI / 2 - 0.18, 0, 0)) # rim
			_cyl(cockpit_group, Vector3(gx, gy, gz + 0.012), 0.072, 0.04, _mat("gauge" + str((row + col) % 3), gauge_cols[(row + col) % 3], 0.3), Vector3(PI / 2 - 0.18, 0, 0))
			var needle := _box(cockpit_group, Vector3(gx, gy, gz + 0.04), Vector3(0.014, 0.11, 0.012), _mat("needle", Color(0.75, 0.12, 0.08), 0.4))
			needle.rotation.x = -0.18
			gauge_needles.append(needle)
	# switches / warning lamps row
	for i in range(6):
		var lamp_col := Color(0.85, 0.2, 0.12) if i % 3 == 0 else (Color(0.2, 0.8, 0.3) if i % 3 == 1 else Color(0.9, 0.7, 0.2))
		_ellipsoid(cockpit_group, Vector3(-0.4 + i * 0.16, 0.36, -0.55), Vector3(0.028, 0.028, 0.028), _mat("lamp" + str(i % 3), lamp_col, 0.3))
	# compass ball on coaming
	_ellipsoid(cockpit_group, Vector3(0.36, 0.92, -0.62), Vector3(0.07, 0.07, 0.07), _mat("compass", Color(0.15, 0.18, 0.2), 0.25))
	# gunsight: mount, glass pane, reticle ring + dot
	_box(cockpit_group, Vector3(0, 0.94, -0.78), Vector3(0.09, 0.22, 0.16), panel)
	var sight_glass := _box(cockpit_group, Vector3(0, 1.12, -0.8), Vector3(0.3, 0.34, 0.015), _glass_mat())
	sight_glass.rotation.x = -0.12
	sight_glass.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.085
	torus.outer_radius = 0.1
	var ring_mat := StandardMaterial3D.new()
	ring_mat.albedo_color = Color(1, 0.55, 0.2)
	ring_mat.emission_enabled = true
	ring_mat.emission = Color(1, 0.45, 0.12)
	ring_mat.emission_energy_multiplier = 1.6
	torus.material = ring_mat
	ring.mesh = torus
	ring.position = Vector3(0, 1.12, -0.79)
	ring.rotation.x = PI / 2.0
	cockpit_group.add_child(ring)
	_ellipsoid(cockpit_group, Vector3(0, 1.12, -0.79), Vector3(0.014, 0.014, 0.014), ring_mat)
	# control stick with grip + trigger
	stick_node = Node3D.new()
	stick_node.position = Vector3(0, 0.08, 0.12)
	cockpit_group.add_child(stick_node)
	_cyl(stick_node, Vector3(0, 0.26, 0), 0.035, 0.55, metal)
	var grip := _box(stick_node, Vector3(0, 0.56, 0), Vector3(0.09, 0.2, 0.13), _mat("grip", Color(0.14, 0.12, 0.1), 0.7))
	grip.rotation.x = 0.25
	_box(stick_node, Vector3(0, 0.62, -0.08), Vector3(0.04, 0.1, 0.04), _mat("trigger", Color(0.7, 0.15, 0.1), 0.4))
	# throttle quadrant (left wall) with moving lever
	_box(cockpit_group, Vector3(-0.46, 0.52, -0.05), Vector3(0.12, 0.16, 0.62), panel)
	throttle_lever = Node3D.new()
	throttle_lever.position = Vector3(-0.46, 0.56, 0.18)
	cockpit_group.add_child(throttle_lever)
	var lever := _cyl(throttle_lever, Vector3(0, 0.11, 0), 0.025, 0.26, metal)
	lever.rotation.x = 0.5
	_ellipsoid(throttle_lever, Vector3(0, 0.22, -0.07), Vector3(0.055, 0.055, 0.055), _mat("grip", Color(0.14, 0.12, 0.1), 0.7))
	# rudder pedals + side consoles with placards
	for sx in [-0.2, 0.2]:
		var pedal := _box(cockpit_group, Vector3(sx, 0.22, -0.48), Vector3(0.17, 0.26, 0.05), metal)
		pedal.rotation.x = -0.45
	for sx in [-0.5, 0.5]:
		_box(cockpit_group, Vector3(sx, 0.66, 0.35), Vector3(0.1, 0.08, 0.9), panel)
		_box(cockpit_group, Vector3(sx * 0.92, 0.72, 0.2), Vector3(0.02, 0.16, 0.3), _mat("placard", Color(0.8, 0.78, 0.68), 0.6))
	# canopy frames around pilot + rear-view mirror
	for z in [-0.78, 0.55]:
		_box(cockpit_group, Vector3(0, 1.5, z), Vector3(0.98, 0.045, 0.06), tub)
		for sx in [-0.5, 0.5]:
			_box(cockpit_group, Vector3(sx, 1.14, z), Vector3(0.045, 0.74, 0.06), tub)
	_box(cockpit_group, Vector3(0, 1.6, -0.55), Vector3(0.04, 0.04, 0.45), tub)
	_box(cockpit_group, Vector3(0, 1.45, -0.72), Vector3(0.2, 0.08, 0.025), metal) # mirror

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	add_child(preload("res://scripts/ui/fps_counter.gd").new())
	objective_label = _label(layer, Vector2(24, 18), 22, Color(1, 0.92, 0.7))
	radio_label = _label(layer, Vector2(24, 660), 19, Color(0.75, 0.9, 1))
	hud = _label(layer, Vector2(880, 540), 20, Color(0.9, 0.95, 0.9))
	overlay = _label(layer, Vector2(340, 280), 34, Color(1, 0.95, 0.85))
	overlay.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

func _label(parent: Node, pos: Vector2, size: int, color: Color) -> Label:
	var l := Label.new()
	l.position = pos
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	l.add_theme_constant_override("shadow_offset_x", 2)
	l.add_theme_constant_override("shadow_offset_y", 2)
	parent.add_child(l)
	return l

func _build_audio() -> void:
	engine_audio = AudioStreamPlayer.new()
	engine_audio.stream = SynthAudio.plane_engine_loop()
	engine_audio.volume_db = -60
	add_child(engine_audio)
	gun_audio = AudioStreamPlayer.new()
	gun_audio.stream = SynthAudio.ppsh_fire()
	gun_audio.volume_db = -8
	add_child(gun_audio)

func _build_projectile_pool() -> void:
	var tracer_mat := StandardMaterial3D.new()
	tracer_mat.albedo_color = Color(1, 0.75, 0.3)
	tracer_mat.emission_enabled = true
	tracer_mat.emission = Color(1, 0.6, 0.15)
	tracer_mat.emission_energy_multiplier = 3.0
	for i in range(140):
		var mi := MeshInstance3D.new()
		var mesh := BoxMesh.new()
		mesh.size = Vector3(0.09, 0.09, 2.6)
		mesh.material = tracer_mat
		mi.mesh = mesh
		mi.visible = false
		add_child(mi)
		projectiles.append({"node": mi, "vel": Vector3.ZERO, "life": 0.0, "faction": "soviet", "active": false})

func _set_objective(text: String) -> void:
	objective_label.text = "OBJECTIVE: " + text

func _radio(text: String) -> void:
	radio_text = text
	radio_label.text = "RADIO: " + text
	_radio_t = 7.0

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var mm := event as InputEventMouseMotion
		if in_plane:
			plane.rotate_object_local(Vector3.RIGHT, clampf(mm.relative.y * 0.0016, -0.05, 0.05))
			plane.rotate_object_local(Vector3.BACK, clampf(mm.relative.x * 0.0018, -0.05, 0.05))
		else:
			walk_yaw -= mm.relative.x * 0.0022
			walk_pitch = clampf(walk_pitch - mm.relative.y * 0.0022, -1.2, 1.2)
	if event is InputEventKey and event.pressed and not event.echo:
		var k := (event as InputEventKey).keycode
		if k == KEY_ESCAPE:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			GameManager.return_to_main_menu()
		elif k == KEY_E and not in_plane:
			board_plane()
		elif k == KEY_I and in_plane:
			start_engine()
		elif k == KEY_X and in_plane and speed < 3.0 and plane.position.y <= 1.35:
			exit_plane()
		elif k == KEY_G and in_plane:
			gear_down = not gear_down
		elif k == KEY_C and in_plane:
			external_cam = not external_cam

func board_plane() -> bool:
	if player_pos.distance_to(plane.position) > 16.0:
		_radio("Crew chief: Your Yak is on the runway, comrade!")
		return false
	in_plane = true
	_set_objective("Press I to start engine, W/S throttle, taxi and take off")
	_radio("Crew chief: Clear prop! Start her up with I.")
	return true

func exit_plane() -> void:
	in_plane = false
	engine_on = false
	throttle = 0
	player_pos = plane.position + Vector3(6, 0.5, 0)
	walk_cam.current = true

func start_engine() -> void:
	if in_plane and not engine_on:
		engine_on = true
		engine_audio.play()
		_radio("Tower: Wind calm. Cleared for takeoff, runway north.")

func _physics_process(delta: float) -> void:
	if stage == Stage.DONE or stage == Stage.DEAD:
		return
	if in_plane:
		var inp := {
			"throttle_up": Input.is_key_pressed(KEY_W),
			"throttle_down": Input.is_key_pressed(KEY_S),
			"pitch_up": Input.is_key_pressed(KEY_DOWN),
			"pitch_down": Input.is_key_pressed(KEY_UP),
			"roll_left": Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT),
			"roll_right": Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT),
			"yaw_left": Input.is_key_pressed(KEY_Q),
			"yaw_right": Input.is_key_pressed(KEY_E),
			"fire": Input.is_key_pressed(KEY_SPACE),
			"brake": Input.is_key_pressed(KEY_B),
		}
		step_flight(delta, inp)
	else:
		_step_walk(delta)
	_step_ai(delta)
	_step_projectiles(delta)
	_update_cameras_hud(delta)

func _step_walk(delta: float) -> void:
	var dir := Vector3.ZERO
	var fwd := Vector3(-sin(walk_yaw), 0, -cos(walk_yaw))
	var right := Vector3(cos(walk_yaw), 0, -sin(walk_yaw))
	if Input.is_key_pressed(KEY_W): dir += fwd
	if Input.is_key_pressed(KEY_S): dir -= fwd
	if Input.is_key_pressed(KEY_D): dir += right
	if Input.is_key_pressed(KEY_A): dir -= right
	var run := 9.0 if Input.is_key_pressed(KEY_SHIFT) else 5.0
	player_pos += dir.normalized() * run * delta if dir.length() > 0 else Vector3.ZERO
	player_pos.x = clampf(player_pos.x, -100, 110)
	player_pos.z = clampf(player_pos.z, -160, 110)
	player_pos.y = 1.7

## Core flight model, also driven directly by headless tests.
func step_flight(delta: float, inp: Dictionary) -> void:
	if not engine_on:
		throttle = move_toward(throttle, 0.0, delta)
	else:
		if inp.get("throttle_up", false): throttle = clampf(throttle + delta * 0.45, 0, 1)
		if inp.get("throttle_down", false): throttle = clampf(throttle - delta * 0.55, 0, 1)
	brake = bool(inp.get("brake", false))
	var authority := clampf(speed / 40.0, 0.25, 1.0)
	if inp.get("pitch_up", false): plane.rotate_object_local(Vector3.RIGHT, 0.85 * authority * delta)
	if inp.get("pitch_down", false): plane.rotate_object_local(Vector3.RIGHT, -0.85 * authority * delta)
	if inp.get("roll_left", false): plane.rotate_object_local(Vector3.BACK, -1.7 * authority * delta)
	if inp.get("roll_right", false): plane.rotate_object_local(Vector3.BACK, 1.7 * authority * delta)
	if inp.get("yaw_left", false): plane.rotate_object_local(Vector3.UP, 0.45 * authority * delta)
	if inp.get("yaw_right", false): plane.rotate_object_local(Vector3.UP, -0.45 * authority * delta)
	# thrust vs drag; gravity component along flight path
	var forward := -plane.global_transform.basis.z
	var thrust := throttle * 26.0 if engine_on else 0.0
	var drag := 0.0038 * speed * speed + (2.2 if not gear_down else 3.4) * speed * 0.02
	speed += (thrust - drag - forward.y * 9.8) * delta
	if plane.position.y <= 1.35:
		# rolling friction + wheel brakes
		speed = move_toward(speed, 0.0, (18.0 if brake else 3.5) * delta)
	speed = clampf(speed, 0.0, 145.0)
	# lift / stall
	var airborne := plane.position.y > 1.35
	_stall = airborne and speed < 24.0
	sink = clampf((26.0 - speed) * 0.55, 0.0, 14.0) if airborne else 0.0
	var vel := forward * speed + Vector3.DOWN * sink
	plane.position += vel * delta
	# ground contact
	if plane.position.y <= 1.45:
		var was_airborne := airborne
		plane.position.y = 1.2
		if was_airborne and (sink > 7.0 or not gear_down) and speed > 18.0:
			damage_plane(45.0, "hard landing")
		if stage == Stage.TAKEOFF and speed > 5.0:
			pass
		# level the plane on ground roll
		var b := plane.global_transform.basis
		var flat_fwd := Vector3(forward.x, 0, forward.z).normalized()
		if flat_fwd.length() > 0.1 and speed > 1.0:
			var target := Basis.looking_at(flat_fwd, Vector3.UP)
			plane.global_transform.basis = b.slerp(target, clampf(delta * 2.2, 0, 1)).orthonormalized()
		_check_landing()
	elif stage == Stage.TAKEOFF and plane.position.y > 14.0:
		stage = Stage.COMBAT
		_set_objective("Fly north to the combat zone - destroy the Luftwaffe fighters")
		_radio("Command: Bandits over the factory district! Wingmen joining you.")
		_spawn_combat()
	# prop spin + engine audio
	var prop_node := plane.get_node_or_null("Prop") as Node3D
	if prop_node:
		prop_node.rotation.z += delta * (4.0 + throttle * 55.0) * (1.0 if engine_on else 0.0)
	engine_audio.pitch_scale = 0.55 + throttle * 0.9
	engine_audio.volume_db = -26.0 + throttle * 16.0 if engine_on else -60.0
	# weapons
	_fire_cd -= delta
	if inp.get("fire", false) and _fire_cd <= 0.0 and ammo > 0 and engine_on:
		_fire_cd = 0.09
		ammo -= 1
		_fire_projectile(plane.global_position + forward * 5.0 + Vector3(0, 0.1, 0), forward * 420.0 + vel, "soviet")
		if not gun_audio.playing:
			gun_audio.play()

func _check_landing() -> void:
	if stage == Stage.RETURN and speed < 9.0 and absf(plane.position.x) < 22.0 and plane.position.z > -360.0 and plane.position.z < 90.0:
		stage = Stage.DONE
		engine_on = false
		overlay.text = "MISSION COMPLETE\nWings Over Stalingrad\nKills: %d   Hull: %d%%\nPress ESC for menu" % [kills, int(plane_health)]
		_set_objective("Landed safely. The Motherland thanks you, pilot.")
		_radio("Tower: Welcome home, Volkov. Tea is waiting.")
		SaveManager.complete_mission("mission_07")

func damage_plane(amount: float, _why: String = "") -> void:
	plane_health -= amount
	if plane_health <= 0.0 and stage != Stage.DEAD:
		stage = Stage.DEAD
		overlay.text = "AIRCRAFT LOST\nPress ESC for menu, restart from Mission Select"
		_radio("Command: We have lost a Yak...")

func _spawn_combat() -> void:
	if _combat_spawned:
		return
	_combat_spawned = true
	var base := plane.position + Vector3(0, 55, -520)
	for i in range(3):
		_spawn_ai(base + Vector3(-70 + i * 70, i * 14, -i * 60), "german", 62.0)
	for i in range(2):
		_spawn_ai(plane.position + Vector3(-26 + i * 52, 8, 34), "soviet", 58.0)

func _spawn_ai(pos: Vector3, faction: String, spd: float) -> Dictionary:
	var node := _build_fighter(
		Color(0.32, 0.38, 0.28) if faction == "soviet" else Color(0.36, 0.4, 0.38),
		Color(0.55, 0.58, 0.5) if faction == "soviet" else Color(0.45, 0.5, 0.45),
		faction == "soviet")
	node.position = pos
	node.rotation.y = PI if faction == "german" else 0.0
	add_child(node)
	var smoke := CPUParticles3D.new()
	smoke.amount = 22
	smoke.lifetime = 1.4
	smoke.direction = Vector3(0, 0.4, 1)
	smoke.spread = 18
	smoke.initial_velocity_min = 4
	smoke.initial_velocity_max = 9
	smoke.scale_amount_min = 0.7
	smoke.scale_amount_max = 1.8
	smoke.color = Color(0.15, 0.14, 0.14, 0.55)
	smoke.emitting = false
	node.add_child(smoke)
	var entry := {"node": node, "speed": spd, "health": 60.0, "faction": faction, "fire_cd": randf_range(0.5, 2.0), "smoke": smoke, "alive": true, "evade_t": randf_range(2.0, 5.0)}
	ai_planes.append(entry)
	return entry

func _step_ai(delta: float) -> void:
	for entry in ai_planes:
		if not entry["alive"]:
			# falling wreck
			var n := entry["node"] as Node3D
			if n.position.y > 1.0:
				n.position += Vector3(0, -16, 0) * delta + (-n.global_transform.basis.z) * 22.0 * delta
				n.rotate_object_local(Vector3.BACK, delta * 2.4)
				if n.position.y <= 1.0 and not bool(entry.get("wreck_burning", false)):
					entry["wreck_burning"] = true
					n.position.y = 1.0
					CombatEffects.spawn_explosion(self, n.global_position + Vector3.UP * 0.5, 0.0, &"aircraft")
					CombatEffects.spawn_wreck_fire(self, n.global_position + Vector3.UP * 0.6, 2.1, "WreckFireMission7Plane")
			continue
		var node := entry["node"] as Node3D
		var target_pos: Vector3
		if entry["faction"] == "german":
			# attack player, evade when damaged / periodically break
			entry["evade_t"] -= delta
			if entry["evade_t"] < 0.0:
				entry["evade_t"] = randf_range(3.0, 6.0)
			var evading: bool = entry["evade_t"] > 4.2 or entry["health"] < 22.0
			target_pos = plane.position + (Vector3(120, 40, 160) if evading else Vector3.ZERO)
		else:
			# wingman: engage nearest german, else form on player
			var nearest: Node3D = null
			var best := 1e9
			for other in ai_planes:
				if other["alive"] and other["faction"] == "german":
					var d: float = node.position.distance_to((other["node"] as Node3D).position)
					if d < best:
						best = d
						nearest = other["node"]
			target_pos = nearest.position if nearest else plane.position + Vector3(30, 6, 40)
		var to_target := target_pos - node.position
		var dist := to_target.length()
		if dist > 1.0:
			var desired := Basis.looking_at(to_target.normalized(), Vector3.UP)
			# bank into turn
			var turn := clampf(node.global_transform.basis.z.cross(to_target.normalized()).y, -1.0, 1.0)
			desired = desired.rotated(desired.z, turn * 0.7)
			node.global_transform.basis = node.global_transform.basis.slerp(desired, clampf(delta * 0.85, 0, 1)).orthonormalized()
		var fwd := -node.global_transform.basis.z
		node.position += fwd * float(entry["speed"]) * delta
		node.position.y = clampf(node.position.y, 18.0, 420.0)
		var prop_node := node.get_node_or_null("Prop") as Node3D
		if prop_node:
			prop_node.rotation.z += delta * 48.0
		(entry["smoke"] as CPUParticles3D).emitting = entry["health"] < 34.0
		# fire bursts when roughly aligned and in range
		entry["fire_cd"] -= delta
		var aligned := fwd.dot(to_target.normalized()) > 0.965 if dist > 1.0 else false
		if aligned and dist < 340.0 and dist > 35.0 and entry["fire_cd"] <= 0.0:
			entry["fire_cd"] = randf_range(0.55, 1.15)
			for burst in range(3):
				var spread := Vector3(randf_range(-0.012, 0.012), randf_range(-0.012, 0.012), 0)
				_fire_projectile(node.position + fwd * 5.0, (fwd + spread).normalized() * 400.0, entry["faction"])

func _fire_projectile(pos: Vector3, vel: Vector3, faction: String) -> void:
	for p in projectiles:
		if not p["active"]:
			p["active"] = true
			p["vel"] = vel
			p["life"] = 2.6
			p["faction"] = faction
			var n := p["node"] as MeshInstance3D
			n.position = pos
			n.visible = true
			if vel.length() > 1.0:
				n.global_transform.basis = Basis.looking_at(vel.normalized(), Vector3.UP)
			return

func _step_projectiles(delta: float) -> void:
	for p in projectiles:
		if not p["active"]:
			continue
		p["life"] -= delta
		var n := p["node"] as MeshInstance3D
		n.position += (p["vel"] as Vector3) * delta
		if p["life"] <= 0.0 or n.position.y < 0.0:
			p["active"] = false
			n.visible = false
			continue
		# hits
		if p["faction"] == "german" and in_plane and n.position.distance_to(plane.position) < 6.5:
			p["active"] = false
			n.visible = false
			damage_plane(2.2, "hit")
			continue
		for entry in ai_planes:
			if entry["alive"] and entry["faction"] != p["faction"] and n.position.distance_to((entry["node"] as Node3D).position) < 7.0:
				p["active"] = false
				n.visible = false
				damage_ai(entry, 9.0)
				break

func damage_ai(entry: Dictionary, amount: float) -> void:
	entry["health"] -= amount
	if entry["health"] <= 0.0 and entry["alive"]:
		entry["alive"] = false
		(entry["smoke"] as CPUParticles3D).emitting = true
		if entry["faction"] == "german":
			kills += 1
			_radio("Wingman: Splash one! %d down." % kills)
			if kills >= 3 and stage == Stage.COMBAT:
				stage = Stage.RETURN
				_set_objective("Return to base (south) and land on the runway - G gear, B brake")
				_radio("Command: Sky is clear. Return to base and land, Volkov.")

func _update_cameras_hud(delta: float) -> void:
	_radio_t -= delta
	if _radio_t <= 0.0:
		radio_label.text = ""
	if in_plane:
		if external_cam:
			chase_cam.current = true
			var back := plane.global_transform.basis.z
			chase_cam.global_position = plane.global_position + back * 24.0 + Vector3.UP * 6.0
			chase_cam.look_at(plane.global_position + (-back) * 40.0, Vector3.UP)
		else:
			cockpit_cam.current = true
			var vib := sin(Time.get_ticks_msec() * 0.055) * 0.007 * throttle if engine_on else 0.0
			cockpit_cam.position = Vector3(0, 1.14, 0.58) + Vector3(vib * 0.4, vib, 0)
			if cockpit_group:
				cockpit_group.position.y = vib * 0.55
			if throttle_lever:
				throttle_lever.position.z = lerpf(0.2, -0.28, throttle)
			if stick_node:
				var bank := clampf(plane.global_transform.basis.x.y, -1.0, 1.0)
				stick_node.rotation.z = bank * 0.45
				stick_node.rotation.x = clampf(-plane.global_transform.basis.z.y, -1.0, 1.0) * 0.35
			for gi in range(gauge_needles.size()):
				var frac: float = [speed / 145.0, clampf(plane.position.y / 300.0, 0, 1), throttle, plane_health / 100.0, ammo / 600.0, throttle * 0.9, clampf(speed / 90.0, 0, 1), 0.5 + plane.global_transform.basis.x.y * 0.5, throttle * 0.7][gi]
				(gauge_needles[gi] as MeshInstance3D).rotation.z = lerpf(2.25, -2.25, clampf(frac, 0.0, 1.0))
		var heading := int(rad_to_deg(atan2(-plane.global_transform.basis.z.x, plane.global_transform.basis.z.z)))
		if heading < 0: heading += 360
		hud.text = "IAS %d km/h   ALT %d m   HDG %03d\nTHR %d%%  RPM %d  GEAR %s\nAMMO %d  HULL %d%%  KILLS %d%s" % [
			int(speed * 3.6), int(maxf(plane.position.y - 1.2, 0)), heading,
			int(throttle * 100), int(600 + throttle * 1900), "DOWN" if gear_down else "UP",
			ammo, int(maxf(plane_health, 0)), kills, "\n!! STALL !!" if _stall else ""]
	else:
		walk_cam.current = true
		walk_cam.global_position = player_pos
		walk_cam.rotation = Vector3(walk_pitch, walk_yaw, 0)
		var d := player_pos.distance_to(plane.position)
		hud.text = "WASD walk, mouse look, SHIFT run\n" + ("Press E to board your Yak-1" if d < 16.0 else "Your Yak-1 is %.0f m away" % d)
	if stage == Stage.BOARD and in_plane and engine_on:
		stage = Stage.TAKEOFF
		_set_objective("Throttle up (W), steer with A/D, pull up (DOWN arrow / mouse) past 110 km/h")

## Headless-test helper: board + start without input devices.
func debug_board_and_start() -> void:
	player_pos = plane.position + Vector3(5, 0.5, 0)
	board_plane()
	start_engine()
	stage = Stage.TAKEOFF
