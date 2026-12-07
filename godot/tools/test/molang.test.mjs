// ==== molang.test.mjs ====
// 名称: molang_test
// 职责: R1-01 Molang 子集求值器单测——表达式逐条对照手算值（算术 / 度制三角 / lerp / clamp / 三元 / 逻辑短接 /
//       赋值 / 缺省 0 / 输入表 / this 前值 / 不支持语法红例）+ 三文件 129 条表达式回放（NaN = 0）+ 采样器
// 用法: node --test godot/tools/test/molang.test.mjs
// 边界: Node 内建 test runner，零 npm 依赖；不跑 Godot；读 .cache/bedrock-samples（缺则回放用例 skip）
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  evaluate, evaluateAt, Unsupported, parse, collectReferences, round4,
  loadAnimationFile, iterExpressions, isMolangText, FOCUS_FILES, sampleAnimation, sampleTrack, sampleAll,
} from '../molang/index.mjs';
import { loadInputs, resolveAnimationInputs, missingInputs } from '../molang/inputs.mjs';

const ENV = (over = {}) => ({ time: 0, length: null, vars: {}, inputs: {}, prev: undefined, ...over });
const red = (expr, env = ENV(), re = /Unsupported/) => assert.throws(() => evaluate(expr, env), re);
const near = (expr, want, env = ENV(), eps = 1e-4) => {
  const got = evaluate(expr, env);
  assert.ok(Math.abs(got - want) <= eps, `${expr} = ${got}，期望 ${want}`);
  return got;
};
const CACHE_OK = fs.existsSync(new URL('../../.cache/bedrock-samples/resource_pack/animations/humanoid.animation.json', import.meta.url));

// ---- 字面量与算术 ----
test('字面量：整数 / 小数 / .5 / 1e-3 / 负号', () => {
  assert.equal(evaluate('180.0', ENV()), 180);
  assert.equal(evaluate('.5 + 1e-3', ENV()), 0.501);
  assert.equal(evaluate('-7', ENV()), -7);
  assert.equal(evaluate('2 + 3 * 4', ENV()), 14);
  assert.equal(evaluate('(2 + 3) * 4', ENV()), 20);
  assert.equal(evaluate('10 / 4', ENV()), 2.5);
  assert.equal(evaluate('7 % 3', ENV()), 1);
  assert.equal(evaluate('1 / 3', ENV()), 0.3333); // 四舍五入 1e-4
  assert.equal(evaluate('-(-3)', ENV()), 3);
});

test('幂 ^ 右结合、一元负号弱于 ^、指数可为负', () => {
  assert.equal(evaluate('2 ^ 3 ^ 2', ENV()), 512); // 2^(3^2)
  assert.equal(evaluate('-2 ^ 2', ENV()), -4); // -(2^2)
  assert.equal(evaluate('2 ^ -1', ENV()), 0.5);
  assert.equal(evaluate('math.pow(2, 10)', ENV()), 1024);
});

// ---- 度制三角 ----
test('math.sin(180) = 0、math.cos(0) = 1、度制入参 / 反三角输出度', () => {
  assert.equal(evaluate('math.sin(180)', ENV()), 0);
  assert.equal(evaluate('math.cos(0)', ENV()), 1);
  assert.equal(evaluate('math.sin(90)', ENV()), 1);
  assert.equal(evaluate('math.cos(180)', ENV()), -1);
  assert.equal(evaluate('math.tan(45)', ENV()), 1);
  assert.equal(evaluate('math.asin(1)', ENV()), 90);
  assert.equal(evaluate('math.acos(0)', ENV()), 90);
  assert.equal(evaluate('math.atan(1)', ENV()), 45);
  assert.equal(evaluate('math.atan2(1, 1)', ENV()), 45);
  assert.equal(evaluate('math.pi', ENV()), 3.1416);
});

