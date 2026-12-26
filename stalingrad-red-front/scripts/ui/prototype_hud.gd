extends CanvasLayer
## Existing combat HUD plus signal-driven mission briefing and progression UI.

var health_label: Label
var health_bar: ProgressBar
var weapon_label: Label
var ammunition_label: Label
var reload_label: Label
var stamina_bar: ProgressBar
var heat_label: Label
var interaction_label: Label
var interaction_bar: ProgressBar
var death_panel: ColorRect
var death_restart_button: Button
var objective_panel: PanelContainer
var objective_title_label: Label
var objective_description_label: Label
var objective_progress_label: Label
var objective_feedback_label: Label
var briefing_panel: ColorRect
var briefing_objectives: Label
var briefing_title_label: Label
var briefing_context_label: Label
var briefing_body_label: Label
var completion_panel: ColorRect
var completion_progress_label: Label
var completion_restart_button: Button
var start_mission_button: Button
var objective_feedback_timer: Timer
var pause_panel: ColorRect
var pause_settings_panel: SettingsPanel
var completion_menu_button: Button
var damage_flash: ColorRect
var fade_overlay: ColorRect
var _last_health: int = -1
var _damage_flash_alpha: float = 0.0
var hit_marker: Control
var direction_label: Label
var _hit_marker_alpha: float = 0.0
var _hit_marker_killed: bool = false
var _direction_timer: float = 0.0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(preload("res://scripts/ui/fps_counter.gd").new())
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	var health_box := VBoxContainer.new()
	health_box.position = Vector2(20, 18)
	health_box.custom_minimum_size = Vector2(220, 0)
	root.add_child(health_box)
	health_label = Label.new()
	health_label.text = "HEALTH 100 / 100"
	health_box.add_child(health_label)
	health_bar = ProgressBar.new()
	health_bar.custom_minimum_size = Vector2(220, 18)
	health_bar.show_percentage = false
	health_box.add_child(health_bar)
	weapon_label = Label.new()
	weapon_label.text = "WEAPON —"
	health_box.add_child(weapon_label)
	ammunition_label = Label.new()
	ammunition_label.text = "AMMO — / —"
	health_box.add_child(ammunition_label)
	reload_label = Label.new()
	reload_label.text = "RELOADING"
	reload_label.visible = false
	health_box.add_child(reload_label)
	var stamina_label := Label.new()
	stamina_label.text = "STAMINA"
	health_box.add_child(stamina_label)
	stamina_bar = ProgressBar.new()
	stamina_bar.custom_minimum_size = Vector2(220, 12)
	stamina_bar.show_percentage = false
	stamina_bar.max_value = 100.0
	stamina_bar.value = 100.0
	health_box.add_child(stamina_bar)
	heat_label = Label.new()
	heat_label.visible = false
	health_box.add_child(heat_label)
	var reticle := Label.new()
	reticle.text = "+"
	reticle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	reticle.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	reticle.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	reticle.position = Vector2(-8, -15)
	reticle.add_theme_font_size_override("font_size", 24)
	root.add_child(reticle)
	# Phase 8: hit marker — four diagonal ticks around the reticle that
	# flash white on a hit, red on a kill (see show_hit_marker).
	hit_marker = Control.new()
	hit_marker.name = "HitMarker"
	hit_marker.set_anchors_preset(Control.PRESET_CENTER)
	hit_marker.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hit_marker.visible = false
	root.add_child(hit_marker)
	for i in 4:
		var tick := ColorRect.new()
		tick.name = "HitTick%d" % i
		tick.color = Color(1.0, 1.0, 1.0, 1.0)
		tick.size = Vector2(14.0, 3.0)
		tick.pivot_offset = Vector2(7.0, 1.5)
		var diagonal := Vector2(1.0, 1.0).rotated(float(i) * PI * 0.5)
		tick.position = diagonal * 16.0 - Vector2(7.0, 1.5)
		tick.rotation = diagonal.angle()
		hit_marker.add_child(tick)
	direction_label = Label.new()
	direction_label.name = "ObjectiveDirection"
	direction_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	direction_label.set_anchors_preset(Control.PRESET_CENTER_TOP)
	direction_label.position = Vector2(-320, 14) # centred (640 wide)
	direction_label.custom_minimum_size = Vector2(640, 64)
	direction_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	direction_label.add_theme_font_size_override("font_size", 26)
	direction_label.add_theme_color_override("font_color", Color(1.0, 0.85, 0.25))
	direction_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	direction_label.add_theme_constant_override("shadow_offset_x", 2)
	direction_label.add_theme_constant_override("shadow_offset_y", 2)
	direction_label.visible = false
	root.add_child(direction_label)
	var hint := Label.new()
	hint.text = "%s  |  WASD MOVE  |  SHIFT SPRINT  |  CTRL CROUCH  |  E INTERACT  |  SPACE JUMP  |  F3 FPS COUNTER  |  ESC RELEASE MOUSE" % GameManager.selected_mission_id.replace("_", " ").to_upper()
	hint.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	hint.offset_left = 20
	hint.offset_top = -38
	hint.offset_bottom = -12
	hint.add_theme_font_size_override("font_size", 14)
	root.add_child(hint)
	interaction_label = Label.new()
	interaction_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	interaction_label.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	interaction_label.position = Vector2(-220, -150)
	interaction_label.custom_minimum_size = Vector2(440, 24)
	interaction_label.add_theme_font_size_override("font_size", 18)
	interaction_label.visible = false
	root.add_child(interaction_label)
	interaction_bar = ProgressBar.new()
	interaction_bar.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	interaction_bar.position = Vector2(-110, -122)
	interaction_bar.custom_minimum_size = Vector2(220, 10)
	interaction_bar.show_percentage = false
	interaction_bar.max_value = 1.0
	interaction_bar.visible = false
	root.add_child(interaction_bar)
	damage_flash = ColorRect.new()
	damage_flash.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	damage_flash.color = Color(0.65, 0.05, 0.03, 0.0)
	damage_flash.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(damage_flash)
	fade_overlay = ColorRect.new()
	fade_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	fade_overlay.color = Color(0.02, 0.02, 0.03, 1.0)
	fade_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(fade_overlay)
	var fade_tween := create_tween()
	fade_tween.tween_property(fade_overlay, "color:a", 0.0, 0.9)
	_build_death_panel(root)
	_build_objective_panel(root)
	_build_briefing_panel(root)
	_build_completion_panel(root)
	_build_pause_panel(root)
	objective_feedback_timer = Timer.new()
	objective_feedback_timer.one_shot = true
	objective_feedback_timer.wait_time = 2.5
	objective_feedback_timer.timeout.connect(_hide_objective_feedback)
	add_child(objective_feedback_timer)
	GameManager.player_spawned.connect(_on_player_spawned)
	GameManager.player_died.connect(_show_death_panel)
	MissionManager.objective_started.connect(_on_objective_started)
	MissionManager.objective_completed.connect(_on_objective_completed)
	MissionManager.objective_failed.connect(_on_objective_failed)
	MissionManager.mission_completed.connect(_on_mission_completed)
	if GameManager.current_player != null:
		_on_player_spawned(GameManager.current_player)
	if MissionManager.current_definition != null and MissionManager.mission_state == MissionManager.MissionState.READY:
		_show_briefing(MissionManager.current_definition)
	elif MissionManager.mission_state == MissionManager.MissionState.ACTIVE:
		_update_objective(MissionManager.get_current_objective(), MissionManager.current_objective_index + 1, MissionManager.get_objective_count())
	else:
		objective_panel.visible = false

