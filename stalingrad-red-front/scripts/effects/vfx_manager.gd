class_name VFXManager
extends Node3D
## Pooled combat VFX for Stalingrad: Red Front (Compatibility renderer,
## Intel UHD 620 budget). One manager per scene root, created lazily by
## CombatEffects. Every transient effect is pooled and reused: emitters,
## flash meshes, tracers, scorch marks, sprites and omni lights (never
## shadow-casting). Hard caps keep a full firefight bounded:
##   <= 1100 live particles, <= 6 transient lights, <= 24 tracers,
##   <= 32 scorch marks, <= 8 animated sprites, per-preset emitter caps.
## Sprite sheets are the CC0 threefx sheets copied to res://assets/vfx/
## (see docs/VFX_IMPLEMENTATION_REPORT.md); everything else is procedural
## CPUParticles3D with a soft-particle texture and colour ramps.

const MAX_LIVE_PARTICLES := 1100
const MAX_TRANSIENT_LIGHTS := 6
const MAX_TRACERS := 24
const MAX_MARKS := 32
const MAX_SPRITES := 8
const MAX_PERSISTENT_FIRES := 12
const FIRE_LIGHT_RANGE := 26.0

const SOFT_TEX := "res://assets/textures/environment/particle_soft.png"
const SHEETS := {
	&"explosion": ["res://assets/vfx/threefx/explosion.png", 9, 8, 70],
	&"fire": ["res://assets/vfx/threefx/fire-campfire.png", 6, 6, 32],
	&"smoke_puff": ["res://assets/vfx/threefx/smoke-puff.png", 8, 8, 64],
	&"hit_spark": ["res://assets/vfx/threefx/hit-spark.png", 3, 3, 8],
}

var _emitters: Dictionary = {} # preset -> Array[CPUParticles3D]
var _flashes: Array = [] # pooled MeshInstance3D spheres
var _rings: Array = [] # pooled dust-ring toruses
var _tracers: Array = []
var _marks: Array = []
var _lights: Array = []
var _sprites: Array = []
var _fires: Array = [] # persistent fire roots (dictionaries)
var _textures: Dictionary = {}
var _ramps: Dictionary = {}
var _rng := RandomNumberGenerator.new()
var _time := 0.0

func _ready() -> void:
	_rng.randomize()

# ------------------------------------------------------------------ tick
func _process(delta: float) -> void:
	_time += delta
	_tick_pool(_flashes, delta)
	_tick_pool(_rings, delta)
	_tick_pool(_tracers, delta)
	_tick_pool(_marks, delta)
	_tick_lights(delta)
	_tick_sprites(delta)
	_tick_fires(delta)

func _tick_pool(pool: Array, delta: float) -> void:
	for node in pool:
		if not is_instance_valid(node) or not node.visible:
			continue
		var age: float = node.get_meta("age", 0.0) + delta
		node.set_meta("age", age)
		var dur: float = node.get_meta("dur", 0.2)
		var t := clampf(age / dur, 0.0, 1.0)
		var mat := node.material_override as StandardMaterial3D
		if mat != null:
			mat.albedo_color.a = float(node.get_meta("alpha", 1.0)) * (1.0 - t)
		var grow: float = node.get_meta("grow", 1.0)
		if grow != 1.0:
			var base: Vector3 = node.get_meta("base_scale", Vector3.ONE)
			node.scale = base * lerpf(1.0, grow, t)
		if t >= 1.0:
			node.visible = false

func _tick_lights(delta: float) -> void:
	for light in _lights:
		if not is_instance_valid(light) or not light.visible:
			continue
		var age: float = light.get_meta("age", 0.0) + delta
		light.set_meta("age", age)
		var dur: float = light.get_meta("dur", 0.2)
		var t := clampf(age / dur, 0.0, 1.0)
		light.light_energy = float(light.get_meta("energy", 1.0)) * (1.0 - t) * (1.0 - t)
		if t >= 1.0:
			light.visible = false
			light.light_energy = 0.0

func _tick_sprites(delta: float) -> void:
	for sprite in _sprites:
		if not is_instance_valid(sprite) or not sprite.visible:
			continue
		var age: float = sprite.get_meta("age", 0.0) + delta
		sprite.set_meta("age", age)
		var frames: int = sprite.get_meta("frames", 1)
		var fps: float = sprite.get_meta("fps", 16.0)
		var frame := int(age * fps)
		if frame >= frames:
			sprite.visible = false
			continue
		sprite.frame = frame
		# Fade the last quarter so one-shots do not pop out.
		var t := float(frame) / float(maxi(frames - 1, 1))
		var c: Color = sprite.modulate
		c.a = float(sprite.get_meta("alpha", 1.0)) * (1.0 if t < 0.75 else 1.0 - (t - 0.75) * 4.0)
		sprite.modulate = c

