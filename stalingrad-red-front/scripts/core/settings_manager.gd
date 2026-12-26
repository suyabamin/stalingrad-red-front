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
## Overnight polish: adaptive render-scale governor. The quality tier
## sets the target scale; if the frame rate sags below ~50 fps in a
## mission the internal resolution steps down (floor 0.45) and climbs
## back when headroom returns, so a UHD 620 holds a smooth 60 fps
## instead of stuttering at a fixed scale. Owner play-test
## (2026-12-26) found a faster/lower variant too blurry, so the
## original scale, MSAA, shadow sizes and governor pacing are kept;
## only the cached scene-node lookup from that pass remains.
var _base_scale: float = 0.75
var _current_scale: float = 0.75
var _gov_time: float = 0.0
var _gov_frames: int = 0
var _degrade_level: int = 0 # 0 full, 1 no MSAA/glow, 2 no shadows
var _cached_scene_id: int = 0
var _cached_sun: DirectionalLight3D
var _cached_env: WorldEnvironment
var _cached_atmosphere: Node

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
	return true

func save_settings() -> bool:
	var data := {
		"mouse_sensitivity": mouse_sensitivity, "master_volume": master_volume,
		"music_volume": music_volume, "sfx_volume": sfx_volume,
		"resolution_index": resolution_index, "fullscreen": fullscreen,
		"vsync": vsync, "quality_index": quality_index,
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
	_base_scale = [0.55, 0.75, 1.0][quality_index]
	_current_scale = _base_scale
	_degrade_level = 0
	Engine.max_fps = 60
	get_viewport().scaling_3d_scale = _current_scale
	# MSAA (FXAA is unavailable in Compatibility): Low off for speed,
	# Medium 2x, High 4x. At 0.75 render scale 2x MSAA is cheap and
	# removes most of the edge shimmer.
	get_viewport().msaa_3d = [Viewport.MSAA_DISABLED, Viewport.MSAA_2X, Viewport.MSAA_4X][quality_index]
	_apply_scene_quality()
	settings_changed.emit()

## Quality tier drives more than resolution: Low turns off sun shadows,
## glow and half the atmosphere particles; Medium/High keep them.
func _refresh_scene_cache(scene: Node) -> void:
	if scene == null:
		_cached_scene_id = 0
		_cached_sun = null
		_cached_env = null
		_cached_atmosphere = null
		return
	if scene.get_instance_id() == _cached_scene_id and is_instance_valid(_cached_sun):
		return
	_cached_scene_id = scene.get_instance_id()
	_cached_sun = scene.find_child("Sunlight", true, false) as DirectionalLight3D
	_cached_env = scene.find_child("WorldEnvironment", true, false) as WorldEnvironment
	_cached_atmosphere = scene.find_child("Atmosphere", true, false)

func _apply_scene_quality() -> void:
	_refresh_scene_cache(get_tree().current_scene)
	if is_instance_valid(_cached_sun):
		_cached_sun.shadow_enabled = quality_index > 0 and _degrade_level < 2
	if is_instance_valid(_cached_env) and _cached_env.environment != null:
		_cached_env.environment.glow_enabled = quality_index > 0 and _degrade_level < 1
	if is_instance_valid(_cached_atmosphere) and _cached_atmosphere.has_method("apply_low_quality"):
		_cached_atmosphere.call("apply_low_quality", quality_index == 0)

func _process(delta: float) -> void:
	if Engine.max_fps <= 0 or get_tree().paused:
		return
	_refresh_scene_cache(get_tree().current_scene)
	if not is_instance_valid(_cached_sun):
		return # menus stay at the tier scale
	_gov_time += delta
	_gov_frames += 1
	if _gov_time < 2.0:
		return
	var fps := float(_gov_frames) / _gov_time
	_gov_time = 0.0
	_gov_frames = 0
	_apply_scene_quality()
	if fps < 50.0:
		if _current_scale > 0.45:
			_current_scale = maxf(0.45, _current_scale - 0.07)
			get_viewport().scaling_3d_scale = _current_scale
		elif _degrade_level < 2:
			# Still slow at minimum scale: shed MSAA/glow, then shadows.
			_degrade_level += 1
			if _degrade_level >= 1:
				get_viewport().msaa_3d = Viewport.MSAA_DISABLED
			_apply_scene_quality()
	elif fps > 58.0:
		if _current_scale < _base_scale:
			_current_scale = minf(_base_scale, _current_scale + 0.05)
			get_viewport().scaling_3d_scale = _current_scale
		elif _degrade_level > 0:
			_degrade_level -= 1
			if _degrade_level < 1:
				get_viewport().msaa_3d = [Viewport.MSAA_DISABLED, Viewport.MSAA_2X, Viewport.MSAA_4X][quality_index]
			_apply_scene_quality()

func apply_and_save() -> void:
	apply_all()
	save_settings()

func _ensure_audio_buses() -> void:
	for bus_name in ["Music", "SFX"]:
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
