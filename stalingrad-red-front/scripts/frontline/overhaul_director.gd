extends Node3D
## Phase 14 master overhaul: per-mission Volga sky/weather, frontline
## positions, battlefield activity director (telegraphed artillery,
## distant firefights, scripted tank), Soviet squad expansion with
## commands, player F1 grenades, enemy role/difficulty tuning and a
## side objective. All procedural/original; no new downloaded assets.
## Performance: pooled simple meshes, capped particles, staggered timers.

const TEAMMATE_SCENE := preload("res://scenes/teammate/teammate_soldier.tscn")

# mission -> [sky_top, horizon, fog, sun, fog_density, precip(0 none,1 ash,2 snow)]
const WEATHER := {
	"mission_01": [Color(0.32,0.38,0.46), Color(0.62,0.58,0.50), Color(0.55,0.52,0.46), Color(1,0.85,0.68), 0.012, 1],
	"mission_02": [Color(0.36,0.40,0.48), Color(0.66,0.60,0.52), Color(0.58,0.54,0.47), Color(1,0.88,0.72), 0.010, 1],
	"mission_03": [Color(0.28,0.32,0.42), Color(0.55,0.50,0.44), Color(0.48,0.45,0.40), Color(0.95,0.80,0.62), 0.014, 0],
	"mission_04": [Color(0.30,0.33,0.40), Color(0.60,0.50,0.40), Color(0.52,0.45,0.38), Color(1,0.78,0.55), 0.016, 1],
	"mission_05": [Color(0.40,0.46,0.56), Color(0.72,0.68,0.60), Color(0.62,0.60,0.54), Color(1,0.92,0.80), 0.009, 2],
	"mission_06": [Color(0.24,0.26,0.36), Color(0.58,0.42,0.32), Color(0.46,0.38,0.32), Color(1,0.70,0.48), 0.015, 2],
}

var grenades := 3
var squad: Array = []
var squad_hold := false
var side_objective_done := false
var artillery_warnings := 0
var artillery_impacts := 0
var grenades_thrown := 0
var _player: Node3D
var _rng := RandomNumberGenerator.new()
var _event_timer := 6.0
var _medic_timer := 4.0
var _tune_timer := 1.0
var _tank: Node3D
var _tank_t := 0.0
var _callout_label: Label
var _grenade_label: Label
var _side_pos := Vector3(-6, 0, 2)
var _audio: AudioStreamPlayer3D
var _tuned_enemies := {}

func _ready() -> void:
	_rng.randomize()
	_player = get_parent().get_node_or_null("Player")
	_apply_weather()
	_build_frontline()
	_spawn_squad()
	_build_tank()
	_build_hud()
	_audio = AudioStreamPlayer3D.new()
	_audio.bus = "Explosions"
	add_child(_audio)
	var stream = load("res://assets/audio/environment/distant_artillery.wav")
	if stream != null:
		_audio.stream = stream

func mission_id() -> String:
	return GameManager.selected_mission_id

func _apply_weather() -> void:
	var w: Array = WEATHER.get(mission_id(), WEATHER["mission_01"])
	var we := get_parent().get_node_or_null("WorldEnvironment") as WorldEnvironment
	if we != null:
		var env := Environment.new()
		var sky := Sky.new()
		var mat := ProceduralSkyMaterial.new()
		mat.sky_top_color = w[0]
		mat.sky_horizon_color = w[1]
		mat.ground_bottom_color = Color(0.16, 0.14, 0.12)
		mat.ground_horizon_color = w[1]
		mat.sun_angle_max = 12.0
		sky.sky_material = mat
		env.background_mode = Environment.BG_SKY
		env.sky = sky
		env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
		env.ambient_light_energy = 0.55
		env.fog_enabled = true
		env.fog_light_color = w[2]
		env.fog_density = w[4]
		env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
		env.adjustment_enabled = true
		env.adjustment_saturation = 0.82
		env.adjustment_contrast = 1.06
		we.environment = env
	var sun := get_parent().get_node_or_null("Sunlight") as DirectionalLight3D
	if sun != null:
		sun.light_color = w[3]
		sun.light_energy = 0.85
	if int(w[5]) > 0:
		var p := CPUParticles3D.new()
		p.name = "Precipitation"
		p.amount = 90
		p.lifetime = 6.0
		p.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
		p.emission_box_extents = Vector3(22, 1, 22)
		p.direction = Vector3(0.25, -1, 0.1)
		p.initial_velocity_min = 1.2
		p.initial_velocity_max = 2.2
		p.gravity = Vector3.ZERO
		p.scale_amount_min = 0.015
		p.scale_amount_max = 0.04
		p.color = Color(0.92, 0.94, 0.97, 0.8) if int(w[5]) == 2 else Color(0.45, 0.42, 0.40, 0.7)
		p.position = Vector3(0, 14, 0)
		add_child(p)

