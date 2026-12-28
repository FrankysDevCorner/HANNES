extends SceneTree

const EXPECTED := [
	{"id":"crate","position":Vector3(-30,-4,-30),"yaw":45.0,"scale":1.5},
	{"id":"crate","position":Vector3(-15,-4,-10),"yaw":-90.0,"scale":.75},
	{"id":"crate","position":Vector3(30,-4,20),"yaw":0.0,"scale":1.25},
	{"id":"crate","position":Vector3(15,-4,-25),"yaw":135.0,"scale":1.0}
]

func _initialize() -> void:
	call_deferred("run")

func verify(world: Node3D) -> bool:
	var assets := world.get_node_or_null("Assets")
	if assets==null or assets.get_child_count()!=EXPECTED.size():
		printerr("Incorrect asset count")
		return false
	for i in EXPECTED.size():
		var a := assets.get_child(i) as Node3D
		var e: Dictionary = EXPECTED[i]
		var col := a.get_node_or_null("Body/Collision") as CollisionShape3D
		var good: bool = a.get_meta("asset_id")==e.id and absf(float(a.get_meta("asset_scale"))-e.scale)<.001 and a.position.distance_to(e.position)<.02 and absf(angle_difference(a.rotation.y,deg_to_rad(e.yaw)))<.001 and col!=null and col.shape!=null and col.owner==world and a.owner==world
		if not good:
			printerr("Incorrect asset: ",a.name," at ",a.position)
			return false
		var meshes := a.find_children("*","MeshInstance3D",true,false)
		if meshes.is_empty() or meshes.any(func(mesh):return mesh.mesh==null or mesh.owner!=world):
			printerr("Missing editable mesh for ",e.id)
			return false
		print("Asset ",e.id," at ",a.position," yaw ",a.rotation_degrees.y," scale ",a.get_meta("asset_scale")," with ",meshes.size()," meshes and collision")
	# The crate's scaled collider must stop a downward ray on its top, not ground.
	await physics_frame
	await physics_frame
	var p := EXPECTED[0].position as Vector3
	var hit: Dictionary = world.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(p+Vector3.UP*5,p+Vector3.DOWN))
	if hit.is_empty() or not (hit.collider is StaticBody3D) or hit.collider.get_parent()!=assets.get_child(0) or absf(hit.position.y-(p.y+1.04*1.5))>.02:
		printerr("Crate collision did not match scaled mesh: ",hit)
		return false
	return true

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size()==1 and args[0]=="standalone":
		var scene := load("res://world.scn") as PackedScene
		if scene==null:
			quit(1)
			return
		var world := scene.instantiate()
		root.add_child(world)
		if not await verify(world):
			quit(1)
			return
		print("PASS: standalone Asset Placement positions, rotations, scale and collision")
		quit()
		return
	if args.size()!=2:
		quit(1)
		return
	var importer = load("res://scripts/world_importer.gd").new()
	for invalid in [
		{"id":"res://untrusted.gd","center":[.5,.5],"rotation":0,"scale":1},
		{"id":"crate","center":[-1,.5],"rotation":0,"scale":1},
		{"id":"crate","center":[.5,.5],"rotation":181,"scale":1},
		{"id":"crate","center":[.5,.5],"rotation":0,"scale":0}
	]:
		if not importer.features({"assets":[invalid]}).is_empty():
			printerr("Invalid asset was accepted")
			quit(1)
			return
	var excess := []
	excess.resize(257)
	excess.fill({"id":"crate","center":[.5,.5],"rotation":0,"scale":1})
	if not importer.features({"assets":excess}).is_empty():
		printerr("Excessive asset list was accepted")
		quit(1)
		return
	var app := Node.new()
	app.set_script(load("res://scripts/main.gd"))
	root.add_child(app)
	if not await app.import_studio_world(FileAccess.get_file_as_bytes(args[0])):
		printerr("Game import failed: ",app.status.text)
		quit(1)
		return
	if not await verify(app.current_world) or not app.save_project(args[1]):
		printerr("Game asset verification or export failed")
		quit(1)
		return
	print("PASS: packed Game imported Asset Placement and exported project")
	quit()
