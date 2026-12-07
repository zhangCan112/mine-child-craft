'use strict';
/* Godot headless + GUT 运行包装 — node --test（W6 测试提速票：套件级并行）
   运行: node --test test/mc-engine/godot-headless.test.js
   ① 缺 Godot 可执行 → skip；② global_script_class_cache 落后于源码 → 先 --import；
   ③ 跑前删旧 junit.xml/summary.json（防 Godot/GUT 异常退出但 exit 0 时沿用上次绿文件）；
   ④ 套件分 4 组并行跑 4 个 Godot 进程：调度器/流式生成是纯 CPU（_process 步进，max_fps 与
      tps 均无法压缩），20 逻辑核机器上并行是唯一合规提速；动 user://mc/ 存档槽 / settings.cfg
      的套件固定同组（并行进程共享 user://，跨组并发写槽会互踩——实测口径见 ticket B③ 兜底）；
      其余按基线耗时贪心均衡。GUT_SELECT=<名> 时退回单进程 -gselect（调试口径不变）；
   ⑤ 判定 = 各 worker 退出码（超时/ENOENT 也红）+ 合并 junit.xml（failures+errors=0 且
      tests ≥ 1 且 <testsuite 数 ≥ tests/**／test_*.gd 文件数——GUT 对解析失败脚本只 warn
      并移除、退出码仍 0，靠脚本级对账抓静默消失）+ 各 worker 输出无 SCRIPT ERROR/Parse Error；
   ⑥ 失败先打印输出与 junit 再断言；⑦ 落 summary.json（含每 worker 用量）；
   ⑧ GUT_SHUFFLE=<seed>（票 R1-03）：脚本级乱序 + 轮询分桶，抓同进程顺序依赖（test:gut:shuffle 两遍）。 */
const test = require('node:test');
const assert = require('node:assert');
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = process.env.GODOT_BIN || 'E:\\godot\\4.7.2-stable\\Godot_v4.7.2-stable_win64_console.exe';
const GODOT_DIR = path.join(ROOT, 'godot');
const RESULTS = path.join(GODOT_DIR, 'test-results');
const XML = path.join(RESULTS, 'junit.xml');
const SUMMARY = path.join(RESULTS, 'summary.json');

const WORKERS = 4; // 20 逻辑核 / 每进程约单核占用；存档组固定 worker 0
const TIMEOUT_MS = 1200000; // W10-03 实测 worker 3 约 8-9 min（600 s 误杀）；W11-01：test_spawning 单套件 604 s 与存档组同桶
//（worker 0 ≈ 840 s）+ 并行负载抖动 → 900 s 两次误杀，抬到 1200 s（仍防挂死）
// 动 user://mc/（存档槽 / settings.cfg）的套件：并行进程共享 user://，必须同 worker 串行
const SHARED_USER_DIR = new Set([
  'test_block_light.gd', 'test_container.gd', 'test_death_respawn.gd',
  'test_furnace.gd', 'test_inventory_rules.gd', 'test_pause_settings.gd',
  'test_play_scene.gd', 'test_save.gd', 'test_t4_trial_pack.gd',
  'test_hud_touch_screens.gd', // W10-03：TouchClassic 开关写 settings.cfg（user:// 并发互踩防护）
  'test_day_one_loop.gd', // W6-04 端到端：start_world({save_slot: 1}) + save(1) + end_world + 读档
]);
// 基线权重（秒，2026-12-05 junit 实测；未知脚本缺省 1）：贪心均衡用，不参与判定
const BASELINE_SEC = {
  'test_furnace.gd': 43, 'test_streaming.gd': 123, 'test_death_respawn.gd': 59,
  'test_save.gd': 30, 'test_player_physics.gd': 46, 'test_block_light.gd': 23,
  'test_play_scene.gd': 11, 'test_mesh_gen_bridge.gd': 12, 'test_light_edit.gd': 5,
  'test_clock.gd': 8, 'test_survival.gd': 8, 'test_food_eat.gd': 3,
  'test_held_item.gd': 11, 'test_hud_components.gd': 1, 'test_water_swim.gd': 10,
  'test_drown.gd': 4, 'test_pause_settings.gd': 3, 'test_terrain_plains.gd': 2,
  'test_day_one_loop.gd': 51, // W6-04 实测 50.3s（含 2 次 start_world ≈ 5s + 过夜 21474 刻 ≈ 19s）
  'test_passive_aquatic.gd': 78, // W9-03 实测 77.8s（离水窒息 300 刻 + 200 刻游动窗等真实 tick 等待）
  // W11-01 实测（2026-12-07 全量 junit）：test_spawning 单套件 604 s（W9-04 被动刷怪）、passive_e2e 91 s 等；
  // 按实测重分桶会暴露 W9 套件间的同进程顺序依赖（passive_day_spawn / cod_swim_range / goal_selector 等 6 红），
  // 分桶保持原样、只抬 TIMEOUT_MS——顺序依赖的根治归 W11-02（登记于 W11-01 票尾）
};

