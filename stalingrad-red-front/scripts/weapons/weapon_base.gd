extends Node3D
class_name WeaponBase

const SynthAudio = preload("res://scripts/core/synth_audio.gd")
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")
## Reusable weapon state and camera-centered hitscan implementation.

signal state_changed(weapon_name: String, magazine_ammo: int, magazine_capacity: int, reserve_ammo: int, reloading: bool)
signal shot_fired(recoil_strength: float, recoil_offset_x: float, recoil_offset_y: float)
signal bolt_cycled(chambered_rounds: int)
signal heat_changed(heat: float, heat_limit: float, overheated: bool)
signal hit_confirmed(killed: bool)

@export var data: WeaponData

## Rounds in the magazine. For bolt-action weapons this excludes the
## chambered round; use loaded_ammo() for the total ready to fire.
var magazine_ammo: int = 0
var chambered_rounds: int = 0
var reserve_ammo: int = 0
var is_reloading: bool = false
var fire_cooldown: float = 0.0
var heat: float = 0.0
var is_overheated: bool = false
var _bolt_cycle_remaining: float = 0.0
var _heat_cooldown_wait: float = 0.0
var _pattern_index: int = 0
var _pattern_idle_time: float = 0.0
var _smoke: CPUParticles3D
var _viewmodel: Node3D
var _muzzle: Marker3D
var _muzzle_flash: MeshInstance3D
var _muzzle_light: OmniLight3D
var _bolt_handle: Node3D
var _downloaded_model: bool = false
var _flash_time: float = 0.0
var _kick: float = 0.0
var _shells: Array = []
## Sight tips sit at x=0, y=SIGHT_LINE_Y; ADS places the weapon at
## (0, -SIGHT_LINE_Y, z) so the sights align with the camera centre.
const SIGHT_LINE_Y := 0.16
var _camera: Camera3D
var _shooter: CharacterBody3D
var _audio_players: Dictionary = {}

func _ready() -> void:
	if data == null:
		push_error("WeaponBase requires a WeaponData resource.")
		return
	var starting_loaded: int = mini(data.magazine_capacity, data.starting_magazine_ammo)
	if data.bolt_action and starting_loaded > 0:
		chambered_rounds = 1
		magazine_ammo = starting_loaded - 1
	else:
		magazine_ammo = starting_loaded
	reserve_ammo = data.starting_reserve_ammo
	_build_placeholder_model()
	_create_audio_players()
	_create_heat_smoke()

func configure(camera: Camera3D, shooter: CharacterBody3D) -> void:
	_camera = camera
	_shooter = shooter

func loaded_ammo() -> int:
	return magazine_ammo + chambered_rounds

## Display capacity: a bolt-action rifle holds magazine + chambered round.
func loaded_capacity() -> int:
	if data == null:
		return 0
	return data.magazine_capacity + (1 if data.bolt_action else 0)

func can_fire() -> bool:
	if data == null or is_reloading or is_overheated:
		return false
	if data.bolt_action:
		return chambered_rounds > 0 and _bolt_cycle_remaining <= 0.0
	return magazine_ammo > 0

func fire() -> bool:
	if data == null or _camera == null or _shooter == null or not can_fire():
		return false
	if data.bolt_action:
		chambered_rounds -= 1
		_bolt_cycle_remaining = data.bolt_cycle_duration
	else:
		magazine_ammo -= 1
	_add_heat()
	_play_sound("fire")
	_on_fired_visuals()
	_perform_hitscan()
	# Resolve the shot from the current aim before the recoil signal moves the camera.
	var offset := _next_recoil_offset()
	shot_fired.emit(data.recoil_strength, offset.x, offset.y)
	_emit_state()
	return true

func _process(delta: float) -> void:
	advance_bolt_cycle(delta)
	update_heat(delta)
	_update_viewmodel(delta)
	if _pattern_index > 0:
		_pattern_idle_time += delta
		if _pattern_idle_time >= 0.35:
			reset_recoil_pattern()

## Works the bolt: after the cycle time the next magazine round is chambered.
func advance_bolt_cycle(delta: float) -> void:
	if _bolt_cycle_remaining <= 0.0:
		return
	_bolt_cycle_remaining = maxf(0.0, _bolt_cycle_remaining - delta)
	if _bolt_cycle_remaining <= 0.0 and data != null and data.bolt_action and chambered_rounds == 0 and magazine_ammo > 0:
		magazine_ammo -= 1
		chambered_rounds = 1
		bolt_cycled.emit(chambered_rounds)
		_emit_state()

func reset_recoil_pattern() -> void:
	_pattern_index = 0
	_pattern_idle_time = 0.0

func _next_recoil_offset() -> Vector2:
	_pattern_idle_time = 0.0
	if data == null or data.recoil_pattern.is_empty():
		return Vector2(0.0, data.recoil_strength if data != null else 0.0)
	var offset: Vector2 = data.recoil_pattern[mini(_pattern_index, data.recoil_pattern.size() - 1)]
	_pattern_index += 1
	return offset

func _add_heat() -> void:
	if data == null or not data.overheating:
		return
	heat = minf(data.heat_limit, heat + data.heat_per_shot)
	_heat_cooldown_wait = 0.4
	if heat >= data.heat_limit:
		is_overheated = true
	heat_changed.emit(heat, data.heat_limit, is_overheated)
	_update_heat_smoke()