func _tick_fires(delta: float) -> void:
	var camera := get_viewport().get_camera_3d() if is_inside_tree() else null
	for entry in _fires:
		var root: Node3D = entry.get("root")
		if not is_instance_valid(root):
			continue
		entry["age"] = float(entry["age"]) + delta
		var age: float = entry["age"]
		var seed_v: float = entry["seed"]
		var sprite: Sprite3D = entry.get("sprite")
		if is_instance_valid(sprite):
			var frames: int = sprite.get_meta("frames", 32)
			sprite.frame = int(age * 14.0 + seed_v * 10.0) % frames
			var flicker := 0.92 + 0.10 * sin(age * 11.0 + seed_v) + 0.05 * sin(age * 23.7 + seed_v * 2.0)
			var s: float = entry["scale"]
			sprite.pixel_size = 0.0105 * s * flicker
		# Wreck smoke sprites (CC0 smoke-puff sheet): loop rising, growing,
		# fading. Full strength for ~2.5 minutes, then taper to embers/smoke.
		var intensity := 1.0
		if bool(entry.get("wreck", false)) and age > 150.0:
			intensity = clampf(1.0 - (age - 150.0) / 180.0, 0.35, 1.0)
		entry["intensity"] = intensity
		if is_instance_valid(sprite):
			var c: Color = sprite.modulate
			c.a = 0.96 * intensity
			sprite.modulate = c
		for puff in entry.get("smoke_sprites", []):
			if not is_instance_valid(puff):
				continue
			var cycle: float = puff.get_meta("cycle", 5.0)
			var phase := fmod(age / cycle + float(puff.get_meta("phase", 0.0)), 1.0)
			var sc: float = entry["scale"]
			puff.position = Vector3(float(puff.get_meta("drift", 0.0)) * phase,
				(1.1 + phase * 6.5) * sc, 0.0)
			puff.pixel_size = (0.026 + phase * 0.040) * sc
			puff.frame = int(phase * 63.0) % 64
			var pc: Color = puff.modulate
			pc.a = 0.66 * intensity * sin(phase * PI)
			puff.modulate = pc
		var light: OmniLight3D = entry.get("light")
		if is_instance_valid(light):
			var near := true
			if camera != null:
				near = camera.global_position.distance_to(root.global_position) < FIRE_LIGHT_RANGE
			light.visible = near
			if near:
				light.light_energy = float(entry["energy"]) * float(entry.get("intensity", 1.0)) * (0.82 + 0.18 * sin(age * 13.0 + seed_v)
					+ 0.10 * sin(age * 29.0 + seed_v * 3.0))

# ------------------------------------------------------------- public API
## Surface-aware bullet impact. `surface` comes from classify_surface().
func spawn_impact(position: Vector3, normal: Vector3, surface: StringName) -> void:
	var n := normal.normalized() if normal.length() > 0.001 else Vector3.UP
	var at := position + n * 0.04
	match surface:
		&"flesh":
			_burst(&"hit_puff", at, (n + Vector3.UP * 0.4).normalized(), 1.0)
			_burst(&"blood_drops", at, n, 1.0)
		&"metal":
			_burst(&"sparks", at, n, 1.25)
			_burst(&"impact_smoke", at, (n * 0.4 + Vector3.UP).normalized(), 0.7)
			_ricochets(at, n, 3)
			_sprite(&"hit_spark", at + n * 0.03, 0.55, 34.0, 0.95)
			_flash(at, 0.10, Color(1.0, 0.72, 0.30, 0.85), 0.12, 1.7)
			_mark(position, n, 0.055, 5.0)
		&"wood":
			_burst(&"splinters", at, n, 1.0)
			_burst(&"impact_dust", at, (n + Vector3.UP * 0.5).normalized(), 0.8, Color(0.55, 0.42, 0.28, 0.40))
			_burst(&"sparks", at, n, 0.25)
			_mark(position, n, 0.06, 5.0)
		&"brick":
			_burst(&"impact_dust", at, (n + Vector3.UP * 0.55).normalized(), 1.1, Color(0.58, 0.38, 0.28, 0.45))
			_burst(&"chips", at, n, 1.0, Color(0.55, 0.32, 0.22, 1.0))
			_burst(&"sparks", at, n, 0.35)
			_mark(position, n, 0.085, 6.0)
		&"ground":
			_burst(&"impact_dust", at, Vector3.UP, 1.35, Color(0.56, 0.48, 0.36, 0.48))
			_burst(&"dirt_clods", at, Vector3.UP, 1.0)
			_burst(&"sparks", at, Vector3.UP, 0.3)
			_mark(position, n, 0.11, 6.0)
		&"glass":
			_burst(&"shards", at, n, 1.0)
			_burst(&"sparks", at, n, 0.4)
		&"water":
			_burst(&"splash", at, Vector3.UP, 1.0)
		_: # concrete and anything unclassified
			_burst(&"impact_dust", at, (n + Vector3.UP * 0.55).normalized(), 1.0, Color(0.66, 0.62, 0.55, 0.45))
			_burst(&"chips", at, n, 0.9, Color(0.62, 0.59, 0.53, 1.0))
			_burst(&"sparks", at, n, 0.8)
			_flash(at, 0.08, Color(1.0, 0.72, 0.30, 0.7), 0.10, 1.6)
			_mark(position, n, 0.08, 6.0)

func spawn_tracer(from: Vector3, to: Vector3) -> void:
	if from.distance_to(to) < 0.1:
		return
	var tracer := _pooled_mesh(_tracers, MAX_TRACERS, "Tracer", _tracer_mesh(),
		Color(1.0, 0.80, 0.42, 0.85), true)
	if tracer == null:
		return
	var direction := (to - from).normalized()
	tracer.global_position = (from + to) * 0.5
	tracer.global_transform.basis = Basis(Quaternion(Vector3.UP, direction))
	tracer.scale = Vector3(1.0, from.distance_to(to), 1.0)
	_arm(tracer, 0.14, 0.85, 1.0)
	tracer.set_meta("base_scale", tracer.scale)

