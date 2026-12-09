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
   ⑧ GUT_SHUFFLE=<seed>（票 R1-03）：脚本级乱序 + 仍按权重贪心均衡分桶（票 R1-04：轮询分桶会让 worker 0 超时），抓同进程顺序依赖
       （test:gut:shuffle 两遍）；⑨ 并行 worker 超时 = max(600, 最长 worker 预估 × 1.5) 向上取百；⑩ BASELINE_SEC 全量权重表
       （70 套件；缺表项缺省 1 + WARN）；GUT_SELECT=a,b 逗号 = 两套件同进程按序跑（pair 复现）。 */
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
// 票 R2-05：GUT 子进程的 user:// 沙箱——Windows 上 Godot 的数据根取自 %APPDATA%，子进程环境改指
// godot/test-results/userdata/AppData ⇒ user:// = <沙箱>/Godot/app_userdata/McEngine，从进程第一行起隔离
//（运行期改 ProjectSettings 重定向无效，实测 2026-12-08； autoload 期的 Settings.load 也读不到玩家真实设置）。
// 根因 = 测试把 skin=mc_bare 存进玩家真实 settings.cfg + 删真实 slot1 存档。三条启动路径都带；
// MC_USER_SANDBOX 供 tests/gate/test_user_dir_sandbox.gd 断言（漏带则红）
const USER_SANDBOX = path.join(RESULTS, 'userdata', 'AppData');
const GUT_ENV = {...process.env, APPDATA: USER_SANDBOX, MC_USER_SANDBOX: USER_SANDBOX};

