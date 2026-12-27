extends Node3D
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## Mission 7: Wings Over Stalingrad. Self-contained playable air-combat
## mission: walk the Soviet airbase, board the Soviet Il-2-style fighter, start
## engine, taxi, take off, dogfight Bf 109-style fighters with wingmen,
## return and land. Native GDScript flight controller (Jaysestic could not
## be verified as an available Godot framework - see docs).
## Aircraft are the owner's uploaded downloaded models (Soviet fighter
## with interior, two Bf 109s, Zeppelin; license UNKNOWN - see
## docs/AIRCRAFT_ASSET_INVENTORY.md) with the original procedural
## fighter kept as fallback.

const SynthAudio = preload("res://scripts/core/synth_audio.gd")
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const ZeppelinScript = preload("res://scripts/air/zeppelin.gd")
const Il2Cockpit = preload("res://scripts/air/il2_cockpit.gd")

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
var ammo := 1600
const MAX_AMMO := 1600
const PROJ_SPEED := 560.0
var kills := 0
var wave := 0 # Luftwaffe wave currently engaged (1, then 2)
var score := 0
var bandits_down := 0 # all Bf 109s destroyed, by anyone
var total_bandits := 7 # 3 in wave 1 + 4 in wave 2
var _wave_delay := -1.0 # seconds until next wave spawns
var _radio_cd := 0.0
var _warned_low_hull := false
var external_cam := true # dogfight default: external chase view, whole plane visible; C toggles cockpit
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
var hit_audio: AudioStreamPlayer
var lead_label: Label
var hit_label: Label
var _hit_t := 0.0
var _gun_side := 1.0
var _chase_pos := Vector3.ZERO
var _chase_init := false
var ai_planes: Array = [] # dicts: node,speed,health,faction,fire_cd,smoke,alive
var projectiles: Array = [] # pooled dicts: node,vel,life,faction,active
var _mats := {}
var cockpit_group: Node3D
var stick_node: Node3D
var throttle_lever: Node3D
var gauge_needles: Array = []
var cockpit: Node3D
var fuel := 1.0
var engine_temp := 15.0
var _ctl := Vector3.ZERO # pitch, roll, yaw input -1..1
var _head := Vector2.ZERO # cockpit look yaw/pitch (hold right mouse)
var _prev_y := 1.2
var aa_batteries: Array = [] # ground AA: dicts node,pivot,pitch,flash,faction,fire_cd,burst_left,burst_t,range,heavy
var aa_shots := 0
var flak_bursts := 0
var _flak_warn_t := 0.0
var _flak_warned := false
var aa_audio: AudioStreamPlayer
var city_stats := {"buildings": 0, "windows": 0, "chimneys": 0, "trees": 0}
var sun: DirectionalLight3D
var _interior_parts: Array = [] # cached once (was recursive find_child every frame)
var _prop_node: Node3D
var _mouse_stick := Vector2.ZERO # x=roll right, y=mouse down; decays to centre
var enemy_markers: Array = [] # pooled big red Labels, one per bandit
var nearest_arrow: Label
var shoot_hint: Label
var crosshair: Label
var _aa_tick := 0.0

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
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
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
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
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
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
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
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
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
	_build_aa_batteries()
	plane = _build_downloaded_fighter(true, 0)
	plane.position = Vector3(0, 1.2, 40)
	add_child(plane)
	# parked fighters
	for i in range(3):
		var p := _build_fighter(Color(0.32, 0.38, 0.28), Color(0.55, 0.58, 0.5), true) # parked: procedural (perf)
		p.position = Vector3(-34 - i * 14, 1.2, 20 - i * 26)
		p.rotation.y = 0.4 + i * 0.2
		add_child(p)
	var zep := Area3D.new()
	zep.name = "Zeppelin"
	zep.set_script(ZeppelinScript)
	zep.position = Vector3(-220, 130, -420)
	add_child(zep)
	_build_cameras()
	_build_hud()
	_build_audio()
	_build_projectile_pool()
	_set_objective("Walk to your Il-2 and press E to board")
	_radio("Tower: Volkov, your Yak is fuelled and armed. Good hunting.")
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _build_environment() -> void:
	var we := WorldEnvironment.new()
	var env := Environment.new()
	# Overnight polish: same dawn-overcast sky/fog/grade as the
	# campaign missions instead of a flat colour background.
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.13, 0.3, 0.52)
	sky_mat.sky_horizon_color = Color(0.52, 0.6, 0.64)
	sky_mat.sky_curve = 0.12
	sky_mat.ground_bottom_color = Color(0.1, 0.1, 0.09)
	sky_mat.ground_horizon_color = Color(0.28, 0.36, 0.22)
	sky_mat.sun_angle_max = 18.0
	sky_mat.sun_curve = 0.06
	var sky := Sky.new()
	sky.sky_material = sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.32
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.fog_enabled = true
	env.fog_light_color = Color(0.36, 0.42, 0.47)
	env.fog_density = 0.00045
	env.fog_sky_affect = 0.3
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.0
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.09
	env.adjustment_saturation = 1.05
	we.environment = env
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-38, -30, 0)
	sun.light_color = Color(1, 0.86, 0.7)
	sun.light_energy = 1.35
	sun.shadow_normal_bias = 0.8
	sun.shadow_blur = 1.3
	sun.directional_shadow_max_distance = 110.0
	sun.shadow_enabled = true
	add_child(sun)
	# ground: green steppe grass (procedural texture, not flat cream)
	_box(self, Vector3(0, -0.5, -700), Vector3(5200, 1, 5200), _grass_material())
	_build_terrain_detail()
	# Volga river to the east: deep blue water with sandy banks
	_box(self, Vector3(330, -0.02, -400), Vector3(214, 0.08, 2200), _mat("bank", Color(0.45, 0.38, 0.26)))
	var river_mat := EnvironmentMaterialLibrary.get_material(&"water").duplicate() as StandardMaterial3D
	river_mat.albedo_color = Color(0.35, 0.55, 0.75)
	river_mat.uv1_scale = Vector3(6, 60, 1)
	_box(self, Vector3(330, 0.04, -400), Vector3(190, 0.1, 2200), river_mat)
	# runway along -Z
	_box(self, Vector3(0, 0.06, -140), Vector3(26, 0.12, 440), _mat("runway", Color(0.23, 0.23, 0.24)))
	for i in range(22):
		_box(self, Vector3(0, 0.14, 60 - i * 20), Vector3(0.7, 0.05, 7), _mat("stripe", Color(0.85, 0.85, 0.8)))
	# taxiway + apron
	_box(self, Vector3(-28, 0.05, 30), Vector3(34, 0.1, 90), _mat("apron", Color(0.35, 0.35, 0.34)))
	# Stalingrad skyline + smoke far north
	var rng := RandomNumberGenerator.new()
	rng.seed = 1942
	var city_mats: Array = []
	# Tint duplicates so buildings keep brick/concrete colour even if a
	# texture ever fails to load (never white boxes again).
	for spec in [[&"brick", Color(0.42, 0.28, 0.21)], [&"brick_dark", Color(0.34, 0.23, 0.18)], [&"dark_concrete", Color(0.3, 0.29, 0.27)], [&"factory_brick", Color(0.38, 0.25, 0.19)]]:
		var cm := EnvironmentMaterialLibrary.get_material(spec[0]).duplicate() as StandardMaterial3D
		cm.albedo_color = spec[1]
		city_mats.append(cm)
	# Skyline as MultiMesh batches (was ~150 individual draw calls).
	var sky_bodies: Array = [[], [], [], []]
	var sky_roofs: Array = []
	var sky_windows: Array = []
	for i in range(64):
		var x := -460.0 + i * 15.0 + rng.randf_range(-4, 4)
		var h := rng.randf_range(12, 46)
		var z := -700.0 + rng.randf_range(-90, 90)
		var w := rng.randf_range(11, 22)
		sky_bodies[i % 4].append(_xf(Vector3(x, h * 0.5, z), Vector3(w, h, 16)))
		sky_roofs.append(_xf(Vector3(x, h + 0.8, z), Vector3(w + 1.2, 1.6, 17.2)))
		if i % 3 == 0:
			sky_windows.append(_xf(Vector3(x, h * 0.55, z + 8.15), Vector3(w * 0.72, h * 0.62, 0.3)))
	var sky_unit := BoxMesh.new()
	sky_unit.size = Vector3.ONE
	for i in range(4):
		_mm(sky_unit, city_mats[i], sky_bodies[i], "SkylineBuildings" + str(i))
	_mm(sky_unit, _mat("roof", Color(0.16, 0.13, 0.12)), sky_roofs, "SkylineRoofs")
	_mm(sky_unit, _mat("windows", Color(0.08, 0.11, 0.14), 0.3), sky_windows, "SkylineWindows")
	_build_city_detail(rng, city_mats)
	for i in range(7):
		var smoke_mat := StandardMaterial3D.new()
		smoke_mat.albedo_color = Color(0.12, 0.12, 0.13, 0.16)
		smoke_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_cyl(self, Vector3(-340 + i * 105, 78, -720 + rng.randf_range(-40, 40)), rng.randf_range(6, 11), 150, smoke_mat)

