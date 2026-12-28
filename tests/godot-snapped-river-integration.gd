extends SceneTree
const Importer = preload("res://scripts/world_importer.gd")
const GLBBuilder = preload("res://scripts/glb_builder.gd")
func _initialize() -> void:
	call_deferred("run")
func run() -> void:
	var importer := Importer.new()
	var builder := GLBBuilder.new()
	var data := importer.read_path("res://fixtures/snapped-river.zip")
	if data.is_empty() or data.rivers.size()!=1 or data.has("water_level"):
		push_error("Invalid river fixture")
		quit(1)
		return
	if data.rivers[0].points[0] != [0.5,0.0] or data.rivers[0].points[-1] != [0.5,1.0]:
		push_error("Incorrect imported endpoints")
		quit(1)
		return
	var candidate := builder.prepare(data)
	if candidate == null:
		quit(1)
		return
	root.add_child(candidate)
	await physics_frame
	await physics_frame
	if not builder.complete():
		quit(1)
		return
	var river: MeshInstance3D = candidate.get_node_or_null("Water/River_01")
	if river == null:
		push_error("Missing native river")
		quit(1)
		return
	var vertices: PackedVector3Array = river.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	var bounded := true
	var start := false
	var finish := false
	for v in vertices:
		bounded = bounded and v.is_finite() and absf(v.x)<=50.001 and absf(v.z)<=50.001
		start = start or absf(v.z+50.0)<0.001
		finish = finish or absf(v.z-50.0)<0.001
	print("SNAPPED RIVER: ",vertices.size()," vertices, bounded=",bounded,", source edge=",start,", mouth edge=",finish)
	candidate.free()
	await physics_frame
	quit(0 if bounded and start and finish else 1)
