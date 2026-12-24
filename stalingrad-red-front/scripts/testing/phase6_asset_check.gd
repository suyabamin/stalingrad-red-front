extends Node
## Phase 6 checks: downloaded models/audio actually wired in production.
## Run: godot --headless --path . res://scenes/testing/phase6_asset_check.tscn
const GLTFAssetLoader = preload("res://scripts/core/gltf_asset_loader.gd")

var _passed: int = 0
var _failed: int = 0

func _ready() -> void:
	await _run()
	print("PHASE6 ASSET CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _has_mesh(node: Node) -> bool:
	return node != null and not node.find_children("*", "MeshInstance3D", true, false).is_empty()

func _run() -> void:
	# --- Downloaded models load with real meshes ---
	var mosin := GLTFAssetLoader.instantiate_mosin_viewmodel()
	_check("mosin viewmodel model loads", _has_mesh(mosin))
	if mosin != null: mosin.free()
	for part in ["PPSH 41_23", "PPSH 41 Magazine_27", "STG 44_28", "STG 44 Maganize_32"]:
		var node := GLTFAssetLoader.instantiate_weapons_pack_part(part)
		_check("weapons pack part " + part, _has_mesh(node))
		if node != null: node.free()
	var arms := GLTFAssetLoader.instantiate_fps_arms()
	_check("fps arms load", _has_mesh(arms))
	_check("fps arms skeleton 62 bones", arms != null and arms.find_child("Skeleton3D", true, false) != null and (arms.find_child("Skeleton3D", true, false) as Skeleton3D).get_bone_count() == 62)
	if arms != null: arms.free()
	for label in ["german_soldier", "panzer_i", "crashed_hs129", "city_ruins", "stick_grenades"]:
		var node: Node3D = Callable(GLTFAssetLoader, "instantiate_" + label).call()
		_check(label + " model loads", _has_mesh(node))
		if node != null: node.free()
	# --- Recorded audio wired in weapon data ---
	for weapon_path in ["res://resources/weapons/mosin_nagant.tres", "res://resources/weapons/ppsh_41.tres"]:
		var data: WeaponData = load(weapon_path)
		_check(weapon_path.get_file() + " fire recording", data != null and data.fire_sound != null and data.fire_sound.get_length() > 0.3)
		_check(weapon_path.get_file() + " reload recording", data != null and data.reload_sound != null and data.reload_sound.get_length() > 1.0)
		_check(weapon_path.get_file() + " empty+impact recordings", data != null and data.empty_sound != null and data.impact_sound != null)
	for path in ["res://assets/library/audio/weapons/german/german_rifle_fire.wav",
			"res://assets/library/audio/ambience/environment_war_artillery.wav",
			"res://assets/library/audio/weapons/soviet/mosin_battle_shots.wav",
			"res://assets/audio/environment/wind_ambient.wav"]:
		var stream := load(path) as AudioStream
		_check("recorded stream " + path.get_file(), stream != null and stream.get_length() > 0.5)
	# --- Weapon scenes build downloaded viewmodel + arms ---
	for scene_path in ["res://scenes/weapons/mosin_nagant.tscn", "res://scenes/weapons/ppsh_41.tscn"]:
		var weapon: Node = load(scene_path).instantiate()
		add_child(weapon)
		await get_tree().process_frame
		_check(scene_path.get_file() + " downloaded viewmodel", weapon.find_child("DownloadedMosin", true, false) != null or weapon.find_child("DownloadedPPSH", true, false) != null)
		_check(scene_path.get_file() + " grip hands attached", weapon.find_child("GripHands", true, false) != null)
		weapon.queue_free()
		await get_tree().process_frame
	# --- Enemy uses downloaded soldier + STG 44 ---
	var enemy: Node = load("res://scenes/enemies/infantry_enemy.tscn").instantiate()
	add_child(enemy)
	await get_tree().process_frame
	_check("enemy downloaded soldier", enemy.find_child("GermanSoldierVisual", true, false) != null)
	_check("enemy downloaded STG44", enemy.find_child("DownloadedSTG44", true, false) != null)
	enemy.queue_free()
	await get_tree().process_frame
	# --- Soundscape uses recordings ---
	var soundscape: Node = load("res://scenes/environment/phase_5c_soundscape.tscn").instantiate()
	add_child(soundscape)
	await get_tree().process_frame
	var wind := soundscape.get_node("WindBed") as AudioStreamPlayer
	_check("soundscape wind recording", wind.stream != null and wind.stream.resource_path.ends_with("wind_ambient.wav"))
	var artillery := soundscape.get_node("DistantArtillery") as AudioStreamPlayer3D
	_check("soundscape artillery recording", artillery.stream != null and artillery.stream.resource_path.ends_with("environment_war_artillery.wav"))
	soundscape.queue_free()
	await get_tree().process_frame
	# --- Credits carry CC-BY attribution ---
	var menu: Node = load("res://scenes/ui/main_menu.tscn").instantiate()
	add_child(menu)
	await get_tree().process_frame
	var credits_text := ""
	for node in menu.find_children("*", "Label", true, false):
		credits_text += (node as Label).text + "\n"
	_check("credits CC-BY weapons pack", "J.AkioHonda" in credits_text)
	_check("credits CC-BY soldier", "Tactical_Gamer" in credits_text)
	menu.queue_free()
	await get_tree().process_frame
