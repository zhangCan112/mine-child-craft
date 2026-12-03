## test_t3_zero_pack.gd — test
## 职责：零内容包启动断言（T3 的 GUT 侧）：McPacks.list 为空、无 trial 包
## interface: test_zero_packs()（唯一用例）
## 依赖: 门面 Mc（autoload）、McPacks（mc_engine/public/mc_packs.gd）、GUT
## 可测性: 需 autoload 场景，headless GUT 跑（godot-headless.test.js 包装）
extends GutTest


func test_zero_packs() -> void:
	assert_eq(Mc.packs.list().size(), 0, "零包启动：McPacks.list() 为空")
	assert_false(Mc.packs.has(&"trial"), "零包启动：无 trial 包")
