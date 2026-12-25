extends Node
## Persistent player settings: sensitivity, audio volumes, display, quality.
## Saved as JSON in user://settings.json. Corrupt or out-of-range values
## fall back to defaults instead of breaking startup.

signal sensitivity_changed(value: float)
signal settings_changed

const SAVE_PATH := "user://settings.json"
const DEFAULT_SENSITIVITY := 0.0025
const RESOLUTIONS: Array[Vector2i] = [Vector2i(1280, 720), Vector2i(1600, 900), Vector2i(1920, 1080)]
const QUALITIES: Array[String] = ["Low", "Medium", "High"]

var save_path: String = SAVE_PATH
var mouse_sensitivity: float = DEFAULT_SENSITIVITY
var master_volume: float = 0.8
var music_volume: float = 0.7
var sfx_volume: float = 0.9
var resolution_index: int = 0
var fullscreen: bool = false
var vsync: bool = true
var quality_index: int = 1
var difficulty_index: int = 1
const DIFFICULTIES: Array[String] = ["Recruit", "Soldier", "Veteran"]

func _ready() -> void:
	preload("res://scripts/core/input_setup.gd").configure()
	load_settings()
	apply_all()

func load_settings() -> bool:
	if not FileAccess.file_exists(save_path):
		return false
	var file := FileAccess.open(save_path, FileAccess.READ)
	if file == null:
		return false
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if typeof(parsed) != TYPE_DICTIONARY:
		push_warning("Settings file corrupt; using defaults.")
		return false
	var data: Dictionary = parsed
	mouse_sensitivity = clampf(float(data.get("mouse_sensitivity", DEFAULT_SENSITIVITY)), 0.0002, 0.02)
	master_volume = clampf(float(data.get("master_volume", 0.8)), 0.0, 1.0)
	music_volume = clampf(float(data.get("music_volume", 0.7)), 0.0, 1.0)
	sfx_volume = clampf(float(data.get("sfx_volume", 0.9)), 0.0, 1.0)
	resolution_index = clampi(int(data.get("resolution_index", 0)), 0, RESOLUTIONS.size() - 1)
	fullscreen = bool(data.get("fullscreen", false))
	vsync = bool(data.get("vsync", true))
	quality_index = clampi(int(data.get("quality_index", 1)), 0, QUALITIES.size() - 1)
	difficulty_index = clampi(int(data.get("difficulty_index", 1)), 0, DIFFICULTIES.size() - 1)
	return true

func save_settings() -> bool:
	var data := {
		"mouse_sensitivity": mouse_sensitivity, "master_volume": master_volume,
		"music_volume": music_volume, "sfx_volume": sfx_volume,
		"resolution_index": resolution_index, "fullscreen": fullscreen,
		"vsync": vsync, "quality_index": quality_index, "difficulty_index": difficulty_index,
	}
	var file := FileAccess.open(save_path, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify(data, "\t"))
	return true

func set_mouse_sensitivity(value: float) -> void:
	mouse_sensitivity = clampf(value, 0.0002, 0.02)
	sensitivity_changed.emit(mouse_sensitivity)

func apply_all() -> void:
	_ensure_audio_buses()
	_set_bus_volume("Master", master_volume)
	_set_bus_volume("Music", music_volume)
	_set_bus_volume("SFX", sfx_volume)
	if DisplayServer.get_name() != "headless":
		DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED if vsync else DisplayServer.VSYNC_DISABLED)
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if fullscreen else DisplayServer.WINDOW_MODE_WINDOWED)
		if not fullscreen:
			DisplayServer.window_set_size(RESOLUTIONS[resolution_index])
	# Phase 13 UHD 620 defaults: Medium (default) renders at 0.75
	# scale (960x540 internal at 720p, upscaled) and Low at 0.55 —
	# Phase 9's 0.85 still stuttered on the owner's PC with planes,
	# teammate and denser encounters added since. High is native.
	var scale: float = [0.55, 0.75, 1.0][quality_index]
	Engine.max_fps = 60
	get_viewport().scaling_3d_scale = scale
	settings_changed.emit()

func apply_and_save() -> void:
	apply_all()
	save_settings()

func _ensure_audio_buses() -> void:
	for bus_name in ["Music", "SFX", "PlayerWeapons", "EnemyWeapons", "Explosions", "Environment", "Aircraft", "Vehicles", "Squad", "UI"]:
		if AudioServer.get_bus_index(bus_name) == -1:
			AudioServer.add_bus()
			var idx := AudioServer.bus_count - 1
			AudioServer.set_bus_name(idx, bus_name)
			AudioServer.set_bus_send(idx, "Master")

func _set_bus_volume(bus_name: String, linear: float) -> void:
	var idx := AudioServer.get_bus_index(bus_name)
	if idx >= 0:
		AudioServer.set_bus_volume_db(idx, linear_to_db(maxf(linear, 0.0001)))
		AudioServer.set_bus_mute(idx, linear <= 0.001)

func difficulty_tuning() -> Dictionary:
	match difficulty_index:
		0: return {"enemy_damage": 0.55, "enemy_spread": 1.7, "detection": 0.8, "name": "Recruit"}
		2: return {"enemy_damage": 1.35, "enemy_spread": 0.75, "detection": 1.15, "name": "Veteran"}
		_: return {"enemy_damage": 1.0, "enemy_spread": 1.0, "detection": 1.0, "name": "Soldier"}