## Muzzle flash + forward sparks + smoke + pooled light. scale 1 = rifle,
## ~1.7 = AA gun, ~3.4 = tank cannon.
func spawn_muzzle_flash(position: Vector3, direction: Vector3, flash_scale: float = 1.0) -> void:
	var dir := direction.normalized() if direction.length() > 0.001 else Vector3.FORWARD
	var flash := _flash(position + dir * 0.10 * flash_scale,
		0.13 * flash_scale, Color(1.0, 0.74, 0.30, 0.95), 0.07, 1.5)
	if flash != null:
		flash.global_transform.basis = Basis(Quaternion(Vector3.FORWARD, dir)) \
			* Basis(Vector3.FORWARD, _rng.randf() * TAU)
		flash.scale = Vector3(1.0, 1.0, 2.8)
		flash.set_meta("base_scale", flash.scale)
	_light(position + dir * 0.15 * flash_scale, Color(1.0, 0.62, 0.22),
		2.4 * flash_scale, 5.0 + 3.0 * flash_scale, 0.09)
	_burst(&"muzzle_sparks", position, dir, flash_scale)
	spawn_muzzle_smoke(position, dir, flash_scale)

## Smoke + a few sparks only (shooters with their own flash mesh/light).
func spawn_muzzle_smoke(position: Vector3, direction: Vector3, smoke_scale: float = 1.0) -> void:
	var dir := direction.normalized() if direction.length() > 0.001 else Vector3.FORWARD
	_burst(&"muzzle_smoke", position + dir * 0.05,
		(dir + Vector3.UP * 0.30).normalized(), smoke_scale)
	_burst(&"muzzle_sparks", position, dir, smoke_scale * 0.6)

func spawn_dust_puff(position: Vector3, puff_scale: float = 1.0) -> void:
	_burst(&"dust_puff", position, Vector3.UP, puff_scale)

func spawn_flak_burst(position: Vector3) -> void:
	_burst(&"flak_puff", position, Vector3.UP, 1.0)
	_burst(&"sparks", position, Vector3.UP, 0.8)
	_flash(position, 0.22, Color(1.0, 0.68, 0.28, 0.9), 0.16, 1.9)
	_light(position, Color(1.0, 0.62, 0.25), 2.0, 7.0, 0.18)

func spawn_hit_puff(position: Vector3) -> void:
	_burst(&"hit_puff", position, Vector3.UP, 1.0)
	_burst(&"blood_drops", position, Vector3.UP, 0.7)

## One explosion system for tank shells, grenades, artillery, tank death
## and aircraft crashes. kind only picks a default scale when scale <= 0.
func spawn_explosion(position: Vector3, explosion_scale: float = 1.0, kind: StringName = &"shell") -> void:
	var s := explosion_scale
	if s <= 0.0:
		s = {&"grenade": 0.55, &"shell": 1.0, &"artillery": 1.7,
			&"tank": 1.5, &"aircraft": 1.9}.get(kind, 1.0)
	var at := position + Vector3.UP * 0.25 * s
	_flash(at, 1.05 * s, Color(1.0, 0.80, 0.42, 0.95), 0.20, 2.3)
	_light(at + Vector3.UP * 0.4 * s, Color(1.0, 0.60, 0.22), 6.5, 17.0 * s, 0.42)
	_sprite(&"explosion", position + Vector3.UP * 1.35 * s, 6.4 * s, 22.0, 0.96)
	_burst(&"fireball", at, Vector3.UP, s)
	_burst(&"explosion_smoke", at + Vector3.UP * 0.7 * s, Vector3.UP, s)
	_burst(&"debris", at, Vector3.UP, s)
	_burst(&"sparks", at, Vector3.UP, 1.6 * s)
	_burst(&"dust_puff", position + Vector3.UP * 0.2, Vector3.UP, 2.6 * s)
	_dust_ring(position + Vector3.UP * 0.18, s)
	if position.y < 2.5:
		_mark(position + Vector3.UP * 0.03, Vector3.UP, 1.5 * s, 25.0)

## Persistent fire: animated flame sprite + flame/ember/smoke particles +
## flickering distance-gated light. For burning barrels and wrecks.
func spawn_persistent_fire(position: Vector3, fire_scale: float = 1.0,
		label: String = "PersistentFire") -> Node3D:
	_fires = _fires.filter(func(e): return is_instance_valid(e.get("root")))
	if _fires.size() >= MAX_PERSISTENT_FIRES:
		return null
	var root := Node3D.new()
	root.name = label
	get_parent().add_child(root)
	root.global_position = position
	var sprite := Sprite3D.new()
	sprite.name = "FireFlames"
	sprite.texture = _sheet_texture(&"fire")
	sprite.hframes = 6
	sprite.vframes = 6
	sprite.set_meta("frames", 32)
	sprite.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	sprite.shaded = false
	sprite.alpha_cut = SpriteBase3D.ALPHA_CUT_DISABLED
	sprite.pixel_size = 0.0105 * fire_scale
	sprite.position = Vector3(0.0, 0.62 * fire_scale, 0.0)
	sprite.modulate = Color(1.0, 0.96, 0.90, 0.96)
	root.add_child(sprite)
	root.add_child(_continuous(&"fire_flames", fire_scale, Vector3.UP * 0.30 * fire_scale))
	root.add_child(_continuous(&"embers", fire_scale, Vector3.UP * 0.55 * fire_scale))
	root.add_child(_continuous(&"fire_smoke", fire_scale, Vector3.UP * 0.95 * fire_scale))
	var light := OmniLight3D.new()
	light.name = "FireLight"
	light.light_color = Color(1.0, 0.55, 0.20)
	light.light_energy = 1.6 * fire_scale
	light.omni_range = 7.5 * fire_scale
	light.shadow_enabled = false
	light.position = Vector3.UP * 0.8 * fire_scale
	root.add_child(light)
	_fires.append({"root": root, "sprite": sprite, "light": light,
		"scale": fire_scale, "energy": 1.6 * fire_scale,
		"age": _rng.randf() * 4.0, "seed": _rng.randf() * 20.0})
	return root

