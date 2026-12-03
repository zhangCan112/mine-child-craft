## js_proto.gd — app
## 职责：W1-02 JS 桥原型 —— 16³ 面剔除掩码热循环，GDScript 与 eval 全链路分段计时
## interface: static run(sections: int, warmup: int) -> Dictionary（headless 可调，不碰场景）
## 依赖: Godot 原生（Marshalls / JavaScriptBridge / Time / RandomNumberGenerator），不依赖 mc_engine
## 可测性: tools/js_bridge_proto.gd（-s headless）与 app/js_proto.tscn（Web ?scene=proto）两侧同调 run
extends Node

const SIZE := 16
const CELLS := 4096


# 生成体素：RandomNumberGenerator(seed=7) 50% 实心，全部区段复用同一批 bytes。
static func _gen_ids() -> PackedByteArray:
	var ids := PackedByteArray()
	ids.resize(CELLS)
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	for i in range(CELLS):
		ids[i] = 1 if rng.randf() < 0.5 else 0
	return ids


# 热循环（GDScript 版）：每格 6 位可见面掩码（+X −X +Y −Y +Z −Z，邻格为空气才置位，
# 出界视为实心）；返回 {mask: PackedByteArray, faces: int}。
static func _gd_mask(ids: PackedByteArray) -> Dictionary:
	var mask := PackedByteArray()
	mask.resize(CELLS)
	var faces := 0
	for y in range(SIZE):
		var y_base := y * 256
		for z in range(SIZE):
			var z_base := y_base + z * 16
			for x in range(SIZE):
				var i := z_base + x
				if ids[i] == 0:
					continue
				var m := 0
				if x < 15 and ids[i + 1] == 0:
					m |= 1
				if x > 0 and ids[i - 1] == 0:
					m |= 2
				if y < 15 and ids[i + 256] == 0:
					m |= 4
				if y > 0 and ids[i - 256] == 0:
					m |= 8
				if z < 15 and ids[i + SIZE] == 0:
					m |= 16
				if z > 0 and ids[i - SIZE] == 0:
					m |= 32
				mask[i] = m
				faces += (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1) + ((m >> 4) & 1) + ((m >> 5) & 1)
	return {"mask": mask, "faces": faces}


# JS 侧源码：同一热循环；输入输出均走 base64 字符串（避免逐元素 Variant 转换）。
static func _js_source(b64_in: String) -> String:
	var js := "var IN=\"%s\";" % b64_in
	js += "var bin=atob(IN);var ids=new Uint8Array(bin.length);"
	js += "for(var i=0;i<bin.length;i++)ids[i]=bin.charCodeAt(i);"
	js += "var mask=new Uint8Array(%d);var faces=0;" % CELLS
	js += "for(var y=0;y<16;y++)for(var z=0;z<16;z++)for(var x=0;x<16;x++){"
	js += "var i=x+16*(z+16*y);if(ids[i]===0)continue;var m=0;"
	js += "if(x<15&&ids[i+1]===0)m|=1;"
	js += "if(x>0&&ids[i-1]===0)m|=2;"
	js += "if(y<15&&ids[i+256]===0)m|=4;"
	js += "if(y>0&&ids[i-256]===0)m|=8;"
	js += "if(z<15&&ids[i+16]===0)m|=16;"
	js += "if(z>0&&ids[i-16]===0)m|=32;"
	js += "mask[i]=m;faces+=(m&1)+((m>>1)&1)+((m>>2)&1)+((m>>3)&1)+((m>>4)&1)+((m>>5)&1);}"
	js += "var s='';for(var j=0;j<4096;j+=1024)s+=String.fromCharCode.apply(null,mask.subarray(j,j+1024));"
	js += "btoa(s)"
	return js


# 全链路基准；返回字段见 _format_json。桌面（eval 不可用）只填 gd 项。
static func run(sections: int, warmup: int) -> Dictionary:
	var ids := _gen_ids()
	var gd_ref := {}
	var gd_usec := 0
	for n in range(warmup + sections):
		var t0 := Time.get_ticks_usec()
		var r := _gd_mask(ids)
		var t1 := Time.get_ticks_usec()
		if n == 0:
			gd_ref = r
		if n >= warmup:
			gd_usec += t1 - t0

	var js_ok := false
	var encode_usec := 0
	var eval_usec := 0
	var decode_usec := 0
	var js_ref := PackedByteArray()
	var js_faces := 0
	var probe = JavaScriptBridge.eval("1+1", true)  # 桌面返回 null = 不可用
	if probe != null:
		js_ok = true
		var bad := false
		for n in range(warmup + sections):
			var t0 := Time.get_ticks_usec()
			var b64 := Marshalls.raw_to_base64(ids)
			var t1 := Time.get_ticks_usec()
			var out = JavaScriptBridge.eval(_js_source(b64), true)
			var t2 := Time.get_ticks_usec()
			if typeof(out) != TYPE_STRING:
				bad = true
				break
			var dec := Marshalls.base64_to_raw(out)
			var t3 := Time.get_ticks_usec()
			if n == 0:
				js_ref = dec
				js_faces = _count_faces(dec)
			if n >= warmup:
				encode_usec += t1 - t0
				eval_usec += t2 - t1
				decode_usec += t3 - t2
		if bad:
			js_ok = false

	var faces_check := false
	if js_ok:
		faces_check = js_ref == gd_ref.mask and js_faces == int(gd_ref.faces)

	return {
		"js_ok": js_ok,
		"gd_ms": float(gd_usec) / 1000.0 / float(sections),
		"js_ms": float(encode_usec + eval_usec + decode_usec) / 1000.0 / float(sections),
		"encode_ms": float(encode_usec) / 1000.0 / float(sections),
		"eval_ms": float(eval_usec) / 1000.0 / float(sections),
		"decode_ms": float(decode_usec) / 1000.0 / float(sections),
		"faces": int(gd_ref.faces),
		"faces_check": faces_check,
		"sections": sections,
		"warmup": warmup,
	}


static func _count_faces(mask: PackedByteArray) -> int:
	var faces := 0
	for m in mask:
		faces += (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1) + ((m >> 4) & 1) + ((m >> 5) & 1)
	return faces


# 单行 JSON（口径：桌面 gd_desktop_ms / Web gd_web_ms + js_web_ms）。
static func format_json(r: Dictionary) -> String:
	var gd_key := "gd_web_ms" if OS.has_feature("web") else "gd_desktop_ms"
	var line := "{\"%s\":%.3f,\"js_web_ms\":%.3f,\"encode_ms\":%.3f,\"eval_ms\":%.3f,\"decode_ms\":%.3f,\"faces_check\":%s,\"cpu\":\"%s\",\"godot\":\"%s\"}" % [
		gd_key, r.gd_ms, r.js_ms, r.encode_ms, r.eval_ms, r.decode_ms,
		"true" if r.faces_check else "false",
		OS.get_processor_name(), Engine.get_version_info().string,
	]
	return line


func _ready() -> void:
	var r := run(180, 10)
	var line := format_json(r)
	print(line)
	if OS.has_feature("web"):
		JavaScriptBridge.eval("console.log('%s')" % line.replace("'", "\\'"), true)
	var label := Label.new()
	label.text = line
	add_child(label)