test('其余函数：abs ceil floor round sqrt exp mod lerp clamp min max', () => {
  assert.equal(evaluate('math.abs(-3.5)', ENV()), 3.5);
  assert.equal(evaluate('math.ceil(1.2)', ENV()), 2);
  assert.equal(evaluate('math.floor(1.8)', ENV()), 1);
  assert.equal(evaluate('math.round(1.5)', ENV()), 2);
  assert.equal(evaluate('math.sqrt(16)', ENV()), 4);
  assert.equal(evaluate('math.exp(0)', ENV()), 1);
  assert.equal(evaluate('math.mod(7, 3)', ENV()), 1);
  assert.equal(evaluate('math.mod(-1, 3)', ENV()), 2); // 向下取整模（非 JS %）
  assert.equal(evaluate('11.25 * math.mod(31, 26)', ENV()), 56.25);
  assert.equal(evaluate('math.lerp(0, 10, 0.25)', ENV()), 2.5);
  assert.equal(evaluate('math.clamp(15, 0, 10)', ENV()), 10);
  assert.equal(evaluate('math.clamp(-5, 0, 10)', ENV()), 0);
  assert.equal(evaluate('math.min(3, 1, 2)', ENV()), 1);
  assert.equal(evaluate('math.max(3, 1, 2)', ENV()), 3);
});

// ---- 比较逻辑三元 ----
test('比较与逻辑（返回 1/0）', () => {
  assert.equal(evaluate('1 < 2', ENV()), 1);
  assert.equal(evaluate('2 <= 1', ENV()), 0);
  assert.equal(evaluate('3 > 2', ENV()), 1);
  assert.equal(evaluate('2 >= 2', ENV()), 1);
  assert.equal(evaluate('2 == 2', ENV()), 1);
  assert.equal(evaluate('2 != 2', ENV()), 0);
  assert.equal(evaluate('1 || 0', ENV()), 1);
  assert.equal(evaluate('0 || 0', ENV()), 0);
  assert.equal(evaluate('1 && 1', ENV()), 1);
  assert.equal(evaluate('1 && 0', ENV()), 0);
});

test('逻辑短接：x=0 时不求右侧除法', () => {
  assert.equal(evaluate('variable.x != 0 && 10 / variable.x > 1', ENV({ inputs: { x: 0 } })), 0);
  assert.equal(evaluate('variable.x != 0 && 10 / variable.x > 1', ENV({ inputs: { x: 5 } })), 1);
  assert.equal(evaluate('1 || 10 / variable.x > 1', ENV({ inputs: { x: 0 } })), 1);
});

test('三元与嵌套三元', () => {
  assert.equal(evaluate('variable.is_sneaking ? 15 : 0', ENV({ inputs: { is_sneaking: 1 } })), 15);
  assert.equal(evaluate('variable.is_sneaking ? 15 : 0', ENV()), 0);
  assert.equal(evaluate('1 ? 2 : 0 ? 3 : 4', ENV()), 2);
  assert.equal(evaluate('0 ? 2 : 0 ? 3 : 4', ENV()), 4);
  assert.equal(evaluate('variable.is_brandishing_spear || variable.is_holding_spyglass ? -1.0 : 1.0', ENV()), 1);
  assert.equal(evaluate('variable.is_brandishing_spear || variable.is_holding_spyglass ? -1.0 : 1.0', ENV({ inputs: { is_holding_spyglass: 1 } })), -1);
});

// ---- 变量 / 输入表 / this / 查询 ----
test('赋值 variable.x = E（仅整表达式末尾），返回赋值', () => {
  const env = ENV();
  assert.equal(evaluate('variable.x = 5', env), 5);
  assert.equal(env.vars.x, 5);
  assert.equal(evaluate('variable.y = math.sin(90) * 2', env), 2);
  red('variable.x = 1; variable.x * 2', env); // 多语句
  red('variable.x = variable.y = 1', env); // 链式赋值
  red('math.sin(variable.x = 1)', env); // 非末尾
  red('query.x = 1', env); // 只能赋 variable
});

