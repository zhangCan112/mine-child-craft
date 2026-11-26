'use strict';
/* demo ① 书签与观察机位单测 (js/demo-ratio.js 观察态/令牌面) — node --test
   运行: node --test test/demo-ratio-observe.test.js
   票 T-W2a W2a-08(arch-tw2a-demo-ratio.md §11「W2a-08 书签与观察机位」行 /
   §6.3-§6.5 / §12.3 观察态行·令牌行):
   观察态进 = 宿主书签条点按(host demo-host.js L194 调 bm.apply, 就位机制归子项;
   BOOKMARKS 纯数据零函数, apply 由 demo-ratio.js 挂载时组装挂上)。观察态三件
   (§12.3): CameraRig.mounted 真 / 静态小人在站位且 rotation.y = stand.yaw /
   CAM_TANK.dist 被覆盖; 转自由态三件全还原。S5 例外: 无站位, 移动输入不转态,
   机位悬停, 无小人。转态触发(§6.4): 只在无切换在途时判定, 输入回零后再推一次;
   转自由态朝向 = 转态那一刻相机当前朝向(yaw/pitch 不回旧值)。当前站高亮走开
   不熄(U9 v1.0.4 §7.6 设计定稿; host 点击驱动迁移, 子项不加轮询口)。
   令牌(§12.3 令牌行): captureState→restoreState 往返; 令牌档≠当前档站位换算;
   外来令牌→缺省站位; 按令牌串幂等 — 同令牌连调第二次不调 ModeKit.spawn(桩计数
   1), 人物走开也不被拉回。宿主 W2-05d 调用点未落不阻塞: 子项协议面先行(方案
   §16.2「子项都不依赖」)。
   本测试即规格的 demo 侧契约(红方命名): demoPuppetState = 纯数据快照
   {id, x, z, yaw} | null(THREE 面装具下不可观察, 自持纯数据面供探); 观察态进出
   与令牌走 provider 对象 DemoRatioItem.captureState / .restoreState。
   转态输入注入: keys 置位(键盘方向键路, §6.4「推摇杆或按方向键」的确定面)。
   红相纪律: 所有 demo 顶层名 probe 前置 typeof 守卫 — 缺席给 null/undefined,
   断言红(装具零炸; conventions §7 红因分类)。 */
const test = require('node:test');
const assert = require('node:assert');
const {mkBoot} = require('./helpers/demo-boot.js');

const flush = () => new Promise((r) => setImmediate(r));
/* null-safe 探针: 守卫包裸名(name 缺席给 null), 求值体分离 — 断言红不装具炸 */
const probeS = (b, name, evalExpr) =>
  b.probe('(typeof ' + name + ' === "undefined") ? null : (' + evalExpr + ')');
const puppet = (b) => probeS(b, 'demoPuppetState', 'JSON.stringify(demoPuppetState)');

/* boot + 点书签(宿主 DOM onclick 面: [data-bm] 按钮, host L193-199; 假 DOM
   无 querySelectorAll — 手走 children 树, 05 COLLECT_SRC 同款) */
async function bootClick(bmId) {
  const b = mkBoot({search: '?wtDemo=1&wtItem=ratio&wtSize=240&wtRatio=now'});
  b.load();
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
  /* 收集器(05 COLLECT_SRC 的 bms 精简面): 高亮断言用 — 自注入, 不依赖宿主 */
  b.run('collect.js', `
    function demoCollectChrome(rootId) {
      var out = {bms: []};
      var root = document.getElementById(rootId);
      if (!root) return out;
      (function walk(el) {
        var kids = el.children;
        for (var i = 0; i < kids.length; i++) {
          var c = kids[i];
          if (c.dataset && c.dataset.bm) {
            out.bms.push({id: c.dataset.bm, text: String(c.textContent || ''),
              cls: String(c.className || '')});
          }
          walk(c);
        }
      })(root);
      return out;
    }
  `);
  await flush();
  b.run('click-bm.js', `
    var hit = null;
    (function walk(el) {
      if (hit) return;
      var kids = el.children;
      for (var i = 0; i < kids.length; i++) {
        var c = kids[i];
        if (c.tag === 'button' && c.dataset && c.dataset.bm === '${bmId}') { hit = c; return; }
        walk(c);
      }
    })(document.getElementById('demoChrome'));
    if (!hit) throw new Error('bookmark button not found: ${bmId}');
    hit.onclick();
  `);
  await flush();
  return b;
}

