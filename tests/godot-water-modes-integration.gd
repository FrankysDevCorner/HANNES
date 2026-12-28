extends SceneTree
var passed := 0
var failed := 0
func _initialize() -> void:
	call_deferred("run")
func check(condition: bool,label:String) -> void:
	if condition:
		passed+=1
		print("PASS ",label)
	else:
		failed+=1
		push_error("FAIL "+label)
func run() -> void:
	var app = load("res://main.tscn").instantiate()
	root.add_child(app)
	await process_frame
	for mode in ["selected","region"]:
		var data: Dictionary=app.importer.read_path("res://fixtures/r5-"+mode+"-lakes.zip")
		check(not data.is_empty() and data.water_bodies.size()==2 and data.rivers.size()==1 and not data.has("water_level"),mode+": real ZIP contains two lakes and river without global level")
		if data.is_empty():
			quit(1)
			return
		await app.accept_world(data)
		var world: Node3D=app.current_world
		check(world!=null and world.get_meta("geometry","")=="glb" and world.get_node("Terrain").get_child_count()==64,mode+": existing Game app imports all GLB chunks")
		var water: Node3D=world.get_node_or_null("Water")
		check(water!=null and water.get_child_count()==3 and app.status.text.contains("3 water surfaces"),mode+": app reports three independent surfaces")
		if water==null:
			quit(1)
			return
		var levels: Array[float]=[]
		for i in 2:
			var body: MeshInstance3D=water.get_node("WaterBody_%02d"%(i+1))
			check(body.mesh is ArrayMesh and is_equal_approx(body.position.y,float(data.water_bodies[i].level)),mode+": lake "+str(i+1)+" is native at exported elevation")
			levels.append(body.position.y)
		levels.sort()
		var left_floor: float=app.glb_builder.height_at(.25,.5)
		var right_floor: float=app.glb_builder.height_at(.75,.5)
		var left_rim: float=app.glb_builder.height_at(.38,.5)
		var right_rim: float=app.glb_builder.height_at(.88,.5)
		print(mode," levels ",levels," floors ",[left_floor,right_floor]," rims ",[left_rim,right_rim])
		check(levels[0]>left_floor and levels[0]<left_rim and levels[1]>right_floor and levels[1]<right_rim and levels[1]-levels[0]>4,mode+": both lake levels are between real terrain floor and rim")
		var copy: Node3D=app.snapshot.instantiate()
		check(copy.has_node("Water/WaterBody_01") and copy.has_node("Water/WaterBody_02"),mode+": editable snapshot preserves lakes")
		copy.free()
		app.play()
		check(world.get_node("Player").enabled,mode+": imported world starts playing")
		await physics_frame
		app.current_world.get_node("Player").enabled=false
	print("WATER MODES INTEGRATION %d/%d passed"%[passed,passed+failed])
	quit(0 if failed==0 else 1)
