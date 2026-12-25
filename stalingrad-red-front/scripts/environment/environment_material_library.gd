extends RefCounted
class_name EnvironmentMaterialLibrary
## Shared, opaque materials for the battlefield.
##
## Phase 10.1: materials are built in code and their textures are loaded
## straight from the source JPG/PNG files with Image.load_from_file().
## The previous .tres materials referenced imported textures
## (res://.godot/imported/*.ctex); on a fresh clone/pull run directly
## with `godot --path ...` (no editor import step) those .ctex files do
## not exist, every texture failed to load, and the whole environment
## rendered white/grey. Loading the source images at runtime makes a
## fresh pull + direct run show the real textures with no editor step.
## The .tres files under resources/environment/materials/ remain as the
## editor-side reference definitions with identical values.

const TEX_DIR := "res://assets/textures/environment/"
const POLYHAVEN_DIR := TEX_DIR + "polyhaven/"

## id -> [albedo_color, roughness, metallic, diffuse_path, normal_path, uv1_scale]
const SPECS: Dictionary = {
	&"earth": [Color(0.52, 0.5, 0.46), 0.96, 0.0, POLYHAVEN_DIR + "burned_ground_01_Diffuse.jpg", POLYHAVEN_DIR + "burned_ground_01_nor_gl.jpg", Vector3(10, 20, 1)],
	&"mud": [Color(1.18, 1.12, 1.02), 0.94, 0.0, TEX_DIR + "mud_surface.png", TEX_DIR + "mud_normal.png", Vector3(14, 14, 1)],
	&"road": [Color(0.62, 0.6, 0.57), 0.96, 0.0, POLYHAVEN_DIR + "road_damaged_Diffuse.jpg", POLYHAVEN_DIR + "road_damaged_nor_gl.jpg", Vector3(3, 30, 1)],
	&"brick": [Color(0.92, 0.88, 0.84), 0.96, 0.0, POLYHAVEN_DIR + "broken_brick_wall_Diffuse.jpg", POLYHAVEN_DIR + "broken_brick_wall_nor_gl.jpg", Vector3(3, 3, 1)],
	&"brick_dark": [Color(0.62, 0.58, 0.55), 0.96, 0.0, POLYHAVEN_DIR + "factory_brick_Diffuse.jpg", POLYHAVEN_DIR + "factory_brick_nor_gl.jpg", Vector3(3, 3, 1)],
	&"concrete": [Color(0.95, 0.93, 0.9), 0.96, 0.0, POLYHAVEN_DIR + "cracked_concrete_wall_Diffuse.jpg", POLYHAVEN_DIR + "cracked_concrete_wall_nor_gl.jpg", Vector3(2.5, 2.5, 1)],
	&"dark_concrete": [Color(0.55, 0.53, 0.5), 0.96, 0.0, POLYHAVEN_DIR + "damaged_plaster_Diffuse.jpg", POLYHAVEN_DIR + "damaged_plaster_nor_gl.jpg", Vector3(2.5, 2.5, 1)],
	&"wood": [Color(1.22, 1.16, 1.06), 0.92, 0.0, TEX_DIR + "timber_surface.png", TEX_DIR + "timber_normal.png", Vector3(3, 3, 1)],
	&"weathered_wood": [Color(0.92, 0.9, 0.84), 0.94, 0.0, TEX_DIR + "timber_surface.png", TEX_DIR + "timber_normal.png", Vector3(3, 3, 1)],
	&"metal": [Color(0.27, 0.29, 0.27), 0.72, 0.08, "", "", Vector3.ONE],
	&"rusted_metal": [Color(0.78, 0.56, 0.42), 0.82, 0.25, TEX_DIR + "mud_surface.png", TEX_DIR + "mud_normal.png", Vector3(3, 3, 1)],
	&"rubble": [Color(0.9, 0.87, 0.83), 0.96, 0.0, POLYHAVEN_DIR + "rubble_Diffuse.jpg", POLYHAVEN_DIR + "rubble_nor_gl.jpg", Vector3(2, 2, 1)],
	&"plaster": [Color(0.82, 0.79, 0.74), 0.96, 0.0, POLYHAVEN_DIR + "damaged_plaster_Diffuse.jpg", POLYHAVEN_DIR + "damaged_plaster_nor_gl.jpg", Vector3(2.5, 2.5, 1)],
	&"factory_brick": [Color(0.95, 0.9, 0.86), 0.96, 0.0, POLYHAVEN_DIR + "factory_brick_Diffuse.jpg", POLYHAVEN_DIR + "factory_brick_nor_gl.jpg", Vector3(3, 3, 1)],
	&"burned": [Color(0.45, 0.42, 0.4), 0.96, 0.0, POLYHAVEN_DIR + "burned_ground_01_Diffuse.jpg", POLYHAVEN_DIR + "burned_ground_01_nor_gl.jpg", Vector3(3, 3, 1)],
	&"window_dark": [Color(0.07, 0.09, 0.11), 0.28, 0.1, "", "", Vector3.ONE],
	&"dark": [Color(0.13, 0.12, 0.11), 0.9, 0.05, "", "", Vector3.ONE],
	&"poster_red": [Color(0.55, 0.14, 0.10), 0.95, 0.0, "", "", Vector3.ONE],
	&"poster_cream": [Color(0.82, 0.76, 0.62), 0.95, 0.0, "", "", Vector3.ONE],
	&"puddle": [Color(0.2, 0.27, 0.33), 0.06, 0.0, "", "", Vector3.ONE],
	&"olive": [Color(0.30, 0.34, 0.22), 0.9, 0.02, "", "", Vector3.ONE],
	&"water": [Color(1.35, 1.4, 1.4), 0.18, 0.0, TEX_DIR + "water_surface.png", TEX_DIR + "water_normal.png", Vector3(4, 8, 1)],
}

