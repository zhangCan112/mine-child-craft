extends RefCounted

const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")

static var _on: bool = false

static func active() -> bool:
	return _on

static func apply(on: bool) -> void:
	if _on == on:
		return
	_on = on
	_sync()

static func reset() -> void:
	if not _on:
		return
	_on = false
	_sync()

static func _sync() -> void:
	if Mc.world == null or Mc.world.block_material == null:
		return
	Mc.world.block_material.set_shader_parameter(&"night_vision", float(1 if _on else 0))
	_ChunkView.sync_translucent(Mc.world.block_material)