## Dense Stalingrad city north of the airfield: ~250 varied buildings
## (brick/concrete, flat + pitched roofs, window strips, chimneys,
## ruined lots), factory halls + tall chimneys west, grain silos by
## the Volga, a church tower, a river bridge, street grid and avenue
## trees. Everything is MultiMesh-batched: hundreds of buildings cost
## only a handful of draw calls (UHD 620 friendly), no collision.
func _mm(mesh: Mesh, mat: Material, transforms: Array, label: String) -> void:
	if transforms.is_empty():
		return
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = transforms.size()
	for i in range(transforms.size()):
		mm.set_instance_transform(i, transforms[i])
	var mmi := MultiMeshInstance3D.new()
	mmi.name = label
	mmi.multimesh = mm
	mmi.material_override = mat
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mmi)

func _xf(pos: Vector3, size: Vector3, rot := Vector3.ZERO) -> Transform3D:
	return Transform3D(Basis.from_euler(rot).scaled(size), pos)

func _build_city_detail(rng: RandomNumberGenerator, city_mats: Array) -> void:
	var unit_box := BoxMesh.new()
	unit_box.size = Vector3.ONE
	var unit_cyl := CylinderMesh.new()
	unit_cyl.top_radius = 0.5
	unit_cyl.bottom_radius = 0.5
	unit_cyl.height = 1.0
	unit_cyl.radial_segments = 12
	var unit_sphere := SphereMesh.new()
	unit_sphere.radius = 0.5
	unit_sphere.height = 1.0
	unit_sphere.radial_segments = 10
	unit_sphere.rings = 6
	var bodies: Array = [[], [], [], []]
	var roofs: Array = []
	var windows: Array = []
	var chimneys: Array = []
	var rubble: Array = []
	var roads: Array = []
	# Street grid: avenues running north + cross streets.
	for i in range(11):
		roads.append(_xf(Vector3(-740 + i * 92, 0.05, -730), Vector3(13, 0.1, 560)))
	for i in range(10):
		roads.append(_xf(Vector3(-280, 0.05, -470 - i * 58), Vector3(980, 0.1, 11)))
	# Building blocks between the streets.
	for col in range(20):
		for row in range(11):
			var x := -718.0 + col * 46.0 + rng.randf_range(-3, 3)
			var z := -492.0 - row * 58.0 + rng.randf_range(-3, 3)
			if x > 195.0:
				continue # keep the river bank clear
			if rng.randf() < 0.13:
				# Bombed-out lot: rubble mound + broken wall stubs.
				rubble.append(_xf(Vector3(x, 1.1, z), Vector3(rng.randf_range(20, 30), 2.2, rng.randf_range(18, 28)), Vector3(0, rng.randf_range(-0.4, 0.4), 0)))
				bodies[rng.randi() % 4].append(_xf(Vector3(x - 9, 3.2, z), Vector3(2.2, 6.4, 20)))
				bodies[rng.randi() % 4].append(_xf(Vector3(x + 8, 2.2, z + 6), Vector3(16, 4.4, 2.2)))
				continue
			var centre := clampf(1.0 - absf(x + 160.0) / 620.0, 0.0, 1.0)
			var h := rng.randf_range(13, 30) + centre * rng.randf_range(0, 30)
			var ruined := rng.randf() < 0.22
			if ruined:
				h *= rng.randf_range(0.45, 0.7)
			var w := rng.randf_range(24, 38)
			var d := rng.randf_range(22, 36)
			bodies[rng.randi() % 4].append(_xf(Vector3(x, h * 0.5, z), Vector3(w, h, d)))
			city_stats["buildings"] += 1
			if ruined:
				# Jagged broken top slab, tilted.
				roofs.append(_xf(Vector3(x + rng.randf_range(-4, 4), h + 0.7, z), Vector3(w * 0.55, 1.6, d * 0.8), Vector3(0, 0, rng.randf_range(-0.09, 0.09))))
				rubble.append(_xf(Vector3(x, 0.8, z + d * 0.62), Vector3(w * 0.8, 1.6, 7)))
			elif rng.randf() < 0.45:
				# Pitched roof: two sloped slabs.
				var rh := rng.randf_range(3.0, 5.5)
				var slope := atan2(rh, d * 0.5)
				var slab := sqrt(rh * rh + d * d * 0.25) + 1.0
				roofs.append(_xf(Vector3(x, h + rh * 0.5, z - d * 0.25), Vector3(w + 1.4, 0.5, slab), Vector3(slope, 0, 0)))
				roofs.append(_xf(Vector3(x, h + rh * 0.5, z + d * 0.25), Vector3(w + 1.4, 0.5, slab), Vector3(-slope, 0, 0)))
			else:
				roofs.append(_xf(Vector3(x, h + 0.7, z), Vector3(w + 1.4, 1.4, d + 1.4)))
			# Window strips on the south face, one per floor.
			var floors := int(h / 4.2)
			for f in range(floors):
				if rng.randf() < 0.18:
					continue
				windows.append(_xf(Vector3(x, 3.0 + f * 4.2, z + d * 0.5 + 0.16), Vector3(w * rng.randf_range(0.6, 0.85), 1.9, 0.3)))
				city_stats["windows"] += 1
			# Rooftop chimneys / vents.
			for c in range(rng.randi_range(0, 2)):
				chimneys.append(_xf(Vector3(x + rng.randf_range(-w * 0.35, w * 0.35), h + 2.2, z + rng.randf_range(-d * 0.3, d * 0.3)), Vector3(1.6, 4.4, 1.6)))
				city_stats["chimneys"] += 1
	# Factory district (west): long halls, sawtooth roofs, tall chimneys.
	var factory_chimneys: Array = []
	for i in range(6):
		var fx := -830.0 + (i % 2) * 95.0
		var fz := -560.0 - int(i / 2) * 150.0
		bodies[3].append(_xf(Vector3(fx, 11, fz), Vector3(84, 22, 46)))
		city_stats["buildings"] += 1
		for s in range(5):
			roofs.append(_xf(Vector3(fx - 32 + s * 16, 24.5, fz), Vector3(15, 0.6, 48), Vector3(0, 0, 0.32)))
		for f in range(4):
			windows.append(_xf(Vector3(fx, 4.5 + f * 4.6, fz + 23.2), Vector3(72, 2.4, 0.3)))
		factory_chimneys.append(_xf(Vector3(fx + 48, 38, fz - 14), Vector3(7, 76, 7)))
		factory_chimneys.append(_xf(Vector3(fx + 48, 30, fz + 16), Vector3(5.5, 60, 5.5)))
		city_stats["chimneys"] += 2
	# Grain elevator + silos on the Volga bank (Stalingrad landmark).
	bodies[2].append(_xf(Vector3(168, 30, -640), Vector3(26, 60, 30)))
	roofs.append(_xf(Vector3(168, 61.5, -640), Vector3(28, 3, 32)))
	city_stats["buildings"] += 1
	var silos: Array = []
	for i in range(6):
		silos.append(_xf(Vector3(140 + (i % 3) * 17, 19, -592 - int(i / 3) * 19), Vector3(15, 38, 15)))
	# Church: nave, tower, spire, dome.
	bodies[0].append(_xf(Vector3(-96, 10, -586), Vector3(30, 20, 44)))
	roofs.append(_xf(Vector3(-96, 23, -597), Vector3(32, 0.6, 26), Vector3(0.5, 0, 0)))
	roofs.append(_xf(Vector3(-96, 23, -575), Vector3(32, 0.6, 26), Vector3(-0.5, 0, 0)))
	bodies[0].append(_xf(Vector3(-96, 26, -560), Vector3(11, 52, 11)))
	city_stats["buildings"] += 1
	var spire := CylinderMesh.new()
	spire.top_radius = 0.02
	spire.bottom_radius = 0.5
	spire.height = 1.0
	spire.radial_segments = 10
	_mm(spire, _mat("spire", Color(0.16, 0.3, 0.26), 0.6), [_xf(Vector3(-96, 60, -560), Vector3(13, 17, 13))], "CityChurchSpire")
	_mm(unit_sphere, _mat("dome", Color(0.2, 0.36, 0.3), 0.5), [_xf(Vector3(-96, 29, -592), Vector3(17, 13, 17))], "CityChurchDome")
	for f in range(5):
		windows.append(_xf(Vector3(-96, 8 + f * 9.0, -554.3), Vector3(3.2, 5.0, 0.3)))
	# Volga bridge: deck, piers, truss sides, end towers.
	var bridge: Array = [_xf(Vector3(335, 13, -640), Vector3(330, 2.4, 15))]
	for i in range(6):
		bridge.append(_xf(Vector3(205 + i * 52, 5.5, -640), Vector3(7, 11, 11)))
	for side in [-7.2, 7.2]:
		bridge.append(_xf(Vector3(335, 18.5, -640 + side), Vector3(330, 1.2, 1.2)))
		for i in range(16):
			bridge.append(_xf(Vector3(185 + i * 20, 16, -640 + side), Vector3(1.1, 6.5, 1.1), Vector3(0, 0, 0.5 if i % 2 == 0 else -0.5)))
	_mm(unit_box, _mat("bridge_steel", Color(0.24, 0.27, 0.29), 0.55), bridge, "CityBridge")
	bodies[2].append(_xf(Vector3(196, 17, -640), Vector3(12, 34, 20)))
	bodies[2].append(_xf(Vector3(474, 17, -640), Vector3(12, 34, 20)))
	# Avenue trees inside the city.
	var trunks: Array = []
	var crowns: Array = []
	for i in range(150):
		var tx := -740.0 + (i % 11) * 92.0 + (9.0 if i % 2 == 0 else -9.0)
		var tz := -470.0 - float(i / 11) * 38.0 + rng.randf_range(-6, 6)
		var th := rng.randf_range(6.0, 10.0)
		trunks.append(_xf(Vector3(tx, th * 0.3, tz), Vector3(0.7, th * 0.6, 0.7)))
		crowns.append(_xf(Vector3(tx, th * 0.82, tz), Vector3(rng.randf_range(4.5, 7), th * 0.62, rng.randf_range(4.5, 7))))
		city_stats["trees"] += 1
	# Water tower + factory cranes.
	silos.append(_xf(Vector3(-430, 26, -700), Vector3(13, 13, 13)))
	factory_chimneys.append(_xf(Vector3(-430, 10, -700), Vector3(3.5, 20, 3.5)))
	var cranes: Array = []
	for i in range(3):
		var cx := -760.0 + i * 70.0
		cranes.append(_xf(Vector3(cx, 20, -505), Vector3(2.2, 40, 2.2)))
		cranes.append(_xf(Vector3(cx + 13, 39, -505), Vector3(30, 1.6, 1.6), Vector3(0, 0, 0.18)))
	_mm(unit_box, _mat("crane", Color(0.3, 0.26, 0.2), 0.6), cranes, "CityCranes")
	for i in range(4):
		_mm(unit_box, city_mats[i], bodies[i], "CityBuildings" + str(i))
	_mm(unit_box, _mat("city_roof", Color(0.11, 0.09, 0.08)), roofs, "CityRoofs")
	_mm(unit_box, _mat("city_windows", Color(0.07, 0.1, 0.13), 0.3), windows, "CityWindows")
	_mm(unit_box, _mat("city_chimney", Color(0.4, 0.28, 0.22)), chimneys, "CityChimneys")
	_mm(unit_cyl, _mat("factory_chimney", Color(0.42, 0.3, 0.24)), factory_chimneys, "CityFactoryChimneys")
	_mm(unit_cyl, _mat("silo", Color(0.52, 0.5, 0.46)), silos, "CitySilos")
	_mm(unit_box, _mat("city_rubble", Color(0.36, 0.32, 0.28)), rubble, "CityRubble")
	_mm(unit_box, _mat("city_road", Color(0.21, 0.2, 0.19)), roads, "CityRoads")
	_mm(unit_cyl, _mat("trunk", Color(0.24, 0.17, 0.11)), trunks, "CityTreeTrunks")
	_mm(unit_sphere, _mat("leaf", Color(0.13, 0.28, 0.12)), crowns, "CityTreeCrowns")

