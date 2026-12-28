# Generate the fixture with HANNES_PAD_TOLERANCE_FIXTURE and the world-export
# Node tests. Run using the current Game project or its distributed Web PCK.
extends SceneTree
var checks:=0
var failures:=0
func _initialize()->void:call_deferred("run")
func check(ok:bool,label:String)->void:
	checks+=1
	if not ok:
		failures+=1
		print("FAIL: ",label)
func run()->void:
	var args:=OS.get_cmdline_user_args()
	if args.size()!=1:quit(1);return
	var app:Node=load("res://main.tscn").instantiate()
	root.add_child(app)
	await process_frame
	app.asset_choices.path="user://r17-pad-test-"+str(Time.get_ticks_usec())+".cfg"
	check(await app.import_studio_world(FileAccess.get_file_as_bytes(args[0])),"real exported ZIP accepted by current Game")
	if not is_instance_valid(app.current_world):
		print("GAME: ",app.status.text)
		quit(1)
		return
	var world:Node3D=app.current_world
	var records:Array=app.source_world.buildings
	check(records.size()==2 and is_equal_approx(float(records[0].depth),3.0),"adjusted pad and valid pad imported, small pad omitted")
	check(world.get_node("Terrain").get_child_count()==64,"original 64 chunks present")
	check(world.get_node("Buildings").get_child_count()==2,"both legal pads produce real buildings")
	check(world.has_node("Player/Eyes") and app.game_mode==0,"world is actually playable")
	print("R17 PAD GAME: ",failures," errors / ",checks," checks, ",records.size()," valid building pads")
	DirAccess.remove_absolute(app.asset_choices.path)
	quit(failures)
