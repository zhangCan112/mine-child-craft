## mc_hud_skin.gd — public
## 职责：HUD 皮肤数据载体（纯声明值，零行为）——皮肤 id + 屏幕 / 常驻场景表 + 触控标记（engine-api §3.8）
## interface: 3 个 @export 字段（id / scenes / touch）
## 依赖: 无（extends Resource）
## 可测性: 零 Node·零 SceneTree；mc_bare/skin.tres 与 T1 反射验证
## 禁止事项: 不挂脚本行为；场景表值 = PackedScene 或资源路径 String；不含玩法数值
class_name McHudSkin
extends Resource

@export var id: StringName = &""
@export var scenes: Dictionary = {}
@export var touch := false
