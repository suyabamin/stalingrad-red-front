extends Node3D
class_name Phase5CSoundscape
## Phase 5C environmental soundscape controller.
## Manages wind ambience bed and sparse distant combat rumblings on the Environment bus.
## Presentation-only, clean lifecycle, no impact on weapon SFX.

const SynthAudio = preload("res://scripts/core/synth_audio.gd")
const CombatEffects = preload("res://scripts/effects/combat_effects.gd")

@onready var wind_player: AudioStreamPlayer = $WindBed
@onready var artillery_player: AudioStreamPlayer3D = $DistantArtillery
@onready var battlefield_player: AudioStreamPlayer3D = $DistantBattlefield

var _artillery_timer: float = 0.0
var _battlefield_timer: float = 0.0
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.randomize()
	# Phase 6: downloaded environment recordings first, synthesized
	# ambience (Phase 3) only as fallback.
	if is_instance_valid(wind_player):
		wind_player.stream = _recorded("res://assets/audio/environment/wind_ambient.wav", SynthAudio.wind_loop())
		wind_player.volume_db = -6.0
	if is_instance_valid(artillery_player):
		artillery_player.stream = _recorded("res://assets/library/audio/ambience/environment_war_artillery.wav", SynthAudio.artillery_rumble())
	if is_instance_valid(battlefield_player):
		battlefield_player.stream = _recorded("res://assets/library/audio/weapons/soviet/mosin_battle_shots.wav", SynthAudio.distant_battle())
	if not GameManager.pause_changed.is_connected(_on_pause_changed):
		GameManager.pause_changed.connect(_on_pause_changed)
	_artillery_timer = _rng.randf_range(2.0, 5.0)
	_battlefield_timer = _rng.randf_range(7.0, 14.0)
	
	if is_instance_valid(wind_player):
		if wind_player.stream is AudioStreamWAV:
			var wind_stream := wind_player.stream as AudioStreamWAV
			var bytes_per_sample := 2 if wind_stream.format == AudioStreamWAV.FORMAT_16_BITS else 1
			var channels := 2 if wind_stream.stereo else 1
			wind_stream.loop_begin = 0
			wind_stream.loop_end = wind_stream.data.size() / (bytes_per_sample * channels)
			wind_stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		if not wind_player.playing:
			wind_player.play()

func _recorded(path: String, fallback: AudioStream) -> AudioStream:
	if ResourceLoader.exists(path):
		var stream := load(path) as AudioStream
		if stream != null:
			return stream
	return fallback

func _on_pause_changed(is_paused: bool) -> void:
	if not is_paused and is_instance_valid(wind_player) and wind_player.stream != null and not wind_player.playing:
		wind_player.play()

func _process(delta: float) -> void:
	_artillery_timer -= delta
	if _artillery_timer <= 0.0:
		_artillery_timer = _rng.randf_range(16.0, 28.0)
		if is_instance_valid(artillery_player) and not artillery_player.playing:
			artillery_player.play()
			# Distant artillery strike visual at the sound's position.
			var strike := artillery_player.global_position
			strike.x += _rng.randf_range(-14.0, 14.0)
			strike.z += _rng.randf_range(-18.0, 18.0)
			strike.y = 0.0
			CombatEffects.spawn_explosion(get_tree().current_scene, strike, 0.0, &"artillery")
			
	_battlefield_timer -= delta
	if _battlefield_timer <= 0.0:
		_battlefield_timer = _rng.randf_range(20.0, 36.0)
		if is_instance_valid(battlefield_player) and not battlefield_player.playing:
			battlefield_player.play()

func stop_all() -> void:
	if is_instance_valid(wind_player): wind_player.stop()
	if is_instance_valid(artillery_player): artillery_player.stop()
	if is_instance_valid(battlefield_player): battlefield_player.stop()

func _exit_tree() -> void:
	stop_all()