## Cools the barrel. An overheated weapon stays locked out until heat
## falls to 30% of the limit.
func update_heat(delta: float) -> void:
	if data == null or not data.overheating or heat <= 0.0:
		return
	_heat_cooldown_wait = maxf(0.0, _heat_cooldown_wait - delta)
	if _heat_cooldown_wait > 0.0:
		return
	heat = maxf(0.0, heat - data.heat_cooldown_per_second * delta)
	if is_overheated and heat <= data.heat_limit * 0.3:
		is_overheated = false
	heat_changed.emit(heat, data.heat_limit, is_overheated)
	_update_heat_smoke()

func _create_heat_smoke() -> void:
	_smoke = CPUParticles3D.new()
	_smoke.name = "HeatSmoke"
	_smoke.amount = 24
	_smoke.lifetime = 0.9
	_smoke.emitting = false
	_smoke.direction = Vector3(0.0, 1.0, 0.0)
	_smoke.spread = 18.0
	_smoke.initial_velocity_min = 0.25
	_smoke.initial_velocity_max = 0.55
	_smoke.scale_amount_min = 0.02
	_smoke.scale_amount_max = 0.05
	_smoke.position = _muzzle.position + Vector3(0.0, 0.03, 0.0) if _muzzle != null else Vector3(0.0, 0.05, -0.45)
	add_child(_smoke)

func _update_heat_smoke() -> void:
	if _smoke != null and data != null:
		_smoke.emitting = data.overheating and heat >= data.heat_limit * 0.7

func begin_reload() -> bool:
	if data == null or is_reloading or magazine_ammo >= data.magazine_capacity or reserve_ammo <= 0:
		return false
	is_reloading = true
	_play_sound("reload")
	_emit_state()
	return true

func finish_reload() -> void:
	if data == null or not is_reloading:
		return
	# Stripper clip and magazine swap both top the magazine up from reserve;
	# a chambered round is never created or lost by reloading.
	var needed: int = data.magazine_capacity - magazine_ammo
	var transferred: int = mini(needed, reserve_ammo)
	magazine_ammo += transferred
	reserve_ammo -= transferred
	is_reloading = false
	reset_recoil_pattern()
	_emit_state()

func add_reserve_ammo(amount: int) -> void:
	if amount <= 0:
		return
	reserve_ammo += amount
	_emit_state()

func play_empty_sound() -> void:
	_play_sound("empty")

func emit_current_state() -> void:
	_emit_state()

func _perform_hitscan() -> void:
	if data != null and data.is_flak:
		_perform_flak_burst()
		return
	var origin: Vector3 = _camera.global_position
	var direction: Vector3 = -_camera.global_transform.basis.z
	var end: Vector3 = origin + direction * data.maximum_range
	var query := PhysicsRayQueryParameters3D.create(origin, end)
	query.exclude = [_shooter.get_rid()]
	query.collision_mask = 0xFFFFFFFF
	query.collide_with_areas = true
	var hit: Dictionary = _camera.get_world_3d().direct_space_state.intersect_ray(query)
	var scene_root := get_tree().current_scene
	if hit.is_empty():
		CombatEffects.spawn_tracer(scene_root, _muzzle_global(), end)
		return
	var collider: Object = hit.get("collider") as Object
	if collider == null or collider == _shooter:
		return
	var hit_position: Vector3 = hit.get("position", end)
	var hit_normal: Vector3 = hit.get("normal", -direction)
	var hit_enemy: bool = collider.has_method("apply_damage") and not collider.is_in_group("teammate")
	if hit_enemy:
		if collider.is_in_group("enemy_tanks"):
			# Armor: rifle/SMG rounds only chip a Panzer IV (Mosin 4, PPSh 1).
			collider.call("apply_damage", maxi(1, data.damage / 20), "rifle")
		else:
			collider.call("apply_damage", data.damage)
	CombatEffects.spawn_tracer(scene_root, _muzzle_global(), hit_position)
	_spawn_impact(hit_position, hit_normal, hit_enemy, collider)
	if hit_enemy:
		var killed := false
		if collider is Node:
			var health := (collider as Node).get_node_or_null("Health")
			killed = health != null and bool(health.get("is_dead"))
		hit_confirmed.emit(killed)
	_play_sound("impact")

