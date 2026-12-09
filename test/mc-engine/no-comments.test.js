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
const SCOPES = {
  'godot/mc_engine': [path.join(GODOT, 'mc_engine')],
  'godot/packs': [path.join(GODOT, 'packs')],
  'godot/app': [path.join(GODOT, 'app')],
  'godot/tests': [path.join(GODOT, 'tests')],
  'godot/tools': [path.join(GODOT, 'tools')],
  'test': [path.join(ROOT, 'test')],
};

test('R3-04 注释禁令：自写代码零注释（工具指令行除外）', (t) => {
  const problems = [];
  let files = 0;
  for (const dirs of Object.values(SCOPES)) {
    const list = [];
    for (const d of dirs) {
      if (fs.existsSync(d)) for (const f of walk(d, EXTS)) list.push(f);
    }
    for (const f of list) {
      files++;
      const rel = path.relative(ROOT, f).replace(/\\/g, '/');
      for (const h of scanComments(fs.readFileSync(f, 'utf8'), path.extname(f))) {
        problems.push(`${rel}:${h.no}  ${h.text.slice(0, 100)}`);
      }
    }
  }
  assert.ok(files > 300, `扫描文件数异常（${files}）——范围配置可能失效`);
  assert.deepStrictEqual(problems, [],
    `注释 ${problems.length} 处（PO 第 4 步：自写代码不留注释；设计意图 / 决策写进 docs/）。` +
    `前 50 处：\n${problems.slice(0, 50).join('\n')}`);
});
