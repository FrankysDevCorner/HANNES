# Run with Game R4 using the composed fixture produced by HANNES_WORLD_COMPOSED_FIXTURE.
# godot --headless --path <game> --script <absolute path to this script> -- <absolute fixture ZIP>
extends SceneTree
const Importer = preload("res://scripts/world_importer.gd")
const Builder = preload("res://scripts/glb_builder.gd")
func _initialize() -> void:
	call_deferred("run")
func run() -> void:
	var importer := Importer.new()
	var builder := Builder.new()
	var data := importer.read_path(OS.get_cmdline_user_args()[0])
	if data.is_empty():
		push_error(importer.error)
		quit(1)
		return
	var candidate := builder.prepare(data)
	if candidate == null:
		push_error(builder.error)
		quit(1)
		return
	root.add_child(candidate)
	await physics_frame
	await physics_frame
	var ready := builder.complete()
	var meshes := candidate.get_node("Terrain").get_child_count()
	var buildings := candidate.get_node("Buildings").get_child_count()
	var bridges := candidate.get_node("Bridges").get_child_count()
	print("Studio world: ready=",ready," meshes=",meshes," buildings=",buildings," bridges=",bridges," warnings=",builder.warnings)
	quit(0 if ready and meshes == 64 and buildings == 2 and bridges == 2 else 1)
