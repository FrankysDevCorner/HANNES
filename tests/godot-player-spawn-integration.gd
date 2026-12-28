# Test the actual Studio-produced fixture against the shipped Game Web PCK,
# then run this same script inside the independently exported project.
extends SceneTree

func _initialize() -> void:
	call_deferred("run")

func verify_spawn(world: Node) -> bool:
	var player := world.get_node_or_null("Player") as CharacterBody3D
	if player == null:
		printerr("Player missing")
		return false
	var position := player.global_position
	var facing := -player.global_basis.z.normalized()
	var good := absf(position.x-25.0)<0.02 and absf(position.z-15.0)<0.02 and facing.distance_to(Vector3.LEFT)<0.001
	print("Spawn position: ",position," facing: ",facing," correct: ",good)
	return good

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size()==1 and args[0]=="standalone":
		var scene := load("res://world.scn") as PackedScene
		if scene == null:
			quit(1)
			return
		var world := scene.instantiate()
		root.add_child(world)
		if not verify_spawn(world):
			quit(1)
			return
		var player := world.get_node("Player") as CharacterBody3D
		player.position += Vector3(2,0,3)
		player.rotation.y=0.0
		player.call("reset_player")
		if not verify_spawn(world):
			quit(1)
			return
		print("PASS: standalone Player Spawn position, facing and reset")
		quit()
		return
	if args.size()!=2:
		quit(1)
		return
	var script = load("res://scripts/main.gd")
	if script==null:
		quit(1)
		return
	var app := Node.new()
	app.set_script(script)
	root.add_child(app)
	if not await app.import_studio_world(FileAccess.get_file_as_bytes(args[0])):
		printerr("Game import failed: ",app.status.text)
		quit(1)
		return
	if not verify_spawn(app.current_world) or not app.save_project(args[1]):
		printerr("Game player spawn or export failed")
		quit(1)
		return
	print("PASS: packed Game imported Player Spawn and exported project")
	quit()