## Phase 13: 9-tube Fliegerfaust viewmodel (original procedural build;
## no downloaded model with a verifiable license was found, so this is
## honestly procedural like the Phase 3 viewmodels).
func _build_fliegerfaust() -> void:
	var metal := _make_material(Color(0.20, 0.22, 0.19))
	var dark := _make_material(Color(0.11, 0.12, 0.11))
	var wood := _make_material(Color(0.34, 0.23, 0.13))
	# Nine launch tubes in a hex cluster around a centre tube.
	var offsets: Array[Vector2] = [Vector2.ZERO]
	for i in 6:
		var a := TAU * float(i) / 6.0
		offsets.append(Vector2(cos(a), sin(a)) * 0.052)
	offsets.append(Vector2(0.0, 0.104))
	offsets.append(Vector2(0.0, -0.104))
	var tube_index := 0
	for off in offsets:
		var tube := MeshInstance3D.new()
		tube.name = "FlakTube%d" % tube_index
		tube_index += 1
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.021
		cyl.bottom_radius = 0.021
		cyl.height = 0.62
		cyl.radial_segments = 10
		tube.mesh = cyl
		tube.material_override = metal
		tube.rotation.x = PI * 0.5
		tube.position = Vector3(off.x, 0.02 + off.y, -0.30)
		_viewmodel.add_child(tube)
	# Binding straps (frame, not a solid block), receiver, stock, grip.
	for band_z in [-0.52, -0.10]:
		_add_box("FlakStrapTop", Vector3(0.18, 0.025, 0.035), Vector3(0.0, 0.155, band_z), dark)
		_add_box("FlakStrapBottom", Vector3(0.18, 0.025, 0.035), Vector3(0.0, -0.115, band_z), dark)
		_add_box("FlakStrapL", Vector3(0.025, 0.27, 0.035), Vector3(-0.085, 0.02, band_z), dark)
		_add_box("FlakStrapR", Vector3(0.025, 0.27, 0.035), Vector3(0.085, 0.02, band_z), dark)
	_add_box("FlakReceiver", Vector3(0.09, 0.13, 0.20), Vector3(0.0, -0.02, 0.06), metal)
	_add_box("FlakStock", Vector3(0.055, 0.11, 0.30), Vector3(0.0, -0.045, 0.28), wood)
	_add_box("FlakButt", Vector3(0.06, 0.16, 0.03), Vector3(0.0, -0.06, 0.43), dark)
	_add_box("FlakGrip", Vector3(0.04, 0.11, 0.05), Vector3(0.0, -0.12, 0.10), wood)
	# Ring sight on top so aiming up at planes has a reference.
	var ring := MeshInstance3D.new()
	ring.name = "FlakRingSight"
	var torus := TorusMesh.new()
	torus.inner_radius = 0.035
	torus.outer_radius = 0.045
	torus.rings = 16
	torus.ring_segments = 6
	ring.mesh = torus
	ring.material_override = dark
	ring.position = Vector3(0.0, 0.20, -0.42)
	_viewmodel.add_child(ring)
	_add_box("FlakSightPost", Vector3(0.012, 0.07, 0.012), Vector3(0.0, 0.145, -0.42), dark)

## Flak burst: several pellets in a cone; each bursts (dark puff +
## sparks) where it ends, damaging planes/enemies it strikes. Aiming
## up is just the camera pitch — pellets follow the view direction.
func _perform_flak_burst() -> void:
	var origin: Vector3 = _camera.global_position
	var base_dir: Vector3 = -_camera.global_transform.basis.z
	var scene_root := get_tree().current_scene
	var any_hit := false
	var any_kill := false
	for pellet in data.flak_pellets:
		var dir := (base_dir + Vector3(
			randf_range(-data.flak_spread, data.flak_spread),
			randf_range(-data.flak_spread, data.flak_spread),
			randf_range(-data.flak_spread, data.flak_spread))).normalized()
		var end := origin + dir * data.maximum_range
		var query := PhysicsRayQueryParameters3D.create(origin, end)
		query.exclude = [_shooter.get_rid()]
		query.collision_mask = 0xFFFFFFFF
		query.collide_with_areas = true
		var hit: Dictionary = _camera.get_world_3d().direct_space_state.intersect_ray(query)
		var burst_at := end
		if not hit.is_empty():
			burst_at = hit.get("position", end)
			var collider: Object = hit.get("collider") as Object
			if collider != null and collider != _shooter and collider.has_method("apply_damage") and not collider.is_in_group("teammate"):
				if collider.is_in_group("enemy_tanks"):
					collider.call("apply_damage", 10, "fliegerfaust") # shaped-charge pellets bite armor
				else:
					collider.call("apply_damage", data.damage)
				any_hit = true
				if collider is Node:
					var health := (collider as Node).get_node_or_null("Health")
					if health != null and bool(health.get("is_dead")):
						any_kill = true
				if collider != null and collider.is_in_group("enemy_planes") and bool(collider.get("is_dead")):
					any_kill = true
				if collider != null and collider.is_in_group("enemy_tanks") and bool(collider.get("is_dead")):
					any_kill = true
		CombatEffects.spawn_tracer(scene_root, _muzzle_global(), burst_at)
		CombatEffects.spawn_flak_burst(scene_root, burst_at)
	if any_hit:
		hit_confirmed.emit(any_kill)
	_play_sound("impact")

func _muzzle_global() -> Vector3:
	return _muzzle.global_position if _muzzle != null else global_position

