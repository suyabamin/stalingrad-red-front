extends Interactable
class_name AmmoPickup
## A resupply crate: hold interact to take reserve ammunition for the
## weapon the player is currently holding.

@export_range(1, 500, 1) var reserve_ammo_amount: int = 30

func _ready() -> void:
	if prompt_text == "Interact":
		prompt_text = "Take ammunition (+%d reserve)" % reserve_ammo_amount
	interaction_duration = maxf(interaction_duration, 0.8)
	if get_child_count() == 0:
		_build_visual()

func _on_interaction_completed(actor: Node3D) -> void:
	if actor != null and actor.has_node("WeaponManager"):
		var manager := actor.get_node("WeaponManager") as WeaponManager
		if manager != null:
			manager.add_reserve_ammo(reserve_ammo_amount)
	queue_free()

func _build_visual() -> void:
	var shape := CollisionShape3D.new()
	var box_shape := BoxShape3D.new()
	box_shape.size = Vector3(0.7, 0.45, 0.45)
	shape.shape = box_shape
	shape.position.y = 0.225
	add_child(shape)
	var mesh_instance := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = box_shape.size
	mesh_instance.mesh = box
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.24, 0.30, 0.18)
	material.roughness = 0.9
	mesh_instance.material_override = material
	mesh_instance.position.y = 0.225
	add_child(mesh_instance)
	var label := Label3D.new()
	label.visibility_range_end = 55.0
	label.text = "AMMO"
	label.font_size = 48
	label.position = Vector3(0.0, 0.72, 0.0)
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	add_child(label)
