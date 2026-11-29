'use strict';
/* 装载清单完整性守门扫描器 — 纯函数, 无副作用(约定正文见 test/conventions.test.js A2 段)
   契约(红方立): scanCoreDepClosure(entries, depsMap) → violations[]
     entries: [{ relPath: string, text: string }]  待扫描文件(相对路径 + 源文本)
     depsMap: { [根模块字面量]: [闭包依赖字面量, ...] }  如 { 'js/voxel.js': ['js/shape-core.js'] }
     violations: string[]  每条含 relPath 且指认缺失闭包文件; 合规输入 ⇒ 空数组
   识别口径与 T-W6a C2 守门同款: 剥块注释与行注释后, 单引号字面量,
   带/不带 js/ 前缀都算同一模块。确定性: 同输入同输出(无随机无时钟)。 */
module.exports.scanCoreDepClosure = function scanCoreDepClosure() {
  throw new Error('未实现(A2 红阶段): scanCoreDepClosure 由实现轮补齐, 红方只立契约');
};
