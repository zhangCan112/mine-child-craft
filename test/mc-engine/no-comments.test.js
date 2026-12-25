'use strict';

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
  'godot/app': [path.join(GODOT, 'app')],
  'godot/mc_engine': [path.join(GODOT, 'mc_engine')],
  'godot/packs': [path.join(GODOT, 'packs')],
  'godot/tests': [path.join(GODOT, 'tests')],
  'godot/tools': [path.join(GODOT, 'tools')],
  'test/mc-engine': [path.join(ROOT, 'test', 'mc-engine')],
};

const PENDING = {};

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
  assert.ok(files >= 290, `已清零范围文件数异常（${files}；应含 app 4 + mc_engine 83 + packs 37 + tests 91 ≈ 215）`);
  assert.deepStrictEqual(problems, [],
    `注释 ${problems.length} 处（PO 第 4 步：自写代码不留注释；设计意图 / 决策写进 docs/）。` +
    `前 50 处：\n${problems.slice(0, 50).join('\n')}`);
});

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