## Procedural grass texture: multi-scale value noise in greens/browns so
## the steppe reads as grassland from the air instead of flat cream.
func _grass_material() -> StandardMaterial3D:
	if _mats.has("grass"):
		return _mats["grass"]
	var size := 256
	var img := Image.create(size, size, false, Image.FORMAT_RGB8)
	var rng := RandomNumberGenerator.new()
	rng.seed = 1943
	var coarse: Array = []
	for i in range(33 * 33):
		coarse.append(rng.randf())
	for y in range(size):
		for x in range(size):
			var gx := float(x) / size * 32.0
			var gy := float(y) / size * 32.0
			var x0 := int(gx) % 32
			var y0 := int(gy) % 32
			var fx: float = gx - floorf(gx)
			var fy: float = gy - floorf(gy)
			var n: float = lerpf(lerpf(coarse[y0 * 33 + x0], coarse[y0 * 33 + x0 + 1], fx), lerpf(coarse[(y0 + 1) * 33 + x0], coarse[(y0 + 1) * 33 + x0 + 1], fx), fy)
			var grain := rng.randf() * 0.16
			var c := Color(0.16 + n * 0.14 + grain, 0.3 + n * 0.2 + grain, 0.1 + n * 0.07)
			if n > 0.72:
				c = Color(0.42 + grain, 0.36 + grain, 0.16) # dry patches
			img.set_pixel(x, y, c)
	img.generate_mipmaps()
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.roughness = 0.96
	m.uv1_scale = Vector3(160, 160, 1)
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_mats["grass"] = m
	return m

## Field patches, dirt roads and tree lines so the terrain has real
## structure from dogfight altitude (all flat/cheap, no collision).
func _build_terrain_detail() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 27
	var field_colors := [Color(0.24, 0.38, 0.14), Color(0.5, 0.42, 0.18), Color(0.34, 0.26, 0.15), Color(0.18, 0.32, 0.16), Color(0.44, 0.34, 0.2)]
	for i in range(70):
		var x := rng.randf_range(-900, 180)
		var z := rng.randf_range(-1050, 320)
		if absf(x) < 90 and z > -420 and z < 160:
			continue # keep the airfield clear
		var patch := _box(self, Vector3(x, 0.03, z), Vector3(rng.randf_range(90, 240), 0.06, rng.randf_range(70, 200)), _mat("field" + str(i % field_colors.size()), field_colors[i % field_colors.size()]))
		patch.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for i in range(5):
		var road := _box(self, Vector3(-520 + i * 190, 0.06, -380), Vector3(9, 0.08, 1500), _mat("dirtroad", Color(0.4, 0.33, 0.23)))
		road.rotation.y = rng.randf_range(-0.22, 0.22)
		road.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var trunk := _mat("trunk", Color(0.24, 0.17, 0.11))
	var leaf := _mat("leaf", Color(0.13, 0.28, 0.12))
	var leaf2 := _mat("leaf2", Color(0.2, 0.36, 0.14))
	var tree_trunks: Array = []
	var tree_crowns: Array = [[], []]
	for i in range(150):
		var along_river := i < 80
		var x := rng.randf_range(205, 232) if along_river else rng.randf_range(-850, 160)
		var z := rng.randf_range(-1000, 300)
		if absf(x) < 100 and z > -420 and z < 160:
			continue
		var h := rng.randf_range(5.0, 9.0)
		tree_trunks.append(_xf(Vector3(x, h * 0.28, z), Vector3(0.64, h * 0.56, 0.64)))
		tree_crowns[i % 2].append(_xf(Vector3(x, h * 0.78, z), Vector3(rng.randf_range(3.6, 5.6), h * 0.68, rng.randf_range(3.6, 5.6))))
	var tree_cyl := CylinderMesh.new()
	tree_cyl.top_radius = 0.5
	tree_cyl.bottom_radius = 0.5
	tree_cyl.height = 1.0
	tree_cyl.radial_segments = 7
	var tree_sphere := SphereMesh.new()
	tree_sphere.radius = 0.5
	tree_sphere.height = 1.0
	tree_sphere.radial_segments = 9
	tree_sphere.rings = 5
	_mm(tree_cyl, trunk, tree_trunks, "TerrainTreeTrunks")
	_mm(tree_sphere, leaf, tree_crowns[0], "TerrainTreeCrowns0")
	_mm(tree_sphere, leaf2, tree_crowns[1], "TerrainTreeCrowns1")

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

func _figure(pos: Vector3, color: Color) -> void:
	var body := MeshInstance3D.new()
	var cap := CapsuleMesh.new()
	cap.radius = 0.32
	cap.height = 1.7
	cap.material = _mat("crew" + str(color), color)
	body.mesh = cap
	body.position = pos + Vector3(0, 0.9, 0)
	add_child(body)