## Destroyed tank / aircraft wreck: big multi-point flames, dense dark
## smoke column (CC0 threefx smoke-puff sheet sprites + particles),
## embers and flickering light. Burns at full strength for minutes,
## then tapers; never freed during the mission. Only CC0 sheets used —
## the Vefects/Pyrolux packs are NOT touched (license).
func spawn_wreck_fire(position: Vector3, fire_scale: float = 2.0,
		label: String = "WreckFire") -> Node3D:
	var root := spawn_persistent_fire(position, fire_scale, label)
	if root == null:
		return null
	var entry: Dictionary = _fires[_fires.size() - 1]
	entry["wreck"] = true
	entry["age"] = 0.0
	# Extra flame points along the hull/fuselage.
	var flame_index := 0
	for offset in [Vector3(0.9, 0.1, 0.4), Vector3(-0.9, 0.05, -0.35)]:
		flame_index += 1
		var extra := Sprite3D.new()
		extra.name = "WreckFlamesExtra%d" % flame_index
		extra.texture = _sheet_texture(&"fire")
		extra.hframes = 6
		extra.vframes = 6
		extra.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		extra.shaded = false
		extra.pixel_size = 0.0075 * fire_scale
		extra.position = offset * fire_scale + Vector3.UP * 0.45 * fire_scale
		extra.modulate = Color(1.0, 0.94, 0.86, 0.92)
		root.add_child(extra)
	# Dense dark smoke column particles.
	root.add_child(_continuous(&"wreck_smoke", fire_scale,
		Vector3.UP * 1.15 * fire_scale))
	root.add_child(_continuous(&"embers", fire_scale * 1.4,
		Vector3.UP * 0.7 * fire_scale))
	# Animated CC0 smoke-puff sprites rising in a loop (the visible column).
	var puffs: Array = []
	for i in 4:
		var puff := Sprite3D.new()
		puff.name = "WreckSmokePuff%d" % i
		puff.texture = _sheet_texture(&"smoke_puff")
		puff.hframes = 8
		puff.vframes = 8
		puff.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		puff.shaded = false
		puff.modulate = Color(0.16, 0.15, 0.14, 0.0)
		puff.set_meta("phase", float(i) / 4.0)
		puff.set_meta("cycle", 5.5 + float(i) * 0.7)
		puff.set_meta("drift", _rng.randf_range(0.4, 1.1))
		root.add_child(puff)
		puffs.append(puff)
	entry["smoke_sprites"] = puffs
	return root

func stats() -> Dictionary:
	var live := 0
	var emitter_count := 0
	for preset in _emitters:
		for emitter in _emitters[preset]:
			if is_instance_valid(emitter):
				emitter_count += 1
				if emitter.emitting:
					live += emitter.amount
	var lights_on := 0
	for light in _lights:
		if is_instance_valid(light) and light.visible:
			lights_on += 1
	return {"live_particles": live, "emitters": emitter_count,
		"transient_lights_on": lights_on, "tracers": _tracers.size(),
		"marks": _marks.size(), "sprites": _sprites.size(),
		"persistent_fires": _fires.size(),
		"max_live_particles": MAX_LIVE_PARTICLES}

# ------------------------------------------------------------ classification
static func classify_surface(collider: Object, position: Vector3,
		normal: Vector3, hit_enemy: bool) -> StringName:
	if hit_enemy:
		return &"flesh"
	var node := collider as Node
	var depth := 0
	while node != null and depth < 5:
		if node.is_in_group("enemy_tanks") or node.is_in_group("enemy_planes"):
			return &"metal"
		if node.has_meta("vfx_surface"):
			return StringName(String(node.get_meta("vfx_surface")))
		var label := node.name.to_lower()
		for key in ["barrel", "tank", "panzer", "lamppost", "jerrycan", "rail",
				"wheel", "shield", "pipe", "wagonwheel", "mgbarrel", "cannon",
				"aa_gun", "aagun", "metal", "steel", "iron"]:
			if key in label:
				return &"metal"
		for key in ["crate", "plank", "timber", "wood", "fence", "pier",
				"board", "log", "beam", "door", "wagon", "pole", "trenchboard"]:
			if key in label:
				return &"wood"
		for key in ["brick", "masonry"]:
			if key in label:
				return &"brick"
		for key in ["window", "glass"]:
			if key in label:
				return &"glass"
		for key in ["puddle", "water", "river", "volga"]:
			if key in label:
				return &"water"
		for key in ["ground", "earth", "mud", "road", "sandbag", "parapet",
				"crater", "rubble", "floor", "trench"]:
			if key in label:
				return &"ground"
		node = node.get_parent()
		depth += 1
	if normal.y > 0.75 and position.y < 0.6:
		return &"ground"
	return &"concrete"

