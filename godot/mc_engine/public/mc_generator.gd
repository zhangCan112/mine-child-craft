## mc_generator.gd — public
## 职责：地形生成器基类（McGenerator）：stage / priority / apply 三成员，子类覆写 apply
## interface: stage / priority / apply(chunk_pos, world, rng)
## 依赖: 无（引用 McWorld 类型仅作签名；引擎侧唯一注册缝 = McWorld.register_generator）
## 可测性: headless GUT（tests/unit/test_terrain_plains.gd 经子类验证）
## 禁止事项: 子类只许写 chunk_pos 本列，经 world.fill / edit(cause = generation)；引擎不写噪声参数与方块 id
class_name McGenerator
extends RefCounted

# stage 序（terrain 0 … structure 4），未知 stage 由 McWorld 排最后
var stage: StringName = &"terrain"
var priority: int = 0


func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	pass
