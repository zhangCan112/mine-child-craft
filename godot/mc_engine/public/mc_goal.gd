class_name McGoal
extends RefCounted

const MOVE := 1
const LOOK := 2
const JUMP := 4
const TARGET := 8

var controls: int = 0

func can_start(_e: McEntity) -> bool:
	return false

func can_continue(_e: McEntity) -> bool:
	return false

func start(_e: McEntity) -> void:
	pass

func stop(_e: McEntity) -> void:
	pass

func tick(_e: McEntity) -> void:
	pass