## Map an environment material key to a VFX surface (used by builders to
## tag colliders with vfx_surface metadata).
static func surface_for_material(material_key: String) -> StringName:
	match material_key:
		"brick", "brick_dark", "factory_brick":
			return &"brick"
		"wood", "weathered_wood":
			return &"wood"
		"metal", "rusted_metal", "dark", "olive", "window_dark":
			return &"metal" if material_key != "window_dark" else &"glass"
		"earth", "mud", "road", "rubble", "burned":
			return &"ground"
		"water", "puddle":
			return &"water"
		_:
			return &"concrete"

# ------------------------------------------------------------------ bursts
# preset -> [name, amount, lifetime, spread, gravity, vel_min, vel_max,
#            size, color, kind, cap, explosiveness, damping]
const PRESETS := {
	&"sparks": ["ImpactSparks", 18, 0.55, 60.0, -9.0, 2.2, 5.2, 0.016, Color(1.0, 0.62, 0.18, 1.0), "spark", 8, 0.95, 0.4],
	&"impact_dust": ["ImpactDust", 14, 0.9, 50.0, -0.4, 0.5, 1.6, 0.24, Color(0.66, 0.62, 0.55, 0.55), "soft", 8, 0.9, 1.6],
	&"impact_smoke": ["ImpactSmokeWisp", 6, 1.5, 32.0, 0.45, 0.25, 0.65, 0.17, Color(0.42, 0.40, 0.37, 0.30), "soft", 6, 0.85, 1.2],
	&"chips": ["ImpactChips", 12, 0.7, 55.0, -11.0, 1.4, 3.6, 0.030, Color(0.62, 0.59, 0.53, 1.0), "chip", 8, 0.95, 0.2],
	&"splinters": ["WoodSplinters", 14, 0.75, 58.0, -8.0, 1.2, 3.4, 0.035, Color(0.58, 0.44, 0.27, 1.0), "splinter", 6, 0.95, 0.8],
	&"dirt_clods": ["DirtClods", 10, 0.8, 48.0, -11.0, 1.6, 3.8, 0.045, Color(0.36, 0.29, 0.20, 1.0), "chip", 6, 0.95, 0.2],
	&"shards": ["GlassShards", 12, 0.6, 60.0, -10.0, 1.2, 3.2, 0.028, Color(0.78, 0.86, 0.88, 0.9), "splinter", 4, 0.95, 0.4],
	&"splash": ["WaterSplash", 14, 0.65, 30.0, -9.5, 1.8, 3.6, 0.035, Color(0.72, 0.82, 0.85, 0.85), "spark", 4, 0.95, 0.3],
	&"hit_puff": ["HitPuff", 10, 0.7, 55.0, -1.0, 0.4, 1.1, 0.15, Color(0.45, 0.16, 0.12, 0.5), "soft", 6, 0.9, 1.4],
	&"blood_drops": ["HitDrops", 8, 0.55, 55.0, -9.0, 0.8, 2.2, 0.022, Color(0.42, 0.10, 0.08, 1.0), "chip", 6, 0.95, 0.3],
	&"muzzle_smoke": ["MuzzleSmoke", 7, 1.0, 24.0, 0.55, 0.8, 1.8, 0.15, Color(0.78, 0.78, 0.74, 0.30), "soft", 10, 0.9, 1.8],
	&"muzzle_sparks": ["MuzzleSparks", 6, 0.28, 16.0, -3.0, 3.5, 7.0, 0.014, Color(1.0, 0.70, 0.28, 1.0), "spark", 10, 0.98, 0.6],
	&"dust_puff": ["DustPuff", 14, 1.2, 70.0, -0.35, 0.5, 1.4, 0.26, Color(0.60, 0.53, 0.43, 0.36), "soft", 8, 0.9, 1.5],
	&"flak_puff": ["FlakBurstPuff", 12, 1.1, 80.0, -0.4, 0.8, 2.2, 0.42, Color(0.16, 0.15, 0.14, 0.55), "soft", 6, 0.92, 1.2],
	&"fireball": ["ExplosionFireball", 26, 0.75, 80.0, 1.6, 2.6, 6.5, 0.85, Color(1.0, 0.55, 0.16, 0.9), "fire", 5, 0.94, 2.2],
	&"explosion_smoke": ["ExplosionSmoke", 16, 2.8, 42.0, 0.9, 1.6, 3.6, 1.25, Color(0.26, 0.25, 0.24, 0.42), "soft", 5, 0.75, 1.0],
	&"debris": ["ExplosionDebris", 30, 1.3, 72.0, -12.0, 5.0, 12.0, 0.07, Color(0.30, 0.24, 0.18, 1.0), "chip", 5, 0.97, 0.15],
	&"fire_flames": ["FireFlamesParticles", 18, 0.85, 26.0, 1.8, 1.1, 2.3, 0.30, Color(1.0, 0.52, 0.14, 0.60), "fire", 0, 0.0, 0.8],
	&"embers": ["FireEmbers", 12, 1.6, 34.0, 0.7, 0.9, 2.2, 0.020, Color(1.0, 0.58, 0.16, 1.0), "spark", 0, 0.0, 0.5],
	&"wreck_smoke": ["WreckSmokeColumn", 42, 4.6, 16.0, 0.85, 1.9, 3.4, 1.25, Color(0.13, 0.12, 0.11, 0.52), "soft", 0, 0.0, 0.55],
	&"fire_smoke": ["FireSmoke", 5, 2.6, 20.0, 0.55, 0.8, 1.5, 0.45, Color(0.36, 0.35, 0.34, 0.15), "soft", 0, 0.0, 0.7],
}

