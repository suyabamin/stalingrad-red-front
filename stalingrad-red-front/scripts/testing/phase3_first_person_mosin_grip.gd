extends Node3D

const ARMS_FBX := "res://assets/library/incoming_downloads/first_person_arms/fps arms/FPS ARMS RIG 1.fbx"
const ARMS_TEX := "res://assets/library/incoming_downloads/first_person_arms/fps arms/new_diff.png"
const MOSIN_GLB := "res://assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly.glb"

const MOSIN_4K_ALBEDO := "res://assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly_0.png"
const MOSIN_4K_ROUGH := "res://assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly_1.png"
const MOSIN_4K_NORMAL := "res://assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly_2.png"

const MOSIN_2K_ALBEDO := "res://assets/library/readiness_candidates/mosin_nagant/2k/mosin_nagant_lowpoly_0.png"
const MOSIN_2K_ROUGH := "res://assets/library/readiness_candidates/mosin_nagant/2k/mosin_nagant_lowpoly_1.png"
const MOSIN_2K_NORMAL := "res://assets/library/readiness_candidates/mosin_nagant/2k/mosin_nagant_lowpoly_2.png"

const MOSIN_1K_ALBEDO := "res://assets/library/readiness_candidates/mosin_nagant/1k/mosin_nagant_lowpoly_0.png"
const MOSIN_1K_ROUGH := "res://assets/library/readiness_candidates/mosin_nagant/1k/mosin_nagant_lowpoly_1.png"
const MOSIN_1K_NORMAL := "res://assets/library/readiness_candidates/mosin_nagant/1k/mosin_nagant_lowpoly_2.png"

const OUTPUT_DIR := "res://docs/asset_readiness_previews/phase3/recovery_step4"

enum PoseMode {
	READY_HOLD,
	IRON_SIGHTS
}

var camera: Camera3D
var stage: Node3D
var viewmodel_mount: Node3D
var arms_root: Node3D
var arms_skeleton: Skeleton3D
var mosin_root: Node3D
var mosin_mesh_inst: MeshInstance3D
var mosin_mat: StandardMaterial3D

# Bone indices
var idx_r_clavicle := -1
var idx_r_upper_arm := -1
var idx_r_forearm := -1
var idx_r_hand_ctrl := -1
var idx_r_hand := -1

var idx_l_clavicle := -1
var idx_l_upper_arm := -1
var idx_l_forearm := -1
var idx_l_hand_ctrl := -1
var idx_l_hand := -1

# Finger bone groups
var r_thumb_bones: Array[int] = []
var r_index_bones: Array[int] = []
var r_middle_bones: Array[int] = []
var r_ring_bones: Array[int] = []
var r_pinky_bones: Array[int] = []

var l_thumb_bones: Array[int] = []
var l_index_bones: Array[int] = []
var l_middle_bones: Array[int] = []
var l_ring_bones: Array[int] = []
var l_pinky_bones: Array[int] = []

# Cached base transforms for drift checks
var initial_bone_transforms: Dictionary = {}

func _ready() -> void:
	call_deferred("_run_pipeline")

func _run_pipeline() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUTPUT_DIR))
	_setup_environment()
	_setup_viewmodel()
	_cache_bones()
	
	# Initial ready hold
	_apply_pose(PoseMode.READY_HOLD)
	_cache_initial_transforms()
	
	# Run stability and drift verification
	print("--- PHASE 3 RECOVERY STEP 4: VERIFYING GRIP STABILITY & DRIFT ---")
	_verify_stability_and_drift()
	
	# Execute screenshot capture sequence
	print("--- BEGINNING SCREENSHOT CAPTURE AT 1280x720 ---")
	_capture_sequence()

