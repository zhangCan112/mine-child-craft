extends Node3D

const _Builder := preload("res://mc_engine/internal/model_builder.gd")

func _ready() -> void:
	var geo := _Builder.load_json("res://packs/vanilla/models/geo/player.json")
	var tex := load("res://packs/vanilla/textures/entity/player/wide/steve.png") as Texture2D
	var visual := _Builder.build(&"minecraft:player", geo, {}, tex)
	visual.name = "Visual"
	var root := Node3D.new()
	root.name = "PlayerPreview"
	root.add_child(visual)
	for n in root.find_children("*", "", true, false):
		(n as Node).owner = root
	var packed := PackedScene.new()
	assert(packed.pack(root) == OK)
	assert(ResourceSaver.save(packed, "res://packs/vanilla/models/player.tscn") == OK)
	print("[bake_player_preview] ok")
	get_tree().quit()