func _burst(preset: StringName, position: Vector3, direction: Vector3,
		burst_scale: float, color_override: Color = Color(0, 0, 0, -1)) -> void:
	var cfg: Array = PRESETS[preset]
	var wanted := maxi(2, int(round(float(cfg[1]) * clampf(burst_scale, 0.3, 2.2))))
	if _live_particles() + wanted > MAX_LIVE_PARTICLES:
		return # budget: drop cosmetic bursts instead of spiking frame time
	var emitter := _acquire_emitter(preset, cfg)
	if emitter == null:
		return
	emitter.global_position = position
	emitter.direction = direction.normalized() if direction.length() > 0.001 else Vector3.UP
	emitter.amount = wanted
	emitter.initial_velocity_min = float(cfg[5]) * burst_scale
	emitter.initial_velocity_max = float(cfg[6]) * burst_scale
	emitter.scale_amount_min = 0.7 * burst_scale
	emitter.scale_amount_max = 1.6 * burst_scale
	emitter.color = color_override if color_override.a >= 0.0 else cfg[8]
	emitter.set_meta("busy_until", _time + float(cfg[2]) + 0.1)
	emitter.restart()
	emitter.emitting = true

func _live_particles() -> int:
	var live := 0
	for preset in _emitters:
		for emitter in _emitters[preset]:
			if is_instance_valid(emitter) and emitter.emitting:
				live += emitter.amount
	return live

func _acquire_emitter(preset: StringName, cfg: Array) -> CPUParticles3D:
	var pool: Array = _emitters.get(preset, [])
	pool = pool.filter(func(e): return is_instance_valid(e))
	_emitters[preset] = pool
	for emitter in pool:
		if _time >= float(emitter.get_meta("busy_until", 0.0)):
			return emitter
	if pool.size() < int(cfg[10]):
		var emitter := _make_emitter(cfg)
		get_parent().add_child(emitter)
		pool.append(emitter)
		return emitter
	# Steal the emitter closest to finishing rather than allocating.
	var oldest: CPUParticles3D = null
	var soonest := INF
	for emitter in pool:
		var until: float = emitter.get_meta("busy_until", 0.0)
		if until < soonest:
			soonest = until
			oldest = emitter
	return oldest

func _continuous(preset: StringName, fire_scale: float, offset: Vector3) -> CPUParticles3D:
	var cfg: Array = PRESETS[preset]
	var emitter := _make_emitter(cfg)
	emitter.one_shot = false
	emitter.explosiveness = 0.0
	emitter.amount = maxi(4, int(round(float(cfg[1]) * clampf(fire_scale, 0.5, 2.0))))
	emitter.initial_velocity_min = float(cfg[5]) * fire_scale
	emitter.initial_velocity_max = float(cfg[6]) * fire_scale
	emitter.scale_amount_min = 0.7 * fire_scale
	emitter.scale_amount_max = 1.5 * fire_scale
	emitter.emission_sphere_radius = 0.20 * fire_scale
	emitter.position = offset
	emitter.visibility_range_end = 65.0
	emitter.emitting = true
	return emitter

func _make_emitter(cfg: Array) -> CPUParticles3D:
	var particles := CPUParticles3D.new()
	particles.name = cfg[0]
	particles.amount = cfg[1]
	particles.lifetime = cfg[2]
	particles.one_shot = true
	particles.explosiveness = cfg[11]
	particles.spread = cfg[3]
	particles.gravity = Vector3(0.0, cfg[4], 0.0)
	particles.initial_velocity_min = cfg[5]
	particles.initial_velocity_max = cfg[6]
	particles.damping_min = cfg[12]
	particles.damping_max = cfg[12] * 1.6
	particles.scale_amount_min = 0.7
	particles.scale_amount_max = 1.6
	particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	particles.emission_sphere_radius = 0.04
	particles.angle_min = -180.0
	particles.angle_max = 180.0
	particles.angular_velocity_min = -160.0
	particles.angular_velocity_max = 160.0
	particles.fixed_fps = 30
	particles.local_coords = false
	particles.visibility_range_end = 90.0
	particles.color = cfg[8]
	particles.color_ramp = _ramp(String(cfg[9]))
	particles.mesh = _particle_mesh(String(cfg[9]), float(cfg[7]))
	particles.emitting = false
	particles.set_meta("busy_until", 0.0)
	return particles

func _particle_mesh(kind: String, size: float) -> Mesh:
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.vertex_color_use_as_albedo = true
	material.albedo_color = Color.WHITE
	match kind:
		"soft", "fire":
			material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			material.albedo_texture = _soft_texture()
			material.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
			material.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
			if kind == "fire":
				material.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
			var quad := QuadMesh.new()
			quad.size = Vector2(size, size)
			quad.material = material
			return quad
		"spark":
			material.emission_enabled = true
			material.emission = Color(1.0, 0.6, 0.2)
			material.emission_energy_multiplier = 2.2
			var sphere := SphereMesh.new()
			sphere.radius = size
			sphere.height = size * 2.0
			sphere.radial_segments = 6
			sphere.rings = 4
			sphere.material = material
			return sphere
		_: # chip / splinter: small tumbling boxes
			var box := BoxMesh.new()
			box.size = Vector3(size, size * (0.35 if kind == "splinter" else 0.8),
				size * (3.2 if kind == "splinter" else 1.0))
			box.material = material
			return box