func _setup_environment() -> void:
	stage = Node3D.new()
	stage.name = "PrototypeStage"
	add_child(stage)
	
	# WorldEnvironment with clean lighting
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.12, 0.14, 0.17)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.72, 0.74, 0.78)
	env.ambient_light_energy = 0.85
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	
	var we := WorldEnvironment.new()
	we.environment = env
	stage.add_child(we)
	
	# Directional key light (sun)
	var key_light := DirectionalLight3D.new()
	key_light.rotation_degrees = Vector3(-35.0, -32.0, 0.0)
	key_light.light_energy = 1.25
	key_light.light_color = Color(1.0, 0.98, 0.94)
	key_light.shadow_enabled = true
	stage.add_child(key_light)
	
	# Fill light (soft blue-grey ground bounce)
	var fill_light := DirectionalLight3D.new()
	fill_light.rotation_degrees = Vector3(45.0, 145.0, 0.0)
	fill_light.light_energy = 0.65
	fill_light.light_color = Color(0.82, 0.86, 0.92)
	stage.add_child(fill_light)
	
	# Camera
	camera = Camera3D.new()
	camera.name = "PrototypeCamera"
	camera.fov = 68.0
	camera.near = 0.02
	camera.far = 100.0
	camera.current = true
	stage.add_child(camera)
	
	# Viewmodel mount is added to stage directly (not camera child)
	# so camera can move freely for close-up inspection shots
	viewmodel_mount = Node3D.new()
	viewmodel_mount.name = "ViewmodelMount"
	stage.add_child(viewmodel_mount)

func _setup_viewmodel() -> void:
	# Load and instance arms FBX
	var arms_scene := load(ARMS_FBX) as PackedScene
	arms_root = arms_scene.instantiate() as Node3D
	arms_root.name = "FirstPersonArms"
	viewmodel_mount.add_child(arms_root)
	
	# Find skeleton and mesh
	arms_skeleton = arms_root.find_child("*Skeleton*", true, false) as Skeleton3D
	var arms_mesh_inst: MeshInstance3D = arms_root.find_child("caucasian_male_1_Body", true, false) as MeshInstance3D
	
	# Apply diffuse texture to arms
	if arms_mesh_inst:
		var arms_tex := load(ARMS_TEX) as Texture2D
		var skin_mat := StandardMaterial3D.new()
		skin_mat.resource_name = "ArmsSkin"
		skin_mat.albedo_texture = arms_tex
		skin_mat.roughness = 0.72
		skin_mat.metallic_specular = 0.25
		skin_mat.cull_mode = BaseMaterial3D.CULL_BACK
		arms_mesh_inst.material_override = skin_mat
	
	# Load and instance Mosin-Nagant GLB
	var mosin_scene := load(MOSIN_GLB) as PackedScene
	mosin_root = mosin_scene.instantiate() as Node3D
	mosin_root.name = "MosinNagant"
	viewmodel_mount.add_child(mosin_root)
	
	# Find Mosin mesh instance
	mosin_mesh_inst = mosin_root.find_child("MosinNagant_Mosin_0", true, false) as MeshInstance3D
	if mosin_mesh_inst:
		var orig_mat := mosin_mesh_inst.get_active_material(0)
		if orig_mat is StandardMaterial3D:
			mosin_mat = orig_mat.duplicate()
		else:
			mosin_mat = StandardMaterial3D.new()
			mosin_mat.albedo_texture = load(MOSIN_4K_ALBEDO)
			mosin_mat.roughness_texture = load(MOSIN_4K_ROUGH)
			mosin_mat.metallic_texture = load(MOSIN_4K_ROUGH)
			mosin_mat.normal_texture = load(MOSIN_4K_NORMAL)
			mosin_mat.normal_enabled = true
		mosin_mesh_inst.material_override = mosin_mat