func _process(delta: float) -> void:
	if damage_flash == null:
		return
	var target := 0.0
	if _last_health > 0 and health_bar != null and health_bar.max_value > 0.0:
		var fraction := float(_last_health) / float(health_bar.max_value)
		if fraction <= 0.3:
			target = 0.10 + 0.06 * sin(Time.get_ticks_msec() / 280.0)
	var new_alpha := maxf(target, _damage_flash_alpha - delta * 1.6)
	if absf(new_alpha - _damage_flash_alpha) > 0.001:
		_damage_flash_alpha = new_alpha
		damage_flash.color.a = _damage_flash_alpha
	_direction_timer -= delta
	if _direction_timer <= 0.0:
		_direction_timer = 0.12
		_update_direction()
	if _hit_marker_alpha > 0.0:
		_hit_marker_alpha = maxf(0.0, _hit_marker_alpha - delta * 3.2)
		var tick_color := Color(1.0, 0.25, 0.18, _hit_marker_alpha) if _hit_marker_killed else Color(1.0, 1.0, 1.0, _hit_marker_alpha)
		for tick in hit_marker.get_children():
			(tick as ColorRect).color = tick_color
		hit_marker.visible = _hit_marker_alpha > 0.0

func _update_direction() -> void:
	if direction_label == null:
		return
	var objective: ObjectiveDefinition = MissionManager.get_current_objective()
	var player: Node3D = GameManager.current_player
	if objective == null or player == null or briefing_panel.visible or completion_panel.visible:
		direction_label.visible = false
		return
	var target: Vector3 = objective.trigger_position
	var to_target: Vector3 = target - player.global_position
	var distance: float = Vector2(to_target.x, to_target.z).length()
	var forward: Vector3 = -player.global_transform.basis.z
	var flat_forward := Vector2(forward.x, forward.z).normalized()
	var flat_to := Vector2(to_target.x, to_target.z).normalized()
	var angle: float = flat_forward.angle_to(flat_to) if distance > 0.5 else 0.0
	var arrows: Array[String] = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"]
	var sector: int = int(round(angle / (PI / 4.0))) % 8
	if sector < 0:
		sector += 8
	var action := "Follow the arrow to the objective point"
	if MissionManager.current_objective_location_reached and objective.encounter != null and not MissionManager.current_objective_encounter_cleared:
		action = "Kill all enemies here to finish this objective"
	elif objective.encounter != null and not MissionManager.current_objective_encounter_cleared:
		action = "Go to the marker, then kill all enemies there"
	elif MissionManager.current_objective_location_reached:
		action = "Objective point reached"
	direction_label.text = "%s  OBJECTIVE %d/%d: %s  -  %dm\n%s" % [arrows[sector], MissionManager.current_objective_index + 1, MissionManager.get_objective_count(), objective.display_name, int(round(distance)), action]
	# Attacking Panzer IV hint: how to actually kill it, plus its health.
	for tank in get_tree().get_nodes_in_group("enemy_tanks"):
		if not bool(tank.get("is_dead")):
			direction_label.text += "\nPANZER IV ATTACKING (%d HP): AA gun (E) / Fliegerfaust (3) kill it - rifle barely scratches armor. Move when muzzle glows red!" % int(tank.get("health"))
	direction_label.visible = true