## Uploaded downloaded fighter model (Soviet interior fighter or one
## of the two Bf 109 variants), centred, nose -Z, spinning Prop pivot.
## Falls back to the procedural fighter if the GLB cannot load.
func _build_downloaded_fighter(soviet: bool, variant: int) -> Node3D:
	var model: Node3D = null
	if soviet:
		model = GLTFAssetLoader.instantiate_soviet_fighter()
	elif variant == 0:
		model = GLTFAssetLoader.instantiate_bf109_f2()
	else:
		model = GLTFAssetLoader.instantiate_bf109_second()
	if model == null:
		return _build_fighter(Color(0.32, 0.38, 0.28) if soviet else Color(0.36, 0.4, 0.38),
			Color(0.55, 0.58, 0.5) if soviet else Color(0.45, 0.5, 0.45), soviet)
	var root := Node3D.new()
	root.name = "DownloadedFighter"
	# Model centre sits at root origin; lift so gear rests near y=-1.2
	# like the procedural fighter (plane root flies at y=1.2 parked).
	model.position.y = 0.35
	root.add_child(model)
	# Heavy downloaded meshes never cast shadows (UHD 620 budget).
	for n in model.find_children("*", "GeometryInstance3D", true, false):
		(n as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return root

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
	walk_cam.far = 2600.0
	add_child(walk_cam)
	cockpit_cam = Camera3D.new()
	cockpit_cam.fov = 74
	cockpit_cam.far = 2600.0
	cockpit_cam.position = Vector3(0, 1.42, 0.42)
	plane.add_child(cockpit_cam)
	_build_cockpit()
	chase_cam = Camera3D.new()
	chase_cam.far = 2600.0
	add_child(chase_cam)
	walk_cam.current = true

## Original Il-2-inspired cockpit (scripts/air/il2_cockpit.gd).
func _build_cockpit() -> void:
	cockpit = Il2Cockpit.new()
	cockpit.position.z = -0.3
	plane.add_child(cockpit)
	cockpit_group = cockpit
	stick_node = cockpit.stick_node
	throttle_lever = cockpit.throttle_lever

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	add_child(preload("res://scripts/ui/fps_counter.gd").new())
	objective_label = _label(layer, Vector2(24, 18), 22, Color(1, 0.92, 0.7))
	radio_label = _label(layer, Vector2(24, 660), 19, Color(0.75, 0.9, 1))
	hud = _label(layer, Vector2(880, 540), 20, Color(0.9, 0.95, 0.9))
	overlay = _label(layer, Vector2(340, 280), 34, Color(1, 0.95, 0.85))
	overlay.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lead_label = _label(layer, Vector2(640, 360), 46, Color(1, 0.85, 0.1))
	lead_label.text = "◎ AIM HERE"
	lead_label.visible = false
	# Big red marker per bandit + direction arrow to the nearest one.
	# These NEVER hide in combat: off-screen enemies clamp to the
	# screen edge so the player always knows where to turn.
	for i in range(7):
		var mk := _label(layer, Vector2(640, 300), 34, Color(1, 0.12, 0.08))
		mk.text = "▼ Bf 109"
		mk.visible = false
		enemy_markers.append(mk)
	nearest_arrow = _label(layer, Vector2(640, 200), 54, Color(1, 0.2, 0.1))
	nearest_arrow.text = "➤"
	nearest_arrow.visible = false
	crosshair = _label(layer, Vector2(632, 338), 34, Color(0.4, 1, 0.45))
	crosshair.text = "+"
	crosshair.visible = false
	shoot_hint = _label(layer, Vector2(430, 612), 30, Color(1, 0.9, 0.25))
	shoot_hint.text = "SPACE / LEFT MOUSE = SHOOT"
	shoot_hint.visible = false
	hit_label = _label(layer, Vector2(632, 330), 26, Color(1, 0.35, 0.2))
	hit_label.text = "✕ HIT"
	hit_label.visible = false

func _label(parent: Node, pos: Vector2, size: int, color: Color) -> Label:
	var l := Label.new()
	l.position = pos
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	l.add_theme_constant_override("shadow_offset_x", 2)
	l.add_theme_constant_override("shadow_offset_y", 2)
	l.add_theme_constant_override("outline_size", 8)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.9))
	parent.add_child(l)
	return l

func _build_audio() -> void:
	engine_audio = AudioStreamPlayer.new()
	engine_audio.stream = SynthAudio.plane_engine_loop()
	engine_audio.volume_db = -60
	add_child(engine_audio)
	gun_audio = AudioStreamPlayer.new()
	gun_audio.stream = SynthAudio.ppsh_fire()
	gun_audio.volume_db = -6
	gun_audio.max_polyphony = 10
	add_child(gun_audio)
	hit_audio = AudioStreamPlayer.new()
	hit_audio.stream = SynthAudio.impact_masonry()
	hit_audio.volume_db = -10
	hit_audio.max_polyphony = 6
	add_child(hit_audio)
	aa_audio = AudioStreamPlayer.new()
	aa_audio.stream = SynthAudio.flak_fire()
	aa_audio.volume_db = -14
	aa_audio.max_polyphony = 8
	add_child(aa_audio)

func _build_projectile_pool() -> void:
	var tracer_mat := StandardMaterial3D.new()
	tracer_mat.albedo_color = Color(1, 0.75, 0.3)
	tracer_mat.emission_enabled = true
	tracer_mat.emission = Color(1, 0.6, 0.15)
	tracer_mat.emission_energy_multiplier = 4.5
	var german_mat := StandardMaterial3D.new()
	german_mat.albedo_color = Color(1, 0.35, 0.15)
	german_mat.emission_enabled = true
	german_mat.emission = Color(1, 0.22, 0.08)
	german_mat.emission_energy_multiplier = 3.0
	for i in range(160):
		var mi := MeshInstance3D.new()
		mi.mesh = _tracer_mesh(tracer_mat)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.visible = false
		add_child(mi)
		projectiles.append({"node": mi, "vel": Vector3.ZERO, "life": 0.0, "faction": "soviet", "shooter": "", "active": false, "kind": "", "fuse": 0.0, "mat_soviet": tracer_mat, "mat_german": german_mat})

var _shared_tracer_mesh: BoxMesh
func _tracer_mesh(mat: Material) -> BoxMesh:
	if _shared_tracer_mesh == null:
		_shared_tracer_mesh = BoxMesh.new()
		_shared_tracer_mesh.size = Vector3(0.16, 0.16, 4.6)
		_shared_tracer_mesh.material = mat
	return _shared_tracer_mesh

func _set_objective(text: String) -> void:
	objective_label.text = "OBJECTIVE: " + text

func _radio(text: String) -> void:
	radio_text = text
	radio_label.text = "RADIO: " + text
	_radio_t = 7.0

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var mm := event as InputEventMouseMotion
		if in_plane and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
			_head.x = clampf(_head.x - mm.relative.x * 0.0022, -2.4, 2.4)
			_head.y = clampf(_head.y - mm.relative.y * 0.0022, -0.7, 0.9)
		elif in_plane:
			# Virtual stick: mouse movement bends the stick, it springs
			# back to centre. Mouse UP = climb, mouse DOWN = dive,
			# mouse LEFT/RIGHT = bank. No instant twitchy rotation.
			_mouse_stick.x = clampf(_mouse_stick.x + mm.relative.x * 0.0035, -1.0, 1.0)
			_mouse_stick.y = clampf(_mouse_stick.y + mm.relative.y * 0.0035, -1.0, 1.0)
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
	external_cam = true
	_chase_init = false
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
			"fire": Input.is_key_pressed(KEY_SPACE) or Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT),
			"brake": Input.is_key_pressed(KEY_B),
		}
		step_flight(delta, inp)
	else:
		_step_walk(delta)
	_step_ai(delta)
	_step_aa(delta)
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
		if inp.get("throttle_up", false): throttle = clampf(throttle + delta * 1.25, 0, 1)
		if inp.get("throttle_down", false): throttle = clampf(throttle - delta * 1.25, 0, 1)
	brake = bool(inp.get("brake", false))
	var want := Vector3(
		(1.0 if inp.get("pitch_up", false) else 0.0) - (1.0 if inp.get("pitch_down", false) else 0.0) - _mouse_stick.y,
		(1.0 if inp.get("roll_right", false) else 0.0) - (1.0 if inp.get("roll_left", false) else 0.0) + _mouse_stick.x,
		(1.0 if inp.get("yaw_right", false) else 0.0) - (1.0 if inp.get("yaw_left", false) else 0.0))
	want.x = clampf(want.x, -1.0, 1.0)
	want.y = clampf(want.y, -1.0, 1.0)
	_ctl = _ctl.lerp(want, clampf(delta * 5.0, 0.0, 1.0)) # smooth stick
	_mouse_stick = _mouse_stick.lerp(Vector2.ZERO, clampf(delta * 2.6, 0.0, 1.0))
	if engine_on:
		fuel = maxf(fuel - delta * (0.0004 + throttle * 0.0016), 0.0)
		if fuel <= 0.0:
			engine_on = false
			_radio("Engine coughs and dies - fuel empty!")
	engine_temp = move_toward(engine_temp, 15.0 + (95.0 * throttle if engine_on else 0.0), delta * 4.0)
	var authority := clampf(speed / 30.0, 0.4, 1.1)
	plane.rotate_object_local(Vector3.RIGHT, _ctl.x * 0.95 * authority * delta)
	plane.rotate_object_local(Vector3.BACK, _ctl.y * 1.9 * authority * delta)
	plane.rotate_object_local(Vector3.UP, -_ctl.z * 0.7 * authority * delta)
	if plane.position.y > 3.0 and speed > 18.0:
		# Coordinated turn: banked plane turns into the bank by itself.
		plane.rotate_object_local(Vector3.UP, clampf(plane.global_transform.basis.x.y, -1.0, 1.0) * 0.62 * delta)
		# Auto-level assist: hands off the stick and the wings come
		# back level instead of spiralling into the ground.
		if absf(want.y) < 0.06:
			var bank := asin(clampf(plane.global_transform.basis.x.y, -1.0, 1.0))
			plane.rotate_object_local(Vector3.BACK, -bank * clampf(delta * 1.5, 0.0, 1.0))
		if absf(want.x) < 0.06:
			var nose := asin(clampf(-plane.global_transform.basis.z.y, -1.0, 1.0))
			if absf(nose) > 0.5:
				plane.rotate_object_local(Vector3.RIGHT, -sign(nose) * (absf(nose) - 0.5) * clampf(delta * 1.2, 0.0, 1.0))
	# thrust vs drag; gravity component along flight path
	var forward := -plane.global_transform.basis.z
	var thrust := throttle * 40.0 if engine_on else 0.0
	var drag := 0.0025 * speed * speed + (2.2 if not gear_down else 3.4) * speed * 0.02
	speed += (thrust - drag - forward.y * 9.8) * delta
	if plane.position.y <= 1.35:
		# rolling friction + wheel brakes
		speed = move_toward(speed, 0.0, (18.0 if brake else 3.5) * delta)
	speed = clampf(speed, 0.0, 185.0)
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
	if _prop_node == null:
		_prop_node = plane.find_child("Prop", true, false) as Node3D
	var prop_node := _prop_node
	if prop_node:
		var axis := Vector3.RIGHT if str(prop_node.get_meta("spin_axis", "z")) == "x" else Vector3.BACK
		prop_node.rotate_object_local(axis, delta * (4.0 + throttle * 55.0) * (1.0 if engine_on else 0.0))
	engine_audio.pitch_scale = 0.6 + throttle * 0.85 + clampf(speed / 185.0, 0.0, 1.0) * 0.35
	engine_audio.volume_db = -20.0 + throttle * 14.0 if engine_on else -60.0
	# weapons
	_fire_cd -= delta
	if inp.get("fire", false) and _fire_cd <= 0.0 and ammo > 0 and engine_on:
		_fire_cd = 0.04 # ~25 rounds/s twin guns
		ammo -= 1
		_gun_side = -_gun_side
		var gun_pos := plane.global_position + plane.global_transform.basis.x * 2.6 * _gun_side + forward * 4.0
		# Lock-on aim assist: locked nearest bandit, tracers converge
		# on its lead point when roughly aimed at it (◎ marker).
		var aim_dir := forward
		var lp := lead_point()
		if lp != Vector3.INF:
			var to_lead := (lp - gun_pos).normalized()
			if forward.dot(to_lead) > 0.90:
				aim_dir = forward.slerp(to_lead, 0.75).normalized()
		_fire_projectile(gun_pos, aim_dir * PROJ_SPEED + vel, "soviet", "player")
		gun_audio.pitch_scale = randf_range(0.92, 1.08)
		gun_audio.play()