func _cache_bones() -> void:
	idx_r_clavicle = arms_skeleton.find_bone("clavicle.R")
	idx_r_upper_arm = arms_skeleton.find_bone("upper_arm.R")
	idx_r_forearm = arms_skeleton.find_bone("forearm.R")
	idx_r_hand_ctrl = arms_skeleton.find_bone("hand.R.control")
	idx_r_hand = arms_skeleton.find_bone("hand.R")
	
	idx_l_clavicle = arms_skeleton.find_bone("clavicle.L")
	idx_l_upper_arm = arms_skeleton.find_bone("upper_arm.L")
	idx_l_forearm = arms_skeleton.find_bone("forearm.L")
	idx_l_hand_ctrl = arms_skeleton.find_bone("hand.L.control")
	idx_l_hand = arms_skeleton.find_bone("hand.L")
	
	# Right fingers
	for n in ["thumb.01.R", "thumb.02.R", "thumb.03.R", "thumb.03.R_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: r_thumb_bones.append(b)
	for n in ["f_index.01.R", "f_index.02.R", "f_index.03.R", "f_index.03.R_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: r_index_bones.append(b)
	for n in ["f_middle.01.R", "f_middle.02.R", "f_middle.03.R", "f_middle.03.R_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: r_middle_bones.append(b)
	for n in ["f_ring.01.R", "f_ring.02.R", "f_ring.03.R", "f_ring.03.R_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: r_ring_bones.append(b)
	for n in ["f_pinky.01.R", "f_pinky.02.R", "f_pinky.03.R", "f_pinky.03.R_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: r_pinky_bones.append(b)
	
	# Left fingers
	for n in ["thumb.01.L", "thumb.02.L", "thumb.03.L", "thumb.03.L_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: l_thumb_bones.append(b)
	for n in ["f_index.01.L", "f_index.02.L", "f_index.03.L", "f_index.03.L_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: l_index_bones.append(b)
	for n in ["f_middle.01.L", "f_middle.02.L", "f_middle.03.L", "f_middle.03.L_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: l_middle_bones.append(b)
	for n in ["f_ring.01.L", "f_ring.02.L", "f_ring.03.L", "f_ring.03.L_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: l_ring_bones.append(b)
	for n in ["f_pinky.01.L", "f_pinky.02.L", "f_pinky.03.L", "f_pinky.03.L_end"]:
		var b := arms_skeleton.find_bone(n)
		if b >= 0: l_pinky_bones.append(b)

func _cache_initial_transforms() -> void:
	initial_bone_transforms.clear()
	for b in range(arms_skeleton.get_bone_count()):
		initial_bone_transforms[b] = arms_skeleton.get_bone_global_pose(b)

func _apply_pose(mode: PoseMode) -> void:
	arms_skeleton.reset_bone_poses()
	
	# Arms root placement in viewmodel mount
	# Rotate 180 deg around Y so the arms rig faces forward along -Z (the camera view direction)
	# Shoulders sit naturally below and slightly behind the camera eye
	var arms_rot := Basis.from_euler(Vector3(0.0, deg_to_rad(180.0), 0.0))
	arms_root.transform = Transform3D(arms_rot, Vector3(0.0, -0.22, 0.05))
	
	if mode == PoseMode.READY_HOLD:
		# Standing ready hold:
		# Right-biased viewmodel, natural forward rifle cant, framed cleanly within 1280x720
		var mosin_pos := Vector3(0.125, -0.080, -0.500)
		var mosin_rot := Vector3(deg_to_rad(2.0), deg_to_rad(-2.0), deg_to_rad(-2.5))
		mosin_root.transform = Transform3D(Basis.from_euler(mosin_rot), mosin_pos)
	elif mode == PoseMode.IRON_SIGHTS:
		# ADS / Iron sights:
		# Centered directly along camera line of sight (rear notch at X=640, front post centered)
		var mosin_pos := Vector3(0.000, -0.118, -0.340)
		var mosin_rot := Vector3(deg_to_rad(0.0), deg_to_rad(0.0), deg_to_rad(0.0))
		mosin_root.transform = Transform3D(Basis.from_euler(mosin_rot), mosin_pos)
	
	_solve_grips()
	arms_skeleton.force_update_all_bone_transforms()

func _solve_grips() -> void:
	# Right hand grip at stock wrist behind trigger guard
	var r_grip_local := Vector3(0.005, -0.052, 0.205)
	var r_grip_world := mosin_root.global_transform * r_grip_local
	
	# Left hand fore-end support under wooden stock
	var l_support_local := Vector3(-0.002, -0.022, -0.185)
	var l_support_world := mosin_root.global_transform * l_support_local
	
	# Transform world points into Skeleton3D space
	var skel_inv := arms_skeleton.global_transform.affine_inverse()
	var r_target_skel := skel_inv * r_grip_world
	var l_target_skel := skel_inv * l_support_world
	
	# Orient right hand around pistol grip:
	var r_hand_basis_world := mosin_root.global_basis * Basis.from_euler(Vector3(deg_to_rad(15.0), deg_to_rad(-20.0), deg_to_rad(85.0)))
	var r_hand_basis_skel := (arms_skeleton.global_basis.inverse() * r_hand_basis_world).orthonormalized()
	arms_skeleton.set_bone_global_pose_override(idx_r_hand_ctrl, Transform3D(r_hand_basis_skel, r_target_skel), 1.0, true)
	
	# Orient left hand to cup under fore-end wood stock:
	var l_hand_basis_world := mosin_root.global_basis * Basis.from_euler(Vector3(deg_to_rad(-25.0), deg_to_rad(18.0), deg_to_rad(-82.0)))
	var l_hand_basis_skel := (arms_skeleton.global_basis.inverse() * l_hand_basis_world).orthonormalized()
	arms_skeleton.set_bone_global_pose_override(idx_l_hand_ctrl, Transform3D(l_hand_basis_skel, l_target_skel), 1.0, true)
	
	# Solve 2-bone IK for Right Arm
	var r_shoulder_skel := arms_skeleton.get_bone_global_rest(idx_r_upper_arm).origin
	var r_elbow_hint := r_shoulder_skel + Vector3(1.2, -2.5, 0.8)
	var r_elbow_skel := _solve_two_bone(r_shoulder_skel, r_target_skel, 2.5919, 2.6717, r_elbow_hint)
	var r_upper_basis := _basis_look_at(r_shoulder_skel, r_elbow_skel, Vector3.UP)
	var r_fore_basis := _basis_look_at(r_elbow_skel, r_target_skel, Vector3.UP)
	arms_skeleton.set_bone_global_pose_override(idx_r_upper_arm, Transform3D(r_upper_basis, r_shoulder_skel), 1.0, true)
	arms_skeleton.set_bone_global_pose_override(idx_r_forearm, Transform3D(r_fore_basis, r_elbow_skel), 1.0, true)
	
	# Solve 2-bone IK for Left Arm
	var l_shoulder_skel := arms_skeleton.get_bone_global_rest(idx_l_upper_arm).origin
	var l_elbow_hint := l_shoulder_skel + Vector3(-1.2, -2.5, 0.8)
	var l_elbow_skel := _solve_two_bone(l_shoulder_skel, l_target_skel, 2.5919, 2.6717, l_elbow_hint)
	var l_upper_basis := _basis_look_at(l_shoulder_skel, l_elbow_skel, Vector3.UP)
	var l_fore_basis := _basis_look_at(l_elbow_skel, l_target_skel, Vector3.UP)
	arms_skeleton.set_bone_global_pose_override(idx_l_upper_arm, Transform3D(l_upper_basis, l_shoulder_skel), 1.0, true)
	arms_skeleton.set_bone_global_pose_override(idx_l_forearm, Transform3D(l_fore_basis, l_elbow_skel), 1.0, true)
	
	_curl_all_fingers()

func _curl_all_fingers() -> void:
	# RIGHT HAND FINGERS:
	# Thumb: wraps over top of stock
	for i in range(r_thumb_bones.size()):
		var b := r_thumb_bones[i]
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(28.0 + i * 12.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	# Index finger: extended along trigger guard, curling slightly at trigger
	for i in range(r_index_bones.size()):
		var b := r_index_bones[i]
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl_deg := 18.0 if i == 0 else (30.0 if i == 1 else 35.0)
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(curl_deg))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	# Middle, Ring, Pinky: wrapped firmly around the stock wrist
	for b in r_middle_bones:
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(45.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	for b in r_ring_bones:
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(48.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	for b in r_pinky_bones:
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(52.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	# LEFT HAND FINGERS:
	# Left thumb: rests along the top-left edge of the fore-end wood
	for i in range(l_thumb_bones.size()):
		var b := l_thumb_bones[i]
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(15.0 + i * 8.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	# Left index, middle, ring, pinky: cupping upwards around the wood stock
	for b in l_index_bones:
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(32.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	for b in l_middle_bones:
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(36.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	for b in l_ring_bones:
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(38.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)
	
	for b in l_pinky_bones:
		var rest_q := arms_skeleton.get_bone_rest(b).basis.get_rotation_quaternion()
		var curl := rest_q * Quaternion(Vector3(1, 0, 0), deg_to_rad(40.0))
		arms_skeleton.set_bone_pose_rotation(b, curl)

func _solve_two_bone(root_pos: Vector3, target_pos: Vector3, len1: float, len2: float, hint_pos: Vector3) -> Vector3:
	var to_target := target_pos - root_pos
	var d := to_target.length()
	d = clampf(d, 0.001, len1 + len2 - 0.002)
	
	var cos_alpha := (len1 * len1 + d * d - len2 * len2) / (2.0 * len1 * d)
	cos_alpha = clampf(cos_alpha, -1.0, 1.0)
	var alpha := acos(cos_alpha)
	
	var target_dir := to_target.normalized()
	var hint_vec := hint_pos - root_pos
	var plane_normal := target_dir.cross(hint_vec).normalized()
	if plane_normal.length_squared() < 0.001:
		plane_normal = target_dir.cross(Vector3.UP).normalized()
	
	var bend_dir := plane_normal.cross(target_dir).normalized()
	var elbow_dir := (target_dir * cos(alpha) + bend_dir * sin(alpha)).normalized()
	return root_pos + elbow_dir * len1

func _basis_look_at(from: Vector3, to: Vector3, up_hint: Vector3) -> Basis:
	var y_axis := (to - from).normalized()
	var z_axis := y_axis.cross(up_hint).normalized()
	if z_axis.length_squared() < 0.001:
		z_axis = y_axis.cross(Vector3.RIGHT).normalized()
	var x_axis := y_axis.cross(z_axis).normalized()
	return Basis(x_axis, y_axis, z_axis)

func _verify_stability_and_drift() -> void:
	var max_drift := 0.0
	
	# Perform 10 cycles alternating between READY_HOLD and IRON_SIGHTS
	for cycle in range(10):
		_apply_pose(PoseMode.IRON_SIGHTS)
		_apply_pose(PoseMode.READY_HOLD)
	
	for b in initial_bone_transforms.keys():
		var init_t: Transform3D = initial_bone_transforms[b]
		var curr_t := arms_skeleton.get_bone_global_pose(b)
		
		var pos_dev := init_t.origin.distance_to(curr_t.origin) * 1000.0 # mm
		var rot_dev := init_t.basis.get_rotation_quaternion().angle_to(curr_t.basis.get_rotation_quaternion())
		if pos_dev > max_drift:
			max_drift = pos_dev
		if rot_dev > max_drift:
			max_drift = rot_dev
	
	print("RESULT: Maximum cumulative drift across 10 pose transitions: %f mm" % max_drift)

func _set_mosin_textures(level: String) -> void:
	if not mosin_mat:
		return
	if level == "4k":
		mosin_mat.albedo_texture = load(MOSIN_4K_ALBEDO)
		mosin_mat.roughness_texture = load(MOSIN_4K_ROUGH)
		mosin_mat.metallic_texture = load(MOSIN_4K_ROUGH)
		mosin_mat.normal_texture = load(MOSIN_4K_NORMAL)
	elif level == "2k":
		mosin_mat.albedo_texture = load(MOSIN_2K_ALBEDO)
		mosin_mat.roughness_texture = load(MOSIN_2K_ROUGH)
		mosin_mat.metallic_texture = load(MOSIN_2K_ROUGH)
		mosin_mat.normal_texture = load(MOSIN_2K_NORMAL)
	elif level == "1k":
		mosin_mat.albedo_texture = load(MOSIN_1K_ALBEDO)
		mosin_mat.roughness_texture = load(MOSIN_1K_ROUGH)
		mosin_mat.metallic_texture = load(MOSIN_1K_ROUGH)
		mosin_mat.normal_texture = load(MOSIN_1K_NORMAL)
	mosin_mat.normal_enabled = true

func _capture_sequence() -> void:
	for i in range(3):
		await get_tree().process_frame
	
	# 1. Full first-person Mosin hold
	_apply_pose(PoseMode.READY_HOLD)
	camera.transform = Transform3D.IDENTITY
	camera.fov = 68.0
	viewmodel_mount.transform = Transform3D.IDENTITY
	_set_mosin_textures("2k")
	await _capture_frame("1_full_first_person_mosin_hold.png")
	
	# 2. Right-hand grip close-up
	# Focus camera on right hand wrapped around pistol grip and trigger
	var r_hand_world := mosin_root.global_transform * Vector3(0.005, -0.052, 0.205)
	camera.fov = 30.0
	camera.look_at_from_position(r_hand_world + Vector3(0.16, 0.08, 0.24), r_hand_world, Vector3.UP)
	await _capture_frame("2_right_hand_grip_closeup.png")
	
	# 3. Left-hand fore-end support close-up
	# Focus camera on left hand cupping wooden fore-end
	var l_hand_world := mosin_root.global_transform * Vector3(-0.002, -0.022, -0.185)
	camera.fov = 30.0
	camera.look_at_from_position(l_hand_world + Vector3(-0.18, 0.08, 0.22), l_hand_world, Vector3.UP)
	await _capture_frame("3_left_hand_support_closeup.png")
	
	# 4. Iron-sight alignment
	# Switch to ADS pose and look straight down the barrel through notch & front post
	_apply_pose(PoseMode.IRON_SIGHTS)
	camera.transform = Transform3D.IDENTITY
	camera.fov = 48.0
	await _capture_frame("4_iron_sight_alignment.png")
	
	# 5. Camera yaw/pitch stability
	# Return to ready hold, rotate camera by yaw +14 deg, pitch -7 deg, viewmodel follows camera
	_apply_pose(PoseMode.READY_HOLD)
	camera.fov = 68.0
	var yaw_pitch_rot := Basis.from_euler(Vector3(deg_to_rad(-7.0), deg_to_rad(14.0), deg_to_rad(0.0)))
	camera.transform = Transform3D(yaw_pitch_rot, Vector3.ZERO)
	viewmodel_mount.transform = Transform3D(yaw_pitch_rot, Vector3.ZERO)
	await _capture_frame("5_camera_yaw_pitch_stability.png")
	
	# 6. Final 1280x720 gameplay-style view
	camera.transform = Transform3D.IDENTITY
	viewmodel_mount.transform = Transform3D.IDENTITY
	await _capture_frame("6_final_1280x720_gameplay_style_view.png")
	
	# Texture comparisons (Section 7)
	# Close-up on receiver and wood stock under 4K, 2K, and 1K
	camera.fov = 26.0
	var receiver_pos := mosin_root.global_position + Vector3(0.0, 0.0, -0.10)
	camera.look_at_from_position(receiver_pos + Vector3(0.14, 0.10, 0.32), receiver_pos, Vector3.UP)
	
	_set_mosin_textures("4k")
	await _capture_frame("7_texture_comparison_4k.png")
	
	_set_mosin_textures("2k")
	await _capture_frame("8_texture_comparison_2k.png")
	
	_set_mosin_textures("1k")
	await _capture_frame("9_texture_comparison_1k.png")
	
	print("--- STEP 4 CAPTURE COMPLETE ---")
	get_tree().quit()

func _capture_frame(filename: String) -> void:
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	if img != null:
		var full_path := ProjectSettings.globalize_path(OUTPUT_DIR.path_join(filename))
		var err := img.save_png(full_path)
		print("CAPTURED: %s (%dx%d) err=%d" % [filename, img.get_width(), img.get_height(), err])
	else:
		print("ERROR: Viewport image was null for %s" % filename)