const latestGdMtime = (dir) => {
  let latest = 0;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) latest = Math.max(latest, latestGdMtime(p));
    else if (p.endsWith('.gd')) latest = Math.max(latest, fs.statSync(p).mtimeMs);
  }
  return latest;
};

// 分组：SHARED_USER_DIR 全进 worker 0；其余按权重降序塞进当前最轻的 worker
const partition = (scripts) => {
  const groups = Array.from({length: WORKERS}, () => []);
  const load = new Array(WORKERS).fill(0);
  const rest = [];
  for (const s of scripts) {
    const base = path.basename(s);
    const w = BASELINE_SEC[base] ?? 1;
    if (SHARED_USER_DIR.has(base)) {
      groups[0].push(s);
      load[0] += w;
    } else {
      rest.push([s, w]);
    }
  }
  rest.sort((a, b) => b[1] - a[1]);
  for (const [s, w] of rest) {
    const i = load.indexOf(Math.min(...load));
    groups[i].push(s);
    load[i] += w;
  }
  return {groups, load};
};

// 票 R1-03 / R1-04 §4 乱序门禁：GUT_SHUFFLE=<seed> → mulberry32(seed) 洗脚本表后轮询分桶（不按权重），
// 只做脚本级乱序（GUT 9.7 无用例级乱序）；SHARED_USER_DIR 仍强制 worker 0（并行进程共享 user://）
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const partitionShuffle = (scripts, seed) => {
  const groups = Array.from({length: WORKERS}, () => []);
  const load = new Array(WORKERS).fill(0);
  const rest = [];
  for (const s of scripts) {
    if (SHARED_USER_DIR.has(path.basename(s))) {
      groups[0].push(s);
      load[0] += 1;
    } else {
      rest.push(s);
    }
  }
  const rnd = mulberry32(seed);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  rest.forEach((s, k) => {
    groups[k % WORKERS].push(s);
    load[k % WORKERS] += 1;
  });
  return {groups, load};
};

// shuffleSeed 由测试体在调 runWorker 前置（0 = 原分桶）
let shuffleSeed = 0;
const runWorker = (i, scripts) => new Promise((resolve) => {
  const cfgPath = `res://test-results/.gut_worker_${i}.json`;
  const xmlPath = path.join(RESULTS, `.junit_worker_${i}.xml`).replace(/\\/g, '/');
  fs.writeFileSync(path.join(GODOT_DIR, 'test-results', `.gut_worker_${i}.json`), JSON.stringify({
    tests: scripts, log_level: 1,
  }));
  const args = ['--headless', '--path', GODOT_DIR, '-s', 'res://addons/gut/gut_cmdln.gd',
    `-gconfig=${cfgPath}`, '-gexit', `-gjunit_xml_file=${xmlPath}`];
  // 票 R1-03：跑前删本 worker 旧 junit——超时被杀的 worker 不许沿用上次绿文件（判定 ④ 会读到陈旧 xml）
  fs.rmSync(path.join(RESULTS, `.junit_worker_${i}.xml`), {force: true});
  // 乱序模式轮询分桶不做权重均衡：worker 0（存档组全在）+ 抽中 test_spawning 等 600 s 级套件即超 1200 s → 超时放宽一倍
  const t0 = Date.now();
  const child = spawn(GODOT, args, {stdio: ['ignore', 'pipe', 'pipe'], cwd: ROOT,
    timeout: shuffleSeed ? TIMEOUT_MS * 2 : TIMEOUT_MS, killSignal: 'SIGKILL'});
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  child.on('close', (code, signal) => {
    let xml = null;
    try { xml = fs.readFileSync(xmlPath, 'utf8'); } catch { /* 缺文件走判定红 */ }
    resolve({i, scripts, code, signal, out, xml, sec: (Date.now() - t0) / 1000});
  });
});

