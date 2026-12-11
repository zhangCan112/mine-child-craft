'use strict';
/* 装载清单完整性守门扫描器 — 纯函数, 无副作用(约定正文见 test/conventions.test.js A2 段)
   契约(红方立): scanCoreDepClosure(entries, depsMap) → violations[]
     entries: [{ relPath: string, text: string }]  待扫描文件(相对路径 + 源文本)
     depsMap: { [根模块字面量]: [闭包依赖字面量, ...] }  如 { 'js/voxel.js': ['js/shape-core.js'] }
     violations: string[]  每条含 relPath 且指认缺失闭包文件; 合规输入 ⇒ 空数组
   识别口径与 T-W6a C2 守门同款: 剥块注释与行注释后, 单引号字面量,
   带/不带 js/ 前缀都算同一模块。确定性: 同输入同输出(无随机无时钟)。 */
/* 归一: 带/不带 js/ 前缀都算同一模块(C2 同款), 统一为 'js/xxx.js' 规范形;
   非 .js 字面量('use strict' 等)不参与模块匹配。 */
const normLiteral = (lit) => {
  let m = lit.slice(1, -1);
  if (!m.endsWith('.js')) return null;
  if (!m.startsWith('js/')) m = 'js/' + m;
  return m;
};

module.exports.scanCoreDepClosure = function scanCoreDepClosure(entries, depsMap) {
  const violations = [];
  for (const entry of entries) {
    /* 剥块注释与行注释(与 T-W6a C2 守门同口径), 注释里的字面量不计;
       折叠相邻字符串字面量拼接('a' + 'b' -> 'ab'), 防止拆串绕过闭包守门 */
    const clean = entry.text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n')
        .map((l) => l.replace(/\/\/.*$/, '')).join('\n')
        .replace(/'([^']*)'\s*\+\s*'([^']*)'/g, '\'$1$2\'');
    const present = new Set();
    for (const lit of (clean.match(/'[^']*'/g) || [])) {
      const m = normLiteral(lit);
      if (m) present.add(m);
    }
    /* 凡条目装载某根模块字面量, 必须同列其闭包全部字面量, 缺任一即违例 */
    for (const [root, deps] of Object.entries(depsMap)) {
      if (!present.has(root)) continue;
      for (const dep of deps) {
        if (!present.has(dep)) {
          violations.push(entry.relPath + ' (装载 ' + root + ' 缺闭包 ' + dep + ')');
        }
      }
    }
  }
  return violations;
};