func show_hit_marker(killed: bool) -> void:
	_hit_marker_killed = killed
	_hit_marker_alpha = 1.0
	if hit_marker != null:
		hit_marker.visible = true

func _build_death_panel(root: Control) -> void:
	death_panel = ColorRect.new()
	death_panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	death_panel.color = Color(0.05, 0.02, 0.02, 0.82)
	death_panel.visible = false
	root.add_child(death_panel)
	var content := VBoxContainer.new()
	content.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	content.position = Vector2(-130, -65)
	content.custom_minimum_size = Vector2(260, 130)
	death_panel.add_child(content)
	var title := Label.new()
	title.text = "YOU ARE DOWN"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	content.add_child(title)
	death_restart_button = Button.new()
	death_restart_button.text = "RESTART MISSION"
	death_restart_button.pressed.connect(GameManager.restart_current_scene)
	content.add_child(death_restart_button)
	var checkpoint_button := Button.new()
	checkpoint_button.text = "LOAD CHECKPOINT"
	checkpoint_button.disabled = not SaveManager.has_checkpoint()
	checkpoint_button.pressed.connect(func() -> void: GameManager.continue_from_checkpoint())
	content.add_child(checkpoint_button)
	var menu_button := Button.new()
	menu_button.text = "MAIN MENU"
	menu_button.pressed.connect(GameManager.return_to_main_menu)
	content.add_child(menu_button)

