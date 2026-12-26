extends CanvasLayer
## Toggleable FPS counter so the player can verify real frame rate on
## their own hardware (e.g. Intel UHD 620) instead of guessing.
## Visible by default; press F3 to hide/show. Shows smoothed FPS and
## frame time, colour coded: green >= 55, yellow >= 30, red below.

var fps_label: Label
var _frames: int = 0
var _elapsed: float = 0.0
var _shown_fps: float = 0.0

func _ready() -> void:
	name = "FpsCounter"
	process_mode = Node.PROCESS_MODE_ALWAYS
	layer = 90
	fps_label = Label.new()
	fps_label.name = "FpsLabel"
	fps_label.text = "FPS --"
	fps_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	fps_label.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	fps_label.position = Vector2(-270, 150)
	fps_label.custom_minimum_size = Vector2(250, 30)
	fps_label.add_theme_font_size_override("font_size", 24)
	fps_label.add_theme_color_override("font_color", Color(0.45, 1.0, 0.45))
	fps_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	fps_label.add_theme_constant_override("shadow_offset_x", 2)
	fps_label.add_theme_constant_override("shadow_offset_y", 2)
	fps_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(fps_label)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if (event as InputEventKey).keycode == KEY_F3:
			fps_label.visible = not fps_label.visible
			get_viewport().set_input_as_handled()

func _process(delta: float) -> void:
	if fps_label == null or not fps_label.visible:
		return
	_frames += 1
	_elapsed += delta
	if _elapsed >= 0.25:
		_shown_fps = float(_frames) / _elapsed
		_frames = 0
		_elapsed = 0.0
		var frame_ms: float = 1000.0 / maxf(_shown_fps, 1.0)
		fps_label.text = "FPS %d  (%.1f ms)  [F3]" % [int(round(_shown_fps)), frame_ms]
		if _shown_fps >= 55.0:
			fps_label.add_theme_color_override("font_color", Color(0.45, 1.0, 0.45))
		elif _shown_fps >= 30.0:
			fps_label.add_theme_color_override("font_color", Color(1.0, 0.85, 0.25))
		else:
			fps_label.add_theme_color_override("font_color", Color(1.0, 0.35, 0.25))
