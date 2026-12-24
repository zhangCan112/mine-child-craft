'use strict';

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

const USER_SANDBOX = path.join(RESULTS, 'userdata', 'AppData');
const GUT_ENV = {...process.env, APPDATA: USER_SANDBOX, MC_USER_SANDBOX: USER_SANDBOX};

const WORKERS = 4;
const TIMEOUT_MS = 1200000;

const SHARED_USER_DIR = new Set([
  'test_block_light.gd', 'test_container.gd', 'test_death_respawn.gd',
  'test_furnace.gd', 'test_inventory_rules.gd', 'test_pause_settings.gd',
  'test_play_scene.gd', 'test_save.gd', 'test_t4_trial_pack.gd',
  'test_hud_touch_screens.gd',
  'test_day_one_loop.gd',
  'test_game_start.gd',
  'test_save_archive.gd',
  'test_hud_title.gd',
  'test_sky_weather.gd',
  'test_commands_gamerules.gd',
  'test_save_v2_migration_chunks.gd',
  'test_m4_overworld_e2e.gd',
  'test_farming_bed_block_data.gd',
  'test_dimensions_portals.gd',
  'test_advancements_pack_topo.gd',
  'test_advancements_live.gd',
  'test_m7_endgame_e2e.gd',
  'test_menu_click_regression.gd',
  'test_pad_touch_hud_e2e.gd',
  'test_high_risk_bugfix.gd',
  'test_dimension_layers.gd',
  'test_piston_engine.gd',
  'test_boss_fight_live.gd',
  'test_raid_live.gd',
  'test_redstone_live.gd',
  'test_redstone_io.gd',
  'test_minecarts.gd',
  'test_spawning_passive.gd',
  'test_tree_fall_visual.gd', 'test_tree_fell_plants.gd', 'test_tree_fell_species.gd',
  'test_redstone_world_e2e.gd',
  'test_basement_pack.gd', 'test_basement_world.gd', 'test_basement_entry.gd',
]);

