extends Area3D
class_name ObjectiveTrigger
## Non-blocking area that completes its objective only when the player enters in sequence.

@export var objective_id: StringName
@export var marker_label: String = ""

var _player_inside: bool = false
var _consumed: bool = false
var _mission_run_id: int = 0

func _ready() -> void:
	collision_layer = 0
	collision_mask = 1
	monitoring = true
	body_entered.connect(_on_body_entered)
	body_exited.connect(_on_body_exited)
	MissionManager.objective_started.connect(_on_objective_started)
	MissionManager.mission_prepared.connect(_on_mission_prepared)
	if MissionManager.current_definition != null:
		_mission_run_id = MissionManager.mission_run_id
	_build_marker()

func _on_body_entered(body: Node3D) -> void:
	if not body is PlayerController:
		return
	_player_inside = true
	_try_complete()

func _on_body_exited(body: Node3D) -> void:
	if body is PlayerController:
		_player_inside = false

func _on_objective_started(_objective: ObjectiveDefinition, _number: int, _total: int) -> void:
	_try_complete()

func _on_mission_prepared(_definition: MissionDefinition) -> void:
	_mission_run_id = MissionManager.mission_run_id
	_consumed = false

func _try_complete() -> void:
	if not _player_inside or _consumed or MissionManager.mission_state != MissionManager.MissionState.ACTIVE:
		return
	var objective := MissionManager.get_current_objective()
	if objective == null or objective.objective_id != objective_id:
		return
	_consumed = MissionManager.report_objective_location(objective_id, _mission_run_id)

func _build_marker() -> void:
	# Phase 7: the tall yellow gate frames are gone (owner feedback).
	# Only a subtle flat ground ring and a small label mark the objective.
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.75, 0.62, 0.35, 0.55)
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.roughness = 1.0
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var ring := MeshInstance3D.new()
	ring.name = "ObjectiveGroundRing"
	var torus := TorusMesh.new()
	torus.inner_radius = 2.6
	torus.outer_radius = 2.85
	torus.rings = 40
	torus.ring_segments = 6
	ring.mesh = torus
	ring.material_override = material
	ring.position = Vector3(0.0, 0.06, 0.0)
	add_child(ring)
	var label := Label3D.new()
	label.visibility_range_end = 55.0
	label.text = marker_label
	label.position = Vector3(0.0, 1.15, -0.1)
	label.font_size = 32
	label.pixel_size = 0.004
	label.modulate = Color(0.92, 0.79, 0.56, 0.85)
	label.outline_size = 6
	add_child(label)

func _add_marker_box(size: Vector3, local_position: Vector3, material: Material) -> void:
	var mesh_instance := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh_instance.mesh = mesh
	mesh_instance.material_override = material
	mesh_instance.position = local_position
	add_child(mesh_instance)
