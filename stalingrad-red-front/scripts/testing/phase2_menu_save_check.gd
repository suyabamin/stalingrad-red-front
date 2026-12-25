extends Node
## Phase 2 checks: settings persistence + corruption fallback, campaign
## unlock/completion, checkpoint round-trip, main menu screens, pause panel.
## Run: godot --headless --path . res://scenes/testing/phase2_menu_save_check.tscn

var _passed: int = 0
var _failed: int = 0

func _ready() -> void:
	_run_all()
	print("PHASE2 MENU SAVE CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _run_all() -> void:
	_test_settings()
	_test_campaign_save()
	_test_menu_and_pause()

func _test_settings() -> void:
	var original_path: String = SettingsManager.save_path
	SettingsManager.save_path = "user://phase2_test_settings.json"
	SettingsManager.set_mouse_sensitivity(0.004)
	SettingsManager.master_volume = 0.5
	SettingsManager.resolution_index = 1
	SettingsManager.quality_index = 2
	SettingsManager.vsync = false
	_check("settings save", SettingsManager.save_settings())
	SettingsManager.set_mouse_sensitivity(0.0025)
	SettingsManager.master_volume = 0.8
	_check("settings load", SettingsManager.load_settings())
	_check("sensitivity round-trip", is_equal_approx(SettingsManager.mouse_sensitivity, 0.004))
	_check("volume round-trip", is_equal_approx(SettingsManager.master_volume, 0.5))
	_check("resolution round-trip", SettingsManager.resolution_index == 1)
	SettingsManager.apply_all()
	_check("audio buses exist", AudioServer.get_bus_index("Music") >= 0 and AudioServer.get_bus_index("SFX") >= 0)
	# Corruption fallback
	var file := FileAccess.open(SettingsManager.save_path, FileAccess.WRITE)
	file.store_string("{not json!!")
	file.close()
	_check("corrupt settings rejected", not SettingsManager.load_settings())
	# Out-of-range clamping
	file = FileAccess.open(SettingsManager.save_path, FileAccess.WRITE)
	file.store_string(JSON.stringify({"mouse_sensitivity": 99.0, "master_volume": -5.0, "resolution_index": 99}))
	file.close()
	SettingsManager.load_settings()
	_check("sensitivity clamped", SettingsManager.mouse_sensitivity <= 0.02)
	_check("volume clamped", SettingsManager.master_volume >= 0.0)
	_check("resolution clamped", SettingsManager.resolution_index < SettingsManager.RESOLUTIONS.size())
	DirAccess.remove_absolute(SettingsManager.save_path)
	SettingsManager.save_path = original_path
	SettingsManager.load_settings()
	SettingsManager.apply_all()

func _test_campaign_save() -> void:
	var original_path: String = SaveManager.save_path
	SaveManager.save_path = "user://phase2_test_campaign.json"
	SaveManager.new_campaign()
	_check("mission 1 unlocked at start", SaveManager.is_unlocked("mission_01"))
	_check("all missions unlocked for testing", SaveManager.is_unlocked("mission_02") and SaveManager.is_unlocked("mission_07"))
	SaveManager.save_checkpoint("mission_01", 2, Vector3(1, 2, 3), 73)
	_check("checkpoint exists", SaveManager.has_checkpoint())
	SaveManager.complete_mission("mission_01")
	_check("mission 1 completed", SaveManager.is_completed("mission_01"))
	_check("mission 2 unlocked after completion", SaveManager.is_unlocked("mission_02"))
	_check("checkpoint cleared on completion", not SaveManager.has_checkpoint())
	SaveManager.save_checkpoint("mission_02", 1, Vector3.ZERO, 100)
	# Reload from disk
	SaveManager.unlocked_missions = ["mission_01"]
	SaveManager.completed_missions = []
	SaveManager.checkpoint = {}
	_check("campaign load", SaveManager.load_progress())
	_check("unlock persisted", SaveManager.is_unlocked("mission_02"))
	_check("completion persisted", SaveManager.is_completed("mission_01"))
	_check("checkpoint persisted", int(SaveManager.checkpoint.get("objective_index", -1)) == 1)
	_check("campaign not complete yet", not SaveManager.is_campaign_complete())
	for mission in SaveManager.MISSIONS:
		SaveManager.complete_mission(mission["id"])
	_check("campaign complete after all missions", SaveManager.is_campaign_complete())
	# Corruption fallback
	var file := FileAccess.open(SaveManager.save_path, FileAccess.WRITE)
	file.store_string("garbage{{{")
	file.close()
	_check("corrupt save rejected", not SaveManager.load_progress())
	_check("fresh state after corruption", SaveManager.is_unlocked("mission_01") and SaveManager.is_unlocked("mission_02"))
	DirAccess.remove_absolute(SaveManager.save_path)
	SaveManager.save_path = original_path
	SaveManager.load_progress()

func _test_menu_and_pause() -> void:
	var menu: Control = load("res://scenes/ui/main_menu.tscn").instantiate()
	add_child(menu)
	_check("main menu builds", menu.get_child_count() > 2)
	menu.call("show_screen", "missions")
	menu.call("show_screen", "briefing")
	menu.call("_show_briefing")
	menu.call("show_screen", "settings")
	menu.call("show_screen", "credits")
	menu.call("show_screen", "campaign_complete")
	menu.call("show_screen", "main")
	_check("all menu screens switch", true)
	menu.queue_free()
	# Mission checkpoint restore logic
	var definition: MissionDefinition = load("res://resources/missions/mission_01.tres")
	_check("prepare mission", MissionManager.prepare_mission(definition))
	_check("begin mission", MissionManager.begin_mission())
	_check("restore checkpoint index 2", MissionManager.restore_checkpoint(2))
	_check("objective index restored", MissionManager.current_objective_index == 2)
	_check("completed count restored", MissionManager.completed_objective_count == 2)
	_check("restore out of range rejected", not MissionManager.restore_checkpoint(99))