test('W2a-08 观察态进(S3): mounted 真, 小人站位+yaw=121°(对机位夹角<0.1°), CAM_TANK 覆盖', async () => {
  const b = await bootClick('S3');
  assert.strictEqual(b.probe('CameraRig.mounted'), true,
      '观察态: CameraRig.mounted 真(实得 ' + b.probe('CameraRig.mounted') + ')');
  const p = JSON.parse(puppet(b)) || {};
  assert.strictEqual(p.id, 'S3', '静态小人标识 = 书签 id(实现前 null = 红)');
  assert.strictEqual(p.x, 66.5, '小人站位 x = stand.x(U9 §8.2 誊抄)');
  assert.strictEqual(p.z, 71.5, '小人站位 z');
  const yaw = b.probe('DEMO_RATIO_BOOKMARKS[3].stand.yaw');
  assert.strictEqual(p.yaw, yaw, '小人面朝 = stand.yaw(清单同一来源, §6.5 落地条 2)');
  /* S3 = 121°: 朝向矢量与「站位→机位」同向, 夹角 < 0.1°(§12.3; 纸面对账 §6.5
     表: 站位→机位方位 120.96°, 121 是取整) — yaw 与方位角的差用最小角距离 */
  const cam = b.probe('DEMO_RATIO_BOOKMARKS[3].cam'); /* 裸对象: probe 摊平; stringify 版双重往返恒字符串(绿方打回成立) */
  const dx = cam.x - p.x;
  const dz = cam.z - p.z;
  const bearing = Math.atan2(-dx, -dz); /* yaw 0 = 北(−z), 90° = 西(−x) */
  let diff = Math.abs(p.yaw - bearing) % (2 * Math.PI);
  if (diff > Math.PI) diff = 2 * Math.PI - diff;
  assert.ok(diff < 0.1 * Math.PI / 180,
      'S3 朝向对机位夹角 < 0.1°(实得 ' + (diff * 180 / Math.PI).toFixed(4) + '°)');
  assert.notStrictEqual(b.probe('CAM_TANK.dist'), 6.5,
      'CAM_TANK.dist 被覆盖(引擎基线 6.5, 观察态载具偏移挂上; 实现前 = 6.5 = 红)');
});

test('W2a-08 观察态进(S0): 小人面北 yaw 0; S5 例外: 无站位无小人, mounted 仍真', async () => {
  const b = await bootClick('S0');
  const p0 = JSON.parse(puppet(b)) || {};
  assert.strictEqual(p0.id, 'S0', 'S0 小在(实现前 null = 红)');
  assert.strictEqual(p0.yaw, 0, 'S0 面北 yaw 0(§6.5 终值表)');
  const b5 = await bootClick('S5');
  assert.strictEqual(b5.probe('CameraRig.mounted'), true, 'S5 观察态仍进(悬停机位)');
  assert.notStrictEqual(b5.probe('CAM_TANK.dist'), 6.5,
      'S5 机位悬停: 载具偏移挂上(引擎基线 6.5; 实现前 = 6.5, 此断言红 — 防 S5 条假绿)');
  assert.strictEqual(puppet(b5), null, 'S5 无小人(demoPuppetState = null; 无站位 §6.5 终值表)');
});

test('W2a-08 转自由态: 移动输入转出, 三件全还原, 朝向取相机当前朝向不回旧值, 高亮不熄', async () => {
  /* 基线采点在干净 boot 上(点书签前) — §12.3「转自由态后三者全部还原」= 恢复
     引擎基线; 首版采在覆盖后(观察态期间值)语义错, 绿方打回连带裁定: 转出回写
     基线, 自由态期间不留覆盖惰值(载具系统读 dist 拿到覆盖值 = 跨卡隐患) */
  const bBase = mkBoot({search: '?wtDemo=1&wtItem=ratio&wtSize=240&wtRatio=now'});
  bBase.load();
  for (const el of bBase.injected) bBase.deliver(el);
  bBase.injected[bBase.injected.length - 1].onload();
  await flush();
  const camTankBase = bBase.probe('JSON.stringify(CAM_TANK)');
  const b = await bootClick('S3');
  await flush();
  /* 前置: 观察态已进 — 实现缺席时 mounted=false 恰是转出终态, 无此前置则本条假绿 */
  assert.strictEqual(b.probe('CameraRig.mounted'), true,
      '前置: 点书签后观察态已进(§6.4; 实现前 = 红)');
  await flush();
  /* 环视: 改 yaw/pitch(相机朝向绑定)到 B — 转自由态后人物朝向 = B ≠ 进观察态前 A */
  b.run('look-around.js', 'yaw = 1.2; pitch = -0.3;');
  const yawB = b.probe('yaw');
  b.run('walk-out.js', 'keys["KeyW"] = true;');
  await flush();
  b.run('walk-stop.js', 'keys["KeyW"] = false;');
  await flush();
  assert.strictEqual(b.probe('CameraRig.mounted'), false,
      '转自由态: mounted 还原(实现前恒 true = 红)');
  assert.strictEqual(puppet(b), null, '转自由态: 静态小人撤');
  assert.strictEqual(b.probe('JSON.stringify(CAM_TANK)'), camTankBase,
      '转自由态: CAM_TANK 还原基线(逐字节)');
  assert.strictEqual(b.probe('yaw'), yawB,
      '转自由态朝向 = 相机当前朝向 B(不回进观察态前旧值 A, §6.4 设计定稿)');
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const cur = chrome.bms.filter((x) => x.cls.indexOf('demo-bm-cur') >= 0);
  assert.strictEqual(cur.length, 1, '当前站高亮不熄: 转自由态仍亮着上次点的书签(§7.6)');
});