func _check_landing() -> void:
	if stage == Stage.RETURN and speed < 9.0 and absf(plane.position.x) < 22.0 and plane.position.z > -360.0 and plane.position.z < 90.0:
		stage = Stage.DONE
		engine_on = false
		score += 500 + int(maxf(plane_health, 0.0)) * 5 # landing + hull bonus
		var rating := "ACE OF STALINGRAD" if kills >= 5 else ("VETERAN" if kills >= 3 else "PILOT")
		overlay.text = "MISSION COMPLETE\nWings Over Stalingrad\nScore: %d   Your kills: %d/%d   Hull: %d%%\nRating: %s\nPress ESC for menu" % [score, kills, total_bandits, int(plane_health), rating]
		_set_objective("Landed safely. The Motherland thanks you, pilot.")
		_radio("Tower: Welcome home, Volkov. Tea is waiting.")
		SaveManager.complete_mission("mission_07")

func damage_plane(amount: float, _why: String = "") -> void:
	plane_health -= amount
	if plane_health < 35.0 and not _warned_low_hull and stage == Stage.COMBAT:
		_warned_low_hull = true
		_radio("Wingman Orlov: Volkov, you are trailing smoke! Break and climb!")
	if plane_health <= 0.0 and stage != Stage.DEAD:
		stage = Stage.DEAD
		overlay.text = "AIRCRAFT LOST\nPress ESC for menu, restart from Mission Select"
		_radio("Command: We have lost the Il-2...")

## ---- Ground anti-aircraft batteries ----
## German Flakvierling/88mm batteries around the city fire flak at
## the player and wingmen; Soviet 37mm batteries at the airbase fire
## at Bf 109s. Shells are pooled tracers with a timed fuse: they
## burst near the target (black flak puff + shrapnel radius), mostly
## near misses, so flak pressures you without instantly killing you.
func _build_aa_batteries() -> void:
	# Soviet airbase defence (fires at Luftwaffe)
	_build_aa_battery(Vector3(36, 0, -16), "soviet", false)
	_build_aa_battery(Vector3(-66, 0, -96), "soviet", false)
	_build_aa_battery(Vector3(74, 0, 78), "soviet", false)
	# German batteries: city edge, factory district, silos, centre
	_build_aa_battery(Vector3(-130, 0, -462), "german", false)
	_build_aa_battery(Vector3(-640, 0, -660), "german", true)
	_build_aa_battery(Vector3(96, 0, -628), "german", false)
	_build_aa_battery(Vector3(-330, 0, -730), "german", true)

func _build_aa_battery(pos: Vector3, faction: String, heavy: bool) -> void:
	var root := Node3D.new()
	root.name = "AABattery_%s_%d" % [faction, aa_batteries.size()]
	root.position = pos
	add_child(root)
	var gun_mat := _mat("aa_gun_" + faction, Color(0.23, 0.27, 0.22) if faction == "german" else Color(0.3, 0.36, 0.24), 0.55)
	var sand := _mat("sand", Color(0.55, 0.5, 0.38))
	var wood := _mat("wood", Color(0.42, 0.32, 0.2))
	# earth mound + sandbag ring + ammo crates
	_cyl(root, Vector3(0, 0.35, 0), 7.5, 0.7, _mat("aa_earth", Color(0.36, 0.3, 0.21)))
	for i in range(12):
		var a := i * TAU / 12.0
		_box(root, Vector3(cos(a) * 6.4, 0.85, sin(a) * 6.4), Vector3(3.6, 1.5, 1.5), sand, -a)
	for i in range(4):
		_box(root, Vector3(4.6, 0.7 + (i / 2) * 1.3, 3.4 + (i % 2) * 1.6), Vector3(2.0, 1.25, 1.4), wood)
	for i in range(5): # stacked shells
		_cyl(root, Vector3(-4.4 + (i % 3) * 0.55, 0.75, 3.8 + int(i / 3) * 0.55), 0.16, 1.5, _mat("aa_shell", Color(0.55, 0.48, 0.3), 0.4))
	# rotating pivot + elevating barrel group
	var pivot := Node3D.new()
	pivot.position.y = 1.15
	root.add_child(pivot)
	_cyl(pivot, Vector3(0, 0.25, 0), 1.35, 0.5, gun_mat) # turntable
	_box(pivot, Vector3(0, 1.0, 0.55), Vector3(2.5, 1.7, 0.35), gun_mat) # gun shield
	_box(pivot, Vector3(0, 0.75, 1.15), Vector3(1.7, 1.1, 1.5), gun_mat) # breech/receiver
	var pitch := Node3D.new()
	pitch.position = Vector3(0, 1.25, 0.3)
	pitch.rotation.x = 0.75
	pivot.add_child(pitch)
	var barrels: Array = []
	if heavy: # 88mm: one long barrel
		barrels = [Vector3(0, 0, 0)]
	elif faction == "german": # Flakvierling: four barrels
		barrels = [Vector3(-0.55, 0.32, 0), Vector3(0.55, 0.32, 0), Vector3(-0.55, -0.32, 0), Vector3(0.55, -0.32, 0)]
	else: # Soviet twin 37mm
		barrels = [Vector3(-0.42, 0, 0), Vector3(0.42, 0, 0)]
	var blen := 7.2 if heavy else 5.4
	for off in barrels:
		_cyl(pitch, off + Vector3(0, 0, -blen * 0.5), 0.17 if heavy else 0.12, blen, _mat("aa_barrel", Color(0.16, 0.17, 0.16), 0.4), Vector3(PI / 2, 0, 0))
		_cyl(pitch, off + Vector3(0, 0, -blen + 0.35), 0.24 if heavy else 0.18, 0.7, gun_mat, Vector3(PI / 2, 0, 0)) # muzzle brake
	# muzzle flash (emissive, shown briefly per shot)
	var flash_mat := StandardMaterial3D.new()
	flash_mat.albedo_color = Color(1, 0.72, 0.25)
	flash_mat.emission_enabled = true
	flash_mat.emission = Color(1, 0.55, 0.12)
	flash_mat.emission_energy_multiplier = 5.0
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var flash := _ellipsoid(pitch, Vector3(0, 0, -blen - 0.7), Vector3(0.85, 0.85, 1.5), flash_mat)
	flash.visible = false
	flash.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# crew: gunner + loaders in faction uniform, helmets
	var crew_color := Color(0.32, 0.36, 0.33) if faction == "german" else Color(0.4, 0.38, 0.26)
	for cpos in [Vector3(1.7, 0, 1.5), Vector3(-1.8, 0, 1.2), Vector3(-3.4, 0, 3.6)]:
		var body := MeshInstance3D.new()
		var cap := CapsuleMesh.new()
		cap.radius = 0.34
		cap.height = 1.75
		cap.material = _mat("aa_crew_" + faction, crew_color)
		body.mesh = cap
		body.position = cpos + Vector3(0, 1.25, 0)
		root.add_child(body)
		_ellipsoid(root, cpos + Vector3(0, 2.18, 0), Vector3(0.34, 0.2, 0.38), _mat("aa_helmet_" + faction, crew_color.darkened(0.25), 0.5))
	# faction flag so the battery reads from the air
	_cyl(root, Vector3(5.6, 3.2, -4.6), 0.07, 6.4, _mat("dark", Color(0.2, 0.2, 0.2)))
	_box(root, Vector3(6.55, 5.9, -4.6), Vector3(1.9, 1.15, 0.08), _mat("aa_flag_" + faction, Color(0.62, 0.1, 0.08) if faction == "german" else Color(0.72, 0.09, 0.07), 0.7))
	aa_batteries.append({"node": root, "pivot": pivot, "pitch": pitch, "flash": flash, "flash_t": 0.0,
		"faction": faction, "heavy": heavy, "fire_cd": randf_range(0.4, 1.6), "burst_left": 0, "burst_t": 0.0,
		"range": 720.0 if heavy else 620.0, "muzzle_len": blen})