const WORKERS = 4; // 20 逻辑核 / 每进程约单核占用；存档组固定 worker 0
const TIMEOUT_MS = 1200000; // 缺省（pair / 单进程 -gselect 调试口径）；并行 worker 超时 = timeoutMsFor(load)：
// max(600, 最长 worker 预估 × 1.5) 向上取百（票 R1-04 §3：权重表全覆盖后按预估收放，600 s 下限 = 单套件最长 ≈ streaming 139 s 量级的防挂死兜底）
// 动 user://mc/（存档槽 / settings.cfg）的套件：并行进程共享 user://，必须同 worker 串行
const SHARED_USER_DIR = new Set([
  'test_block_light.gd', 'test_container.gd', 'test_death_respawn.gd',
  'test_furnace.gd', 'test_inventory_rules.gd', 'test_pause_settings.gd',
  'test_play_scene.gd', 'test_save.gd', 'test_t4_trial_pack.gd',
  'test_hud_touch_screens.gd', // W10-03：TouchClassic 开关写 settings.cfg（user:// 并发互踩防护）
  'test_day_one_loop.gd', // W6-04 端到端：start_world({save_slot: 1}) + save(1) + end_world + 读档
  'test_game_start.gd', // 票 R2-06：读档路径用例 save_slot 1 + 缺省视距用例写 settings view_distance
]);
// 基线权重（秒；未知脚本缺省 1 → WARN）：贪心均衡用，不参与判定
// 票 R1-04 全量权重表：72 套件全覆盖，来源 = R1-03 全量 junit <testsuite time=（2026-12-07 22:38，commit c006bbd4，
// 乱序 pass 2 的 .junit_worker_*.xml，四舍五入整数；GUT suite time 不含 before_all / after_all 的 start_world 开销）；
// 票 R1-04 ③：test_spawning.gd（632 s）按用例组拆三套件（_ring 环带 / 亮度抽签 · _cap 上限回补 / 成群 / 消失 / 燃烧 · _passive 被动节拍），
// 权重 = 原 14 用例分项之和 + 套件开销（公共夹具 fixtures/spawn_fixture.gd）
const BASELINE_SEC = {
  'test_spawning_passive.gd': 228, 'test_spawning_cap.gd': 204, 'test_spawning_ring.gd': 201,
  'test_streaming.gd': 139, 'test_day_one_loop.gd': 103,
  'test_passive_e2e.gd': 95, 'test_passive_aquatic.gd': 91, 'test_hostile_families.gd': 83,
  'test_death_respawn.gd': 64, 'test_combat.gd': 60, 'test_hostile_e2e.gd': 59,
  'test_player_physics.gd': 46, 'test_furnace.gd': 43, 'test_save.gd': 31,
  'test_passive_big.gd': 28, 'test_block_light.gd': 24, 'test_passive_farm.gd': 23,
  'test_hostile_others.gd': 22, 'test_play_scene.gd': 13, 'test_mesh_gen_bridge.gd': 13,
  'test_spawn_point.gd': 11, 'test_t4_trial_pack.gd': 9, 'test_clock.gd': 9,
  'test_survival.gd': 8, 'test_goal_selector.gd': 7, 'test_light_edit.gd': 6,
  'test_hud_touch_skin.gd': 6, 'test_goals_combat.gd': 6, 'test_item_entity.gd': 5,
  'test_hud_touch_input.gd': 5, 'test_goals_move.gd': 5, 'test_food_eat.gd': 4,
  'test_container.gd': 3, 'test_hud_components.gd': 3, 'test_model_bake.gd': 2,
  'test_water_swim.gd': 2, 'test_terrain_plains.gd': 2, 'test_mining.gd': 1,
  'test_inventory_rules.gd': 1, 'test_held_item.gd': 1, 'test_passive_burning.gd': 1,
  'test_inventory_screen.gd': 1, 'test_hud_touch_screens.gd': 1, 'test_vanilla_pack.gd': 1,
  'test_block_updates.gd': 1, 'test_pause_settings.gd': 1, 'test_recipes_match.gd': 1,
  'test_place.gd': 1, 'test_inv_bridge.gd': 1, 'test_block_drops.gd': 1,
  'test_crafting_screen.gd': 1, 'test_goals_target.gd': 1, 'test_drown.gd': 1,
  'test_goals_look.gd': 1, 'test_xp_orb.gd': 1, 'test_vanilla_lang.gd': 1,
  'test_stack_stamp.gd': 1, 'test_chunk_mesher_contract.gd': 1, 'test_frame_scheduler.gd': 1,
  'test_mc_input.gd': 1, 'test_world_topology.gd': 1, 'test_volume_dda.gd': 1,
  'test_section.gd': 1, 'test_light_engine.gd': 1, 'test_t3_zero_pack.gd': 1,
  'test_ray_merge.gd': 1, 'test_events_hooks.gd': 1, 'test_entities_raycast.gd': 1,
  'test_t1_api_registry.gd': 1, 'test_hud_layout.gd': 1, 'test_smoke.gd': 1,
  'test_chunk_column.gd': 1,
  'test_game_start.gd': 11, // 票 R2-06：进场内圈 5 例 + 缺省视距 1 例 + R2-06b 近到远 1 例；来源 = 2026-12-08 GUT_SELECT junit suite time 11.2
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

// 分组：SHARED_USER_DIR 全进 worker 0；其余按权重降序塞进当前最轻的 worker。
// order = 脚本表（原序 / 乱序后）：贪心只决定归属，组内跑序 = order 中的先后（乱序门禁据此改同进程顺序）
const partition = (scripts, order = scripts) => {
  const groups = Array.from({length: WORKERS}, () => []);
  const load = new Array(WORKERS).fill(0);
  const unknown = [];
  const weight = (s) => {
    const base = path.basename(s);
    const w = BASELINE_SEC[base] ?? 1;
    if (!(base in BASELINE_SEC)) unknown.push(base);
    return w;
  };
  // 先按 order 定组内顺序骨架：SHARED_USER_DIR 归 worker 0（顺序 = order 序）
  const rest = [];
  for (const s of order) {
    if (SHARED_USER_DIR.has(path.basename(s))) {
      groups[0].push(s);
      load[0] += weight(s);
    } else {
      rest.push([s, weight(s)]);
    }
  }
  if (unknown.length) console.log(`WARN 未知权重 ${unknown.length} 项（缺省 1，请补 BASELINE_SEC）: ${unknown.join(', ')}`);
  const sorted = rest.slice().sort((a, b) => b[1] - a[1]);
  const owner = new Map();
  for (const [s, w] of sorted) {
    const i = load.indexOf(Math.min(...load));
    groups[i].push(s);
    load[i] += w;
    owner.set(s, i);
  }
  // 非 0 组：乱序模式恢复 order 序（贪心只定归属，不定组内先后）；原分桶保持历次口径（权重降序）
  if (order !== scripts) {
    for (let i = 1; i < WORKERS; i++) {
      groups[i] = rest.filter(([s]) => owner.get(s) === i).map(([s]) => s);
    }
  }
  return {groups, load};
};

// 票 R1-03 / R1-04 §4 乱序门禁：GUT_SHUFFLE=<seed> → mulberry32(seed) 洗脚本表，再按权重贪心均衡分桶（票 R1-04：R1-03 的
// 轮询分桶把存档组 + test_spawning 全塞进 worker 0 ⇒ 1200 s 超时被杀；乱序只改「谁和谁同进程、谁先跑」，不改负载均衡）。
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

const shuffled = (scripts, seed) => {
  const out = scripts.slice();
  const rnd = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// 超时：最长 worker 预估 × 1.5 向上取百，下限 600 s；仍防挂死
const timeoutMsFor = (load) => Math.max(600, Math.ceil(Math.max(...load) * 1.5 / 100) * 100) * 1000;

// shuffleSeed 由测试体在调 runWorker 前置（0 = 原分桶）
let shuffleSeed = 0;
let workerTimeoutMs = TIMEOUT_MS;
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
  const t0 = Date.now();
  const child = spawn(GODOT, args, {stdio: ['ignore', 'pipe', 'pipe'], cwd: ROOT, env: GUT_ENV,
    timeout: workerTimeoutMs, killSignal: 'SIGKILL'});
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

// 票 G-04（2026-12-09）：GUT 对加载失败的测试脚本（解析错误等）静默丢弃，只跑其余脚本并以 0 退出
// ⇒ 单套件 / pair 运行会「假绿」（test_model_prewarm 首跑即如此）。子集运行的期望套件集必须全部出现在 junit 里。
const assertAllSuitesReported = (expectedScripts, xml, out) => {
  const reported = new Set(
    (xml.match(/<testsuite name="([^"]+)"/g) || []).map((m) => m.slice(m.indexOf('"') + 1, -1).replace(/^res:\/\//, '')));
  const missing = expectedScripts.map((s) => s.replace(/^res:\/\//, '')).filter((s) => !reported.has(s));
  assert.deepStrictEqual(missing, [],
    `以下套件没有出现在 junit（多半是脚本加载失败被 GUT 丢弃，看上面的 godot 输出找解析错误）：${missing.join(', ')}`);
};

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
    fs.rmSync(XML, {force: true}); // 票 G-04：先删旧 junit，防读到上次的绿文件
    const r = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, '-s', 'res://addons/gut/gut_cmdln.gd',
      `-gconfig=${cfgPath}`, '-gexit', `-gjunit_xml_file=${XML.replace(/\\/g, '/')}`],
      {stdio: 'pipe', encoding: 'utf8', cwd: ROOT, env: GUT_ENV, timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024});
    const out = (r.stdout || '') + (r.stderr || '');
    const xml = fs.existsSync(XML) ? fs.readFileSync(XML, 'utf8') : '';
    console.log(`GUT_PAIR ${picked.join(' → ')}`);
    assert.strictEqual(r.status, 0, `godot exit ${r.status}\n--- godot 输出 ---\n${out}\n--- junit ---\n${xml}`);
    assert.ok(countTag(xml, 'testcase') >= 1, `GUT_SELECT=${process.env.GUT_SELECT} 未命中用例\n${out}`);
    assertAllSuitesReported(picked, xml, out);
    return;
  }
  if (process.env.GUT_SELECT) {
    const {spawnSync} = require('node:child_process');
    // 票 G-04：-gselect 按子串选脚本；加载失败（解析错误等）的脚本会被 GUT 静默丢弃 ⇒ 必须「期望集 ⊆ junit 套件集」
    const expected = gdScripts
      .filter((f) => path.basename(f).includes(process.env.GUT_SELECT))
      .map((f) => 'res://' + path.relative(GODOT_DIR, f).replace(/\\/g, '/'));
    assert.ok(expected.length >= 1, `GUT_SELECT=${process.env.GUT_SELECT} 未命中任何 test_*.gd`);
    fs.rmSync(XML, {force: true});
    const r = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, '-s',
      'res://addons/gut/gut_cmdln.gd', '-gdir=res://tests', '-ginclude_subdirs', '-gexit',
      `-gselect=${process.env.GUT_SELECT}`, `-gjunit_xml_file=${XML.replace(/\\/g, '/')}`],
      {stdio: 'pipe', encoding: 'utf8', cwd: ROOT, env: GUT_ENV, timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024});
    const out = (r.stdout || '') + (r.stderr || '');
    const xml = fs.existsSync(XML) ? fs.readFileSync(XML, 'utf8') : '';
    assert.strictEqual(r.status, 0, `godot exit ${r.status}\n--- godot 输出 ---\n${out}\n--- junit ---\n${xml}`);
    assert.ok(countTag(xml, 'testcase') >= 1, `GUT_SELECT=${process.env.GUT_SELECT} 未命中用例\n${out}`);
    assertAllSuitesReported(expected, xml, out);
    return;
  }
  // ③ 套件级并行（绝对路径 → res:// 相对路径）
  const resScripts = gdScripts.map((f) =>
    'res://' + path.relative(GODOT_DIR, f).replace(/\\/g, '/'));
  shuffleSeed = Number(process.env.GUT_SHUFFLE || 0);
  const order = shuffleSeed ? shuffled(resScripts, shuffleSeed) : resScripts;
  const {groups, load} = partition(resScripts, order);
  workerTimeoutMs = timeoutMsFor(load);
  const estSec = Math.max(...load);
  if (shuffleSeed) console.log(`GUT_SHUFFLE seed=${shuffleSeed}（脚本级乱序 + 权重均衡分桶）`);
  console.log(`分桶预估（基线秒）: ${load.map((l, i) => `w${i}=${l.toFixed(0)}s/${groups[i].length}脚本`).join(', ')}；worker 超时 ${workerTimeoutMs / 1000} s`);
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
    workers: results.map((r, k) => ({i: r.i, scripts: r.scripts.length, est_sec: Math.round(load[k]),
      sec: Math.round(r.sec * 10) / 10, timeout_sec: workerTimeoutMs / 1000,
      wall_max_sec: Math.round(Math.max(...results.map((x) => x.sec)) * 10) / 10})),
    wall_sec: Math.round(Math.max(...results.map((r) => r.sec)) * 10) / 10,
    date: new Date().toISOString(),
  }, null, 2) + '\n');
});