test('未赋值变量读 0；vars 优先于 inputs', () => {
  assert.equal(evaluate('variable.nope + 1', ENV()), 1);
  assert.equal(evaluate('v.nope + 1', ENV()), 1);
  assert.equal(evaluate('variable.swim_amount * 9', ENV({ inputs: { swim_amount: 1 } })), 9);
  assert.equal(evaluate('variable.swim_amount * 9', ENV({ vars: { swim_amount: 0.5 }, inputs: { swim_amount: 1 } })), 4.5);
});

test('this = env.prev，undefined ⇒ 0', () => {
  assert.equal(evaluate('math.lerp(this, 10, 0.5)', ENV()), 5);
  assert.equal(evaluate('math.lerp(this, 10, 0.5)', ENV({ prev: 4 })), 7);
  assert.equal(evaluate('variable.leg_rot - this', ENV({ inputs: { leg_rot: 0.25 } })), 0.25);
  assert.equal(evaluate('-variable.leg_rot - this', ENV({ inputs: { leg_rot: 0.25 } })), -0.25);
});

test('query.anim_time / life_time = time；context.is_first_person = 0', () => {
  assert.equal(evaluate('query.anim_time + query.life_time', ENV({ time: 0.25 })), 0.5);
  assert.equal(evaluate('q.life_time * 2', ENV({ time: 0.5 })), 1);
  assert.equal(evaluate('query.modified_distance_moved', ENV({ inputs: { __dist: 7 } })), 7);
  assert.equal(evaluate('context.is_first_person', ENV()), 0);
  assert.equal(evaluate('math.cos(query.life_time * 103.2) * 2.865 + 2.865', ENV({ time: 0 })), 5.73);
});

test('未登记 query 抛 Unsupported；输入表登记后可读', () => {
  red('query.target_x_rotation');
  assert.equal(evaluate('query.target_x_rotation - 90.0', ENV({ inputs: { 'query.target_x_rotation': 10 } })), -80);
  red('context.is_in_lava');
});

test('真实表达式：zombie 攻击臂 / humanoid bob（*- 贴写）/ sneaking clamp', () => {
  assert.equal(evaluate('math.sin(variable.attack_time * 180.0) * 57.3', ENV({ inputs: { attack_time: 0 } })), 0);
  assert.equal(evaluate('math.sin(variable.attack_time * 180.0) * 57.3', ENV({ inputs: { attack_time: 0.5 } })), 57.3);
  assert.equal(evaluate('((math.cos(query.life_time * 103.2) * 2.865) + 2.865) *-1.0', ENV()), -5.73);
  assert.equal(evaluate('math.clamp(query.target_x_rotation - 105 - (variable.is_sneaking ? 15 : 0), -170, 180)', ENV({ inputs: { is_sneaking: 1, 'query.target_x_rotation': 0 } })), -120);
  assert.equal(evaluate('math.sin(math.sqrt(variable.attack_time) * 360) * 11.46', ENV({ inputs: { attack_time: 0.25 } })), 0); // sin(180°)
});

test('NaN / Infinity 原样返回（调用方判 skipped）', () => {
  assert.ok(Number.isNaN(evaluate('math.sqrt(-1)', ENV())));
  assert.equal(evaluate('1 / 0', ENV()), Infinity);
  assert.equal(round4(0.123456), 0.1235);
});