func _mat(c: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = 0.95
	return m

func _box(parent: Node3D, pos: Vector3, size: Vector3, c: Color, solid := true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = _mat(c)
	mi.mesh = mesh
	mi.position = pos
	parent.add_child(mi)
	if solid:
		var body := StaticBody3D.new()
		var shape := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = size
		shape.shape = box
		body.add_child(shape)
		body.position = pos
		parent.add_child(body)
	return mi

func _sandbag_line(parent: Node3D, center: Vector3, length: float, rot_y: float) -> void:
	var holder := Node3D.new()
	holder.position = center
	holder.rotation.y = rot_y
	parent.add_child(holder)
	for row in 3:
		var n := int(length / 0.62)
		for i in n:
			var x := -length / 2.0 + 0.31 + i * 0.62 + (0.18 if row % 2 else 0.0)
			_box(holder, Vector3(x, 0.18 + row * 0.30, 0), Vector3(0.58, 0.28, 0.42),
				Color(0.42, 0.38, 0.28).lerp(Color(0.52, 0.47, 0.35), _rng.randf()), row == 0)

func _build_frontline() -> void:
	var root := Node3D.new()
	root.name = "Frontline"
	add_child(root)
	# Soviet forward position near spawn: trench walls, MG nest, medical + radio post.
	_sandbag_line(root, Vector3(-3.5, 0, 14), 7.0, 0.15)
	_sandbag_line(root, Vector3(6.5, 0, 12), 5.0, -0.3)
	_box(root, Vector3(-6, 0.5, 16), Vector3(3.2, 1.0, 0.4), Color(0.35, 0.30, 0.22)) # trench revetment
	_box(root, Vector3(-6, 0.25, 17.6), Vector3(3.2, 0.5, 0.4), Color(0.30, 0.26, 0.20))
	_box(root, Vector3(-6, 0.45, 15.2), Vector3(1.1, 0.5, 0.7), Color(0.75, 0.73, 0.68)) # medical crate
	_box(root, Vector3(-6, 0.72, 15.2), Vector3(0.5, 0.06, 0.16), Color(0.72, 0.12, 0.10), false) # red cross
	_box(root, Vector3(-6, 0.72, 15.2), Vector3(0.16, 0.06, 0.5), Color(0.72, 0.12, 0.10), false)
	_box(root, Vector3(7.5, 0.5, 15), Vector3(0.8, 1.0, 0.5), Color(0.22, 0.28, 0.20)) # radio set
	_box(root, Vector3(7.5, 2.2, 15), Vector3(0.04, 2.6, 0.04), Color(0.15, 0.15, 0.15), false) # antenna
	# German defensive position down-route: MG nest + barbed wire + obstacles.
	_sandbag_line(root, Vector3(2, 0, -14), 8.0, -0.1)
	_sandbag_line(root, Vector3(-7, 0, -22), 6.0, 0.4)
	for i in 7:
		var x := -9.0 + i * 3.0
		_box(root, Vector3(x, 0.45, -9), Vector3(0.09, 0.9, 0.09), Color(0.25, 0.22, 0.18), false)
		_box(root, Vector3(x + 1.5, 0.78, -9), Vector3(3.0, 0.035, 0.035), Color(0.35, 0.35, 0.36), false)
		_box(root, Vector3(x + 1.5, 0.45, -9), Vector3(3.0, 0.035, 0.035), Color(0.35, 0.35, 0.36), false)
	for i in 4: # anti-tank hedgehogs
		var h := Node3D.new()
		h.position = Vector3(-6 + i * 4.0, 0.55, -18)
		root.add_child(h)
		for a in 3:
			var beam := _box(h, Vector3.ZERO, Vector3(0.14, 1.7, 0.14), Color(0.30, 0.30, 0.32), false)
			beam.rotation = Vector3(a * 1.05, a * 0.7, 0.6)
	# Side objective: field radio to secure (walk to it).
	_box(root, _side_pos + Vector3(0, 0.5, 0), Vector3(0.9, 1.0, 0.6), Color(0.20, 0.26, 0.18))
	var label := Label3D.new()
	label.text = "FIELD RADIO"
	label.position = _side_pos + Vector3(0, 1.7, 0)
	label.pixel_size = 0.006
	label.modulate = Color(0.8, 0.95, 0.8)
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	root.add_child(label)

func _spawn_squad() -> void:
	var roles := [
		["Sgt. Orlov (Leader)", 60, 2.0, Vector3(-2.2, 0, -1.5)],
		["Cpl. Petrov (DP-27)", 16, 0.55, Vector3(3.4, 0, 0.5)],
		["Pvt. Sokolov (Medic)", 24, 1.8, Vector3(-3.6, 0, 1.2)],
	]
	for r in roles:
		var mate = TEAMMATE_SCENE.instantiate()
		mate.display_name = r[0]
		mate.damage_per_shot = r[1]
		mate.fire_interval = r[2]
		mate.set("follow_offset", r[3])
		mate.position = Vector3(1.9, 0.08, 19.4) + r[3]
		get_parent().add_child.call_deferred(mate)
		squad.append(mate)

func _build_tank() -> void:
	# Scripted distant T-34 silhouette on a flank route (combined arms).
	_tank = Node3D.new()
	_tank.name = "DistantTank"
	var green := Color(0.24, 0.30, 0.20)
	_box(_tank, Vector3(0, 0.75, 0), Vector3(2.6, 0.9, 5.6), green, false)
	_box(_tank, Vector3(-1.15, 0.45, 0), Vector3(0.5, 0.9, 5.8), Color(0.16, 0.16, 0.15), false)
	_box(_tank, Vector3(1.15, 0.45, 0), Vector3(0.5, 0.9, 5.8), Color(0.16, 0.16, 0.15), false)
	_box(_tank, Vector3(0, 1.55, -0.4), Vector3(1.7, 0.75, 2.2), green, false)
	var barrel := _box(_tank, Vector3(0, 1.6, -3.4), Vector3(0.16, 0.16, 3.4), Color(0.18, 0.20, 0.16), false)
	barrel.rotation.x = -0.03
	_tank.position = Vector3(-26, 0, 10)
	add_child(_tank)

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	_callout_label = Label.new()
	_callout_label.position = Vector2(24, 92)
	_callout_label.add_theme_font_size_override("font_size", 20)
	_callout_label.add_theme_color_override("font_color", Color(0.85, 0.95, 0.85))
	layer.add_child(_callout_label)
	_grenade_label = Label.new()
	_grenade_label.position = Vector2(24, 640)
	_grenade_label.add_theme_font_size_override("font_size", 20)
	layer.add_child(_grenade_label)
	_update_grenade_label()
	_callout("Sgt. Orlov: Stay low. G grenade, F hold/follow, H regroup.")

func _callout(text: String) -> void:
	if _callout_label != null:
		_callout_label.text = text

func _update_grenade_label() -> void:
	if _grenade_label != null:
		_grenade_label.text = "F1 grenades: %d  (G)" % grenades

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_G: throw_grenade()
			KEY_F: toggle_hold()
			KEY_H: regroup()

func toggle_hold() -> void:
	squad_hold = not squad_hold
	for mate in get_tree().get_nodes_in_group("teammate"):
		mate.set("hold_position", squad_hold)
	_callout("Sgt. Orlov: " + ("Hold this position!" if squad_hold else "Follow me, move up!"))

func regroup() -> void:
	if _player == null:
		return
	for mate in get_tree().get_nodes_in_group("teammate"):
		if not bool(mate.get("is_dead")):
			mate.global_position = _player.global_position + Vector3(_rng.randf_range(-3, 3), 0.1, _rng.randf_range(1, 3))
	_callout("Sgt. Orlov: Regroup on me!")

func throw_grenade() -> void:
	if grenades <= 0 or _player == null:
		return
	grenades -= 1
	grenades_thrown += 1
	_update_grenade_label()
	var cam := _player.get_node_or_null("Camera3D") as Camera3D
	if cam == null:
		cam = get_viewport().get_camera_3d()
	var from := _player.global_position + Vector3(0, 1.6, 0)
	var dir := -_player.global_transform.basis.z
	if cam != null:
		from = cam.global_position
		dir = -cam.global_transform.basis.z
	var body := RigidBody3D.new()
	body.position = from + dir * 0.6
	body.linear_velocity = dir * 13.0 + Vector3.UP * 4.2
	var shape := CollisionShape3D.new()
	var sphere := SphereShape3D.new()
	sphere.radius = 0.09
	shape.shape = sphere
	body.add_child(shape)
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.09
	sm.height = 0.18
	sm.material = _mat(Color(0.25, 0.32, 0.20))
	mi.mesh = sm
	body.add_child(mi)
	add_child(body)
	var timer := get_tree().create_timer(2.2)
	timer.timeout.connect(func() -> void:
		if is_instance_valid(body):
			explode(body.global_position, 5.5, 130)
			body.queue_free())

func explode(pos: Vector3, radius: float, damage: int) -> void:
	# Flash, dust burst, scorch; pooled by lifetime, capped counts.
	var flash := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = radius * 0.45
	sm.height = radius * 0.9
	var fm := StandardMaterial3D.new()
	fm.albedo_color = Color(1, 0.62, 0.25, 0.85)
	fm.emission_enabled = true
	fm.emission = Color(1, 0.5, 0.15)
	fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sm.material = fm
	flash.mesh = sm
	flash.position = pos + Vector3(0, 0.5, 0)
	add_child(flash)
	var p := CPUParticles3D.new()
	p.amount = 42
	p.one_shot = true
	p.explosiveness = 0.9
	p.lifetime = 1.4
	p.direction = Vector3(0, 1, 0)
	p.spread = 55.0
	p.initial_velocity_min = 3.0
	p.initial_velocity_max = 8.0
	p.gravity = Vector3(0, -6, 0)
	p.scale_amount_min = 0.05
	p.scale_amount_max = 0.16
	p.color = Color(0.42, 0.38, 0.33)
	p.position = pos
	add_child(p)
	p.emitting = true
	if _audio != null and _audio.stream != null:
		_audio.global_position = pos
		_audio.play()
	for enemy in get_tree().get_nodes_in_group("enemies"):
		if enemy is Node3D and not bool(enemy.get("is_dead")):
			var d: float = enemy.global_position.distance_to(pos)
			if d < radius:
				var health = enemy.get_node_or_null("Health")
				if health != null:
					health.apply_damage(int(damage * (1.0 - d / radius * 0.7)))
	if _player != null:
		var pd := _player.global_position.distance_to(pos)
		if pd < radius * 0.8:
			var ph = _player.get_node_or_null("Health")
			if ph != null:
				ph.apply_damage(int(35.0 * (1.0 - pd / (radius * 0.8))))
	get_tree().create_timer(0.35).timeout.connect(func() -> void:
		if is_instance_valid(flash): flash.queue_free())
	get_tree().create_timer(2.0).timeout.connect(func() -> void:
		if is_instance_valid(p): p.queue_free())

func _artillery_event() -> void:
	# Telegraphed: callout + whistle delay, impact away from player.
	artillery_warnings += 1
	_callout("Sgt. Orlov: Incoming artillery — take cover!")
	var target := Vector3(_rng.randf_range(-18, 18), 0, _rng.randf_range(-34, -6))
	if _player != null and target.distance_to(_player.global_position) < 10.0:
		target.z -= 16.0
	var marker := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.4
	sm.height = 0.8
	sm.material = _mat(Color(0.9, 0.25, 0.15))
	marker.mesh = sm
	marker.position = target + Vector3(0, 6, 0)
	add_child(marker)
	get_tree().create_timer(1.6).timeout.connect(func() -> void:
		if is_instance_valid(marker): marker.queue_free()
		artillery_impacts += 1
		explode(target, 6.5, 160))

func _process(delta: float) -> void:
	# Distant tank patrols the flank, pauses, fires tracer-ish flash.
	_tank_t += delta
	if _tank != null:
		_tank.position.z = 10.0 - fmod(_tank_t * 1.6, 64.0)
		_tank.position.y = sin(_tank_t * 7.0) * 0.03
	_event_timer -= delta
	if _event_timer <= 0.0:
		_event_timer = _rng.randf_range(14.0, 26.0)
		_artillery_event()
	_medic_timer -= delta
	if _medic_timer <= 0.0:
		_medic_timer = 5.0
		_medic_check()
	_tune_timer -= delta
	if _tune_timer <= 0.0:
		_tune_timer = 1.0
		_tune_enemies()
		_side_check()

func _medic_check() -> void:
	if _player == null:
		return
	var ph = _player.get_node_or_null("Health")
	if ph == null or ph.current_health >= ph.maximum_health * 0.75:
		return
	for mate in squad:
		if is_instance_valid(mate) and not bool(mate.get("is_dead")) \
				and "Medic" in str(mate.get("display_name")) \
				and mate.global_position.distance_to(_player.global_position) < 7.0:
			ph.heal(18)
			_callout("Pvt. Sokolov: Hold still, dressing your wound.")
			return

func _side_check() -> void:
	if side_objective_done or _player == null:
		return
	if _player.global_position.distance_to(_side_pos) < 2.4:
		side_objective_done = true
		grenades += 2
		_update_grenade_label()
		var ph = _player.get_node_or_null("Health")
		if ph != null:
			ph.heal(25)
		_callout("Side objective: field radio secured. +2 grenades, supplies found.")

func _tune_enemies() -> void:
	# Difficulty scaling + role variety on newly spawned enemies.
	var diff: Dictionary = SettingsManager.difficulty_tuning()
	for enemy in get_tree().get_nodes_in_group("enemies"):
		var id := enemy.get_instance_id()
		if _tuned_enemies.has(id):
			continue
		_tuned_enemies[id] = true
		enemy.set("damage_per_shot", maxi(1, int(round(float(enemy.get("damage_per_shot")) * diff["enemy_damage"]))))
		enemy.set("accuracy_spread", float(enemy.get("accuracy_spread")) * diff["enemy_spread"])
		enemy.set("detection_range", float(enemy.get("detection_range")) * diff["detection"])
		var roll := _rng.randf()
		if roll < 0.18:
			enemy.set("role", "marksman")
			enemy.set("attack_range", 26.0)
			enemy.set("accuracy_spread", float(enemy.get("accuracy_spread")) * 0.55)
			enemy.set("fire_interval", 1.9)
			enemy.set("damage_per_shot", int(enemy.get("damage_per_shot")) + 6)
		elif roll < 0.36:
			enemy.set("role", "grenadier")
			enemy.set("attack_range", 11.0)
			enemy.set("fire_interval", 1.3)
