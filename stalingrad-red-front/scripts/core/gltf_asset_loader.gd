class_name GLTFAssetLoader
extends RefCounted
## Downloaded asset loader (Phase 6).
##
## The Sketchfab models used in production ship with license.txt files in
## the repository recording CC-BY-4.0 provenance (see
## docs/ASSET_LICENSE_AUDIT.md and the in-game credits). Assets without a
## recorded license (FPS arms rig, Mosin GLB, Freesound audio) are used at
## the project owner's explicit instruction and flagged in the audit doc.
## Every helper returns null when the asset cannot load, and callers keep
## their procedural fallback, so a missing file never breaks the game.

const VERIFIED_ASSETS_ENABLED := true
## Backwards-compatible name used by older checks/docs.
const UNVERIFIED_ASSETS_ENABLED := true

const WEAPONS_PACK := "res://assets/library/weapons/soviet/ww2_weapons_pack/scene.gltf"
const MOSIN_VIEWMODEL := "res://assets/library/derived/mosin_nagant/mosin_nagant_viewmodel.glb"
const FPS_ARMS := "res://assets/library/incoming_downloads/first_person_arms/fps arms/FPS ARMS RIG 1.fbx"
const FPS_ARMS_TEXTURE := "res://assets/library/incoming_downloads/first_person_arms/fps arms/new_diff.png"

static var _cached_states: Dictionary = {}

static func instantiate_gltf(gltf_res_path: String) -> Node3D:
	if not VERIFIED_ASSETS_ENABLED:
		return null
	if not FileAccess.file_exists(gltf_res_path): # raw GLTF loads fresh, no editor import needed
		push_warning("GLTFAssetLoader: asset missing, using fallback: %s" % gltf_res_path)
		return null
	if not _cached_states.has(gltf_res_path):
		var doc := GLTFDocument.new()
		var state := GLTFState.new()
		var err := doc.append_from_file(gltf_res_path, state)
		if err != OK:
			push_error("GLTFAssetLoader failed to load: %s (code %d)" % [gltf_res_path, err])
			return null
		_cached_states[gltf_res_path] = {"doc": doc, "state": state}
	var entry: Dictionary = _cached_states[gltf_res_path]
	var doc: GLTFDocument = entry["doc"]
	var state: GLTFState = entry["state"]
	return doc.generate_scene(state) as Node3D

## Extract one named weapon group (e.g. "PPSH 41_23", "STG 44_28") from
## the CC-BY WW2 weapons pack, recentred on its own origin.

## Phase 9: distance-cull downloaded props/soldiers. Beyond this range
## (past fog readability) their many surfaces cost draw calls for
## nothing on a UHD 620.
static func _apply_visibility_range(root: Node, end_distance: float) -> void:
	for node in root.find_children("*", "GeometryInstance3D", true, false):
		var gi := node as GeometryInstance3D
		gi.visibility_range_end = end_distance
		gi.visibility_range_end_margin = 4.0
		gi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

static func instantiate_weapons_pack_part(part_name: String) -> Node3D:
	var pack := instantiate_gltf(WEAPONS_PACK)
	if pack == null:
		return null
	var part := pack.find_child(part_name, true, false) as Node3D
	if part == null:
		pack.free()
		push_warning("GLTFAssetLoader: weapons pack part not found: %s" % part_name)
		return null
	var holder := Node3D.new()
	holder.name = part_name.replace(" ", "_")
	var dup := part.duplicate() as Node3D
	dup.position = Vector3.ZERO
	holder.add_child(dup)
	pack.free()
	return holder

static func instantiate_mosin_viewmodel() -> Node3D:
	return instantiate_gltf(MOSIN_VIEWMODEL)

## First-person arms rig (62 bones). The FBX ships untextured; apply the
## downloaded diffuse texture so the hands are not plain white.
static func instantiate_fps_arms() -> Node3D:
	if not ResourceLoader.exists(FPS_ARMS):
		return null
	var packed := load(FPS_ARMS) as PackedScene
	if packed == null:
		return null
	var arms := packed.instantiate() as Node3D
	if arms == null:
		return null
	arms.name = "FPSArms"
	if ResourceLoader.exists(FPS_ARMS_TEXTURE):
		var texture := load(FPS_ARMS_TEXTURE) as Texture2D
		if texture != null:
			var material := StandardMaterial3D.new()
			material.albedo_texture = texture
			material.roughness = 0.85
			for node in arms.find_children("*", "MeshInstance3D", true, false):
				(node as MeshInstance3D).material_override = material
	return arms