func _build_placeholder_model() -> void:
	# Phase 6: downloaded models first (Mosin GLB derivative, PPSh from
	# the CC-BY weapons pack, FPS arms rig); the original procedural
	# viewmodel remains the fallback when an asset cannot load.
	_viewmodel = Node3D.new()
	_viewmodel.name = "Viewmodel"
	add_child(_viewmodel)
	var downloaded := false
	if data != null and data.is_flak:
		_build_fliegerfaust()
		downloaded = true  # procedural hands path uses measured grips below
	elif data != null and data.automatic:
		downloaded = _build_downloaded_ppsh()
	else:
		downloaded = _build_downloaded_mosin()
	if not downloaded:
		var metal := _make_material(Color(0.16, 0.17, 0.18))
		var dark_metal := _make_material(Color(0.09, 0.09, 0.10))
		var wood := _make_material(Color(0.32, 0.21, 0.12))
		var wood_dark := _make_material(Color(0.24, 0.15, 0.09))
		if data != null and data.automatic:
			_build_ppsh(metal, dark_metal, wood, wood_dark)
		else:
			_build_mosin(metal, dark_metal, wood, wood_dark)
	_downloaded_model = downloaded
	_add_grip_hands(downloaded)
	_muzzle = Marker3D.new()
	_muzzle.name = "Muzzle"
	# Phase 8: marker on the real barrel tip (was 0.07 m below it, so
	# the flash floated under the barrel).
	if data != null and data.is_flak:
		_muzzle.position = Vector3(0.0, 0.02, -0.62)
	elif downloaded:
		_muzzle.position = Vector3(0.0, 0.15, -0.53) if data != null and data.automatic else Vector3(0.002, 0.125, -0.66)
	else:
		_muzzle.position = Vector3(0.0, 0.045, -0.62) if data != null and data.automatic else Vector3(0.0, 0.045, -0.72)
	_viewmodel.add_child(_muzzle)
	_build_muzzle_flash()
	# First-person viewmodel never casts into the shadow map.
	for node in _viewmodel.find_children("*", "GeometryInstance3D", true, false):
		(node as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _build_downloaded_mosin() -> bool:
	var model := GLTFAssetLoader.instantiate_mosin_viewmodel()
	if model == null:
		return false
	model.name = "DownloadedMosin"
	# Model is ~1.29 m long, muzzle toward -Z. Phase 8: shifted forward
	# so the stock wrist/trigger (measured z 0.30..0.40 in model space)
	# sits in front of the camera where the right hand can grip it;
	# before, the wrist was behind the camera plane and the hand hung
	# under the magazine, touching nothing.
	model.scale = Vector3.ONE * 0.82
	model.position = Vector3(0.008, 0.02, -0.16)
	_viewmodel.add_child(model)
	# The downloaded model carries its own bolt; a procedural overlay
	# knob read as a huge floating ball in ADS, so none is added.
	return true

func _build_downloaded_ppsh() -> bool:
	var model := GLTFAssetLoader.instantiate_weapons_pack_part("PPSH 41_23")
	if model == null:
		return false
	model.name = "DownloadedPPSH"
	# Pack part is ~0.83 m along +X with the muzzle at +X; turn it to -Z
	# and centre it on the viewmodel origin.
	model.rotation.y = PI * 0.5
	# Phase 8: shifted forward so stock wrist + drum are in frame.
	model.position = Vector3(0.0, -0.04, -0.16)
	_viewmodel.add_child(model)
	var magazine := GLTFAssetLoader.instantiate_weapons_pack_part("PPSH 41 Magazine_27")
	if magazine != null:
		magazine.name = "DownloadedPPSHMagazine"
		magazine.rotation.y = PI * 0.5
		magazine.position = Vector3(0.0, -0.08, -0.26)
		_viewmodel.add_child(magazine)
	return true

## Phase 8: hands placed on MEASURED grip points of the downloaded
## meshes (vertex-slice probe of the actual models), not guessed
## offsets. Mosin (model shifted z-0.10): stock wrist centre
## (-0.006, -0.01, 0.20), forestock centre (-0.006, 0.055, -0.33).
## PPSh (shifted z-0.08): stock wrist (0, 0.045, 0.15), drum centre
## (0, -0.10, -0.18) radius ~0.07. Before this the right hand hung
## under the magazine and the PPSh left hand floated below the shroud.
func _add_grip_hands(downloaded: bool) -> void:
	if data != null and data.is_flak:
		var skin_f := _make_material(Color(0.76, 0.57, 0.43))
		var sleeve_f := _make_material(Color(0.30, 0.34, 0.25))
		var cuff_f := _make_material(Color(0.22, 0.25, 0.18))
		var hands_f := Node3D.new()
		hands_f.name = "GripHands"
		_viewmodel.add_child(hands_f)
		# Right hand on the pistol grip, left hand under the tube cluster.
		_build_hand(hands_f, "RightHand", Vector3(0.0, -0.10, 0.10), 1.0, skin_f, 0.026, 0.045, false)
		_add_sleeve(hands_f, "Right", Vector3(0.045, -0.14, 0.14), Vector3(0.30, -0.38, 0.38), skin_f, sleeve_f, cuff_f)
		_build_hand(hands_f, "LeftHand", Vector3(0.0, -0.055, -0.30), -1.0, skin_f, 0.075, 0.075, true)
		_add_sleeve(hands_f, "Left", Vector3(-0.05, -0.13, -0.26), Vector3(-0.30, -0.42, 0.02), skin_f, sleeve_f, cuff_f)
		preload("res://scripts/environment/static_batcher.gd").merge_subtree(hands_f)
		return
	var automatic: bool = data != null and data.automatic
	var skin := _make_material(Color(0.76, 0.57, 0.43))
	var sleeve := _make_material(Color(0.30, 0.34, 0.25))
	var cuff := _make_material(Color(0.22, 0.25, 0.18))
	var hands := Node3D.new()
	hands.name = "GripHands"
	_viewmodel.add_child(hands)
	if automatic:
		var grip := Vector3(0.0, 0.065, 0.07) if downloaded else Vector3(0.0, -0.02, 0.14)
		_build_hand(hands, "RightHand", grip, 1.0, skin, 0.030, 0.052, false)
		_add_sleeve(hands, "Right", grip + Vector3(0.045, -0.045, 0.045),
			Vector3(0.30, -0.36, 0.36), skin, sleeve, cuff)
		var drum := Vector3(0.0, -0.08, -0.26) if downloaded else Vector3(0.0, -0.10, -0.08)
		_build_drum_hand(hands, drum, skin)
		_add_sleeve(hands, "Left", drum + Vector3(-0.03, -0.085, 0.02),
			Vector3(-0.30, -0.40, 0.10), skin, sleeve, cuff)
	else:
		var grip := Vector3(0.002, 0.01, 0.08) if downloaded else Vector3(0.0, -0.03, 0.16)
		_build_hand(hands, "RightHand", grip, 1.0, skin, 0.024, 0.040, false)
		_add_sleeve(hands, "Right", grip + Vector3(0.045, -0.05, 0.045),
			Vector3(0.30, -0.36, 0.38), skin, sleeve, cuff)
		var fore := Vector3(0.002, 0.065, -0.39) if downloaded else Vector3(0.0, -0.01, -0.30)
		_build_hand(hands, "LeftHand", fore, -1.0, skin, 0.030, 0.042, true)
		_add_sleeve(hands, "Left", fore + Vector3(-0.045, -0.045, 0.04),
			Vector3(-0.22, -0.34, 0.02), skin, sleeve, cuff)
	preload("res://scripts/environment/static_batcher.gd").merge_subtree(hands)

## Cuff + sleeve from the wrist out of frame; the wrist sphere overlaps
## the palm so there is no floating gap between hand and sleeve.
func _add_sleeve(parent: Node3D, label: String, wrist: Vector3, end: Vector3,
		skin: Material, sleeve: Material, cuff: Material) -> void:
	var wrist_ball := MeshInstance3D.new()
	wrist_ball.name = label + "Wrist"
	var sphere := SphereMesh.new()
	sphere.radius = 0.028
	sphere.height = 0.056
	sphere.radial_segments = 10
	sphere.rings = 6
	wrist_ball.mesh = sphere
	wrist_ball.material_override = skin
	wrist_ball.position = wrist
	parent.add_child(wrist_ball)
	var cuff_end := wrist.lerp(end, 0.22)
	_add_limb(parent, label + "Cuff", wrist, cuff_end, 0.042, cuff)
	_add_limb(parent, label + "Sleeve", cuff_end, end, 0.037, sleeve)

## One hand wrapped around a grip running along Z. The grip cross-section
## is an ellipse (rx, ry) centred on `centre`. over_top=false: palm on
## the `side` face, fingers curl UNDER the grip to the far side, thumb
## crosses the top (stock wrist). over_top=true: palm under the far
## side, fingers curl OVER the top (forestock).
func _build_hand(parent: Node3D, label: String, centre: Vector3, side: float,
		skin: Material, rx: float, ry: float, over_top: bool) -> void:
	var hand := Node3D.new()
	hand.name = label
	hand.position = centre
	parent.add_child(hand)
	var palm := MeshInstance3D.new()
	palm.name = "Palm"
	var palm_mesh := SphereMesh.new()
	palm_mesh.radius = 0.042
	palm_mesh.height = 0.084
	palm_mesh.radial_segments = 12
	palm_mesh.rings = 8
	palm.mesh = palm_mesh
	palm.material_override = skin
	palm.scale = Vector3(0.72, 1.1, 1.5)
	if over_top:
		palm.position = Vector3(side * (rx + 0.010), -ry * 0.55, 0.0)
	else:
		palm.position = Vector3(side * (rx + 0.012), -ry * 0.25, 0.0)
	hand.add_child(palm)
	# Four fingers following the ellipse from the palm side, around the
	# bottom (or top), to the far side. Segment joints sit ON the grip
	# surface, so fingers visibly touch wood all the way around.
	for f in 4:
		var z := -0.034 + float(f) * 0.0225
		var prev := Vector3.ZERO
		for seg in 5:
			var t := float(seg) / 4.0
			var angle: float
			if over_top:
				angle = lerpf(PI * 1.08, PI * -0.08, t) if side < 0.0 else lerpf(PI * -0.08, PI * 1.08, t)
			else:
				angle = lerpf(-PI * 0.08, -PI * 1.08, t) if side > 0.0 else lerpf(PI * 1.08, PI * 2.08, t)
			var point := Vector3(cos(angle) * (rx + 0.004), sin(angle) * (ry + 0.004), z)
			if seg > 0:
				_add_limb(hand, "Finger%d_%d" % [f, seg - 1], prev, point,
					0.0120 - float(seg) * 0.0012, skin)
			prev = point
	# Thumb: across the top for a stock grip; along the near side,
	# pointing forward, for the forestock.
	if over_top:
		var thumb_base := Vector3(side * (rx + 0.014), -ry * 0.4, 0.045)
		var thumb_mid := Vector3(side * (rx + 0.016), ry * 0.25, 0.005)
		var thumb_tip := Vector3(side * (rx + 0.010), ry * 0.55, -0.045)
		_add_limb(hand, "Thumb0", thumb_base, thumb_mid, 0.011, skin)
		_add_limb(hand, "Thumb1", thumb_mid, thumb_tip, 0.0095, skin)
	else:
		var thumb_base := Vector3(side * (rx + 0.014), -ry * 0.55, 0.048)
		var thumb_mid := Vector3(side * rx * 0.6, ry + 0.010, 0.018)
		var thumb_tip := Vector3(-side * rx * 0.45, ry + 0.006, -0.014)
		_add_limb(hand, "Thumb0", thumb_base, thumb_mid, 0.011, skin)
		_add_limb(hand, "Thumb1", thumb_mid, thumb_tip, 0.0095, skin)

## Left hand cupping the PPSh drum magazine: palm under the drum,
## fingers curled up its front face, thumb up the near side.
func _build_drum_hand(parent: Node3D, drum_centre: Vector3, skin: Material) -> void:
	var hand := Node3D.new()
	hand.name = "LeftHand"
	hand.position = drum_centre
	parent.add_child(hand)
	var palm := MeshInstance3D.new()
	palm.name = "Palm"
	var palm_mesh := SphereMesh.new()
	palm_mesh.radius = 0.042
	palm_mesh.height = 0.084
	palm_mesh.radial_segments = 12
	palm_mesh.rings = 8
	palm.mesh = palm_mesh
	palm.material_override = skin
	palm.scale = Vector3(0.85, 0.62, 1.45)
	palm.position = Vector3(-0.012, -0.072, 0.0)
	hand.add_child(palm)
	# Fingers wrap the drum rim: from under the drum, up the front face.
	for f in 4:
		var x := -0.027 + float(f) * 0.018
		var prev := Vector3(x, -0.078, -0.018)
		for seg in 4:
			var t := float(seg + 1) / 4.0
			var angle := lerpf(-PI * 0.42, PI * 0.30, t)
			var point := Vector3(x, sin(angle) * 0.078, -cos(angle) * 0.078)
			_add_limb(hand, "Finger%d_%d" % [f, seg], prev, point,
				0.0115 - float(seg) * 0.0012, skin)
			prev = point
	var thumb_base := Vector3(-0.042, -0.070, 0.030)
	var thumb_mid := Vector3(-0.048, -0.020, 0.045)
	var thumb_tip := Vector3(-0.040, 0.028, 0.038)
	_add_limb(hand, "Thumb0", thumb_base, thumb_mid, 0.011, skin)
	_add_limb(hand, "Thumb1", thumb_mid, thumb_tip, 0.0095, skin)

func _add_limb(parent: Node3D, label: String, from: Vector3, to: Vector3, radius: float, material: Material) -> void:
	var limb := MeshInstance3D.new()
	limb.name = label
	var cyl := CylinderMesh.new()
	cyl.top_radius = radius * 0.92
	cyl.bottom_radius = radius
	cyl.height = from.distance_to(to)
	cyl.radial_segments = 10
	limb.mesh = cyl
	limb.material_override = material
	limb.position = (from + to) * 0.5
	var direction := (to - from).normalized()
	if direction.length() > 0.001:
		limb.transform.basis = Basis(Quaternion(Vector3.UP, direction))
	parent.add_child(limb)
	# Rounded joint so segments read as one finger/arm.
	var joint := MeshInstance3D.new()
	joint.name = label + "Joint"
	var sphere := SphereMesh.new()
	sphere.radius = radius
	sphere.height = radius * 2.0
	sphere.radial_segments = 8
	sphere.rings = 5
	joint.mesh = sphere
	joint.material_override = material
	joint.position = to
	parent.add_child(joint)

func _build_mosin(metal: Material, dark_metal: Material, wood: Material, wood_dark: Material) -> void:
	_add_box("Stock", Vector3(0.075, 0.11, 0.34), Vector3(0.0, -0.035, 0.20), wood)
	_add_box("ButtPlate", Vector3(0.08, 0.16, 0.025), Vector3(0.0, -0.055, 0.375), dark_metal)
	_add_box("Receiver", Vector3(0.07, 0.075, 0.24), Vector3(0.0, 0.02, -0.02), metal)
	_add_box("Magazine", Vector3(0.055, 0.075, 0.13), Vector3(0.0, -0.055, -0.06), dark_metal)
	_add_box("TriggerGuard", Vector3(0.02, 0.045, 0.11), Vector3(0.0, -0.065, 0.07), dark_metal)
	_add_box("Foregrip", Vector3(0.065, 0.06, 0.34), Vector3(0.0, -0.01, -0.30), wood_dark)
	_add_cylinder("Barrel", 0.014, 0.52, Vector3(0.0, 0.045, -0.46), metal)
	_add_cylinder("CleaningRod", 0.005, 0.40, Vector3(0.0, 0.012, -0.44), dark_metal)
	_add_box("BarrelBandFront", Vector3(0.075, 0.075, 0.02), Vector3(0.0, 0.005, -0.42), dark_metal)
	_add_box("BarrelBandRear", Vector3(0.075, 0.075, 0.02), Vector3(0.0, 0.005, -0.20), dark_metal)
	_bolt_handle = Node3D.new()
	_bolt_handle.name = "BoltHandle"
	_bolt_handle.position = Vector3(0.035, 0.045, 0.04)
	_viewmodel.add_child(_bolt_handle)
	_add_cylinder("BoltArm", 0.008, 0.07, Vector3(0.03, -0.01, 0.0), metal, _bolt_handle, Vector3(0.0, 0.0, PI * 0.5))
	_add_sphere("BoltKnob", 0.02, Vector3(0.07, -0.025, 0.0), metal, _bolt_handle)
	_add_sights(metal, -0.68, 0.02)

func _build_ppsh(metal: Material, dark_metal: Material, wood: Material, wood_dark: Material) -> void:
	_add_box("Stock", Vector3(0.075, 0.11, 0.30), Vector3(0.0, -0.04, 0.20), wood)
	_add_box("ButtPlate", Vector3(0.08, 0.15, 0.025), Vector3(0.0, -0.055, 0.36), dark_metal)
	_add_box("Receiver", Vector3(0.075, 0.085, 0.30), Vector3(0.0, 0.02, -0.04), metal)
	_add_cylinder("DrumMagazine", 0.085, 0.055, Vector3(0.0, -0.10, -0.08), dark_metal, _viewmodel, Vector3(0.0, 0.0, PI * 0.5))
	_add_box("TriggerGuard", Vector3(0.02, 0.045, 0.10), Vector3(0.0, -0.06, 0.08), dark_metal)
	_add_box("Foregrip", Vector3(0.065, 0.055, 0.16), Vector3(0.0, -0.015, -0.24), wood_dark)
	_add_cylinder("BarrelShroud", 0.032, 0.30, Vector3(0.0, 0.045, -0.42), metal)
	for i in 5:
		_add_cylinder("ShroudHole%d" % i, 0.009, 0.07, Vector3(0.0, 0.045, -0.32 - i * 0.05), dark_metal, _viewmodel, Vector3(0.0, 0.0, PI * 0.5))
	_add_cylinder("BarrelTip", 0.013, 0.08, Vector3(0.0, 0.045, -0.60), dark_metal)
	_bolt_handle = Node3D.new()
	_bolt_handle.name = "ChargingHandle"
	_bolt_handle.position = Vector3(0.04, 0.05, 0.02)
	_viewmodel.add_child(_bolt_handle)
	_add_sphere("ChargingKnob", 0.016, Vector3(0.03, 0.0, 0.0), dark_metal, _bolt_handle)
	_add_sights(metal, -0.56, -0.02)

func _add_sights(metal: Material, front_z: float, rear_z: float) -> void:
	_add_box("FrontSightPost", Vector3(0.008, SIGHT_LINE_Y - 0.045, 0.008), Vector3(0.0, (SIGHT_LINE_Y + 0.045) * 0.5, front_z), metal)
	_add_box("FrontSightEarL", Vector3(0.006, 0.05, 0.01), Vector3(-0.022, SIGHT_LINE_Y - 0.02, front_z), metal)
	_add_box("FrontSightEarR", Vector3(0.006, 0.05, 0.01), Vector3(0.022, SIGHT_LINE_Y - 0.02, front_z), metal)
	_add_box("RearSightLeaf", Vector3(0.045, SIGHT_LINE_Y - 0.05, 0.01), Vector3(0.0, (SIGHT_LINE_Y + 0.05) * 0.5 - 0.012, rear_z), metal)

func _build_muzzle_flash() -> void:
	_muzzle_flash = MeshInstance3D.new()
	_muzzle_flash.name = "MuzzleFlash"
	var mesh := SphereMesh.new()
	mesh.radius = 0.055
	mesh.height = 0.11
	mesh.radial_segments = 8
	mesh.rings = 4
	_muzzle_flash.mesh = mesh
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(1.0, 0.72, 0.25)
	material.emission_enabled = true
	material.emission = Color(1.0, 0.55, 0.12)
	material.emission_energy_multiplier = 3.0
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_muzzle_flash.material_override = material
	_muzzle_flash.scale = Vector3(1.0, 1.0, 2.6)
	_muzzle_flash.visible = false
	_muzzle.add_child(_muzzle_flash)
	_muzzle_light = OmniLight3D.new()
	_muzzle_light.shadow_enabled = false
	_muzzle_light.name = "MuzzleLight"
	_muzzle_light.light_color = Color(1.0, 0.62, 0.22)
	_muzzle_light.visible = false
	_muzzle_light.omni_range = 6.0
	_muzzle.add_child(_muzzle_light)

func _on_fired_visuals() -> void:
	_flash_time = 0.045
	_kick = minf(_kick + (0.05 if data != null and data.bolt_action else 0.022), 0.09)
	if _muzzle_flash != null:
		_muzzle_flash.visible = true
		_muzzle_flash.rotation.z = randf() * TAU
	if _muzzle_light != null:
		_muzzle_light.visible = true
		_muzzle_light.light_energy = 2.2
	if _camera != null:
		CombatEffects.spawn_muzzle_smoke(get_tree().current_scene, _muzzle_global(),
			-_camera.global_transform.basis.z)
	_eject_shell()

func _eject_shell() -> void:
	if _viewmodel == null:
		return
	var shell := MeshInstance3D.new()
	shell.name = "EjectedShell"
	var mesh := CylinderMesh.new()
	mesh.top_radius = 0.0035
	mesh.bottom_radius = 0.004
	mesh.height = 0.032
	shell.mesh = mesh
	shell.material_override = _make_material(Color(0.72, 0.55, 0.22))
	shell.position = Vector3(0.05, 0.06, 0.0)
	_viewmodel.add_child(shell)
	_shells.append({"node": shell, "velocity": Vector3(randf_range(0.4, 0.6), randf_range(0.7, 1.0), randf_range(-0.05, 0.15)), "spin": randf_range(9.0, 15.0), "life": 0.9})

func _update_viewmodel(delta: float) -> void:
	if _viewmodel == null:
		return
	if _flash_time > 0.0:
		_flash_time -= delta
		if _flash_time <= 0.0:
			if _muzzle_flash != null:
				_muzzle_flash.visible = false
			if _muzzle_light != null:
				_muzzle_light.visible = false
	_kick = move_toward(_kick, 0.0, delta * 0.35)
	var target_tilt := -0.38 if is_reloading else 0.0
	_viewmodel.rotation.x = lerpf(_viewmodel.rotation.x, target_tilt - _kick * 1.4, clampf(delta * 10.0, 0.0, 1.0))
	_viewmodel.position.z = _kick
	if _bolt_handle != null and data != null and data.bolt_action:
		var cycle := 0.0
		if _bolt_cycle_remaining > 0.0 and data.bolt_cycle_duration > 0.0:
			cycle = sin((1.0 - _bolt_cycle_remaining / data.bolt_cycle_duration) * PI)
		_bolt_handle.position.z = (0.06 if _downloaded_model else 0.04) + cycle * 0.085
		_bolt_handle.rotation.z = cycle * 0.7
	for i in range(_shells.size() - 1, -1, -1):
		var entry: Dictionary = _shells[i]
		var node: MeshInstance3D = entry["node"]
		entry["life"] = float(entry["life"]) - delta
		if float(entry["life"]) <= 0.0 or not is_instance_valid(node):
			if is_instance_valid(node):
				node.queue_free()
			_shells.remove_at(i)
			continue
		var velocity: Vector3 = entry["velocity"]
		velocity.y -= 6.5 * delta
		entry["velocity"] = velocity
		node.position += velocity * delta
		node.rotation.x += float(entry["spin"]) * delta
		_shells[i] = entry

func _add_box(label: String, size: Vector3, local_position: Vector3, material: Material, parent: Node3D = null) -> void:
	var instance := MeshInstance3D.new()
	instance.name = label
	var box := BoxMesh.new()
	box.size = size
	instance.mesh = box
	instance.material_override = material
	instance.position = local_position
	(parent if parent != null else _viewmodel).add_child(instance)

func _add_sphere(label: String, radius: float, local_position: Vector3, material: Material, parent: Node3D = null) -> void:
	var instance := MeshInstance3D.new()
	instance.name = label
	var sphere := SphereMesh.new()
	sphere.radius = radius
	sphere.height = radius * 2.0
	sphere.radial_segments = 10
	sphere.rings = 6
	instance.mesh = sphere
	instance.material_override = material
	instance.position = local_position
	(parent if parent != null else _viewmodel).add_child(instance)

func _add_cylinder(label: String, radius: float, height: float, local_position: Vector3, material: Material, parent: Node3D = null, rotation_offset := Vector3.ZERO) -> void:
	var instance := MeshInstance3D.new()
	instance.name = label
	var cylinder := CylinderMesh.new()
	cylinder.top_radius = radius
	cylinder.bottom_radius = radius
	cylinder.height = height
	cylinder.radial_segments = 12
	instance.mesh = cylinder
	instance.material_override = material
	instance.position = local_position
	instance.rotation = Vector3(PI * 0.5, 0.0, 0.0) + rotation_offset
	(parent if parent != null else _viewmodel).add_child(instance)

func _make_material(color: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.9
	return material

func _spawn_impact(position: Vector3, normal: Vector3 = Vector3.UP, hit_enemy: bool = false, collider: Object = null) -> void:
	# Phase 8: spark burst + dust + flash + scorch mark (was one tiny
	# static sphere nobody could see).
	CombatEffects.spawn_impact(get_tree().current_scene, position, normal, hit_enemy, collider)

func _create_audio_players() -> void:
	for sound_name in ["fire", "reload", "empty", "impact"]:
		var player := AudioStreamPlayer3D.new()
		player.name = "%sAudio" % sound_name.capitalize()
		add_child(player)
		_audio_players[sound_name] = player

func _play_sound(sound_name: String) -> void:
	if data == null or not _audio_players.has(sound_name):
		return
	var stream: AudioStream
	match sound_name:
		"fire": stream = data.fire_sound
		"reload": stream = data.reload_sound
		"empty": stream = data.empty_sound
		"impact": stream = data.impact_sound
		_: return
	# Phase 6: downloaded recordings wired in WeaponData come first;
	# synthesized audio is only the fallback for an empty slot.
	if stream == null:
		stream = _synth_stream(sound_name)
	if stream != null:
		var player: AudioStreamPlayer3D = _audio_players[sound_name]
		player.stream = stream
		player.play()

func _emit_state() -> void:
	if data != null:
		state_changed.emit(data.weapon_name, loaded_ammo(), loaded_capacity(), reserve_ammo, is_reloading)

func _synth_stream(sound_name: String) -> AudioStream:
	match sound_name:
		"empty":
			return SynthAudio.dry_click()
		"impact":
			return SynthAudio.impact_masonry()
	if data != null and data.is_flak:
		return SynthAudio.flak_fire() if sound_name == "fire" else SynthAudio.ppsh_reload()
	if data != null and data.weapon_name.begins_with("PPSH"):
		return SynthAudio.ppsh_fire() if sound_name == "fire" else SynthAudio.ppsh_reload()
	return SynthAudio.mosin_fire() if sound_name == "fire" else SynthAudio.mosin_reload()