// ---- 不支持语法红例 ----
test('不支持语法：pre_animation / loop / return / 多语句 / 随机 / lerprotate / 结构体 / 字符串 / ??', () => {
  red('pre_animation');
  red('loop(3) { variable.x = 1; }');
  red('return 1.0');
  red('variable.a = 1; variable.a * 2');
  red('math.random(0, 1)');
  red('math.die_roll(1, 2, 3)');
  red('math.hash(1, 2)');
  red('math.lerprotate(0, 90, 0.5)');
  red('math.inverse_lerp(0, 1, 0.5)');
  red('math.sin(90) + math.pi(1)'); // 常量当函数
  red('q.property("minecraft:scaling")');
  red('q.block_state(0, 0, 0)');
  red('q.get_root_locator_offset(0, 0, 0)');
  red('q.get_actor("x")');
  red('q.head_y_rotation(0)');
  red('variable.riding_y_offset ?? 0.0');
  red('t.melee_spear = 1');
  red('{ variable.x = 1; }');
  red('variable.x = "a"');
  red('variable.arr[0]');
  red('!variable.x');
  red('variable.x += 1');
  red('math.sin(90', ENV(), /语法错误/);
  red('math.sin()', ENV());
  red('math.sin(1, 2)', ENV());
  red('math.lerp(0, 1)', ENV());
});

test('parse 缓存与引用收集', () => {
  const ast = parse('math.lerp(this, 0, variable.a) + query.life_time * context.is_first_person');
  assert.equal(parse('math.lerp(this, 0, variable.a) + query.life_time * context.is_first_person'), ast);
  const refs = collectReferences(ast);
  assert.deepEqual([...refs.variables], ['a']);
  assert.deepEqual([...refs.queries], ['life_time']);
  assert.deepEqual([...refs.contexts], ['is_first_person']);
  assert.deepEqual(missingInputs(refs, new Set(['a'])), []);
  assert.deepEqual(missingInputs(collectReferences(parse('variable.b + query.c')), new Set()), ['variable.b', 'query.c']);
});

// ---- 采样器 ----
test('采样器：连续表达式轨逐帧求值、常量轨折叠、关键帧 pre/post 线性插值、this 前值', () => {
  const r1 = sampleTrack(['math.cos(query.life_time * 180)', 0, 0], { fps: 2, length: 1, loop: false, inputs: {}, registered: new Set() });
  assert.equal(r1.status, 'ok');
  assert.deepEqual(r1.frames, [[1, 0, 0], [0, 0, 0], [-1, 0, 0]]); // t=0/0.5/1 → cos 0°/90°/180°
  const r2 = sampleTrack(1.5, { fps: 2, length: 1, loop: true, inputs: {}, registered: new Set() });
  assert.deepEqual(r2, { status: 'ok', constant: [1.5, 1.5, 1.5], hasExpr: false });
  const r3 = sampleTrack({ '0.0': [0, 0, 0], '1.0': [10, 0, 0] }, { fps: 2, length: 1, loop: false, inputs: {}, registered: new Set() });
  assert.equal(r3.frames.length, 3);
  assert.deepEqual(r3.frames[1], [5, 0, 0]);
  const r4 = sampleTrack({ '0.0': { pre: [0, 0, 0], post: ['variable.leg_rot - this', 0, 0] }, '1.0': ['-variable.leg_rot - this', 0, 0] }, { fps: 2, length: 1, loop: false, inputs: { leg_rot: 0.25 }, registered: new Set(['leg_rot']) });
  // key0.post: 0.25 - this(首键 0) = 0.25；key1.pre: -0.25 - this(0) = -0.25；key1.post: -0.25 - this(0.25) = -0.5；中点线性 = 0
  assert.deepEqual(r4.frames, [[0.25, 0, 0], [0, 0, 0], [-0.5, 0, 0]]);
  const r5 = sampleTrack(['math.random(0, 1)', 0, 0], { fps: 2, length: 1, loop: true, inputs: {}, registered: new Set() });
  assert.equal(r5.status, 'skipped');
  assert.match(r5.reasons[0], /unsupported/);
  const r6 = sampleTrack(['variable.nope', 0, 0], { fps: 2, length: 1, loop: true, inputs: {}, registered: new Set() });
  assert.equal(r6.status, 'skipped'); // 未登记输入 ⇒ skipped（不猜值）
  assert.match(r6.reasons[0], /unregistered/);
  const r7 = sampleTrack(['math.sqrt(-1)', 0, 0], { fps: 2, length: 1, loop: true, inputs: {}, registered: new Set() });
  assert.equal(r7.status, 'skipped');
  assert.match(r7.reasons[0], /non-finite/);
});