const BASELINE_SEC = {
  'test_spawning_passive.gd': 228, 'test_spawning_cap.gd': 204, 'test_spawning_ring.gd': 201,
  'test_streaming.gd': 139, 'test_day_one_loop.gd': 103,
  'test_passive_e2e.gd': 95, 'test_passive_aquatic.gd': 91, 'test_hostile_families.gd': 83,
  'test_death_respawn.gd': 64, 'test_combat.gd': 60, 'test_hostile_e2e.gd': 59,
  'test_player_physics.gd': 46, 'test_furnace.gd': 43, 'test_save.gd': 31,
  'test_passive_big.gd': 28, 'test_block_light.gd': 24, 'test_passive_farm.gd': 23,
  'test_hostile_others.gd': 22, 'test_play_scene.gd': 30, 'test_mesh_gen_bridge.gd': 13,
  'test_spawn_point.gd': 53, 'test_t4_trial_pack.gd': 9, 'test_clock.gd': 9, 'test_redstone_io.gd': 9,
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
  'test_block_group.gd': 1, 'test_tree_fell.gd': 6,
  'test_hud_close.gd': 1, 'test_hud_chest.gd': 1, 'test_vanilla_hud.gd': 1,
  'test_hud_preview.gd': 1, 'test_chest_look.gd': 1,
  'test_game_start.gd': 11,
  'test_fluid_engine.gd': 28, 'test_audio.gd': 1,
  'test_save_archive.gd': 1, 'test_hud_title.gd': 1,
  'test_light_incremental.gd': 31, 'test_sky_weather.gd': 176,
  'test_particles_outline.gd': 2,
  'test_creative_camera.gd': 13, 'test_env_damage.gd': 16,
  'test_nonfull_geometry.gd': 2, 'test_random_tick_neighbors.gd': 3,
  'test_commands_gamerules.gd': 8,
  'test_falling_tnt_entity_env.gd': 15, 'test_use_climb_crawl_slip.gd': 15,
  'test_vanilla_m3_sandbox.gd': 10,
  'test_biome_storage_blend.gd': 2, 'test_nav_3d_hazard.gd': 3,
  'test_save_v2_migration_chunks.gd': 4,
  'test_overworld_biomes_caves.gd': 8, 'test_structures_cross_chunk.gd': 1,
  'test_structure_engine.gd': 1, 'test_structures_village.gd': 41,
  'test_m4_overworld_e2e.gd': 6,
  'test_equipment_combat.gd': 5, 'test_status_effects_brewing.gd': 5,
  'test_enchant_anvil_grindstone.gd': 2,
  'test_survival_effects_enchants.gd': 6, 'test_farming_placement.gd': 6,
  'test_farming_bed_block_data.gd': 6, 'test_mount_breed_tame.gd': 3,
  'test_villager_raid_m5_e2e.gd': 4,
  'test_redstone_engine.gd': 2, 'test_piston_engine.gd': 2, 'test_redstone_live.gd': 12,
  'test_redstone_sensors.gd': 8,
  'test_automation_rails.gd': 2, 'test_vanilla_m6_e2e.gd': 3, 'test_minecarts.gd': 2,
  'test_dimensions_portals.gd': 14, 'test_elytra_and_bosses.gd': 2,
  'test_advancements_pack_topo.gd': 3, 'test_advancements_live.gd': 3,
  'test_m7_endgame_e2e.gd': 9,
  'test_user_dir_sandbox.gd': 1, 'test_ai_combat_regression.gd': 4,
  'test_biome_tint_mesher.gd': 1, 'test_collision_builder.gd': 1,
  'test_entity_scenes.gd': 2, 'test_entity_tick_range.gd': 9,
  'test_event_subscriptions.gd': 1, 'test_model_prewarm.gd': 2,
  'test_nav_cache.gd': 2, 'test_player_touch_tap.gd': 1,
  'test_scene_structure.gd': 1, 'test_world_env.gd': 8,
  'test_w1_engine_ai_base.gd': 3, 'test_w1_shared_goals.gd': 5,
  'test_w1_vanilla_survival.gd': 2, 'test_w2_aquatic_mobs.gd': 23,
  'test_w2_hostile_mobs.gd': 35, 'test_w2_land_mobs.gd': 24,
  'test_w3_variants_visuals.gd': 3, 'test_w5_polish.gd': 1,
  'test_w6_equipment_textures_lightning.gd': 3, 'test_w7_npcs_village.gd': 12,
  'test_w8_ecology_blocks.gd': 5, 'test_w9_overworld_biomes.gd': 3,
  'test_ai_tuning.gd': 3, 'test_menu_click_regression.gd': 3,
  'test_pad_touch_hud_e2e.gd': 3, 'test_stations_hud_e2e.gd': 4,
  'test_high_risk_bugfix.gd': 60,
  'test_audio_system.gd': 10, 'test_audio_world.gd': 15,
  'test_biome_visuals.gd': 2, 'test_atlas_animations.gd': 1,
  'test_surface_flora.gd': 8, 'test_weather_precip.gd': 3, 'test_block_outline.gd': 3,
  'test_dimension_layers.gd': 140,
  'test_boss_fight_live.gd': 15, 'test_raid_live.gd': 6,
  'test_hud_status_bars.gd': 6, 'test_hud_trade_creative.gd': 4,
  'test_hud_chat_history.gd': 5, 'test_nav_doors_canopy_hazard.gd': 8,
  'test_bridge_selfcheck.gd': 3,
  'test_tree_fell_species.gd': 8, 'test_tree_fell_plants.gd': 5, 'test_tree_fall_visual.gd': 4,
  'test_redstone_world_e2e.gd': 90,
  'test_basement_pack.gd': 6, 'test_basement_world.gd': 110, 'test_basement_entry.gd': 33,
  'test_recipe_sweep.gd': 5, 'test_brewing_use_path.gd': 5,
  'test_item_display.gd': 6, 'test_item_drop_visual.gd': 5,
  'test_durability_bar.gd': 3, 'test_tool_wear.gd': 5, 'test_hud_touch_creative.gd': 1,
  'test_step_clock.gd': 4,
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
  if (order !== scripts) {
    for (let i = 1; i < WORKERS; i++) {
      groups[i] = rest.filter(([s]) => owner.get(s) === i).map(([s]) => s);
    }
  }
  return {groups, load};
};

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

const timeoutMsFor = (load) => Math.max(600, Math.ceil(Math.max(...load) * 1.5 / 100) * 100) * 1000;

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
  fs.rmSync(path.join(RESULTS, `.junit_worker_${i}.xml`), {force: true});
  const t0 = Date.now();
  const child = spawn(GODOT, args, {stdio: ['ignore', 'pipe', 'pipe'], cwd: ROOT, env: GUT_ENV,
    timeout: workerTimeoutMs, killSignal: 'SIGKILL'});
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  child.on('close', (code, signal) => {
    let xml = null;
    try { xml = fs.readFileSync(xmlPath, 'utf8'); } catch {  }
    resolve({i, scripts, code, signal, out, xml, sec: (Date.now() - t0) / 1000});
  });
});

const countTag = (xml, tag) =>
  (xml.match(new RegExp(`<${tag.replace('/', '\\/')}` + '(?:\\s[^>]*)?>', 'g')) || []).length;