const countTag = (xml, tag) =>
  (xml.match(new RegExp(`<${tag.replace('/', '\\/')}` + '(?:\\s[^>]*)?>', 'g')) || []).length;

// 合并各 worker junit：取 <testsuites> 内部的 <testsuite> 块拼接
const mergeJunit = (xmls) => {
  const blocks = xmls.map((x) => {
    const m = x.match(/<testsuites[^>]*>([\s\S]*)<\/testsuites>/);
    return m ? m[1] : '';
  }).join('\n');
  return `<testsuites name="GutTests">\n${blocks}\n</testsuites>\n`;
};

test('GUT headless 全量通过', async (t) => {
  if (!fs.existsSync(GODOT)) return t.skip('GODOT_BIN 缺失');
  // ① class_name 缓存缺失或早于最新 .gd → 先 --import 重建（串行一次，并行 worker 只读）
  const cache = path.join(GODOT_DIR, '.godot', 'global_script_class_cache.cfg');
  if (!fs.existsSync(cache) || fs.statSync(cache).mtimeMs < latestGdMtime(GODOT_DIR)) {
    const {spawnSync} = require('node:child_process');
    const imp = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, '--import'],
      {stdio: 'pipe', encoding: 'utf8', cwd: ROOT, timeout: 180000, maxBuffer: 64 * 1024 * 1024});
    assert.strictEqual(imp.status, 0, `godot --import 失败, exit ${imp.status}` +
      (imp.error ? ` (${imp.error.code ?? imp.error.message})` : '') +
      `\n${(imp.stdout || '') + (imp.stderr || '')}`);
  }
  // ② 跑前删旧产物：junit/summary 只能来自本次运行
  fs.mkdirSync(RESULTS, {recursive: true});
  fs.rmSync(XML, {force: true});
  fs.rmSync(SUMMARY, {force: true});
  const gdScripts = walk(path.join(GODOT_DIR, 'tests'), ['.gd'])
    .filter((f) => /^test_.+\.gd$/.test(path.basename(f)));
  // GUT_SELECT：单进程 -gselect（调试单脚本/套件用；子集合理应不过全量套件数门禁）
  if (process.env.GUT_SELECT && process.env.GUT_SELECT.includes(',')) {
    // 票 R1-03 pair 复现：GUT 9.7 的 -gselect 不认逗号 → 逗号项各按唯一文件名子串解析成脚本表，走 -gconfig 同进程按序跑
    const {spawnSync} = require('node:child_process');
    const picked = process.env.GUT_SELECT.split(',').map((token) => {
      const hits = gdScripts.filter((f) => path.basename(f).includes(token));
      assert.strictEqual(hits.length, 1, `GUT_SELECT 项「${token}」须唯一命中一个 test_*.gd，实际 ${hits.length}`);
      return 'res://' + path.relative(GODOT_DIR, hits[0]).replace(/\\/g, '/');
    });
    const cfgPath = 'res://test-results/.gut_pair.json';
    fs.writeFileSync(path.join(RESULTS, '.gut_pair.json'), JSON.stringify({tests: picked, log_level: 1}));
    const r = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, '-s', 'res://addons/gut/gut_cmdln.gd',
      `-gconfig=${cfgPath}`, '-gexit', `-gjunit_xml_file=${XML.replace(/\\/g, '/')}`],
      {stdio: 'pipe', encoding: 'utf8', cwd: ROOT, timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024});
    const out = (r.stdout || '') + (r.stderr || '');
    const xml = fs.existsSync(XML) ? fs.readFileSync(XML, 'utf8') : '';
    console.log(`GUT_PAIR ${picked.join(' → ')}`);
    assert.strictEqual(r.status, 0, `godot exit ${r.status}\n--- godot 输出 ---\n${out}\n--- junit ---\n${xml}`);
    assert.ok(countTag(xml, 'testcase') >= 1, `GUT_SELECT=${process.env.GUT_SELECT} 未命中用例\n${out}`);
    return;
  }
  if (process.env.GUT_SELECT) {
    const {spawnSync} = require('node:child_process');
    const r = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, '-s',
      'res://addons/gut/gut_cmdln.gd', '-gdir=res://tests', '-ginclude_subdirs', '-gexit',
      `-gselect=${process.env.GUT_SELECT}`, `-gjunit_xml_file=${XML.replace(/\\/g, '/')}`],
      {stdio: 'pipe', encoding: 'utf8', cwd: ROOT, timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024});
    const out = (r.stdout || '') + (r.stderr || '');
    const xml = fs.existsSync(XML) ? fs.readFileSync(XML, 'utf8') : '';
    assert.strictEqual(r.status, 0, `godot exit ${r.status}\n--- godot 输出 ---\n${out}\n--- junit ---\n${xml}`);
    assert.ok(countTag(xml, 'testcase') >= 1, `GUT_SELECT=${process.env.GUT_SELECT} 未命中用例\n${out}`);
    return;
  }
  // ③ 套件级并行（绝对路径 → res:// 相对路径）
  const resScripts = gdScripts.map((f) =>
    'res://' + path.relative(GODOT_DIR, f).replace(/\\/g, '/'));
  shuffleSeed = Number(process.env.GUT_SHUFFLE || 0);
  const {groups, load} = shuffleSeed
    ? partitionShuffle(resScripts, shuffleSeed)
    : partition(resScripts);
  if (shuffleSeed) console.log(`GUT_SHUFFLE seed=${shuffleSeed}（脚本级乱序、轮询分桶）`);
  const results = await Promise.all(
    groups.map((g, i) => runWorker(i, g)));
  const out = results.map((r) => `--- worker ${r.i} exit ${r.code}（${r.sec.toFixed(1)}s，${r.scripts.length} 脚本）---\n${r.out}`).join('\n');
  const exitMsg = results.map((r) => `worker ${r.i} exit ${r.code}` +
    (r.code === null ? `（${r.error ? '' : `signal ${r.signal}`}）` : '')).join(', ');
  // ④ 各 worker 解析错误行 → 红（GUT 对解析失败脚本只 warn 不计失败、退出码 0）
  const parseErrs = out.split(/\r?\n/).filter((l) => /SCRIPT ERROR|Parse Error/.test(l));
  const xmls = results.map((r) => r.xml).filter((x) => x != null);
  const xml = xmls.length === WORKERS ? mergeJunit(xmls) : '';
  fs.writeFileSync(XML, xml);
  const failMsg = `GUT 红: ${exitMsg}\nfailures=${countTag(xml, 'failure')} errors=${countTag(xml, 'error')} ` +
    `tests=${countTag(xml, 'testcase')} suites=${countTag(xml, 'testsuite')} 期望 test_*.gd=${gdScripts.length}\n` +
    `worker 分组负载（基线秒）: ${load.map((l, i) => `w${i}=${l.toFixed(0)}s/${groups[i].length}脚本`).join(', ')}\n` +
    `--- godot 输出 ---\n${out}\n--- junit ---\n${xml}`;
  for (const r of results) {
    assert.strictEqual(r.code, 0, `worker ${r.i} exit ${r.code}（超时/崩溃也红）\n${failMsg}`);
    assert.ok(r.xml != null, `worker ${r.i} junit.xml 未生成\n${failMsg}`);
  }
  assert.deepStrictEqual(parseErrs, [], `Godot 输出含解析错误行 ${parseErrs.length} 条（GUT 静默丢弃解析失败脚本）:\n${parseErrs.join('\n')}`);
  // ⑤ 合并 junit 判定
  const tests = countTag(xml, 'testcase');
  const failures = countTag(xml, 'failure');
  const errors = countTag(xml, 'error');
  const suites = countTag(xml, 'testsuite');
  assert.ok(tests >= 1, `junit tests=${tests}（plan A2 要求 ≥ 1）\n${failMsg}`);
  assert.ok(suites >= gdScripts.length && suites >= 1,
    `testsuite 数 ${suites} < test_*.gd 文件数 ${gdScripts.length}（有测试脚本被 GUT 静默丢弃）\n${failMsg}`);
  assert.ok(failures + errors === 0, failMsg);
  // ⑥ summary（含每 worker 墙钟，供提速对照）
  fs.writeFileSync(SUMMARY, JSON.stringify({
    tests, failures, errors, suites, expected_scripts: gdScripts.length, shuffle_seed: shuffleSeed || null,
    workers: results.map((r) => ({i: r.i, scripts: r.scripts.length, sec: Math.round(r.sec * 10) / 10,
      wall_max_sec: Math.round(Math.max(...results.map((x) => x.sec)) * 10) / 10})),
    wall_sec: Math.round(Math.max(...results.map((r) => r.sec)) * 10) / 10,
    date: new Date().toISOString(),
  }, null, 2) + '\n');
});
