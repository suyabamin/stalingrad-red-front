extends PanelContainer
class_name SettingsPanel
## Shared settings UI for the main menu and pause menu. Edits apply live
## and persist through SettingsManager when the panel closes or on change.

signal closed

var _sensitivity: HSlider
var _master: HSlider
var _music: HSlider
var _sfx: HSlider
var _resolution: OptionButton
var _fullscreen: CheckBox
var _vsync: CheckBox
var _quality: OptionButton

func _ready() -> void:
	custom_minimum_size = Vector2(560, 0)
	var margin := MarginContainer.new()
	for side in ["left", "right", "top", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 24)
	add_child(margin)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	margin.add_child(box)
	var title := Label.new()
	title.text = "SETTINGS"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 26)
	box.add_child(title)
	_sensitivity = _add_slider(box, "Mouse sensitivity", 0.0005, 0.01, 0.0001, SettingsManager.mouse_sensitivity)
	_sensitivity.value_changed.connect(func(v: float) -> void: SettingsManager.set_mouse_sensitivity(v))
	_master = _add_slider(box, "Master volume", 0.0, 1.0, 0.01, SettingsManager.master_volume)
	_master.value_changed.connect(func(v: float) -> void: SettingsManager.master_volume = v; SettingsManager.apply_all())
	_music = _add_slider(box, "Music volume", 0.0, 1.0, 0.01, SettingsManager.music_volume)
	_music.value_changed.connect(func(v: float) -> void: SettingsManager.music_volume = v; SettingsManager.apply_all())
	_sfx = _add_slider(box, "SFX volume", 0.0, 1.0, 0.01, SettingsManager.sfx_volume)
	_sfx.value_changed.connect(func(v: float) -> void: SettingsManager.sfx_volume = v; SettingsManager.apply_all())
	_resolution = _add_option(box, "Resolution", ["1280 x 720", "1600 x 900", "1920 x 1080"], SettingsManager.resolution_index)
	_resolution.item_selected.connect(func(i: int) -> void: SettingsManager.resolution_index = i; SettingsManager.apply_all())
	_quality = _add_option(box, "Quality", SettingsManager.QUALITIES, SettingsManager.quality_index)
	_quality.item_selected.connect(func(i: int) -> void: SettingsManager.quality_index = i; SettingsManager.apply_all())
	_add_option(box, "Difficulty", SettingsManager.DIFFICULTIES, SettingsManager.difficulty_index).item_selected.connect(func(i: int) -> void: SettingsManager.difficulty_index = i; SettingsManager.apply_all())
	_fullscreen = _add_check(box, "Fullscreen", SettingsManager.fullscreen)
	_fullscreen.toggled.connect(func(on: bool) -> void: SettingsManager.fullscreen = on; SettingsManager.apply_all())
	_vsync = _add_check(box, "VSync", SettingsManager.vsync)
	_vsync.toggled.connect(func(on: bool) -> void: SettingsManager.vsync = on; SettingsManager.apply_all())
	var back := Button.new()
	back.text = "SAVE AND BACK"
	back.custom_minimum_size = Vector2(220, 44)
	back.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	back.pressed.connect(func() -> void: SettingsManager.save_settings(); closed.emit())
	box.add_child(back)

func _add_slider(parent: VBoxContainer, label_text: String, min_v: float, max_v: float, step: float, value: float) -> HSlider:
	var label := Label.new()
	label.text = label_text
	parent.add_child(label)
	var slider := HSlider.new()
	slider.min_value = min_v
	slider.max_value = max_v
	slider.step = step
	slider.value = value
	parent.add_child(slider)
	return slider

func _add_option(parent: VBoxContainer, label_text: String, items: Array, selected: int) -> OptionButton:
	var label := Label.new()
	label.text = label_text
	parent.add_child(label)
	var option := OptionButton.new()
	for item in items:
		option.add_item(String(item))
	option.selected = selected
	parent.add_child(option)
	return option

func _add_check(parent: VBoxContainer, label_text: String, value: bool) -> CheckBox:
	var check := CheckBox.new()
	check.text = label_text
	check.button_pressed = value
	parent.add_child(check)
	return check
