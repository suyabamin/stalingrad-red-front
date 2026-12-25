extends Node
## Campaign progress + checkpoint persistence (user://campaign_save.json).
## Corrupt saves fall back to a fresh campaign; writes go through a temp
## file then rename so a crash mid-write cannot destroy the old save.

signal progress_changed

const SAVE_PATH := "user://campaign_save.json"
const MISSIONS: Array[Dictionary] = [
	{"id": "mission_01", "title": "Across the Volga", "playable": true},
	{"id": "mission_02", "title": "The Ruined Streets", "playable": true},
	{"id": "mission_03", "title": "House of Resistance", "playable": true},
	{"id": "mission_04", "title": "Factory District", "playable": true},
	{"id": "mission_05", "title": "Encirclement", "playable": true},
	{"id": "mission_06", "title": "The Final Stand", "playable": true},
	{"id": "mission_07", "title": "Wings Over Stalingrad", "playable": true},
]

var save_path: String = SAVE_PATH
var unlocked_missions: Array[String] = ["mission_01"]
var completed_missions: Array[String] = []
var checkpoint: Dictionary = {}

func _ready() -> void:
	load_progress()

func load_progress() -> bool:
	unlocked_missions = ["mission_01"]
	completed_missions = []
	checkpoint = {}
	if not FileAccess.file_exists(save_path):
		return false
	var file := FileAccess.open(save_path, FileAccess.READ)
	if file == null:
		return false
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if typeof(parsed) != TYPE_DICTIONARY:
		push_warning("Campaign save corrupt; starting fresh.")
		return false
	var data: Dictionary = parsed
	var valid_ids := {}
	for mission in MISSIONS:
		valid_ids[mission["id"]] = true
	for id in data.get("unlocked_missions", []):
		if valid_ids.has(String(id)) and not unlocked_missions.has(String(id)):
			unlocked_missions.append(String(id))
	for id in data.get("completed_missions", []):
		if valid_ids.has(String(id)) and not completed_missions.has(String(id)):
			completed_missions.append(String(id))
	if typeof(data.get("checkpoint", {})) == TYPE_DICTIONARY:
		checkpoint = data["checkpoint"]
	return true

func save_progress() -> bool:
	var data := {
		"unlocked_missions": unlocked_missions,
		"completed_missions": completed_missions,
		"checkpoint": checkpoint,
	}
	var tmp_path := save_path + ".tmp"
	var file := FileAccess.open(tmp_path, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify(data, "\t"))
	file.close()
	var dir := DirAccess.open("user://")
	if dir == null:
		return false
	var tmp_name := tmp_path.get_file()
	var final_name := save_path.get_file()
	if dir.file_exists(final_name):
		dir.remove(final_name)
	var ok := dir.rename(tmp_name, final_name) == OK
	if ok:
		progress_changed.emit()
	return ok

func is_unlocked(mission_id: String) -> bool:
	# Mission 7 (air combat) is a standalone bonus mission: always
	# available in Mission Select, even on an existing save that has
	# not finished the campaign. Mission 4 (Factory District) is also
	# always available at the owner's request. Other missions keep
	# normal progression.
	if mission_id == "mission_07" or mission_id == "mission_04":
		return true
	return unlocked_missions.has(mission_id)

func is_completed(mission_id: String) -> bool:
	return completed_missions.has(mission_id)

func is_campaign_complete() -> bool:
	return completed_missions.size() >= MISSIONS.size()

func complete_mission(mission_id: String) -> void:
	if not completed_missions.has(mission_id):
		completed_missions.append(mission_id)
	var index := _mission_index(mission_id)
	if index >= 0 and index + 1 < MISSIONS.size():
		var next_id: String = MISSIONS[index + 1]["id"]
		if not unlocked_missions.has(next_id):
			unlocked_missions.append(next_id)
	if String(checkpoint.get("mission_id", "")) == mission_id:
		checkpoint = {}
	save_progress()

func save_checkpoint(mission_id: String, objective_index: int, player_position: Vector3, player_health: int) -> void:
	checkpoint = {
		"mission_id": mission_id,
		"objective_index": objective_index,
		"player_position": [player_position.x, player_position.y, player_position.z],
		"player_health": player_health,
	}
	save_progress()

func has_checkpoint() -> bool:
	return not checkpoint.is_empty() and is_unlocked(String(checkpoint.get("mission_id", "")))

func clear_checkpoint() -> void:
	checkpoint = {}
	save_progress()

func new_campaign() -> void:
	unlocked_missions = ["mission_01"]
	completed_missions = []
	checkpoint = {}
	save_progress()

func _mission_index(mission_id: String) -> int:
	for i in range(MISSIONS.size()):
		if MISSIONS[i]["id"] == mission_id:
			return i
	return -1