func _build_objective_panel(root: Control) -> void:
	objective_panel = PanelContainer.new()
	objective_panel.anchor_left = 1.0
	objective_panel.anchor_right = 1.0
	objective_panel.offset_left = -390.0
	objective_panel.offset_right = -20.0
	objective_panel.offset_top = 18.0
	objective_panel.offset_bottom = 142.0
	objective_panel.visible = false
	root.add_child(objective_panel)
	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 14)
	margin.add_theme_constant_override("margin_right", 14)
	margin.add_theme_constant_override("margin_top", 10)
	margin.add_theme_constant_override("margin_bottom", 10)
	objective_panel.add_child(margin)
	var content := VBoxContainer.new()
	content.add_theme_constant_override("separation", 4)
	margin.add_child(content)
	objective_title_label = Label.new()
	objective_title_label.add_theme_font_size_override("font_size", 17)
	objective_title_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	content.add_child(objective_title_label)
	objective_description_label = Label.new()
	objective_description_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	content.add_child(objective_description_label)
	objective_progress_label = Label.new()
	objective_progress_label.add_theme_color_override("font_color", Color(0.86, 0.73, 0.49))
	content.add_child(objective_progress_label)
	objective_feedback_label = Label.new()
	objective_feedback_label.visible = false
	objective_feedback_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	objective_feedback_label.add_theme_color_override("font_color", Color(0.91, 0.79, 0.56))
	content.add_child(objective_feedback_label)

func _build_briefing_panel(root: Control) -> void:
	briefing_panel = _build_fullscreen_overlay(root, Color(0.035, 0.045, 0.045, 0.91))
	var panel := PanelContainer.new()
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.position = Vector2(-365, -280)
	panel.custom_minimum_size = Vector2(730, 560)
	briefing_panel.add_child(panel)
	var margin := _add_panel_margin(panel, 28)
	var content := VBoxContainer.new()
	content.add_theme_constant_override("separation", 13)
	margin.add_child(content)
	var title := Label.new()
	title.name = "BriefingTitle"
	briefing_title_label = title
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 30)
	content.add_child(title)
	var context := Label.new()
	context.name = "HistoricalContext"
	briefing_context_label = context
	context.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	context.add_theme_color_override("font_color", Color(0.82, 0.70, 0.49))
	context.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	content.add_child(context)
	var body := Label.new()
	body.name = "BriefingText"
	briefing_body_label = body
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.custom_minimum_size = Vector2(0, 54)
	content.add_child(body)
	var heading := Label.new()
	heading.text = "MISSION OBJECTIVES"
	heading.add_theme_font_size_override("font_size", 16)
	content.add_child(heading)
	briefing_objectives = Label.new()
	briefing_objectives.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	briefing_objectives.custom_minimum_size = Vector2(0, 150)
	content.add_child(briefing_objectives)
	start_mission_button = Button.new()
	start_mission_button.text = "START MISSION"
	start_mission_button.custom_minimum_size = Vector2(220, 48)
	start_mission_button.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	start_mission_button.pressed.connect(_on_start_mission_pressed)
	content.add_child(start_mission_button)
	briefing_panel.visible = false

