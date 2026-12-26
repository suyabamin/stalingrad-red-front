extends Node3D
## Phase 12: keeps two German fighters strafing in rotation.
const PlaneScript = preload("res://scripts/air/enemy_plane.gd")
const ZeppelinScript = preload("res://scripts/air/zeppelin.gd")
var planes: Array = []
var _timer := 4.0
var _spawned := 0
func _ready() -> void:
	for i in 2:
		var plane := Area3D.new()
		plane.name = "EnemyPlane" + str(i + 1)
		plane.set_script(PlaneScript)
		plane.set("variant", i % 2)
		add_child(plane)
		planes.append(plane)
		_respawn(plane, i)
	# Uploaded Zeppelin airship drifting high over the battlefield.
	var zep := Area3D.new()
	zep.name = "Zeppelin"
	zep.set_script(ZeppelinScript)
	zep.position = Vector3(-150, 98, -120)
	add_child(zep)

func _process(delta: float) -> void:
	_timer -= delta
	if _timer <= 0.0:
		_timer = 18.0
		for i in planes.size():
			var plane = planes[i]
			if bool(plane.get("is_dead")) and str(plane.get("_state")) == "wreck":
				plane.queue_free()
				var fresh := Area3D.new()
				fresh.name = "EnemyPlane" + str(i + 1)
				fresh.set_script(PlaneScript)
				fresh.set("variant", i % 2)
				add_child(fresh)
				planes[i] = fresh
				_respawn(fresh, i)
func _respawn(plane: Node3D, index: int) -> void:
	_spawned += 1
	var player := GameManager.current_player as Node3D
	var base := player.global_position if is_instance_valid(player) else Vector3.ZERO
	var side := -1.0 if index == 0 else 1.0
	plane.call_deferred("start_run", base + Vector3(side * 70.0, 46.0, -95.0 - index * 35.0))
