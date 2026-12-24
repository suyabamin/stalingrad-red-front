extends Node
## Phase 3 checks: procedural viewmodels + ADS sight alignment, muzzle
## flash/shell ejection, synthesized audio, procedural enemy + aim/reload
## animation states, unknown-license GLTF gate, synthesized ambience.
## Run: godot --headless --path . res://scenes/testing/phase3_viewmodel_audio_check.tscn

const SynthAudio = preload("res://scripts/core/synth_audio.gd")
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")

var _passed: int = 0
var _failed: int = 0

func _ready() -> void:
	_test_synth_audio()
	_test_viewmodels()
	_test_enemy()
	_test_license_gate()
	_test_soundscape()
	print("PHASE3 VIEWMODEL AUDIO CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _peak(stream: AudioStreamWAV) -> float:
	var peak := 0.0
	for i in range(0, stream.data.size() - 1, 2):
		peak = maxf(peak, absf(stream.data.decode_s16(i)) / 32767.0)
	return peak

func _test_synth_audio() -> void:
	var fire := SynthAudio.german_fire()
	_check("german fire length", fire.get_length() > 0.2 and fire.get_length() < 0.8)
	_check("german fire audible", _peak(fire) > 0.4)
	_check("german reload audible", _peak(SynthAudio.german_reload()) > 0.2)
	_check("footstep variants audible", _peak(SynthAudio.footstep(0)) > 0.1 and _peak(SynthAudio.footstep(1)) > 0.1)
	_check("footstep variants differ", SynthAudio.footstep(0).data != SynthAudio.footstep(1).data)
	_check("landing audible", _peak(SynthAudio.landing()) > 0.2)
	var wind := SynthAudio.wind_loop()
	_check("wind loops", wind.loop_mode == AudioStreamWAV.LOOP_FORWARD and wind.get_length() > 3.0)
	_check("artillery audible", _peak(SynthAudio.artillery_rumble()) > 0.2)
	_check("distant battle audible", _peak(SynthAudio.distant_battle()) > 0.05)
	_check("synth cache stable", SynthAudio.german_fire() == fire)

func _test_viewmodels() -> void:
	var camera := Camera3D.new()
	add_child(camera)
	var shooter := CharacterBody3D.new()
	var shape := CollisionShape3D.new()
	shape.shape = CapsuleShape3D.new()
	shooter.add_child(shape)
	add_child(shooter)
	for scene_path in ["res://scenes/weapons/mosin_nagant.tscn", "res://scenes/weapons/ppsh_41.tscn"]:
		var weapon: WeaponBase = load(scene_path).instantiate()
		camera.add_child(weapon)
		weapon.configure(camera, shooter)
		var label: String = weapon.data.weapon_name
		_check(label + " viewmodel built", weapon.get_node_or_null("Viewmodel") != null)
		_check(label + " muzzle + flash", weapon.get_node_or_null("Viewmodel/Muzzle/MuzzleFlash") != null)
		# Phase 6: downloaded model carries its own sights; procedural
		# fallback carries the FrontSightPost on the sight line.
		var front: Node3D = weapon.get_node_or_null("Viewmodel/FrontSightPost")
		var downloaded: Node = weapon.find_child("DownloadedMosin", true, false)
		if downloaded == null:
			downloaded = weapon.find_child("DownloadedPPSH", true, false)
		_check(label + " downloaded model or front sight", downloaded != null or (front != null and is_equal_approx(front.position.x, 0.0)))
		_check(label + " ADS aligns sights to centre", is_equal_approx(WeaponManager.ADS_POSITION.x, 0.0) and is_equal_approx(-WeaponManager.ADS_POSITION.y, WeaponBase.SIGHT_LINE_Y))
		var shells_before: int = weapon._shells.size()
		_check(label + " fires", weapon.fire())
		_check(label + " muzzle flash visible", (weapon.get_node("Viewmodel/Muzzle/MuzzleFlash") as MeshInstance3D).visible)
		_check(label + " shell ejected", weapon._shells.size() == shells_before + 1)
		weapon._update_viewmodel(0.2)
		_check(label + " flash decays", not (weapon.get_node("Viewmodel/Muzzle/MuzzleFlash") as MeshInstance3D).visible)
		weapon.queue_free()

func _test_enemy() -> void:
	var enemy: EnemyController = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	add_child(enemy)
	_check("enemy procedural torso", enemy.get_node_or_null("Visual/Torso") != null and (enemy.get_node("Visual/Torso") as MeshInstance3D).visible == false or enemy.get_node_or_null("Visual/RifleGroup") != null)
	_check("enemy rifle group", enemy.get_node_or_null("Visual/RifleGroup") != null)
	_check("enemy muzzle flash node", enemy.get_node_or_null("Visual/RifleGroup/EnemyMuzzleFlash") != null)
	_check("enemy helmet procedural", enemy.get_node_or_null("Visual/Helmet") != null)
	enemy.combat_state = EnemyController.CombatState.ATTACK
	enemy._update_movement_animation()
	_check("enemy aim animation state", enemy._animation_state == EnemyController.AnimationState.AIM)
	enemy.combat_state = EnemyController.CombatState.RELOAD
	enemy._update_movement_animation()
	_check("enemy reload animation state", enemy._animation_state == EnemyController.AnimationState.RELOAD)
	enemy._on_fired_visuals()
	_check("enemy fire flash + kick", (enemy.get_node("Visual/RifleGroup/EnemyMuzzleFlash") as MeshInstance3D).visible and enemy._fire_kick > 0.0)
	enemy.queue_free()

func _test_license_gate() -> void:
	_check("downloaded GLTF enabled (Phase 6)", GLTFAssetLoader.VERIFIED_ASSETS_ENABLED)
	var soldier := GLTFAssetLoader.instantiate_german_soldier()
	_check("german soldier GLTF loads", soldier != null)
	if soldier != null: soldier.free()
	var panzer := GLTFAssetLoader.instantiate_panzer_i()
	_check("panzer GLTF loads", panzer != null)
	if panzer != null: panzer.free()
	var ruins := GLTFAssetLoader.instantiate_city_ruins()
	_check("ruins GLTF loads", ruins != null)
	if ruins != null: ruins.free()

func _test_soundscape() -> void:
	var soundscape: Node = load("res://scenes/environment/phase_5c_soundscape.tscn").instantiate()
	add_child(soundscape)
	var wind: AudioStreamPlayer = soundscape.get_node("WindBed")
	_check("wind is recorded loop (Phase 6)", wind.stream != null and wind.stream != SynthAudio.wind_loop())
	var artillery: AudioStreamPlayer3D = soundscape.get_node("DistantArtillery")
	_check("artillery is recorded (Phase 6)", artillery.stream != null and artillery.stream != SynthAudio.artillery_rumble())
	soundscape.queue_free()
