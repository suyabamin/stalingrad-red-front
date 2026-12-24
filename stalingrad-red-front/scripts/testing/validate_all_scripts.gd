extends Node
func _ready() -> void:
	var paths: Array[String] = []
	_collect("res://scripts", paths)
	var bad: Array[String] = []
	for p in paths:
		if load(p) == null:
			bad.append(p)
	print("SCRIPT VALIDATION: %d scripts, %d failed" % [paths.size(), bad.size()])
	for b in bad:
		print("FAILED ", b)
	get_tree().quit(0)
func _collect(dir_path: String, out: Array[String]) -> void:
	var dir := DirAccess.open(dir_path)
	if dir == null:
		return
	dir.list_dir_begin()
	var name := dir.get_next()
	while name != "":
		var full := dir_path + "/" + name
		if dir.current_is_dir():
			_collect(full, out)
		elif name.ends_with(".gd"):
			out.append(full)
		name = dir.get_next()
	dir.list_dir_end()
