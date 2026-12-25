extends Control
## Main menu: continue / new campaign / mission select / briefing /
## settings / credits / campaign-complete. Original code-built UI.

var _screens: Dictionary = {}
var _mission_list: VBoxContainer
var _briefing_title: Label
var _briefing_body: Label
var _continue_button: Button
var _selected_mission_id: String = "mission_01"

func _ready() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().paused = false
	var bg := ColorRect.new()
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.color = Color(0.055, 0.06, 0.065)
	add_child(bg)
	var stripe := ColorRect.new()
	stripe.set_anchors_preset(Control.PRESET_TOP_WIDE)
	stripe.offset_bottom = 10
	stripe.color = Color(0.55, 0.08, 0.06)
	add_child(stripe)
	_build_main_screen()
	_build_mission_select_screen()
	_build_briefing_screen()
	_build_settings_screen()
	_build_credits_screen()
	_build_campaign_complete_screen()
	show_screen("main")

func show_screen(screen_name: String) -> void:
	for key in _screens:
		(_screens[key] as Control).visible = key == screen_name
	if screen_name == "main":
		_refresh_continue()
	if screen_name == "missions":
		_refresh_mission_list()

func _screen(screen_name: String) -> VBoxContainer:
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 12)
	box.custom_minimum_size = Vector2(560, 0)
	center.add_child(box)
	_screens[screen_name] = center
	return box

func _title(box: VBoxContainer, text: String, size: int = 44) -> Label:
	var label := Label.new()
	label.text = text
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size", size)
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(label)
	return label

