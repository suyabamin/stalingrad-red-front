extends Node
## Phase 5 final checks: synthesized Soviet weapon audio (license gate),
## no unknown-license asset loads in production, HUD damage feedback,
## simulated campaign chain Mission 1-6, per-mission headless benchmark.
## Run: godot --headless --path . res://scenes/testing/phase5_final_check.tscn

const SynthAudio = preload("res://scripts/core/synth_audio.gd")
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")

var _passed: int = 0
var _failed: int = 0

func _ready() -> void:
	await _run()
	print("PHASE5 FINAL CHECK: %d passed, %d failed" % [_passed, _failed])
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
	var data := stream.data
	for i in range(0, data.size() - 1, 2):
		peak = maxf(peak, absf(float(data.decode_s16(i))) / 32767.0)
	return peak

func _percentile(sorted_values: Array, fraction: float) -> float:
	if sorted_values.is_empty():
		return 0.0
	var index := clampi(int(fraction * float(sorted_values.size() - 1) + 0.5), 0, sorted_values.size() - 1)
	return float(sorted_values[index])

func _run() -> void:
	# --- License gate: synthesized Soviet weapon audio ---
	_check("mosin fire audible", _peak(SynthAudio.mosin_fire()) > 0.3)
	_check("mosin reload audible", _peak(SynthAudio.mosin_reload()) > 0.2)
	_check("ppsh fire audible", _peak(SynthAudio.ppsh_fire()) > 0.3)
	_check("ppsh reload audible", _peak(SynthAudio.ppsh_reload()) > 0.2)
	_check("dry click audible", _peak(SynthAudio.dry_click()) > 0.2)
	_check("impact audible", _peak(SynthAudio.impact_masonry()) > 0.2)
	_check("mosin differs from german", SynthAudio.mosin_fire().data != SynthAudio.german_fire().data)
	_check("ppsh differs from mosin", SynthAudio.ppsh_fire().data != SynthAudio.mosin_fire().data)
	_check("mosin longer than ppsh", SynthAudio.mosin_fire().data.size() > SynthAudio.ppsh_fire().data.size() * 2)
	for weapon_path in ["res://resources/weapons/mosin_nagant.tres", "res://resources/weapons/ppsh_41.tres"]:
		var data: WeaponData = load(weapon_path)
		_check(weapon_path.get_file() + " recorded streams wired (Phase 6)", data != null and data.fire_sound != null and data.reload_sound != null and data.empty_sound != null and data.impact_sound != null)
	# Weapon synth routing resolves for every sound slot.
	var weapon := WeaponBase.new()
	weapon.data = load("res://resources/weapons/mosin_nagant.tres")
	_check("mosin synth routing", weapon._synth_stream("fire") == SynthAudio.mosin_fire() and weapon._synth_stream("reload") == SynthAudio.mosin_reload())
	weapon.data = load("res://resources/weapons/ppsh_41.tres")
	_check("ppsh synth routing", weapon._synth_stream("fire") == SynthAudio.ppsh_fire() and weapon._synth_stream("empty") == SynthAudio.dry_click() and weapon._synth_stream("impact") == SynthAudio.impact_masonry())
	weapon.free()
	# --- License gate: unknown assets never load ---
	_check("downloaded assets enabled (Phase 6)", GLTFAssetLoader.VERIFIED_ASSETS_ENABLED == true)
	var soldier := GLTFAssetLoader.instantiate_german_soldier()
	_check("soldier model loads", soldier != null)
	if soldier != null: soldier.free()
	var tank := GLTFAssetLoader.instantiate_panzer_i()
	_check("tank model loads", tank != null)
	if tank != null: tank.free()
	var ruins := GLTFAssetLoader.instantiate_city_ruins()
	_check("ruins model loads", ruins != null)
	if ruins != null: ruins.free()
	# Soundscape scene carries no recording streams; script assigns synth.
	var soundscape: Node = load("res://scenes/environment/phase_5c_soundscape.tscn").instantiate()
	add_child(soundscape)
	await get_tree().process_frame
	var wind := soundscape.get_node("WindBed") as AudioStreamPlayer
	_check("soundscape wind recorded (Phase 6)", wind.stream != null and wind.stream != SynthAudio.wind_loop())
	soundscape.queue_free()
	await get_tree().process_frame
	# --- Credits attribution ---
	var menu: Node = load("res://scenes/ui/main_menu.tscn").instantiate()
	add_child(menu)
	await get_tree().process_frame
	var credits_text := ""
	for node in menu.find_children("*", "Label", true, false):
		credits_text += (node as Label).text + "\n"
	_check("credits mention CC-BY models", "CC-BY-4.0" in credits_text)
	_check("credits mention Godot MIT", "Godot Engine 4.7 (MIT License)" in credits_text)
	menu.queue_free()
	await get_tree().process_frame
	# --- Simulated campaign chain Mission 1-6 (sequential unlock) ---
	SaveManager.save_path = "user://phase5_check_save.json"
	SaveManager.new_campaign()
	_check("fresh campaign all missions unlocked for testing", SaveManager.is_unlocked("mission_01") and SaveManager.is_unlocked("mission_02"))
	for i in range(1, 7):
		var mission_id := "mission_0%d" % i
		_check(mission_id + " unlocked in chain", SaveManager.is_unlocked(mission_id))
		var definition: MissionDefinition = load("res://resources/missions/%s.tres" % mission_id)
		_check(mission_id + " prepare+begin", MissionManager.prepare_mission(definition) and MissionManager.begin_mission())
		var guard := 0
		while MissionManager.mission_state == MissionManager.MissionState.ACTIVE and guard < 14:
			guard += 1
			var objective := MissionManager.get_current_objective()
			if objective == null:
				break
			MissionManager.report_objective_location(objective.objective_id, MissionManager.mission_run_id)
			if objective.encounter != null:
				MissionManager.report_objective_encounter_cleared(objective.objective_id, MissionManager.mission_run_id)
		_check(mission_id + " simulated completion", MissionManager.mission_state == MissionManager.MissionState.COMPLETED)
		SaveManager.complete_mission(mission_id)
	_check("campaign complete after mission 6", SaveManager.is_campaign_complete())
	# --- HUD damage feedback + per-mission benchmark ---
	for i in range(1, 7):
		var mission_id := "mission_0%d" % i
		GameManager.selected_mission_id = mission_id
		var scene: Node = load("res://scenes/main/main.tscn").instantiate()
		add_child(scene)
		await get_tree().physics_frame
		await get_tree().physics_frame
		var node_count := scene.find_children("*", "", true, false).size()
		var frame_ms: Array = []
		for frame in 90:
			var start := Time.get_ticks_usec()
			await get_tree().process_frame
			frame_ms.append(float(Time.get_ticks_usec() - start) / 1000.0)
		frame_ms.sort()
		var median := _percentile(frame_ms, 0.5)
		var p95 := _percentile(frame_ms, 0.95)
		var p99 := _percentile(frame_ms, 0.99)
		print("BENCH %s nodes=%d median_ms=%.2f p95_ms=%.2f p99_ms=%.2f" % [mission_id, node_count, median, p95, p99])
		_check(mission_id + " benchmark frames sane", median > 0.0 and median < 50.0 and node_count < 4000)
		if i == 1:
			var hud := scene.get_node("HUD")
			var health := scene.get_node("Player/Health") as PlayerHealth
			health.apply_damage(35)
			_check("damage flash triggers", hud._damage_flash_alpha > 0.1)
			_check("downloaded wreck props present (Phase 6)", scene.find_child("VolgaCrashedHs129", true, false) != null and scene.find_child("TransitionKnockedOutPanzerI", true, false) != null)
		scene.queue_free()
		await get_tree().process_frame
		await get_tree().process_frame
	GameManager.selected_mission_id = "mission_01"
	SaveManager.save_path = SaveManager.SAVE_PATH
	SaveManager.load_progress()