func _build_completion_panel(root: Control) -> void:
	completion_panel = _build_fullscreen_overlay(root, Color(0.025, 0.045, 0.035, 0.91))
	var panel := PanelContainer.new()
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.position = Vector2(-280, -145)
	panel.custom_minimum_size = Vector2(560, 290)
	completion_panel.add_child(panel)
	var margin := _add_panel_margin(panel, 28)
	var content := VBoxContainer.new()
	content.add_theme_constant_override("separation", 18)
	margin.add_child(content)
	var title := Label.new()
	title.text = "MISSION COMPLETED"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 28)
	content.add_child(title)
	completion_progress_label = Label.new()
	completion_progress_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	content.add_child(completion_progress_label)
	completion_restart_button = Button.new()
	completion_restart_button.text = "RESTART MISSION"
	completion_restart_button.custom_minimum_size = Vector2(220, 48)
	completion_restart_button.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	completion_restart_button.pressed.connect(GameManager.restart_current_scene)
	content.add_child(completion_restart_button)
	completion_menu_button = Button.new()
	completion_menu_button.text = "MAIN MENU"
	completion_menu_button.custom_minimum_size = Vector2(220, 48)
	completion_menu_button.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	completion_menu_button.pressed.connect(GameManager.return_to_main_menu)
	content.add_child(completion_menu_button)
	completion_panel.visible = false

func _build_fullscreen_overlay(root: Control, color: Color) -> ColorRect:
	var overlay := ColorRect.new()
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.color = color
	overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	root.add_child(overlay)
	return overlay

func _add_panel_margin(panel: PanelContainer, value: int) -> MarginContainer:
	var margin := MarginContainer.new()
	for side in ["left", "right", "top", "bottom"]:
		margin.add_theme_constant_override("margin_%s" % side, value)
	panel.add_child(margin)
	return margin

func _show_briefing(definition: MissionDefinition) -> void:
	if definition == null:
		return
	briefing_title_label.text = definition.title.to_upper()
	briefing_context_label.text = definition.historical_context
	briefing_body_label.text = definition.briefing
	var lines: Array[String] = ["HOW TO COMPLETE: Follow the yellow arrow + distance at the top of the screen. Reach the marked point and kill all enemies there; then the next objective starts. Finish every objective to complete the mission.", "CONTROLS: WASD move | Mouse look | Left click fire | Right click aim | R reload | 1/2/3 weapons | Shift sprint | Ctrl crouch | E interact", ""]
	for index in range(definition.objectives.size()):
		lines.append("%d. %s - %s" % [index + 1, definition.objectives[index].display_name, definition.objectives[index].description])
	briefing_objectives.text = "\n".join(lines)
	briefing_panel.visible = true
	completion_panel.visible = false
	objective_panel.visible = false
	death_panel.visible = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	GameManager.set_paused(true)
	start_mission_button.grab_focus()

func _on_start_mission_pressed() -> void:
	if not MissionManager.begin_mission():
		return
	if not GameManager.pending_checkpoint.is_empty():
		var checkpoint: Dictionary = GameManager.pending_checkpoint
		GameManager.pending_checkpoint = {}
		MissionManager.restore_checkpoint(int(checkpoint.get("objective_index", 0)))
		var pos: Array = checkpoint.get("player_position", [])
		if pos.size() == 3 and GameManager.current_player != null:
			GameManager.current_player.global_position = Vector3(float(pos[0]), float(pos[1]) + 0.1, float(pos[2]))
		if GameManager.current_player != null and GameManager.current_player.has_node("Health"):
			var health: PlayerHealth = GameManager.current_player.get_node("Health")
			health.current_health = clampi(int(checkpoint.get("player_health", health.maximum_health)), 1, health.maximum_health)
			health.health_changed.emit(health.current_health, health.maximum_health)
	briefing_panel.visible = false
	GameManager.set_paused(false)
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _on_objective_started(objective: ObjectiveDefinition, number: int, total: int) -> void:
	_update_objective(objective, number, total)