func _aa_target(bat: Dictionary) -> Dictionary:
	# Nearest hostile aircraft in range/altitude; player counts for German guns.
	var origin := (bat["node"] as Node3D).global_position
	var best := {}
	var best_d := float(bat["range"])
	if bat["faction"] == "german" and in_plane and plane.position.y > 26.0:
		var d := origin.distance_to(plane.position)
		if d < best_d:
			best_d = d
			best = {"pos": plane.position, "vel": (-plane.global_transform.basis.z) * speed, "player": true}
	for entry in ai_planes:
		if not entry["alive"] or entry["faction"] == bat["faction"]:
			continue
		var np := (entry["node"] as Node3D).position
		if np.y < 24.0:
			continue
		var d2 := origin.distance_to(np)
		if d2 < best_d:
			best_d = d2
			best = {"pos": np, "vel": entry["vel"], "player": false}
	return best

func _step_aa(delta: float) -> void:
	_flak_warn_t = maxf(_flak_warn_t - delta, 0.0)
	if stage != Stage.COMBAT and stage != Stage.RETURN:
		return
	_aa_tick -= delta
	var aa_search := _aa_tick <= 0.0
	if aa_search:
		_aa_tick = 0.12
	for bat in aa_batteries:
		bat["flash_t"] = maxf(float(bat["flash_t"]) - delta, 0.0)
		(bat["flash"] as Node3D).visible = float(bat["flash_t"]) > 0.0
		var target: Dictionary = bat.get("target_cache", {})
		if aa_search or target.is_empty():
			target = _aa_target(bat)
			bat["target_cache"] = target
		if target.is_empty():
			bat["burst_left"] = 0
			continue
		# track the target: yaw pivot + elevate barrels
		var origin := (bat["node"] as Node3D).global_position + Vector3.UP * 2.4
		var tpos := target["pos"] as Vector3
		var flat := Vector3(tpos.x - origin.x, 0, tpos.z - origin.z)
		(bat["pivot"] as Node3D).rotation.y = atan2(-flat.x, -flat.z)
		var elev := atan2(tpos.y - origin.y, maxf(flat.length(), 1.0))
		(bat["pitch"] as Node3D).rotation.x = clampf(elev, 0.12, 1.35)
		# burst fire with reload pauses
		if int(bat["burst_left"]) > 0:
			bat["burst_t"] = float(bat["burst_t"]) - delta
			if float(bat["burst_t"]) <= 0.0:
				bat["burst_t"] = 0.38 if bat["heavy"] else 0.2
				bat["burst_left"] = int(bat["burst_left"]) - 1
				_aa_fire(bat, origin, target)
				if int(bat["burst_left"]) <= 0:
					bat["fire_cd"] = randf_range(3.4, 5.8)
		else:
			bat["fire_cd"] = float(bat["fire_cd"]) - delta
			if float(bat["fire_cd"]) <= 0.0:
				bat["burst_left"] = 3 if bat["heavy"] else 5
				bat["burst_t"] = 0.0

func _aa_fire(bat: Dictionary, origin: Vector3, target: Dictionary) -> void:
	aa_shots += 1
	bat["flash_t"] = 0.07
	var tpos := target["pos"] as Vector3
	var tvel := target["vel"] as Vector3
	var dist := origin.distance_to(tpos)
	var shell_speed := 460.0
	var tof := dist / shell_speed
	# Predicted point + generous error: flak bursts around the plane,
	# only sometimes close enough to wound it (balanced warning).
	var err := 34.0 if bat["heavy"] else 27.0
	var aim := tpos + tvel * tof + Vector3(randf_range(-err, err), randf_range(-err * 0.55, err * 0.55), randf_range(-err, err))
	var dir := (aim - origin).normalized()
	var muzzle := origin + dir * (float(bat["muzzle_len"]) + 1.0)
	_fire_projectile(muzzle, dir * shell_speed, str(bat["faction"]), "aa_" + str(bat["faction"]), "flak", maxf(tof - 0.02, 0.15))
	CombatEffects.spawn_muzzle_flash(self, muzzle, dir, 2.2 if bat["heavy"] else 1.4)
	if aa_audio:
		var hear := clampf(1.0 - origin.distance_to(plane.position) / 800.0, 0.0, 1.0)
		if hear > 0.03:
			aa_audio.volume_db = lerpf(-30.0, -7.0, hear)
			aa_audio.pitch_scale = randf_range(0.82, 0.98) if bat["heavy"] else randf_range(0.95, 1.12)
			aa_audio.play()
	if bat["faction"] == "german" and bool(target.get("player", false)):
		_flak_warn_t = 2.5
		if not _flak_warned:
			_flak_warned = true
			_radio("Orlov: Flak! German AA below - keep moving, Volkov!")

func _flak_explode(pos: Vector3, faction: String) -> void:
	flak_bursts += 1
	CombatEffects.spawn_flak_burst(self, pos)
	# Shrapnel radius: close bursts wound, distant ones just shake you.
	if faction == "german" and in_plane:
		var d := pos.distance_to(plane.position)
		if d < 14.0:
			damage_plane(lerpf(5.0, 1.2, d / 14.0), "flak")
			hit_audio.pitch_scale = 0.55
			hit_audio.play()
	for entry in ai_planes:
		if entry["alive"] and entry["faction"] != faction:
			var d2 := pos.distance_to((entry["node"] as Node3D).position)
			if d2 < 14.0:
				damage_ai(entry, lerpf(8.0, 2.0, d2 / 14.0), false)


func _spawn_combat() -> void:
	if _combat_spawned:
		return
	_combat_spawned = true
	for i in range(2):
		var wm := _spawn_ai(plane.position + Vector3(-26 + i * 52, 8, 34), "soviet", 72.0)
		wm["name"] = "Orlov" if i == 0 else "Petrov"
	_spawn_wave(1)

func _spawn_wave(n: int) -> void:
	wave = n
	var count := 3 if n == 1 else 4
	var base := plane.position + Vector3(0, 38, -360)
	for i in range(count):
		var e := _spawn_ai(base + Vector3(-90 + i * 60, (i % 3) * 16, -i * 55), "german", 74.0 + n * 5.0)
		e["name"] = "Bf 109 #%d" % (bandits_down + i + 1)
		e["skill"] = 0.8 + 0.15 * n + randf() * 0.2
	if n == 1:
		_set_objective("WAVE 1: Destroy 3 Bf 109s - follow RED arrow, aim at ◎, SPACE/LEFT MOUSE shoot")
		_radio("Orlov: Bandits ahead, high! Tally-ho, Volkov!")
	else:
		_set_objective("WAVE 2: 4 more Bf 109s inbound - finish them, then return to base")
		_radio("Command: Second Luftwaffe wave inbound from the west! Hold the sky!")

func _bandits_alive() -> int:
	var c := 0
	for entry in ai_planes:
		if entry["alive"] and entry["faction"] == "german":
			c += 1
	return c

func _spawn_ai(pos: Vector3, faction: String, spd: float) -> Dictionary:
	var node := _build_downloaded_fighter(faction == "soviet", ai_planes.size() % 2)
	node.position = pos
	node.rotation.y = PI if faction == "german" else 0.0
	add_child(node)
	var smoke := CPUParticles3D.new()
	smoke.amount = 12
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
	var fire := CPUParticles3D.new()
	fire.amount = 8
	fire.lifetime = 0.55
	fire.direction = Vector3(0, 0.3, 1)
	fire.spread = 22
	fire.initial_velocity_min = 6
	fire.initial_velocity_max = 12
	fire.scale_amount_min = 0.5
	fire.scale_amount_max = 1.1
	fire.color = Color(1.0, 0.45, 0.1, 0.85)
	fire.emitting = false
	node.add_child(fire)
	var entry := {"node": node, "speed": spd, "health": 60.0, "faction": faction, "fire_cd": randf_range(0.5, 2.0), "smoke": smoke, "fire": fire, "alive": true, "evade_t": randf_range(2.0, 5.0), "maneuver": "attack", "maneuver_t": randf_range(1.5, 3.5), "break_dir": 1.0, "skill": 1.0, "name": "fighter", "vel": Vector3.ZERO}
	ai_planes.append(entry)
	return entry

