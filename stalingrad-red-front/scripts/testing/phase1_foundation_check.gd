extends Node
## Phase 1 foundation checks: stamina, interaction lifecycle, Mosin bolt /
## stripper-clip accounting, PPSh overheating and recoil patterns.
## Run: godot --headless --path . res://scenes/testing/phase1_foundation_check.tscn

var _passed: int = 0
var _failed: int = 0
var _ran: bool = false

func _ready() -> void:
	_run_all()
	print("PHASE1 FOUNDATION CHECK: %d passed, %d failed" % [_passed, _failed])
	get_tree().quit(1 if _failed > 0 else 0)

func _check(label: String, condition: bool) -> void:
	if condition:
		_passed += 1
		print("PASS ", label)
	else:
		_failed += 1
		print("FAIL ", label)

func _run_all() -> void:
	_test_stamina()
	_test_interaction()
	_test_mosin()
	_test_ppsh_heat_and_pattern()
	_test_input_actions()

func _test_stamina() -> void:
	var player := PlayerController.new()
	player.stamina = player.max_stamina
	_check("sprint drains stamina", player.update_stamina(1.0, true, true) and player.stamina < player.max_stamina)
	player.stamina = 1.0
	player.update_stamina(1.0, true, true)
	_check("empty stamina exhausts", player.is_exhausted and player.stamina == 0.0)
	_check("exhausted cannot sprint", not player.update_stamina(0.1, true, true))
	for i in range(40):
		player.update_stamina(0.5, false, false)
	_check("stamina recovers and clears exhaustion", player.stamina >= player.exhausted_recovery_threshold and not player.is_exhausted)
	player.free()

func _test_interaction() -> void:
	var actor := Node3D.new()
	add_child(actor)
	var timed := Interactable.new()
	timed.interaction_duration = 1.0
	add_child(timed)
	var completed: Array[bool] = [false]
	timed.interaction_completed.connect(func(_a: Node3D) -> void: completed[0] = true)
	_check("timed interaction begins", timed.begin_interaction(actor))
	_check("half progress", is_equal_approx(timed.update_interaction(0.5), 0.5) and not completed[0])
	timed.cancel_interaction(actor)
	_check("cancel resets progress", timed.get_progress() == 0.0 and not timed.is_interacting())
	_check("restart after cancel", timed.begin_interaction(actor))
	timed.update_interaction(1.0)
	_check("timed interaction completes", completed[0])
	_check("non-repeatable is consumed", not timed.can_interact(actor))
	var instant := Interactable.new()
	add_child(instant)
	var instant_done: Array[bool] = [false]
	instant.interaction_completed.connect(func(_a: Node3D) -> void: instant_done[0] = true)
	_check("instant interaction completes immediately", instant.begin_interaction(actor) and instant_done[0])
	timed.free()
	instant.free()
	actor.free()

func _make_weapon(data_path: String) -> WeaponBase:
	var weapon := WeaponBase.new()
	weapon.data = (load(data_path) as WeaponData).duplicate() as WeaponData
	add_child(weapon)
	var shooter := CharacterBody3D.new()
	var camera := Camera3D.new()
	shooter.add_child(camera)
	add_child(shooter)
	weapon.configure(camera, shooter)
	return weapon

func _test_mosin() -> void:
	var mosin := _make_weapon("res://resources/weapons/mosin_nagant.tres")
	_check("mosin starts 5 loaded (4 magazine + 1 chambered)", mosin.loaded_ammo() == 5 and mosin.magazine_ammo == 4 and mosin.chambered_rounds == 1)
	_check("mosin fires chambered round", mosin.fire() and mosin.chambered_rounds == 0)
	_check("mosin cannot fire while bolt cycles", not mosin.can_fire())
	mosin.advance_bolt_cycle(0.6)
	_check("bolt chambers next round", mosin.chambered_rounds == 1 and mosin.magazine_ammo == 3)
	for i in range(3):
		mosin.fire()
		mosin.advance_bolt_cycle(0.6)
	_check("mosin empties to last chambered round", mosin.loaded_ammo() == 1 and mosin.magazine_ammo == 0)
	var reserve_before: int = mosin.reserve_ammo
	_check("stripper-clip reload begins", mosin.begin_reload())
	mosin.finish_reload()
	_check("stripper clip tops magazine to 5, chamber kept (5+1)", mosin.magazine_ammo == 5 and mosin.chambered_rounds == 1 and mosin.loaded_ammo() == 6)
	_check("stripper clip deducts exactly the loaded rounds", mosin.reserve_ammo == reserve_before - 5)
	mosin.free()

func _test_ppsh_heat_and_pattern() -> void:
	var ppsh := _make_weapon("res://resources/weapons/ppsh_41.tres")
	var offsets: Array[Vector2] = []
	ppsh.shot_fired.connect(func(_s: float, x: float, y: float) -> void: offsets.append(Vector2(x, y)))
	for i in range(29):
		ppsh.fire()
	_check("ppsh overheats under sustained fire", ppsh.is_overheated and not ppsh.can_fire())
	_check("recoil pattern advances per shot", offsets.size() == 29 and offsets[0] != offsets[1])
	ppsh.reset_recoil_pattern()
	_check("recoil pattern resets", ppsh._pattern_index == 0)
	for i in range(20):
		ppsh.update_heat(0.5)
	_check("ppsh cools and unlocks", not ppsh.is_overheated and ppsh.can_fire())
	ppsh.free()

func _test_input_actions() -> void:
	# SettingsManager autoload installs actions at startup; in script mode
	# call the installer directly to verify the new bindings exist.
	preload("res://scripts/core/input_setup.gd").configure()
	_check("crouch action bound", InputMap.has_action("crouch") and not InputMap.action_get_events("crouch").is_empty())
	_check("interact action bound", InputMap.has_action("interact") and not InputMap.action_get_events("interact").is_empty())