func _update_objective(objective: ObjectiveDefinition, number: int, total: int) -> void:
	if objective == null:
		return
	objective_panel.visible = true
	objective_title_label.text = objective.display_name
	objective_description_label.text = objective.description
	objective_progress_label.text = "OBJECTIVE %d / %d" % [number, total]

func _build_pause_panel(root: Control) -> void:
	pause_panel = _build_fullscreen_overlay(root, Color(0.03, 0.035, 0.04, 0.88))
	var content := VBoxContainer.new()
	content.set_anchors_preset(Control.PRESET_CENTER)
	content.position = Vector2(-170, -190)
	content.custom_minimum_size = Vector2(340, 380)
	content.add_theme_constant_override("separation", 10)
	pause_panel.add_child(content)
	var title := Label.new()
	title.text = "PAUSED"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 30)
	content.add_child(title)
	for entry in [["RESUME", "_on_resume_pressed"], ["SETTINGS", "_on_pause_settings_pressed"], ["RESTART MISSION", "_on_pause_restart_pressed"], ["MAIN MENU", "_on_pause_menu_pressed"]]:
		var button := Button.new()
		button.text = entry[0]
		button.custom_minimum_size = Vector2(300, 46)
		button.pressed.connect(Callable(self, entry[1]))
		content.add_child(button)
	pause_settings_panel = SettingsPanel.new()
	pause_settings_panel.set_anchors_preset(Control.PRESET_CENTER)
	pause_settings_panel.position = Vector2(-280, -300)
	pause_settings_panel.visible = false
	pause_settings_panel.closed.connect(func() -> void: pause_settings_panel.visible = false)
	pause_panel.add_child(pause_settings_panel)
	pause_panel.visible = false

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		if pause_panel.visible:
			_on_resume_pressed()
		elif MissionManager.mission_state == MissionManager.MissionState.ACTIVE and not death_panel.visible:
			pause_panel.visible = true
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			GameManager.set_paused(true)
		get_viewport().set_input_as_handled()

func _on_resume_pressed() -> void:
	pause_panel.visible = false
	pause_settings_panel.visible = false
	GameManager.set_paused(false)
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _on_pause_settings_pressed() -> void:
	pause_settings_panel.visible = true

func _on_pause_restart_pressed() -> void:
	pause_panel.visible = false
	GameManager.restart_current_scene()

func _on_pause_menu_pressed() -> void:
	pause_panel.visible = false
	GameManager.return_to_main_menu()

func _on_objective_completed(_objective: ObjectiveDefinition, completed_count: int, total: int) -> void:
	objective_feedback_label.text = "✓ OBJECTIVE COMPLETE  |  %d / %d" % [completed_count, total]
	objective_feedback_label.visible = true
	objective_feedback_timer.start()
	# Checkpoint at the start of the next objective.
	if completed_count < total and GameManager.current_player != null:
		var health_value := 100
		if GameManager.current_player.has_node("Health"):
			health_value = GameManager.current_player.get_node("Health").current_health
		SaveManager.save_checkpoint(MissionManager.current_mission_id, completed_count, GameManager.current_player.global_position, health_value)

func _on_objective_failed(objective: ObjectiveDefinition, reason: String) -> void:
	objective_panel.visible = true
	objective_title_label.text = "OBJECTIVE FAILED  |  %s" % objective.display_name
	objective_description_label.text = reason
	objective_progress_label.text = "MISSION FAILED"
	objective_feedback_label.visible = false

func _on_mission_completed(mission_id: String) -> void:
	SaveManager.complete_mission(mission_id)
	briefing_panel.visible = false
	death_panel.visible = false
	var title := MissionManager.current_definition.title if MissionManager.current_definition != null else "Mission"
	completion_progress_label.text = "%s  |  %d / %d objectives complete" % [title, MissionManager.completed_objective_count, MissionManager.get_objective_count()]
	if SaveManager.is_campaign_complete():
		completion_progress_label.text += "\nCAMPAIGN COMPLETE — the city holds. Thank you for playing."
	completion_panel.visible = true
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	GameManager.set_paused(true)
	completion_restart_button.grab_focus()