test('采样器：creeper.swelling 用输入表 → 常量 1.4 / 1.1 / 1.4；输入解析', () => {
  const table = loadInputs();
  const anim = { loop: true, bones: { body: { scale: ['variable.swelling_scale1', 'variable.swelling_scale2', 'variable.swelling_scale1'] } } };
  const s = sampleAnimation(anim, 'animation.creeper.swelling', table, { fps: 20 });
  assert.equal(s.stats.skipped, 0);
  assert.deepEqual(s.bones.body.scale.constant, [1.4, 1.1, 1.4]);
  const ri = resolveAnimationInputs(table, 'animation.creeper.swelling');
  assert.equal(ri.inputs.swelling_scale1, 1.4);
  assert.equal(ri.sources.swelling_scale1, 'animations');
  assert.equal(ri.sources.attack_time, 'defaults');
  assert.ok(ri.registered.has('query.target_x_rotation'));
});

// ---- 三文件回放（票面 env：time 0 / 固定四输入）+ 输入表全量 ----
test('三文件 129 条表达式回放：票面 env 无 NaN；输入表 env 仅 ?? 一条 Unsupported', (t) => {
  if (!CACHE_OK) { t.skip('缺 .cache/bedrock-samples'); return; }
  const table = loadInputs();
  const ticketEnv = { time: 0, vars: {}, inputs: { swim_amount: 1, attack_time: 0, tcos0: 0, swelling_scale1: 1.5 } };
  let okT = 0; let unsT = 0; let nanT = 0; let okI = 0; let unsI = 0; let nanI = 0; const unsList = [];
  for (const f of FOCUS_FILES) {
    const r = loadAnimationFile(`${f}.animation.json`);
    assert.ok(r.ok, `${f} 解析失败`);
    for (const e of iterExpressions(r.data)) {
      if (!isMolangText(e.expr)) continue;
      try { if (Number.isNaN(evaluate(e.expr, ticketEnv))) nanT += 1; else okT += 1; } catch (err) { if (err instanceof Unsupported) unsT += 1; else throw err; }
      const { inputs, registered } = resolveAnimationInputs(table, e.animation);
      try { if (Number.isNaN(evaluate(e.expr, { time: 0, inputs, prev: 0 }))) nanI += 1; else okI += 1; } catch (err) { if (err instanceof Unsupported) { unsI += 1; unsList.push(`${e.animation}:${e.bone}.${e.prop} ${err.message}`); } else throw err; }
    }
  }
  t.diagnostic(`票面 env：成功 ${okT} / Unsupported ${unsT} / NaN ${nanT}`);
  t.diagnostic(`输入表 env：成功 ${okI} / Unsupported ${unsI} / NaN ${nanI}${unsList.length ? ` → ${unsList.join('; ')}` : ''}`);
  assert.equal(nanT, 0);
  assert.equal(nanI, 0);
  assert.equal(unsI, 1);
  assert.match(unsList[0], /\?\?/);
});

test('sampleAll 三文件：skipped 占比 ≤ 30%（实测打印）', (t) => {
  if (!CACHE_OK) { t.skip('缺 .cache/bedrock-samples'); return; }
  const rep = sampleAll(FOCUS_FILES);
  const skippedPct = (100 * rep.total.skipped) / rep.total.exprTracks;
  t.diagnostic(`动画 ${rep.total.animations} · 轨道 ${rep.total.tracks} · 含表达式轨道 ${rep.total.exprTracks} · skipped ${rep.total.skipped}（${skippedPct.toFixed(1)}%）`);
  for (const f of rep.perFile) t.diagnostic(`${f.file}: anims ${f.animations} tracks ${f.tracks} expr ${f.exprTracks} skipped ${f.skipped}`);
  assert.equal(rep.total.animations, 33);
  assert.ok(skippedPct <= 30, `skipped ${skippedPct.toFixed(1)}%`);
});