func _step_ai(delta: float) -> void:
	_radio_cd -= delta
	if _wave_delay > 0.0:
		_wave_delay -= delta
		if _wave_delay <= 0.0 and stage == Stage.COMBAT:
			_spawn_wave(2)
	for entry in ai_planes:
		if not entry["alive"]:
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
		# --- pick a maneuver every few seconds ---
		entry["maneuver_t"] -= delta
		var foe_pos := plane.position
		var foe_vel := (-plane.global_transform.basis.z) * speed
		if entry["faction"] == "soviet":
			var nearest: Dictionary = {}
			var best := 1e9
			for other in ai_planes:
				if other["alive"] and other["faction"] == "german":
					var d: float = node.position.distance_to((other["node"] as Node3D).position)
					if d < best:
						best = d
						nearest = other
			if not nearest.is_empty():
				foe_pos = (nearest["node"] as Node3D).position
				foe_vel = nearest["vel"]
		var dist_foe := node.position.distance_to(foe_pos)
		if entry["maneuver_t"] <= 0.0:
			entry["maneuver_t"] = randf_range(2.2, 4.5)
			entry["break_dir"] = 1.0 if randf() < 0.5 else -1.0
			var roll := randf()
			if entry["health"] < 22.0:
				entry["maneuver"] = "extend" # damaged: run for home, smoking
			elif dist_foe < 70.0:
				entry["maneuver"] = "break" # overshoot: hard break turn
			elif roll < 0.55:
				entry["maneuver"] = "attack"
			elif roll < 0.72:
				entry["maneuver"] = "climb" # zoom climb for altitude
			elif roll < 0.88:
				entry["maneuver"] = "dive" # diving attack
			else:
				entry["maneuver"] = "break"
		# --- steer by maneuver (lead the target when attacking) ---
		var side := Vector3.UP.cross((foe_pos - node.position).normalized()) * float(entry["break_dir"])
		var target_pos: Vector3
		match str(entry["maneuver"]):
			"break":
				target_pos = node.position + side * 220.0 + Vector3.UP * 25.0
			"climb":
				target_pos = foe_pos + Vector3.UP * 130.0
			"dive":
				target_pos = foe_pos + foe_vel * 0.35 - Vector3.UP * 10.0
			"extend":
				target_pos = node.position + (node.position - foe_pos).normalized() * 400.0 + Vector3.UP * 40.0
			_:
				var lead := clampf(dist_foe / 400.0, 0.0, 0.9) # gun lead
				target_pos = foe_pos + foe_vel * lead
		if entry["faction"] == "soviet" and _bandits_alive() == 0:
			target_pos = plane.position + Vector3(30, 6, 40) # form up on player
		var to_target := target_pos - node.position
		var dist := to_target.length()
		if dist > 1.0:
			var desired := Basis.looking_at(to_target.normalized(), Vector3.UP)
			var turn := clampf(node.global_transform.basis.z.cross(to_target.normalized()).y, -1.0, 1.0)
			var bank := 0.95 if str(entry["maneuver"]) == "break" else 0.7
			desired = desired.rotated(desired.z, turn * bank)
			var agility := (1.25 if str(entry["maneuver"]) == "break" else 0.85) * float(entry["skill"])
			node.global_transform.basis = node.global_transform.basis.slerp(desired, clampf(delta * agility, 0, 1)).orthonormalized()
		var fwd := -node.global_transform.basis.z
		var spd := float(entry["speed"])
		if str(entry["maneuver"]) == "dive": spd *= 1.25
		if str(entry["maneuver"]) == "climb": spd *= 0.82
		if str(entry["maneuver"]) == "extend": spd *= 1.15
		entry["vel"] = fwd * spd
		node.position += fwd * spd * delta
		node.position.y = clampf(node.position.y, 18.0, 420.0)
		var prop_node := node.find_child("Prop", true, false) as Node3D
		if prop_node:
			var axis := Vector3.RIGHT if str(prop_node.get_meta("spin_axis", "z")) == "x" else Vector3.BACK
			prop_node.rotate_object_local(axis, delta * 48.0)
		(entry["smoke"] as CPUParticles3D).emitting = entry["health"] < 34.0
		(entry["fire"] as CPUParticles3D).emitting = entry["health"] < 16.0
		# --- fire bursts when aligned on the foe ---
		entry["fire_cd"] -= delta
		var aim_dir := (foe_pos + foe_vel * clampf(dist_foe / 400.0, 0.0, 0.9) - node.position).normalized()
		var aligned := fwd.dot(aim_dir) > 0.965
		if aligned and dist_foe < 340.0 and dist_foe > 35.0 and entry["fire_cd"] <= 0.0 and str(entry["maneuver"]) in ["attack", "dive"]:
			entry["fire_cd"] = randf_range(0.55, 1.15) / float(entry["skill"])
			for burst in range(3):
				var spread := Vector3(randf_range(-0.012, 0.012), randf_range(-0.012, 0.012), 0)
				_fire_projectile(node.position + fwd * 5.0, (fwd + spread).normalized() * 400.0, entry["faction"], str(entry["name"]))

func _fire_projectile(pos: Vector3, vel: Vector3, faction: String, shooter: String = "", kind: String = "", fuse: float = 0.0) -> void:
	for p in projectiles:
		if not p["active"]:
			p["active"] = true
			p["vel"] = vel
			p["life"] = 2.6
			p["faction"] = faction
			p["shooter"] = shooter
			p["kind"] = kind
			p["fuse"] = fuse
			var n := p["node"] as MeshInstance3D
			n.material_override = p["mat_german"] if faction == "german" else p["mat_soviet"]
			n.position = pos
			n.visible = true
			n.scale = Vector3(2.4, 2.4, 0.8) if kind == "flak" else Vector3.ONE
			if vel.length() > 1.0:
				n.global_transform.basis = Basis.looking_at(vel.normalized(), Vector3.UP)
			return

func _step_projectiles(delta: float) -> void:
	for p in projectiles:
		if not p["active"]:
			continue
		# two substeps so fast tracers cannot tunnel through a fighter
		for sub in range(2):
			if p["active"]:
				_step_one_projectile(p, delta * 0.5)

func _step_one_projectile(p: Dictionary, delta: float) -> void:
	p["life"] -= delta
	var n := p["node"] as MeshInstance3D
	n.position += (p["vel"] as Vector3) * delta
	if str(p.get("kind", "")) == "flak":
		p["fuse"] = float(p["fuse"]) - delta
		if float(p["fuse"]) <= 0.0:
			p["active"] = false
			n.visible = false
			_flak_explode(n.position, str(p["faction"]))
			return
	if p["life"] <= 0.0 or n.position.y < 0.0:
		p["active"] = false
		n.visible = false
		return
	# hits
	if p["faction"] == "german" and in_plane and n.position.distance_to(plane.position) < 6.5:
		p["active"] = false
		n.visible = false
		hit_audio.pitch_scale = 0.7
		hit_audio.play()
		damage_plane(2.2, "hit")
		return
	for entry in ai_planes:
		if entry["alive"] and entry["faction"] != p["faction"] and n.position.distance_to((entry["node"] as Node3D).position) < 7.0:
			p["active"] = false
			n.visible = false
			if str(p["shooter"]) == "player":
				_hit_t = 0.35
				hit_audio.pitch_scale = randf_range(1.15, 1.35)
				hit_audio.play()
				score += 0 # hit points counted in damage_ai
			damage_ai(entry, 9.0, str(p["shooter"]) == "player")
			break

func damage_ai(entry: Dictionary, amount: float, by_player: bool = false) -> void:
	var was_healthy: bool = entry["health"] >= 34.0
	entry["health"] -= amount
	if by_player and entry["faction"] == "german" and entry["alive"]:
		score += 10 # hit points
	if was_healthy and entry["health"] < 34.0 and entry["alive"] and entry["faction"] == "german" and _radio_cd <= 0.0:
		_radio_cd = 6.0
		_radio("Petrov: He is smoking! Finish him, Volkov!")
	if entry["health"] <= 0.0 and entry["alive"]:
		entry["alive"] = false
		(entry["smoke"] as CPUParticles3D).emitting = true
		(entry["fire"] as CPUParticles3D).emitting = true
		if entry["faction"] == "german":
			bandits_down += 1
			if by_player:
				kills += 1
				score += 300
				_radio("Orlov: Splash one! Your kill, Volkov! (%d/%d)" % [bandits_down, total_bandits])
			else:
				score += 100
				_radio("Wingman: Got him! Bandit down. (%d/%d)" % [bandits_down, total_bandits])
			if _bandits_alive() == 0 and stage == Stage.COMBAT:
				if wave == 1:
					_wave_delay = 6.0
					_set_objective("Wave 1 destroyed! Climb and watch the west - more Luftwaffe inbound")
					_radio("Command: Wave one destroyed. Second wave inbound - stay sharp!")
				else:
					stage = Stage.RETURN
					_set_objective("Return to base (south) and land on the runway - G gear, B brake")
					_radio("Command: Sky is clear. Return to base and land, Volkov.")
		else:
			_radio("Command: We lost %s... Avenge him, Volkov." % str(entry["name"]))

func _nearest_bandit() -> Dictionary:
	var best := 1e9
	var found: Dictionary = {}
	for entry in ai_planes:
		if entry["alive"] and entry["faction"] == "german":
			var d: float = plane.position.distance_to((entry["node"] as Node3D).position)
			if d < best:
				best = d
				found = entry
	return found