func _hide_objective_feedback() -> void:
	objective_feedback_label.visible = false

func _on_player_spawned(player: Node3D) -> void:
	if player.has_node("Health"):
		var health: PlayerHealth = player.get_node("Health") as PlayerHealth
		if not health.health_changed.is_connected(_on_health_changed):
			health.health_changed.connect(_on_health_changed)
		_on_health_changed(health.current_health, health.maximum_health)
	if player.has_signal("stamina_changed") and not player.stamina_changed.is_connected(_on_stamina_changed):
		player.stamina_changed.connect(_on_stamina_changed)
	if player.has_signal("interaction_prompt_changed") and not player.interaction_prompt_changed.is_connected(_on_interaction_prompt_changed):
		player.interaction_prompt_changed.connect(_on_interaction_prompt_changed)
	if player.has_node("WeaponManager"):
		var weapon_manager: WeaponManager = player.get_node("WeaponManager") as WeaponManager
		if not weapon_manager.weapon_state_changed.is_connected(_on_weapon_state_changed):
			weapon_manager.weapon_state_changed.connect(_on_weapon_state_changed)
		if not weapon_manager.weapon_heat_changed.is_connected(_on_weapon_heat_changed):
			weapon_manager.weapon_heat_changed.connect(_on_weapon_heat_changed)
		if not weapon_manager.hit_confirmed.is_connected(show_hit_marker):
			weapon_manager.hit_confirmed.connect(show_hit_marker)
		weapon_manager.publish_current_state()

func _on_health_changed(current: int, maximum: int) -> void:
	if _last_health >= 0 and current < _last_health:
		_damage_flash_alpha = clampf(0.18 + float(_last_health - current) / 90.0, 0.18, 0.55)
	_last_health = current
	health_label.text = "HEALTH %d / %d" % [current, maximum]
	health_bar.max_value = maximum
	health_bar.value = current
	var fraction: float = float(current) / float(maximum)
	health_bar.modulate = Color(0.85, 0.12, 0.08) if fraction <= 0.3 else Color(0.25, 0.8, 0.3)

func _on_weapon_state_changed(weapon_name: String, magazine: int, capacity: int, reserve: int, reloading: bool) -> void:
	weapon_label.text = "WEAPON %s" % weapon_name
	ammunition_label.text = "AMMO %d / %d  |  RESERVE %d" % [magazine, capacity, reserve]
	ammunition_label.modulate = Color(1.0, 0.35, 0.22) if magazine <= 3 else Color.WHITE
	reload_label.visible = reloading

func _show_death_panel() -> void:
	death_panel.visible = true
	death_panel.get_child(0).get_child(1).grab_focus()

func _on_stamina_changed(current: float, maximum: float, exhausted: bool) -> void:
	stamina_bar.max_value = maximum
	stamina_bar.value = current
	stamina_bar.modulate = Color(0.9, 0.35, 0.2) if exhausted else Color(0.85, 0.75, 0.45)

func _on_weapon_heat_changed(heat: float, heat_limit: float, overheated: bool) -> void:
	heat_label.visible = heat > 0.5
	heat_label.text = "BARREL OVERHEATED" if overheated else "BARREL HEAT %d%%" % int(heat / heat_limit * 100.0)
	heat_label.modulate = Color(1.0, 0.3, 0.15) if overheated else Color(1.0, 0.7, 0.3)

func _on_interaction_prompt_changed(prompt: String, progress: float, prompt_visible: bool) -> void:
	interaction_label.visible = prompt_visible
	interaction_bar.visible = prompt_visible and progress > 0.0
	if prompt_visible:
		interaction_label.text = prompt
		interaction_bar.value = progress
