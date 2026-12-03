## one_shot.gd — internal
## 职责：一次性 Signal 装具（save / ready_at / start_world 的返回形态）
## interface: signal done(ok) / ok() / fail()
## 依赖: 无
## 可测性: 可脱离 SceneTree 单测；await shot.done
## 禁止事项: 只许触发一次的语义由调用方保证，本类不重复加锁
extends RefCounted

signal done(ok: bool)


func ok(good: bool = true) -> void:
	done.emit(good)


func fail() -> void:
	done.emit(false)
