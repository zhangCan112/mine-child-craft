'use strict';
/* R3-04 注释禁令 — 存量扫描门禁（PO 第 4 步；docs/mc-base/tickets/R3-04-no-comments.md）
   扫 PO 口径范围内的自写代码，出现给人看的注释即红，报 文件:行号 + 注释文本：
     godot/{mc_engine,packs,app,tests,tools} 的 .gd / .gdshader；godot/tools 的 .js / .mjs；test/ 的 .js / .mjs
   不扫：addons/（第三方）、.cache / .godot / test-results / node_modules、.tscn / .tres / .json（无注释语法）、
   旧网页版 js/ 与 server.js（范围待 PO 裁决，见 R3-04 票；裁决后把 web 加进 SCOPES 即生效）。
   唯一例外 = 给工具看的指令注释：# gdlint / # t2:allow / # t3:allow / eslint-disable 等（helpers/no-comments.js）。
   红自证见 no-comments-self.test.js（内联夹具）。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('./helpers/scan-gd.js');
const {scanComments} = require('./helpers/no-comments.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const EXTS = ['.gd', '.gdshader', '.js', '.mjs'];
// 分批扩大（每批一个提交；本表即「已清零」的唯一真源）——R3-04 完成时全量
const SCOPES = {
  'godot/app': [path.join(GODOT, 'app')],
  'godot/mc_engine': [path.join(GODOT, 'mc_engine')],
  'godot/packs': [path.join(GODOT, 'packs')],
  'godot/tests': [path.join(GODOT, 'tests')],
};
// 尚未清零的范围（清完一批就挪进 SCOPES）：仅做统计不判红，数字写进 R3-04 工单
const PENDING = {
  'godot/tools': [path.join(GODOT, 'tools')],
  'test/mc-engine': [path.join(ROOT, 'test', 'mc-engine')],
};

test('R3-04 注释禁令：已清零范围零注释（工具指令行除外）', (t) => {
  const problems = [];
  let files = 0;
  for (const dirs of Object.values(SCOPES)) {
    const list = [];
    for (const d of dirs) {
      if (fs.existsSync(d)) for (const f of walk(d, EXTS)) list.push(f);
    }
    assert.ok(list.length > 0, `已清零范围为空——SCOPES 配置失效`);
    for (const f of list) {
      files++;
      const rel = path.relative(ROOT, f).replace(/\\/g, '/');
      for (const h of scanComments(fs.readFileSync(f, 'utf8'), path.extname(f))) {
        problems.push(`${rel}:${h.no}  ${h.text.slice(0, 100)}`);
      }
    }
  }
  assert.ok(files >= 210, `已清零范围文件数异常（${files}；应含 app 4 + mc_engine 83 + packs 37 + tests 91 ≈ 215）`);
  assert.deepStrictEqual(problems, [],
    `注释 ${problems.length} 处（PO 第 4 步：自写代码不留注释；设计意图 / 决策写进 docs/）。` +
    `前 50 处：\n${problems.slice(0, 50).join('\n')}`);
});

// 存量进度（不判红，只报数）：PENDING 各范围剩余注释行数，清完一批挪进 SCOPES
test('R3-04 存量进度：PENDING 范围剩余注释行数（信息）', (t) => {
  const rows = [];
  for (const [name, dirs] of Object.entries(PENDING)) {
    let n = 0;
    for (const d of dirs) {
      if (!fs.existsSync(d)) continue;
      for (const f of walk(d, EXTS)) n += scanComments(fs.readFileSync(f, 'utf8'), path.extname(f)).length;
    }
    rows.push(`${name}: ${n}`);
  }
  t.diagnostic(rows.join(' | '));
});