static var _materials: Dictionary = {}
static var _textures: Dictionary = {}


## Runtime texture load that works without the editor import cache.
static func load_texture_runtime(path: String) -> Texture2D:
	return _load_texture(path)


## True when the editor/export import cache for this texture is present,
## so load() will succeed without error spam on a fresh clone.
static func _imported_cache_exists(path: String) -> bool:
	var import_path := path + ".import"
	if not FileAccess.file_exists(import_path):
		return false
	var config := ConfigFile.new()
	if config.load(import_path) != OK:
		return false
	var dest: String = config.get_value("remap", "path", "")
	return not dest.is_empty() and FileAccess.file_exists(dest)


static func _load_texture(path: String) -> Texture2D:
	if path.is_empty():
		return null
	if _textures.has(path):
		return _textures[path]
	var texture: Texture2D = null
	# Prefer the imported resource when it exists (editor/export builds);
	# fall back to decoding the source image so a fresh clone run
	# directly, without an editor import, still shows the texture.
	if _imported_cache_exists(path):
		texture = load(path) as Texture2D
	if texture == null:
		var image := Image.load_from_file(ProjectSettings.globalize_path(path))
		if image != null and not image.is_empty():
			image.generate_mipmaps()
			texture = ImageTexture.create_from_image(image)
			texture.resource_path = path
	if texture == null and ResourceLoader.exists(path):
		# Exported builds ship the imported texture inside the .pck
		# without the source image or .import file beside it.
		texture = load(path) as Texture2D
	if texture == null:
		push_warning("EnvironmentMaterialLibrary: texture failed to load: %s" % path)
	_textures[path] = texture
	return texture


static func get_material(material_id: StringName) -> StandardMaterial3D:
	if _materials.has(material_id):
		return _materials[material_id]
	var spec: Array = SPECS.get(material_id, [])
	if spec.is_empty():
		return null
	var material := StandardMaterial3D.new()
	material.resource_name = String(material_id)
	material.albedo_color = spec[0]
	material.roughness = spec[1]
	material.metallic = spec[2]
	var diffuse := _load_texture(spec[3])
	if diffuse != null:
		material.albedo_texture = diffuse
	var normal := _load_texture(spec[4])
	if normal != null:
		material.normal_enabled = true
		material.normal_texture = normal
		material.normal_scale = 0.75
	# (Roughness-from-diffuse was tried overnight and removed: the
	# red channel of the ground/road diffuse is ~0.4, which turned
	# the street glossy white under the sun.)
	material.uv1_scale = spec[5]
	material.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_materials[material_id] = material
	return material