func _ramp(kind: String) -> Gradient:
	if _ramps.has(kind):
		return _ramps[kind]
	var gradient := Gradient.new()
	match kind:
		"fire":
			gradient.set_color(0, Color(1.0, 0.92, 0.55, 0.95))
			gradient.set_color(1, Color(0.85, 0.25, 0.05, 0.0))
			gradient.add_point(0.45, Color(1.0, 0.52, 0.12, 0.85))
		"soft":
			gradient.set_color(0, Color(1, 1, 1, 0.0))
			gradient.set_color(1, Color(1, 1, 1, 0.0))
			gradient.add_point(0.18, Color(1, 1, 1, 1.0))
			gradient.add_point(0.65, Color(1, 1, 1, 0.55))
		"spark":
			gradient.set_color(0, Color(1.0, 0.95, 0.70, 1.0))
			gradient.set_color(1, Color(0.9, 0.35, 0.05, 0.0))
		_:
			gradient.set_color(0, Color(1, 1, 1, 1.0))
			gradient.set_color(1, Color(1, 1, 1, 0.35))
	_ramps[kind] = gradient
	return gradient

# --------------------------------------------------------- pooled meshes
func _arm(node: MeshInstance3D, dur: float, alpha: float, grow: float) -> void:
	node.visible = true
	node.set_meta("age", 0.0)
	node.set_meta("dur", dur)
	node.set_meta("alpha", alpha)
	node.set_meta("grow", grow)
	node.set_meta("base_scale", node.scale)

func _pooled_mesh(pool: Array, cap: int, label: String, mesh: Mesh,
		color: Color, glow: bool) -> MeshInstance3D:
	for i in range(pool.size() - 1, -1, -1):
		if not is_instance_valid(pool[i]):
			pool.remove_at(i)
	for node in pool:
		if not node.visible:
			(node.material_override as StandardMaterial3D).albedo_color = color
			return node
	if pool.size() >= cap:
		# Steal the oldest (largest age fraction).
		var oldest: MeshInstance3D = pool[0]
		for node in pool:
			if float(node.get_meta("age", 0.0)) > float(oldest.get_meta("age", 0.0)):
				oldest = node
		(oldest.material_override as StandardMaterial3D).albedo_color = color
		return oldest
	var instance := MeshInstance3D.new()
	instance.name = label
	instance.mesh = mesh
	instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	if glow:
		material.emission_enabled = true
		material.emission = Color(color.r, color.g, color.b)
		material.emission_energy_multiplier = 2.6
		material.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	instance.material_override = material
	get_parent().add_child(instance)
	pool.append(instance)
	return instance

func _flash(position: Vector3, radius: float, color: Color,
		dur: float, grow: float) -> MeshInstance3D:
	var flash := _pooled_mesh(_flashes, 12, "ImpactFlash", _sphere_mesh(), color, true)
	if flash == null:
		return null
	flash.global_position = position
	flash.scale = Vector3.ONE * radius
	_arm(flash, dur, color.a, grow)
	return flash

func _dust_ring(position: Vector3, ring_scale: float) -> void:
	var ring := _pooled_mesh(_rings, 6, "ExplosionDustRing", _ring_mesh(),
		Color(0.62, 0.55, 0.44, 0.5), false)
	if ring == null:
		return
	ring.global_position = position
	ring.rotation = Vector3.ZERO
	ring.scale = Vector3(0.6, 0.35, 0.6) * ring_scale
	_arm(ring, 0.85, 0.5, 4.2)

func _mark(position: Vector3, normal: Vector3, radius: float, dur: float) -> void:
	var mark := _pooled_mesh(_marks, MAX_MARKS, "ImpactMark", _disc_mesh(),
		Color(0.08, 0.07, 0.06, 0.55), false)
	if mark == null:
		return
	var n := normal.normalized() if normal.length() > 0.001 else Vector3.UP
	mark.global_position = position + n * 0.012
	mark.scale = Vector3(radius, 1.0, radius)
	if absf(n.dot(Vector3.UP)) < 0.999:
		mark.global_transform.basis = Basis(Quaternion(Vector3.UP, n))
		mark.scale = Vector3(radius, 1.0, radius)
	elif n.y < 0.0:
		mark.rotation = Vector3(0.0, 0.0, PI)
	else:
		mark.rotation = Vector3.ZERO
	_arm(mark, dur, 0.55, 1.0)
	mark.set_meta("base_scale", mark.scale)

func _ricochets(position: Vector3, normal: Vector3, count: int) -> void:
	for i in count:
		var streak := _pooled_mesh(_tracers, MAX_TRACERS, "RicochetStreak",
			_tracer_mesh(), Color(1.0, 0.78, 0.38, 0.9), true)
		if streak == null:
			return
		var bounce := (normal + Vector3(_rng.randf_range(-0.7, 0.7),
			_rng.randf_range(0.15, 0.85), _rng.randf_range(-0.7, 0.7))).normalized()
		var length := _rng.randf_range(0.35, 0.75)
		streak.global_position = position + bounce * length * 0.5
		streak.global_transform.basis = Basis(Quaternion(Vector3.UP, bounce))
		streak.scale = Vector3(0.8, length, 0.8)
		_arm(streak, 0.20, 0.9, 1.0)
		streak.set_meta("base_scale", streak.scale)