func _button(box: VBoxContainer, text: String, callable: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(340, 46)
	button.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	button.pressed.connect(callable)
	box.add_child(button)
	return button

func _build_main_screen() -> void:
	var box := _screen("main")
	_title(box, "STALINGRAD")
	var subtitle := _title(box, "RED FRONT", 30)
	subtitle.add_theme_color_override("font_color", Color(0.78, 0.16, 0.12))
	_continue_button = _button(box, "CONTINUE", func() -> void: GameManager.continue_from_checkpoint())
	_button(box, "NEW CAMPAIGN", _on_new_campaign)
	_button(box, "MISSION SELECT", func() -> void: show_screen("missions"))
	_button(box, "SETTINGS", func() -> void: show_screen("settings"))
	_button(box, "CREDITS", func() -> void: show_screen("credits"))
	_button(box, "QUIT", func() -> void: GameManager.quit_game())
	var note := _title(box, "A fictional single-player campaign inspired by the Battle of Stalingrad, 1942.", 14)
	note.add_theme_color_override("font_color", Color(0.65, 0.65, 0.62))

func _refresh_continue() -> void:
	_continue_button.disabled = not SaveManager.has_checkpoint()
	_continue_button.text = "CONTINUE" if SaveManager.has_checkpoint() else "CONTINUE (NO CHECKPOINT)"

func _on_new_campaign() -> void:
	SaveManager.new_campaign()
	_selected_mission_id = "mission_01"
	_show_briefing()

func _build_mission_select_screen() -> void:
	var box := _screen("missions")
	_title(box, "MISSION SELECT", 32)
	_mission_list = VBoxContainer.new()
	_mission_list.add_theme_constant_override("separation", 8)
	box.add_child(_mission_list)
	_button(box, "BACK", func() -> void: show_screen("main"))

func _refresh_mission_list() -> void:
	for child in _mission_list.get_children():
		child.queue_free()
	for i in range(SaveManager.MISSIONS.size()):
		var mission: Dictionary = SaveManager.MISSIONS[i]
		var mission_id: String = mission["id"]
		var button := Button.new()
		button.custom_minimum_size = Vector2(460, 44)
		var suffix := ""
		if SaveManager.is_completed(mission_id):
			suffix = "  [COMPLETED]"
		elif not SaveManager.is_unlocked(mission_id):
			suffix = "  [LOCKED]"
		elif not bool(mission["playable"]):
			suffix = "  [NOT YET AVAILABLE]"
		button.text = "%d. %s%s" % [i + 1, mission["title"], suffix]
		button.disabled = not SaveManager.is_unlocked(mission_id) or not bool(mission["playable"])
		button.pressed.connect(func() -> void:
			_selected_mission_id = mission_id
			_show_briefing())
		_mission_list.add_child(button)

func _build_briefing_screen() -> void:
	var box := _screen("briefing")
	_briefing_title = _title(box, "", 32)
	_briefing_body = _title(box, "", 16)
	_button(box, "START MISSION", func() -> void: GameManager.start_mission_from_menu(_selected_mission_id))
	_button(box, "BACK", func() -> void: show_screen("missions"))

func _show_briefing() -> void:
	var definition: MissionDefinition = load("res://resources/missions/%s.tres" % _selected_mission_id)
	_briefing_title.text = definition.title.to_upper()
	var lines: Array[String] = [definition.historical_context, "", definition.briefing, "", "HOW TO COMPLETE: Follow the yellow arrow + distance at the top of the screen to the current objective. Reach the marked point and kill all enemies there; then the next objective starts. Finish all objectives to complete the mission.", "CONTROLS: WASD move | Mouse look | Left click fire | Right click aim | R reload | 1/2/3 weapons | Shift sprint | Ctrl crouch | E interact", "", "OBJECTIVES"]
	for i in range(definition.objectives.size()):
		lines.append("%d. %s — %s" % [i + 1, definition.objectives[i].display_name, definition.objectives[i].description])
	_briefing_body.text = "\n".join(lines)
	show_screen("briefing")

func _build_settings_screen() -> void:
	var box := _screen("settings")
	var panel := SettingsPanel.new()
	panel.closed.connect(func() -> void: show_screen("main"))
	box.add_child(panel)

func _build_credits_screen() -> void:
	var box := _screen("credits")
	_title(box, "CREDITS", 32)
	_title(box, "Stalingrad: Red Front\n\nDesign, code and environments:\noriginal work by the project owner and contributors.\n\nDownloaded 3D models (CC-BY-4.0, credit required):\nWW2 Low Poly Weapons Pack by J.AkioHonda (Sketchfab)\nWW2 German Wehrmacht Soldier by Tactical_Gamer (Sketchfab)\nCity Ruins Environment by falk lochmann (Sketchfab)\nlow-poly Pz.Kpfw. I Ausf. A by D_U (Sketchfab)\nLow Poly Hs-129 by PolyDucky (Sketchfab)\nRuined house / rubble models: see license.txt in repo.\nSoviet teammate soldier: generated by the project owner\nwith Meshy 6 Lite (CC BY 4.0), decimated and\nvertex-colored for the game.\nAnti-aircraft gun by polyfork.dev (CC BY 4.0).\nVintage fighter plane: mint.gg (CC0).\nEnemy role variants (officer/MP40/rifleman) are\nderived in code from the CC-BY Wehrmacht model\nabove; Fliegerfaust hand-AA and plane engine\nsound are original procedural/synthesized work.\n\nDestroyed-city textures and props (CC0, Poly Haven):\nBroken Brick Wall, Cracked Concrete Wall, Rubble,\nRoad Damaged, Burned Ground, Damaged Plaster, Factory Brick;\nConcrete Road Barrier, Cannon, Ammo Box, Wooden Military\nCrate, Jerrycan, Barrel - polyhaven.com (CC0).\n\nRecorded weapon and ambience audio: downloaded\nsamples collected by the project owner; synthesized\naudio (scripts/core/synth_audio.gd) remains as fallback.\nFull provenance: docs/ASSET_LICENSE_AUDIT.md.\n\nBuilt with Godot Engine 4.7 (MIT License).\nHistorical background is factual; mission events,\ncharacters and dialogue are fictional.", 16)
	_button(box, "BACK", func() -> void: show_screen("main"))

func _build_campaign_complete_screen() -> void:
	var box := _screen("campaign_complete")
	_title(box, "CAMPAIGN COMPLETE", 36)
	_title(box, "The city holds. Thank you for playing Stalingrad: Red Front.", 16)
	_button(box, "MISSION SELECT", func() -> void: show_screen("missions"))
	_button(box, "MAIN MENU", func() -> void: show_screen("main"))
