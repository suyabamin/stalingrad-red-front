extends Node
## Global entry point: pause, player lifecycle, scene flow between the
## main menu and missions, and pending checkpoint restore.

signal player_spawned(player: Node3D)
signal pause_changed(is_paused: bool)
signal player_died

const MAIN_MENU_SCENE := "res://scenes/ui/main_menu.tscn"
const MISSION_SCENE := "res://scenes/main/main.tscn"
const MISSION_07_SCENE := "res://scenes/missions/mission_07_wings.tscn"

var current_player: Node3D
var pending_checkpoint: Dictionary = {}
var selected_mission_id: String = "mission_01"

func register_player(player: Node3D) -> void:
	current_player = player
	player_spawned.emit(player)

func notify_player_died() -> void:
	player_died.emit()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func restart_current_scene() -> void:
	pending_checkpoint = {}
	get_tree().paused = false
	get_tree().reload_current_scene()

func set_paused(value: bool) -> void:
	if get_tree().paused == value:
		return
	get_tree().paused = value
	pause_changed.emit(value)

func start_mission_from_menu(mission_id: String = "mission_01") -> void:
	selected_mission_id = mission_id
	pending_checkpoint = {}
	get_tree().paused = false
	get_tree().change_scene_to_file(MISSION_07_SCENE if mission_id == "mission_07" else MISSION_SCENE)

func continue_from_checkpoint() -> bool:
	if not SaveManager.has_checkpoint():
		return false
	pending_checkpoint = SaveManager.checkpoint.duplicate(true)
	selected_mission_id = String(pending_checkpoint.get("mission_id", "mission_01"))
	get_tree().paused = false
	get_tree().change_scene_to_file(MISSION_SCENE)
	return true

func return_to_main_menu() -> void:
	pending_checkpoint = {}
	get_tree().paused = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file(MAIN_MENU_SCENE)

func quit_game() -> void:
	get_tree().quit()