var _sphere: SphereMesh
var _disc: CylinderMesh
var _ring: TorusMesh
var _tracer_cyl: CylinderMesh

func _sphere_mesh() -> SphereMesh:
	if _sphere == null:
		_sphere = SphereMesh.new()
		_sphere.radius = 1.0
		_sphere.height = 2.0
		_sphere.radial_segments = 12
		_sphere.rings = 7
	return _sphere

func _disc_mesh() -> CylinderMesh:
	if _disc == null:
		_disc = CylinderMesh.new()
		_disc.top_radius = 1.0
		_disc.bottom_radius = 1.0
		_disc.height = 0.012
		_disc.radial_segments = 14
	return _disc

func _ring_mesh() -> TorusMesh:
	if _ring == null:
		_ring = TorusMesh.new()
		_ring.inner_radius = 0.82
		_ring.outer_radius = 1.0
		_ring.rings = 24
		_ring.ring_segments = 8
	return _ring

func _tracer_mesh() -> CylinderMesh:
	if _tracer_cyl == null:
		_tracer_cyl = CylinderMesh.new()
		_tracer_cyl.top_radius = 0.009
		_tracer_cyl.bottom_radius = 0.009
		_tracer_cyl.height = 1.0
		_tracer_cyl.radial_segments = 6
	return _tracer_cyl

# ------------------------------------------------------------ lights etc
func _light(position: Vector3, color: Color, energy: float,
		light_range: float, dur: float) -> void:
	for i in range(_lights.size() - 1, -1, -1):
		if not is_instance_valid(_lights[i]):
			_lights.remove_at(i)
	var light: OmniLight3D = null
	for candidate in _lights:
		if not candidate.visible:
			light = candidate
			break
	if light == null:
		if _lights.size() >= MAX_TRANSIENT_LIGHTS:
			return # cap: extra flashes simply get no light
		light = OmniLight3D.new()
		light.name = "VFXLight"
		light.shadow_enabled = false
		get_parent().add_child(light)
		_lights.append(light)
	light.global_position = position
	light.light_color = color
	light.light_energy = energy
	light.omni_range = light_range
	light.visible = true
	light.set_meta("age", 0.0)
	light.set_meta("dur", dur)
	light.set_meta("energy", energy)

func _sprite(sheet: StringName, position: Vector3, world_size: float,
		fps: float, alpha: float) -> void:
	for i in range(_sprites.size() - 1, -1, -1):
		if not is_instance_valid(_sprites[i]):
			_sprites.remove_at(i)
	var sprite: Sprite3D = null
	for candidate in _sprites:
		if not candidate.visible:
			sprite = candidate
			break
	if sprite == null:
		if _sprites.size() >= MAX_SPRITES:
			return
		sprite = Sprite3D.new()
		sprite.name = "VFXSprite"
		sprite.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		sprite.shaded = false
		sprite.alpha_cut = SpriteBase3D.ALPHA_CUT_DISABLED
		sprite.render_priority = 2
		get_parent().add_child(sprite)
		_sprites.append(sprite)
	var spec: Array = SHEETS[sheet]
	sprite.texture = _sheet_texture(sheet)
	sprite.hframes = spec[1]
	sprite.vframes = spec[2]
	sprite.frame = 0
	sprite.pixel_size = world_size / 128.0
	sprite.global_position = position
	sprite.modulate = Color(1, 1, 1, alpha)
	sprite.visible = true
	sprite.set_meta("age", 0.0)
	sprite.set_meta("frames", spec[3])
	sprite.set_meta("fps", fps)
	sprite.set_meta("alpha", alpha)

## Procedural radial-gradient soft particle texture (the shipped
## particle_soft.png is a 1x1 placeholder, which renders as squares).
func _soft_texture() -> Texture2D:
	if _textures.has("soft"):
		return _textures["soft"]
	var size := 64
	var image := Image.create(size, size, false, Image.FORMAT_RGBA8)
	for y in size:
		for x in size:
			var d := Vector2(x, y).distance_to(Vector2(size, size) * 0.5) / (size * 0.5)
			var a := clampf(1.0 - d, 0.0, 1.0)
			image.set_pixel(x, y, Color(1, 1, 1, a * a * (3.0 - 2.0 * a)))
	var texture := ImageTexture.create_from_image(image)
	_textures["soft"] = texture
	return texture

func _sheet_texture(sheet: StringName) -> Texture2D:
	return _texture(SHEETS[sheet][0])

## Runtime texture load that also works on a fresh clone with no editor
## import cache (same approach as EnvironmentMaterialLibrary).
func _texture(path: String) -> Texture2D:
	if _textures.has(path):
		return _textures[path]
	var texture: Texture2D = null
	var import_path := path + ".import"
	if FileAccess.file_exists(import_path):
		var config := ConfigFile.new()
		if config.load(import_path) == OK:
			var dest: String = config.get_value("remap", "path", "")
			if not dest.is_empty() and FileAccess.file_exists(dest):
				texture = load(path) as Texture2D
	if texture == null:
		var image := Image.load_from_file(ProjectSettings.globalize_path(path))
		if image != null and not image.is_empty():
			texture = ImageTexture.create_from_image(image)
	_textures[path] = texture
	return texture