const assertAllSuitesReported = (expectedScripts, xml, out) => {
  const reported = new Set(
    (xml.match(/<testsuite name="([^"]+)"/g) || []).map((m) => m.slice(m.indexOf('"') + 1, -1).replace(/^res:\/\//, '')));
  const missing = expectedScripts.map((s) => s.replace(/^res:\/\//, '')).filter((s) => !reported.has(s));
  assert.deepStrictEqual(missing, [],
    `以下套件没有出现在 junit（多半是脚本加载失败被 GUT 丢弃，看上面的 godot 输出找解析错误）：${missing.join(', ')}`);
};

const mergeJunit = (xmls) => {
  const blocks = xmls.map((x) => {
    const m = x.match(/<testsuites[^>]*>([\s\S]*)<\/testsuites>/);
    return m ? m[1] : '';
  }).join('\n');
  return `<testsuites name="GutTests">\n${blocks}\n</testsuites>\n`;
};

test('GUT headless 全量通过', async (t) => {
  if (!fs.existsSync(GODOT)) return t.skip('GODOT_BIN 缺失');
  const cache = path.join(GODOT_DIR, '.godot', 'global_script_class_cache.cfg');
  if (!fs.existsSync(cache) || fs.statSync(cache).mtimeMs < latestGdMtime(GODOT_DIR)) {
    const {spawnSync} = require('node:child_process');
    const imp = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, '--import'],
      {stdio: 'pipe', encoding: 'utf8', cwd: ROOT, timeout: 180000, maxBuffer: 64 * 1024 * 1024});
    assert.strictEqual(imp.status, 0, `godot --import 失败, exit ${imp.status}` +
      (imp.error ? ` (${imp.error.code ?? imp.error.message})` : '') +
      `\n${(imp.stdout || '') + (imp.stderr || '')}`);
  }
  fs.mkdirSync(RESULTS, {recursive: true});
  fs.rmSync(XML, {force: true});
  fs.rmSync(SUMMARY, {force: true});
  const gdScripts = walk(path.join(GODOT_DIR, 'tests'), ['.gd'])
    .filter((f) => /^test_.+\.gd$/.test(path.basename(f)));
  if (process.env.GUT_SELECT && process.env.GUT_SELECT.includes(',')) {
    const {spawnSync} = require('node:child_process');
    const picked = process.env.GUT_SELECT.split(',').map((token) => {
      const hits = gdScripts.filter((f) => path.basename(f).includes(token));
      assert.strictEqual(hits.length, 1, `GUT_SELECT 项「${token}」须唯一命中一个 test_*.gd，实际 ${hits.length}`);
      return 'res://' + path.relative(GODOT_DIR, hits[0]).replace(/\\/g, '/');
    });
    const cfgPath = 'res://test-results/.gut_pair.json';
    fs.writeFileSync(path.join(RESULTS, '.gut_pair.json'), JSON.stringify({tests: picked, log_level: 1}));
    fs.rmSync(XML, {force: true});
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
  const tests = countTag(xml, 'testcase');
  const failures = countTag(xml, 'failure');
  const errors = countTag(xml, 'error');
  const suites = countTag(xml, 'testsuite');
  assert.ok(tests >= 1, `junit tests=${tests}（plan A2 要求 ≥ 1）\n${failMsg}`);
  assert.ok(suites >= gdScripts.length && suites >= 1,
    `testsuite 数 ${suites} < test_*.gd 文件数 ${gdScripts.length}（有测试脚本被 GUT 静默丢弃）\n${failMsg}`);
  assert.ok(failures + errors === 0, failMsg);
  fs.writeFileSync(SUMMARY, JSON.stringify({
    tests, failures, errors, suites, expected_scripts: gdScripts.length, shuffle_seed: shuffleSeed || null,
    workers: results.map((r, k) => ({i: r.i, scripts: r.scripts.length, est_sec: Math.round(load[k]),
      sec: Math.round(r.sec * 10) / 10, timeout_sec: workerTimeoutMs / 1000,
      wall_max_sec: Math.round(Math.max(...results.map((x) => x.sec)) * 10) / 10})),
    wall_sec: Math.round(Math.max(...results.map((r) => r.sec)) * 10) / 10,
    date: new Date().toISOString(),
  }, null, 2) + '\n');
});

test('GUT 分桶守卫：动共享存档目录的测试脚本必须登记在 SHARED_USER_DIR', () => {
  const touch = /Mc\.save\b|save_slot|user:\/\/mc\/|remove_save_slots|reset_all\([^)]*,\s*true\s*\)/;
  const offenders = walk(path.join(GODOT_DIR, 'tests'), ['.gd'])
    .filter((f) => /^test_.+\.gd$/.test(path.basename(f)))
    .filter((f) => touch.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.basename(f))
    .filter((base) => !SHARED_USER_DIR.has(base));
  assert.deepStrictEqual(offenders, [],
    `这些脚本读写或清空各 worker 共用的 user://mc/，却会被分到别的 worker，与 worker 0 的存档用例互相踩：` +
    `${offenders.join(', ')}——登记进 SHARED_USER_DIR`);
});