static func instantiate_german_soldier() -> Node3D:
	var root := Node3D.new()
	root.name = "GermanSoldierVisual"
	var raw := instantiate_gltf("res://assets/library/characters/german/wehrmacht_soldier/scene.gltf")
	if raw != null:
		raw.name = "Model"
		# Model is 2.0 m tall centred on its origin and faces +Z; scale to
		# ~1.8 m, feet at local y=-0.85 (Visual root sits at y=0.85), and
		# turn it to face -Z like the rest of the enemy rig.
		raw.scale = Vector3(0.9, 0.9, 0.9)
		raw.position = Vector3(0, 0.05, 0)
		raw.rotation.y = PI
		root.add_child(raw)
		_apply_visibility_range(root, 58.0)
		return root
	root.free()
	return null

## Phase 11: owner's Meshy 6 Lite Soviet teammate (CC BY 4.0),
## decimated to ~10k faces with baked vertex-color uniform zones, so
## it loads at runtime with no editor-import dependency and is not gray.
static func instantiate_soviet_teammate() -> Node3D:
	var root := Node3D.new()
	root.name = "SovietTeammateVisual"
	var raw := instantiate_gltf("res://assets/library/characters/soviet/teammate_soldier/soviet_teammate.glb")
	if raw != null:
		raw.name = "Model"
		# Model is 1.90 m tall centred on origin, faces +Z; scale to
		# ~1.80 m, feet at y=0, turn to face -Z.
		raw.scale = Vector3.ONE * 0.947
		raw.position = Vector3(0, 0.90, 0)
		raw.rotation.y = PI
		root.add_child(raw)
		_apply_visibility_range(root, 58.0)
		return root
	root.free()
	return null

## Phase 12: CC0 vintage fighter (mint.gg) scaled to ~10.5 m span.
## The raw model nose points +Z (tail fin at -Z, verified from mesh
## bounds), while flight code orients -Z along velocity, so the model
## must be turned PI or the plane flies tail-first.
static func instantiate_fighter_plane() -> Node3D:
	var root := Node3D.new()
	root.name = "FighterPlaneVisual"
	var raw := instantiate_gltf("res://assets/library/vehicles/aircraft/vintage_fighter_plane.glb")
	if raw != null:
		raw.name = "Model"
		raw.scale = Vector3.ONE * 5.5
		raw.rotation.y = PI
		root.add_child(raw)
		return root
	root.free()
	return null

## Phase 12: CC BY 4.0 anti-aircraft gun (polyfork.dev), real-world
## scale, barrel along +Z turned to face -Z.
static func instantiate_aa_gun() -> Node3D:
	var root := Node3D.new()
	root.name = "AAGunVisual"
	var raw := instantiate_gltf("res://assets/library/weapons/aa_gun/anti_aircraft_gun.glb")
	if raw != null:
		raw.name = "Model"
		raw.rotation.y = PI
		root.add_child(raw)
		return root
	root.free()
	return null

static func instantiate_panzer_i() -> Node3D:
	var root := Node3D.new()
	root.name = "PanzerI"
	var raw := instantiate_gltf("res://assets/library/vehicles/tanks/pzkpfw_i_ausf_a/scene.gltf")
	if raw != null:
		raw.name = "Model"
		# Raw model spans ~40 m; scale to the historical ~4.2 m length.
		raw.scale = Vector3(0.105, 0.105, 0.105)
		root.add_child(raw)
		_apply_visibility_range(root, 68.0)
		return root
	root.free()
	return null

static func instantiate_crashed_hs129() -> Node3D:
	var root := Node3D.new()
	root.name = "CrashedHs129"
	var raw := instantiate_gltf("res://assets/library/vehicles/destroyed_vehicles/crashed_hs129/scene.gltf")
	if raw != null:
		raw.name = "Model"
		# Raw model spans ~1.8 m; scale to an ~11 m fuselage and tilt it
		# into a crashed attitude.
		raw.scale = Vector3(6.0, 6.0, 6.0)
		raw.rotation_degrees = Vector3(-6, 0, 10)
		root.add_child(raw)
		_apply_visibility_range(root, 68.0)
		return root
	root.free()
	return null

static func instantiate_city_ruins() -> Node3D:
	var root := Node3D.new()
	root.name = "CityRuinsFacade"
	var raw := instantiate_gltf("res://assets/library/environment/rubble/city_ruins_environment/scene.gltf")
	if raw != null:
		raw.name = "Model"
		# Raw environment spans ~300 m; scale down to a street facade.
		raw.scale = Vector3(0.035, 0.035, 0.035)
		root.add_child(raw)
		_apply_visibility_range(root, 68.0)
		return root
	root.free()
	return null

static func instantiate_stick_grenades() -> Node3D:
	var root := Node3D.new()
	root.name = "GermanGrenadeCrate"
	var raw := instantiate_gltf("res://assets/library/weapons/german/german_stick_grenades_pack.glb")
	if raw != null:
		raw.name = "Model"
		raw.scale = Vector3(0.04, 0.04, 0.04)
		root.add_child(raw)
		_apply_visibility_range(root, 68.0)
		return root
	root.free()
	return null