func _update_cameras_hud(delta: float) -> void:
	_radio_t -= delta
	if _radio_t <= 0.0:
		radio_label.text = ""
	if in_plane:
		if _interior_parts.is_empty():
			for part_name in ["Interior_Interior_0", "Cube_Material.002_0", "Cables_Cables_0"]:
				var part := plane.find_child(part_name, true, false) as Node3D
				if part:
					_interior_parts.append(part)
		for part in _interior_parts:
			(part as Node3D).visible = external_cam
		# Shadow map is the priciest thing on UHD 620 and invisible
		# from dogfight altitude: ground only.
		if sun:
			sun.shadow_enabled = plane.position.y < 26.0
		if cockpit_group:
			cockpit_group.visible = not external_cam
		if external_cam:
			chase_cam.current = true
			var back := plane.global_transform.basis.z
			var desired := plane.global_position + back * 27.0 + plane.global_transform.basis.y * 7.0
			if not _chase_init:
				_chase_pos = desired
				_chase_init = true
			_chase_pos = _chase_pos.lerp(desired, clampf(delta * 7.0, 0.0, 1.0))
			chase_cam.global_position = _chase_pos
			chase_cam.fov = 68.0 + clampf(speed / 185.0, 0.0, 1.0) * 10.0
			chase_cam.look_at(plane.global_position + (-back) * 55.0, plane.global_transform.basis.y)
		else:
			cockpit_cam.current = true
			var vib := sin(Time.get_ticks_msec() * 0.055) * 0.007 * throttle if engine_on else 0.0
			cockpit_cam.position = Vector3(0, 1.42, -0.14) + Vector3(vib * 0.4, vib, 0)
			cockpit_cam.rotation = Vector3(_head.y - 0.32, _head.x, 0)
			if cockpit_group:
				cockpit_group.position.y = vib * 0.55
			var heading0 := int(rad_to_deg(atan2(-plane.global_transform.basis.z.x, plane.global_transform.basis.z.z)))
			if heading0 < 0: heading0 += 360
			var vario := (plane.position.y - _prev_y) / maxf(delta, 0.001)
			_prev_y = plane.position.y
			if cockpit and cockpit.has_method("update_cockpit"):
				cockpit.update_cockpit({
					"speed_kmh": speed * 3.6, "alt_m": maxf(plane.position.y - 1.2, 0.0),
					"rpm": (600.0 + throttle * 1900.0) if engine_on else 0.0,
					"temp_c": engine_temp, "fuel": fuel, "vario_ms": vario,
					"ammo_frac": float(ammo) / float(MAX_AMMO), "heading_deg": heading0,
					"pitch_in": _ctl.x, "roll_in": _ctl.y, "yaw_in": _ctl.z,
					"throttle": throttle,
					"bank": clampf(plane.global_transform.basis.x.y, -1.0, 1.0),
					"pitch_att": clampf(-plane.global_transform.basis.z.y, -1.0, 1.0)})
		var heading := int(rad_to_deg(atan2(-plane.global_transform.basis.z.x, plane.global_transform.basis.z.z)))
		if heading < 0: heading += 360
		var combat_line := ""
		if stage == Stage.COMBAT:
			var near := _nearest_bandit()
			if not near.is_empty():
				var np := (near["node"] as Node3D).position
				combat_line = "\nWAVE %d  BANDITS LEFT %d  NEAREST %d m" % [wave, _bandits_alive(), int(plane.position.distance_to(np))]
			else:
				combat_line = "\nWAVE %d CLEAR - next wave inbound..." % wave
		if _flak_warn_t > 0.0:
			combat_line += "\n!! FLAK - German AA firing, keep moving !!"
		elif stage == Stage.RETURN:
			combat_line = "\nBASE %d m south - land on the runway" % int(plane.position.distance_to(Vector3(0, plane.position.y, 0)))
		if crosshair: crosshair.visible = true
		if shoot_hint:
			shoot_hint.visible = stage == Stage.COMBAT or stage == Stage.TAKEOFF
			shoot_hint.text = "SPACE / LEFT MOUSE = SHOOT" if stage == Stage.COMBAT else "W = THROTTLE UP  |  MOUSE UP = CLIMB"
		hud.text = "IAS %d km/h   ALT %d m   HDG %03d\nTHR %d%%  RPM %d  GEAR %s\nAMMO %d  HULL %d%%  FUEL %d%%\nSCORE %d  KILLS %d/%d%s%s" % [
			int(speed * 3.6), int(maxf(plane.position.y - 1.2, 0)), heading,
			int(throttle * 100), int(600 + throttle * 1900), "DOWN" if gear_down else "UP",
			ammo, int(maxf(plane_health, 0)), int(fuel * 100),
			score, kills, total_bandits, combat_line, "\n!! STALL !!" if _stall else ""]
		_update_lead_marker()
	else:
		if lead_label: lead_label.visible = false
		_hide_combat_hud()
		walk_cam.current = true
		walk_cam.global_position = player_pos
		walk_cam.rotation = Vector3(walk_pitch, walk_yaw, 0)
		var d := player_pos.distance_to(plane.position)
		hud.text = "WASD walk, mouse look, SHIFT run\n" + ("Press E to board your Il-2" if d < 16.0 else "Your Il-2 is %.0f m away" % d)
	if stage == Stage.BOARD and in_plane and engine_on:
		stage = Stage.TAKEOFF
		_set_objective("Throttle up (W), steer with A/D, pull up (DOWN arrow / mouse) past 110 km/h")

## Predicted aim point for nearest bandit: where to shoot so tracers meet it.
func lead_point() -> Vector3:
	var near := _nearest_bandit()
	if near.is_empty():
		return Vector3.INF
	var tp := (near["node"] as Node3D).global_position
	var tv := near["vel"] as Vector3
	var tof := plane.global_position.distance_to(tp) / PROJ_SPEED
	return tp + tv * tof

func _hide_combat_hud() -> void:
	for mk in enemy_markers:
		(mk as Label).visible = false
	if nearest_arrow: nearest_arrow.visible = false
	if shoot_hint: shoot_hint.visible = false
	if crosshair: crosshair.visible = false

## Screen position for a world point, clamped inside the screen so
## markers/arrow stay visible even when the enemy is behind you.
func _screen_clamped(cam: Camera3D, world: Vector3) -> Vector2:
	var vp := get_viewport().get_visible_rect().size
	var sp := cam.unproject_position(world)
	if cam.is_position_behind(world):
		sp = Vector2(vp.x - sp.x, vp.y) # behind: push to bottom edge, flipped side
	return Vector2(clampf(sp.x, 46.0, vp.x - 150.0), clampf(sp.y, 40.0, vp.y - 90.0))

func _update_lead_marker() -> void:
	_hit_t -= get_process_delta_time()
	if hit_label:
		hit_label.visible = _hit_t > 0.0
	if stage != Stage.COMBAT:
		if lead_label: lead_label.visible = false
		for mk in enemy_markers:
			(mk as Label).visible = false
		if nearest_arrow: nearest_arrow.visible = false
		return
	var cam := chase_cam if external_cam else cockpit_cam
	var vp := get_viewport().get_visible_rect().size
	var near := _nearest_bandit()
	var idx := 0
	for entry in ai_planes:
		if not entry["alive"] or entry["faction"] != "german":
			continue
		if idx >= enemy_markers.size():
			break
		var mk := enemy_markers[idx] as Label
		idx += 1
		var epos := (entry["node"] as Node3D).global_position
		var dist := int(plane.global_position.distance_to(epos))
		mk.position = _screen_clamped(cam, epos) - Vector2(52, 58)
		mk.text = "▼ Bf 109 %dm" % dist
		mk.visible = true
	for i in range(idx, enemy_markers.size()):
		(enemy_markers[i] as Label).visible = false
	if near.is_empty():
		if lead_label: lead_label.visible = false
		if nearest_arrow: nearest_arrow.visible = false
		return
	# Big direction arrow to the locked nearest bandit: on the screen
	# edge pointing outward when he is off-screen/behind, above him
	# pointing down when he is in view. Always visible in combat.
	var npos := (near["node"] as Node3D).global_position
	var edge := _screen_clamped(cam, npos)
	var centre := vp * 0.5
	if nearest_arrow:
		nearest_arrow.visible = true
		if cam.is_position_behind(npos) or edge.distance_to(cam.unproject_position(npos)) > 4.0:
			nearest_arrow.position = edge - Vector2(24, 30)
			nearest_arrow.rotation = (edge - centre).angle()
		else:
			nearest_arrow.position = edge - Vector2(24, 118)
			nearest_arrow.rotation = PI / 2.0 # point down at him
	# ◎ lead marker, also edge-clamped so it can always be found.
	var lp := lead_point()
	if lead_label and lp != Vector3.INF:
		lead_label.position = _screen_clamped(cam, lp) - Vector2(70, 24)
		lead_label.text = "◎ AIM HERE %dm" % int(plane.global_position.distance_to(npos))
		lead_label.visible = true

## Headless-test helper: board + start without input devices.
func debug_board_and_start() -> void:
	player_pos = plane.position + Vector3(5, 0.5, 0)
	board_plane()
	start_engine()
	stage = Stage.TAKEOFF