test('W2a-08 转态触发: 切换在途输入不转态; 回零后再推才转(§6.4/trap#29)', async () => {
  const b = await bootClick('S3');
  /* 切档在途(排空未完)立即注入移动输入 */
  b.run('req-small.js', 'DemoHost.requestTier("ratio", "small");');
  b.run('push-during.js', 'keys["KeyW"] = true;');
  await flush();
  b.run('release-during.js', 'keys["KeyW"] = false;');
  await flush();
  assert.strictEqual(b.probe('CameraRig.mounted'), true,
      '切换在途的输入不转自由态(排空期间摇杆被压着不算, §6.4)');
  /* 回零后再推一次 → 转自由态 */
  b.run('push-after.js', 'keys["KeyW"] = true;');
  await flush();
  b.run('release-after.js', 'keys["KeyW"] = false;');
  await flush();
  assert.strictEqual(b.probe('CameraRig.mounted'), false, '回零后再推才转自由态');
  /* S5 例外: 悬停机位下移动输入不转态 */
  const b5 = await bootClick('S5');
  b5.run('s5-push.js', 'keys["KeyW"] = true;');
  await flush();
  b5.run('s5-release.js', 'keys["KeyW"] = false;');
  await flush();
  assert.strictEqual(b5.probe('CameraRig.mounted'), true,
      'S5 移动输入不转自由态(机位保持悬停, §6.4 S5 例外; Q-A6 自决)');
});

/* ---------- 令牌: provider 协议面(宿主 W2-05d 调用点未落, 子项先行) ---------- */

test('W2a-08 令牌: capture/restore 往返, 跨档站位换算, 外来令牌缺省站位, 按令牌串幂等', async () => {
  const b = await bootClick('S3');
  const cap = probeS(b, 'DemoRatioItem.captureState',
      'JSON.stringify(DemoRatioItem.captureState())');
  assert.notStrictEqual(JSON.parse(cap), null, 'captureState 在(provider 协议面)');
  /* 往返: restore 同令牌 — 档与当前档相同, 站位不换算, 人物回到 S3 站 */
  b.run('restore.js', 'if (typeof DemoRatioItem.restoreState === "function") ' +
      'DemoRatioItem.restoreState(' + cap + ');');
  await flush();
  const p = JSON.parse(puppet(b)) || {};
  assert.strictEqual(p.id, 'S3', '往返后回 S3 站(实现前 null = 红)');
  /* 按令牌串幂等: spawn 桩计数 — 第二次 restore 同令牌不再 spawn(§12.3 桩计数 1) */
  b.run('spawn-stub.js', `
    var __origSpawn = ModeKit.spawn;
    var __spawnCalls = 0;
    ModeKit.spawn = function() { __spawnCalls++; return __origSpawn.apply(this, arguments); };
  `);
  b.run('restore2.js', 'if (typeof DemoRatioItem.restoreState === "function") ' +
      'DemoRatioItem.restoreState(' + cap + ');');
  await flush();
  assert.strictEqual(b.probe('__spawnCalls'), 1,
      '同令牌第二次 restore 不再 spawn(桩计数 1; 实现缺席 = 0 次或抛错 = 红)');
  const posAfter = b.probe('JSON.stringify([pos.x, pos.z])');
  b.run('walk-away.js', 'pos.x = 50; pos.z = 50;');
  b.run('restore3.js', 'if (typeof DemoRatioItem.restoreState === "function") ' +
      'DemoRatioItem.restoreState(' + cap + ');');
  await flush();
  assert.strictEqual(b.probe('JSON.stringify([pos.x, pos.z])'), posAfter,
      '人物走开后同令牌再 restore 不拉回(幂等的可观察面)');
  /* 跨档: restore 到 small 令牌 — 站位换算(toWorld), 档切换 */
  b.run('cap-small.js', 'DemoHost.requestTier("ratio", "small");');
  await flush();
  const capSmall = probeS(b, 'DemoRatioItem.captureState',
      'JSON.stringify(DemoRatioItem.captureState())');
  b.run('req-now.js', 'DemoHost.requestTier("ratio", "now");');
  await flush();
  b.run('restore-small.js', 'if (typeof DemoRatioItem.restoreState === "function") ' +
      'DemoRatioItem.restoreState(' + capSmall + ');');
  await flush();
  assert.strictEqual(b.probe('JSON.stringify([PLAYER.height, VIEW.fogNear])'),
      '[3.6,36]', '跨档 restore: 档随令牌(覆盖层随之施加)');
  /* 外来令牌(垃圾串): 缺省站位, 且只处理一次 */
  b.run('restore-garbage.js', 'if (typeof DemoRatioItem.restoreState === "function") ' +
      'DemoRatioItem.restoreState("not-a-token");');
  await flush();
  const garbagePos = b.probe('JSON.stringify([pos.x, pos.z])');
  b.run('restore-garbage2.js', 'if (typeof DemoRatioItem.restoreState === "function") ' +
      'DemoRatioItem.restoreState("not-a-token");');
  await flush();
  assert.strictEqual(b.probe('JSON.stringify([pos.x, pos.z])'), garbagePos,
      '外来令牌只处理一次(第二次不再动人物)');
});
