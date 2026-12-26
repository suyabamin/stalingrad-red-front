extends Node
## Overnight polish check: shadows/quality tiers/adaptive governor,
## decimated models load, merged hands, real procedural textures.
var _pass := 0
var _fail := 0
func _check(cond: bool, label: String) -> void:
	if cond:
		_pass += 1
		print("PASS ", label)
	else:
		_fail += 1
		print("FAIL ", label)
func _ready() -> void:
	GameManager.selected_mission_id = "mission_01"
	var main: Node = load("res://scenes/main/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().process_frame
	var hud = main.get_node_or_null("HUD")
	if hud != null and hud.has_method("_on_start_mission_pressed"):
		hud.call("_on_start_mission_pressed")
	for i in 10:
		await get_tree().process_frame
	var sun := main.get_node_or_null("Sunlight") as DirectionalLight3D
	_check(sun != null and sun.shadow_enabled, "sun shadows on (Medium)")
	_check(main.get_node_or_null("SkyFill") != null, "cool sky fill light present")
	var batches := 0
	var casting_batches := 0
	for node in main.find_children("StaticBatch_*", "MeshInstance3D", true, false):
		batches += 1
		if (node as GeometryInstance3D).cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_OFF:
			casting_batches += 1
	_check(batches > 10 and casting_batches == batches, "static batches cast shadows (%d)" % batches)
	# Quality tiers: Low kills shadows/glow, Medium restores.
	SettingsManager.quality_index = 0
	SettingsManager.apply_all()
	_check(sun != null and not sun.shadow_enabled, "Low quality disables shadows")
	SettingsManager.quality_index = 1
	SettingsManager.apply_all()
	_check(sun != null and sun.shadow_enabled, "Medium quality restores shadows")
	_check(get_viewport().msaa_3d == Viewport.MSAA_DISABLED, "Medium quality MSAA off for UHD 620")
	# Adaptive governor state exists and scale is the tier scale.
	_check(absf(get_viewport().scaling_3d_scale - 0.65) < 0.01, "render scale 0.65 at Medium")
	# Decimated models present in scene (props + integrated + plane).
	_check(main.find_child("RoadBarrierA", true, false) != null, "decimated road barrier placed")
	_check(main.find_child("Integrated_t34", true, false) != null, "decimated T-34 placed")
	_check(main.find_child("EnemyPlane1", true, false) != null, "decimated fighter plane present")
	# Merged enemy holding arms: originals hidden, merged mesh visible.
	var enemy := main.find_child("HoldingArms", true, false)
	_check(enemy != null and enemy.find_child("MergedDetail_0", true, false) != null, "enemy arms merged")
	# Real procedural textures (not 1x1 placeholders).
	var mud := EnvironmentMaterialLibrary.load_texture_runtime("res://assets/textures/environment/mud_surface.png")
	_check(mud != null and mud.get_width() >= 256, "mud texture is real (%s)" % (mud.get_width() if mud != null else 0))
	var soft := EnvironmentMaterialLibrary.load_texture_runtime("res://assets/textures/environment/particle_soft.png")
	_check(soft != null and soft.get_width() >= 64, "soft particle texture is real")
	var cam := main.get_node_or_null("Player/Head/Camera3D") as Camera3D
	_check(cam != null and cam.far <= 200.0, "camera far capped")
	print("OVERNIGHT_CHECK %d/%d" % [_pass, _pass + _fail])
	get_tree().quit(1 if _fail > 0 else 0)
