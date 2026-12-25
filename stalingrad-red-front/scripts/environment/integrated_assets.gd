extends RefCounted
## Owner-uploaded GitHub assets (incoming_downloads), optimized derivatives
## in assets/library/derived/integrated/ (decimated, 1024px JPEG textures).
## Placed beside existing routes as cover/landmarks; existing layouts,
## objectives, spawns and navigation are untouched. Originals stay in
## incoming_downloads. License status per docs/FINAL_ASSET_LICENSE_AND_ATTRIBUTION.md.

const LOADER = preload("res://scripts/core/gltf_asset_loader.gd")
const COMBAT_EFFECTS = preload("res://scripts/effects/combat_effects.gd")
const DIR := "res://assets/library/derived/integrated/opt/"

# file -> [scale, collision size]
const SPECS := {
	"t34": [Vector3(5.8, 3.9, 6.5), Vector3(3.0, 2.4, 6.2)],
	"panzer-iv": [Vector3(5.8, 5.0, 6.5), Vector3(2.9, 2.2, 6.2)],
	"rubble-pile-a": [Vector3(4.5, 4.5, 3.2), Vector3(4.0, 1.8, 4.4)],
	"pillbox": [Vector3(5.0, 5.0, 4.2), Vector3(4.1, 2.5, 4.4)],
	"wall-brick": [Vector3(5.5, 5.5, 5.5), Vector3(4.1, 2.9, 1.2)],
	"car-wreck": [Vector3(3.8, 3.8, 3.8), Vector3(1.8, 1.3, 4.4)],
	"barrel-fire": [Vector3(1.1, 1.1, 1.1), Vector3(0.8, 1.1, 0.8)],
	"lamppost": [Vector3(4.6, 4.6, 4.6), Vector3(0.5, 5.2, 0.5)],
	"red-star-sentinel": [Vector3(1.6, 1.6, 1.6), Vector3(1.2, 3.0, 1.2)],
}

static func place(root: Node3D, environment_id: StringName, half_width: float, end_z: float) -> int:
	var placements: Array = []
	match environment_id:
		&"volga":
			placements = [["t34", -1, -34.0, 0.5], ["rubble-pile-a", 1, -52.0, 0.3],
				["barrel-fire", 1, -20.0, 0.0], ["lamppost", -1, -66.0, 0.0],
				["wall-brick", 1, -78.0, 1.57]]
		&"ruined_streets":
			placements = [["car-wreck", 1, -30.0, 0.4], ["wall-brick", -1, -48.0, 1.57],
				["rubble-pile-a", -1, -70.0, 1.1], ["lamppost", 1, -58.0, 0.0],
				["barrel-fire", -1, -24.0, 0.0]]
		&"house_of_resistance":
			placements = [["wall-brick", 1, -36.0, 1.57], ["barrel-fire", -1, -18.0, 0.0],
				["rubble-pile-a", 1, -72.0, 0.7]]
		&"factory_district":
			placements = [["panzer-iv", 1, -44.0, -0.4], ["rubble-pile-a", -1, -62.0, 0.2],
				["pillbox", -1, -88.0, 3.14], ["wall-brick", 1, -80.0, 1.57],
				["barrel-fire", 1, -26.0, 0.0]]
		&"encirclement":
			placements = [["t34", -1, -40.0, 0.2], ["panzer-iv", 1, -68.0, 3.3],
				["pillbox", 1, -92.0, 3.14], ["rubble-pile-a", -1, -84.0, 0.9],
				["car-wreck", -1, -24.0, 1.2]]
		&"final_stand":
			# Red-star sentinel is now a friendly guard NPC in
			# every mission (main.tscn Sentinel), not a statue prop.
			placements = [["pillbox", -1, -76.0, 3.14], ["t34", 1, -52.0, -0.3],
				["rubble-pile-a", 1, -84.0, 0.4],
				["barrel-fire", 1, -30.0, 0.0], ["wall-brick", -1, -64.0, 1.57]]
	var count := 0
	for entry in placements:
		if _place_one(root, entry[0], float(entry[1]) * (half_width - 3.6),
				maxf(float(entry[2]), end_z + 8.0), float(entry[3])):
			count += 1
	return count

static func _place_one(root: Node3D, key: String, x: float, z: float, yaw: float) -> bool:
	var model := LOADER.instantiate_gltf(DIR + key + ".glb")
	if model == null:
		return false
	var spec: Array = SPECS[key]
	var holder := Node3D.new()
	holder.name = "Integrated_" + key
	holder.position = Vector3(x, 0.0, z)
	holder.rotation.y = yaw
	model.scale = spec[0]
	# Derived GLBs are already Y-up with the base at y=0 (measured bounds:
	# panzer-iv 0.50 wide x 0.54 high x 1.08 long). The old rotation.x=90
	# tipped every placement on its face and sank it half underground,
	# which is why the tanks were effectively invisible in game.
	if key == "red-star-sentinel":
		model.position.y = 1.52 # y-centred model on a plinth
	# Compatibility renderer: source metallic/normal maps render near-black.
	for node in model.find_children("*", "MeshInstance3D", true, false):
		var mi := node as MeshInstance3D
		for surf in mi.mesh.get_surface_count():
			var mat := mi.mesh.surface_get_material(surf)
			if mat is StandardMaterial3D:
				var fixed := (mat as StandardMaterial3D).duplicate() as StandardMaterial3D
				fixed.metallic = 0.0
				fixed.roughness = 0.88
				fixed.normal_scale = 0.7
				fixed.albedo_color = Color(1.12, 1.12, 1.08)
				mi.set_surface_override_material(surf, fixed)
	holder.add_child(model)
	LOADER._apply_visibility_range(holder, 72.0, true)
	var body := StaticBody3D.new()
	body.name = "Collision"
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = spec[1]
	shape.shape = box
	shape.position.y = spec[1].y * 0.5
	body.add_child(shape)
	holder.set_meta("vfx_surface", "metal" if key in ["barrel-fire", "car-wreck",
		"t34", "panzer-iv", "lamppost"] else "concrete")
	holder.add_child(body)
	root.add_child(holder)
	# Burning barrel / wreck fires in every mission that places them.
	if key == "barrel-fire":
		COMBAT_EFFECTS.spawn_persistent_fire(root, holder.position + Vector3.UP * 1.0,
			1.0, "PersistentFireBarrel")
	elif key == "car-wreck":
		COMBAT_EFFECTS.spawn_persistent_fire(root, holder.position + Vector3.UP * 0.8,
			1.35, "PersistentFireCarWreck")
	return true
