extends RefCounted

signal done(ok: bool)

func ok(good: bool = true) -> void:
	done.emit(good)

func fail() -> void:
	done.emit(false)
