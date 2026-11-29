'use strict';
/* 冲突解护栏工具 guard-merge 验收测试 — node --test
   复刻 tw6a 六文件冲突实况(retro A1 症状 + B2 环境债): 合并冲突两侧行分属
   不同语法结构 — ours 两行式 createContext + 旧清单(含钉档) × theirs 一行式
   createContext + 新清单(含新模块)。机械逐行保留(A1 事故解)产生重复 const
   声明, node --check 必拦; 语义合并 = 单一声明 + 清单并集(两侧语义全保),
   放行且过语法护栏。工具落位 tools/guard-merge.mjs(入库化, 零依赖 Node 内建),
   用法(本测试钉死的 seam):
     node tools/guard-merge.mjs --base <file> --ours <file> --theirs <file> --out <file>
     node tools/guard-merge.mjs --base <file> --ours <file> --theirs <file> --check <file>
   退出码: 0=解有效(护栏过); 非 0=护栏拦下(须报语法护栏/node --check 原因)。 */
const test = require('node:test');
const assert = require('node:assert');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const TOOL = path.join(ROOT, 'tools', 'guard-merge.mjs');

/* 三方 fixture(共同祖先 + 两侧), 语义: 同一 createContext 调用两种排版,
   清单各自增列(钉档/新模块), 复刻 A1「两侧行分属不同语法结构」。 */
const BASE = [
  '\'use strict\';',
  'const ctx = createContext(\'#stage\');',
  'const MANIFEST = [',
  '  \'js/base-lib.js\',',
  '  \'js/core-lib.js\',',
  '];',
  'boot(ctx, MANIFEST);',
  '',
].join('\n');

const OURS = [
  '\'use strict\';',
  'const ctx = createContext(',
  '  \'#stage\'',
  ');',
  'const MANIFEST = [',
  '  \'js/base-lib.js\',',
  '  \'js/core-lib.js\',',
  '  \'js/pinned-file.js\',',
  '];',
  'boot(ctx, MANIFEST);',
  '',
].join('\n');

const THEIRS = [
  '\'use strict\';',
  'const ctx = createContext(\'#stage\');',
  'const MANIFEST = [',
  '  \'js/base-lib.js\',',
  '  \'js/core-lib.js\',',
  '  \'js/new-module.js\',',
  '];',
  'boot(ctx, MANIFEST);',
  '',
].join('\n');

/* 坏解 = 机械逐行保留(A1 事故解): 两侧冲突段都留 → 重复 const 声明, 语法残缺 */
const BAD = [
  '\'use strict\';',
  'const ctx = createContext(',
  '  \'#stage\'',
  ');',
  'const MANIFEST = [',
  '  \'js/base-lib.js\',',
  '  \'js/core-lib.js\',',
  '  \'js/pinned-file.js\',',
  '];',
  'boot(ctx, MANIFEST);',
  'const ctx = createContext(\'#stage\');',
  'const MANIFEST = [',
  '  \'js/base-lib.js\',',
  '  \'js/core-lib.js\',',
  '  \'js/new-module.js\',',
  '];',
  'boot(ctx, MANIFEST);',
  '',
].join('\n');

/* 好解 = 语义合并: 单一声明 + 清单并集(钉档 + 新模块两侧语义全保) */
const GOOD = [
  '\'use strict\';',
  'const ctx = createContext(\'#stage\');',
  'const MANIFEST = [',
  '  \'js/base-lib.js\',',
  '  \'js/core-lib.js\',',
  '  \'js/pinned-file.js\',',
  '  \'js/new-module.js\',',
  '];',
  'boot(ctx, MANIFEST);',
  '',
].join('\n');

const runTool = (args) => spawnSync(process.execPath, [TOOL, ...args], {encoding: 'utf8'});
const checkSyntax = (file) =>
  spawnSync(process.execPath, ['--check', file], {encoding: 'utf8'});
const writeFixture = (dir, name, text) => {
  const p = path.join(dir, name);
  fs.writeFileSync(p, text);
  return p;
};

