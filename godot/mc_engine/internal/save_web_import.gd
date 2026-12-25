extends RefCounted

const _CB_PROP := "__mcImportOnBytes"

const _JS_SRC := """(function () {
'use strict';
var id = '__mc_import_input';
var inp = document.getElementById(id);
if (!inp) {
var box = document.createElement('div');
box.innerHTML = '<input type="file" accept=".zip,application/zip" style="position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0">';
inp = box.firstElementChild;
inp.id = id;
document.body.appendChild(inp);
}
if (!inp.onchange) {
inp.onchange = function (ev) {
var file = ev.target.files && ev.target.files[0] ? ev.target.files[0] : null;
ev.target.value = '';
if (!file) {
window.__mcImportOnBytes('', '');
return;
}
var reader = new FileReader();
reader.onerror = function () {
window.__mcImportOnBytes('', '');
};
reader.onload = function () {
var bytes = new Uint8Array(reader.result);
var bin = '';
for (var i = 0; i < bytes.length; i += 4096) {
bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096));
}
window.__mcImportOnBytes(String(file.name), btoa(bin));
};
reader.readAsArrayBuffer(file);
};
}
inp.click();
return true;
})()
"""

var _cb = null
var _on_bytes: Callable

func _init(on_bytes: Callable) -> void:
	_on_bytes = on_bytes

func open_picker() -> bool:
	var window = JavaScriptBridge.get_interface("window")
	if window == null:
		return false
	if _cb == null:
		_cb = JavaScriptBridge.create_callback(_on_picked)
		window.set(_CB_PROP, _cb)
	var opened = JavaScriptBridge.eval(_JS_SRC, true)
	return typeof(opened) == TYPE_BOOL and bool(opened)

func _on_picked(file_name: Variant, b64: Variant) -> void:
	_on_bytes.call(file_name if file_name is String else "", b64 if b64 is String else "")
