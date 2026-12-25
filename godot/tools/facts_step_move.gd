extends SceneTree

var _step_h := 0.5

func _initialize() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--step="):
			_step_h = arg.get_slice("=", 1).to_float()
	var floor_body := StaticBody3D.new()
	var floor_shape := CollisionShape3D.new()
	var floor_box := BoxShape3D.new()
	floor_box.size = Vector3(20, 1, 10)
	floor_shape.shape = floor_box
	floor_body.position = Vector3(0, -0.5, 0)
	floor_body.add_child(floor_shape)
	root.add_child(floor_body)
	var step_body := StaticBody3D.new()
	var step_shape := CollisionShape3D.new()
	var step_box := BoxShape3D.new()
	step_box.size = Vector3(2, _step_h, 2)
	step_shape.shape = step_box
	step_body.position = Vector3(2.5, _step_h * 0.5, 0)
	step_body.add_child(step_shape)
	root.add_child(step_body)
	var body := CharacterBody3D.new()
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.3
	cap.height = 1.8
	col.shape = cap
	body.add_child(col)
	body.position = Vector3(0, 0.9, 0)
	root.add_child(body)
	var runner := Runner.new()
	runner.body = body
	runner.step_h = _step_h
	root.add_child(runner)

class Runner extends Node:
	var body: CharacterBody3D
	var step_h := 0.5
	var frames := 0
	func _physics_process(_delta: float) -> void:
		body.velocity = Vector3(2, 0, 0)
		body.move_and_slide()
		frames += 1
		if frames >= 60:
			var bottom := body.position.y - 0.9
			print("step=%.2f bottom_y=%.4f x=%.4f on_floor=%s is_on_wall=%s" % [
				step_h, bottom, body.position.x, body.is_on_floor(), body.is_on_wall_only(),
			])
			print("STEP_CLIMB: ", "YES" if bottom > step_h * 0.5 else "NO")
			get_tree().quit(0)