test('冲突解护栏(tw6a A1+B2): 坏解(逐行保留)被 node --check 语法护栏拦下退非零', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gm-bad-'));
  try {
    const base = writeFixture(dir, 'base.js', BASE);
    const ours = writeFixture(dir, 'ours.js', OURS);
    const theirs = writeFixture(dir, 'theirs.js', THEIRS);
    const bad = writeFixture(dir, 'bad.js', BAD);
    /* fixture 自检: 三方各自语法完好(坏解的坏只来自逐行保留, 不来自素材) */
    for (const [name, p] of [['base', base], ['ours', ours], ['theirs', theirs]]) {
      assert.strictEqual(checkSyntax(p).status, 0, 'fixture ' + name + ' 应语法完好');
    }
    assert.notStrictEqual(checkSyntax(bad).status, 0,
        'fixture 坏解应通不过 node --check(两侧都留=重复 const 声明, 复刻 A1)');
    const r = runTool(['--base', base, '--ours', ours, '--theirs', theirs, '--check', bad]);
    assert.ok(!r.error,
        '工具进程应可启动(tools/guard-merge.mjs 在位): ' + (r.error && r.error.message));
    assert.notStrictEqual(r.status, 0,
        '坏解必须被护栏拦下退非零, 实得 ' + r.status +
        '\nstdout: ' + (r.stdout || '') + '\nstderr: ' + (r.stderr || ''));
    const out = (r.stdout || '') + (r.stderr || '');
    assert.match(out, /语法护栏|node --check/,
        '拦下须报语法护栏原因(可归因到 node --check): ' + out.trim());
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('冲突解护栏(tw6a A1+B2): 好解(语义合并)放行 — 自动合并过护栏且清单并集, 好解候选同放行', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gm-good-'));
  try {
    const base = writeFixture(dir, 'base.js', BASE);
    const ours = writeFixture(dir, 'ours.js', OURS);
    const theirs = writeFixture(dir, 'theirs.js', THEIRS);
    const good = writeFixture(dir, 'good.js', GOOD);
    /* fixture 自检: 好解本身语法完好(护栏对它是放行, 不是没有牙) */
    assert.strictEqual(checkSyntax(good).status, 0, 'fixture 好解应语法完好');
    /* 显式好解候选 → 放行 */
    const c = runTool(['--base', base, '--ours', ours, '--theirs', theirs, '--check', good]);
    assert.ok(!c.error,
        '工具进程应可启动(tools/guard-merge.mjs 在位): ' + (c.error && c.error.message));
    assert.strictEqual(c.status, 0,
        '好解候选应放行(退 0), 实得 ' + c.status +
        '\nstdout: ' + (c.stdout || '') + '\nstderr: ' + (c.stderr || ''));
    /* 自动语义合并 → 放行 + 判型报文 + 结果语义断言 */
    const merged = path.join(dir, 'merged.js');
    const m = runTool(['--base', base, '--ours', ours, '--theirs', theirs, '--out', merged]);
    assert.ok(!m.error,
        '工具进程应可启动(tools/guard-merge.mjs 在位): ' + (m.error && m.error.message));
    assert.strictEqual(m.status, 0,
        '自动语义合并应放行(退 0), 实得 ' + m.status +
        '\nstdout: ' + (m.stdout || '') + '\nstderr: ' + (m.stderr || ''));
    assert.match(m.stdout || '', /结构异构/,
        '自动合并须报结构判型(本 fixture 两侧行异构, 应判结构异构): ' + (m.stdout || ''));
    assert.ok(fs.existsSync(merged), '合并结果应写 --out');
    assert.strictEqual(checkSyntax(merged).status, 0, '合并结果须过 node --check(独立复核)');
    const text = fs.readFileSync(merged, 'utf8');
    assert.ok(text.includes('\'js/pinned-file.js\''), '钉档语义保留(ours 清单项)');
    assert.ok(text.includes('\'js/new-module.js\''), '新清单语义保留(theirs 清单项)');
    assert.strictEqual((text.match(/const ctx\b/g) || []).length, 1,
        'ctx 单一声明(逐行双留即语法残缺)');
    assert.strictEqual((text.match(/const MANIFEST\b/g) || []).length, 1,
        'MANIFEST 单一声明(清单语义合并为一份)');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});
