## sky_light.gd — internal
## 职责：W1 占位天光——逐列把 heightmap 以上格 sky = 15、其余 0，block_light 恒 0（票 W1-06 契约 5）
## interface: static apply(col)
## 依赖: WorldTopology / ChunkColumn（internal）、无场景依赖
## 可测性: 纯函数、可脱离 SceneTree 单测（test_streaming 经管线断言 get_sky_light）
## 禁止事项: 不做方块光 BFS（W5–6 替换本实现）；不给本文件加 class_name
extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")


# 对每个非空区段逐列直灌：wy >= heightmap[x,z] → sky 15，否则 0；block_light 恒 0
static func apply(col) -> void:
	var hm: PackedInt32Array = col.heightmap
	for sy in range(Column._SECTION_COUNT):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var base: int = sy * WorldTopology._SECTION + WorldTopology._MIN_Y
		for x in range(WorldTopology._SECTION):
			for z in range(WorldTopology._SECTION):
				var top: int = hm[x + WorldTopology._SECTION * z]
				for ly in range(WorldTopology._SECTION):
					var wy: int = base + ly
					var i: int = x + WorldTopology._SECTION * (z + WorldTopology._SECTION * ly)
					sec.sky[i] = 15 if wy >= top else 0
					sec.block_light[i] = 0
