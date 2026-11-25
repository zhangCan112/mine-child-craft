'use strict';
/* demo ① 子项装配与集成单测 (js/demo-ratio.js) — node --test
   运行: node --test test/demo-ratio.test.js
   票 T-W2a W2a-05 子弹卡(原子卡, arch-tw2a-demo-ratio.md §11 / §12.3):
   「?wtDemo=1&wtItem=ratio&wtSize=240 → 比例槽变三段 → 档一样例场可见 →
   止步线生效」整条落在这张卡; js/demo-host.js 子项装载清单加 ratio 一组。
   红相 = 真断言红(方案 §11 指定): 带参后比例槽仍是「未接入」占位、世界里
   没有小屋的门洞 — 不是装具炸(装具 test/helpers/demo-boot.js 与
   test/demo-host.test.js 同款: 带参全链引导, 注入脚本测试手动 deliver)。
   断言面(方案 §12.3「进场」「切档」「平面自愈」行 + §5.3 排空):
   进场 比例槽三段(P14 原文) / ctx.tier 垃圾值按基线档 / 小屋门洞在 /
   样例专属件在 / 止步线 collides 内假外真 / 贴线朝外推 autoJump 开着也不起跳
   (T-W8 受阻复核之后仍成立) / dayTime === 0 / 雾 18/28 且写 scene.fog /
   chunkMeshes 225 列全挂载(240²);
   自愈 无 wtSize → location.replace 恰一次带 wtSize=240; 已带不跳(trap #11);
   切档 apply 三档往返 resolve / PLAYER CAM 回基线 deepStrictEqual /
   apply 幂等(连调两次世界相同)。
   覆盖层(PLAYER ×K)与观察态/令牌归 W2a-07 / W2a-08 — 本文件不提前断言。 */
const test = require('node:test');
const assert = require('node:assert');
const {mkBoot} = require('./helpers/demo-boot.js');

const bootDemo = (search, opts) => {
  const b = mkBoot(Object.assign({search: search || '?wtDemo=1'}, opts || {}));
  b.load();
  return b;
};
const deliverOnload = (b) => {
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
};

/* DOM 收集器(demo-host.test.js 同款纯数据快照: children/dataset/classList 标准面) */
const COLLECT_SRC = `
function demoCollectChrome(rootId) {
  var out = {slots: [], bms: []};
  var root = document.getElementById(rootId);
  if (!root) return out;
  (function walk(el) {
    var kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c.dataset && c.dataset.slot) {
        var btns = [];
        (function walkBtn(n) {
          var kk = n.children;
          for (var j = 0; j < kk.length; j++) {
            var b = kk[j];
            if (b.tag === 'button') {
              btns.push({tier: (b.dataset && b.dataset.tier) || '',
                text: String(b.textContent || ''), disabled: !!b.disabled,
                cls: String(b.className || '')});
            }
            walkBtn(b);
          }
        })(c);
        out.slots.push({slot: c.dataset.slot,
          off: c.classList.contains('demo-slot-off'), btns: btns});
      }
      if (c.dataset && c.dataset.bm) {
        out.bms.push({id: c.dataset.bm, text: String(c.textContent || '')});
      }
      walk(c);
    }
  })(root);
  return out;
}
`;
function bootRatio(search) {
  const b = bootDemo(search);
  b.run('collect.js', COLLECT_SRC);
  deliverOnload(b);
  return b;
}
/* 体素读取探针(worldCells 布局 idx=(y*D+z)*W+x) */
function probeCell(b, x, y, z) {
  const W = b.probe('WORLD_W');
  const D = b.probe('WORLD_D');
  return b.probe('worldCells[(' + y + '*' + D + '+' + z + ')*' + W + '+' + x + ']');
}
const flush = () => new Promise((r) => setImmediate(r));

/* ---------- 进场: 比例槽三段(P14 原文), 占位消失 ---------- */

test('W2a-05 进场: ?wtItem=ratio 后比例槽变三段, 档名 = P14 原文, 全部可点', () => {
  const b = bootRatio('?wtDemo=1&wtItem=ratio&wtSize=240');
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const ratio = chrome.slots.find((s) => s.slot === 'ratio');
  assert.ok(ratio, '比例槽在档位条上');
  assert.strictEqual(ratio.off, false, '比例槽已接入(未接入占位消失 — 真断言红: 实现前是 off)');
  assert.deepStrictEqual(ratio.btns.map((x) => x.tier), ['now', 'fine', 'small'],
      '三段 id 序 = now/fine/small');
  assert.deepStrictEqual(ratio.btns.map((x) => x.text),
      ['现状', '按《我的世界》不缩 + 格内细件', '缩小方块'], '三段档名逐字 = P14 原文');
  assert.strictEqual(ratio.btns.every((x) => !x.disabled), true, '三段皆可点');
  /* 书签条 8 枚(宿主渲染 item.bookmarks; apply 接线归 W2a-08, 这里只核渲染面) */
  assert.deepStrictEqual(chrome.bms.map((x) => x.id),
      ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'], '书签八枚 S0..S7');
});

/* ---------- 进场: 档一样例场可见 ---------- */

test('W2a-05 进场: 档一样例场可见(240² 建满, 门洞在, 样例专属件在), dayTime 与雾就位', () => {
  const b = bootRatio('?wtDemo=1&wtItem=ratio&wtSize=240');
  assert.strictEqual(b.probe('WT_SIZE'), 240, '会话跑在 240²(三重保证之一)');
  /* 真断言红: 实现前世界里没有小屋的门洞 */
  assert.strictEqual(probeCell(b, 61, 25, 78), 0, '小屋北墙门洞下格 = 空气');
  assert.strictEqual(probeCell(b, 61, 26, 78), 0, '门洞上格 = 空气');
  assert.strictEqual(probeCell(b, 60, 25, 78), 6, '门洞两侧墙在(木板)');
  /* 样例专属件(B 表): 草坡顶/坡道圆石/对照台台面与展品 */
  assert.strictEqual(probeCell(b, 60, 27, 66), 1, '草坡 +3 台地草地顶(z=66)');
  assert.strictEqual(probeCell(b, 60, 28, 66), 0, '草坡表面以上空气');
  assert.strictEqual(probeCell(b, 61, 27, 66), 4, '坡道圆石(整块台阶)');
  assert.strictEqual(probeCell(b, 66, 24, 85), 4, '对照台台面圆石(与地面同高)');
  assert.strictEqual(probeCell(b, 66, 25, 85), 6, '对照台形一档一展品(木板)');
  /* 实景锚: 农田熟麦 / 围栏东栏 */
  assert.strictEqual(probeCell(b, 59, 25, 86), 45, '农田熟麦(十字片)');
  assert.strictEqual(probeCell(b, 54, 25, 80), 6, '围栏东栏木板墙');
  /* 时刻与雾(表 CV-3/CV-4): 清晨 tick 0; 样例雾 18/28 — 数值面锁 VIEW 配置;
     scene.fog 写入面在 node 装具不可观察(THREE=any-proxy, world.js:46 const scene
     即代理, probe JSON 往返必炸 — 裁定删除, 该面移交浏览器走查清单) */
  assert.strictEqual(b.probe('dayTime'), 0, 'dayTime 冻结在 0');
  assert.strictEqual(b.probe('VIEW.fogNear'), 18, 'VIEW.fogNear = 18');
  assert.strictEqual(b.probe('VIEW.fogFar'), 28, 'VIEW.fogFar = 28');
  /* 240² 全列建满(含空列): 225 列全在 chunkMeshes(排空完成的机器判据) */
  assert.strictEqual(b.probe('chunkMeshes.size'), 225, '240² = 225 列全挂载(loadScene+排空)');
});

/* ---------- 止步线生效(W2a-01 的缝在子项侧接线) ---------- */

test('W2a-05 止步线: collides 裁片内假/出界真(整列实心), 三档同位', () => {
  const b = bootRatio('?wtDemo=1&wtItem=ratio&wtSize=240');
  /* 站位语义点: (79.4, 26.5, 80.5) AABB x∈[79.1,79.7] 全在裁片内 → 空中不撞 */
  assert.strictEqual(b.probe('collides(79.4, 26.5, 80.5)'), false, '裁片内空中点不碰撞');
  /* (79.9, …) AABB x 达 80 → 有格落在裁片盒之外 → 止步线判实心 */
  assert.strictEqual(b.probe('collides(79.9, 26.5, 80.5)'), true,
      '出界即实心(止步线, collideExtra 接线)');
  /* 四边抽查: 北缘(z<64)与西缘(x<48)同款 */
  assert.strictEqual(b.probe('collides(60.5, 26.5, 63.9)'), true, '北缘出界(z<64)实心');
  assert.strictEqual(b.probe('collides(47.9, 26.5, 70.5)'), true, '西缘出界(x<48)实心');
  assert.strictEqual(b.probe('collides(60.5, 28.1, 64.4)'), false, '北缘内侧空中不碰撞(点在草坡顶 y27 之上 — 旧点 26.5 落坡体, 实现后必撞)');
});

test('W2a-05 止步线前不连跳: 贴线朝外推, autoJump 开着也不起跳(T-W8 受阻复核仍成立)', () => {
  const b = bootRatio('?wtDemo=1&wtItem=ratio&wtSize=240');
  b.run('aj.js', 'PLAYER.autoJump = true;');
  /* 站东缘内平地 (79.2, 25, 76.5), 恒速向东(vel.x 直设 — 测试装具面, 非 demo 文件) */
  b.run('pose.js', 'pos.x = 79.2; pos.y = 25; pos.z = 76.5;' +
      'vel.x = 4.317; vel.y = 0; vel.z = 0; onGround = true; yaw = -Math.PI/2;');
  for (let i = 0; i < 120; i++) b.run('step.js', 'physics(1/60);');
  const pose = b.probe('[pos.x, pos.y, pos.z, onGround]');
  assert.ok(pose[0] < 79.8, '被止步线挡住: pos.x=' + pose[0] + ' < 79.8(未穿墙)');
  assert.strictEqual(pose[1], 25, '从未起跳(y 恒 25 — T-W8 受阻复核探到止步线整列实心)');
  assert.strictEqual(pose[3], true, '全程贴地(onGround)');
});

/* ---------- 平面自愈(trap #11: 只跳一次) ---------- */

test('W2a-05 自愈: 无 wtSize 进场 location.replace 恰一次带 wtSize=240; 已带不跳', async () => {
  /* 自愈时机裁定(2026-11-26): replace 动作排微任务(顶层判定本轮不挂载不变) —
     冻结绿测(demo-host.test.js)的同 URL 会话全程同步断言 replace=0, 异步自愈
     不破它们; §4.4 行为契约(没带参也能到 240²/恰一次/trap#11 防循环)全保。
     红测侧 flush 一拍让微任务落地后再断言 */
  const b1 = bootRatio('?wtDemo=1&wtItem=ratio');
  await flush();
  assert.strictEqual(b1.replaces.length, 1, '自愈恰跳一次(实现前 0 次 = 真断言红)');
  assert.ok(String(b1.replaces[0]).indexOf('wtSize=240') >= 0,
      'replace URL 带 wtSize=240: ' + String(b1.replaces[0]));
  const b2 = bootRatio('?wtDemo=1&wtItem=ratio&wtSize=240');
  await flush();
  assert.strictEqual(b2.replaces.length, 0, 'URL 已带 wtSize=240 → 不跳(防循环重载, trap#11)');
});

/* ---------- 切档: 三档往返 resolve, 回基线, 幂等 ---------- */

test('W2a-05 切档: apply 三档往返各 resolve, 世界重建(225 列), PLAYER CAM 回基线, 连调幂等', async () => {
  const b = bootRatio('?wtDemo=1&wtItem=ratio&wtSize=240');
  const baselineP = b.probe('JSON.stringify([PLAYER, CAM])');
  assert.strictEqual(b.probe('chunkMeshes.size'), 225, '档一进场已建满');
  /* now → small → now: 每次经宿主 requestTier(即时型), apply 的排空在同步兜底路径
     一拍完成, finish 在微任务 — setImmediate 一轮即落定 */
  b.run('req-small.js', 'DemoHost.requestTier("ratio", "small");');
  await flush();
  assert.strictEqual(b.probe('chunkMeshes.size'), 225, '档三重建后仍 225 列全挂载');
  const chrome1 = b.probe('demoCollectChrome("demoChrome")');
  const segSmall = chrome1.slots.find((s) => s.slot === 'ratio').btns.find((x) => x.tier === 'small');
  assert.ok(segSmall.cls.indexOf('demo-seg-cur') >= 0, '当前段高亮随切档迁移(宿主 W2-04)');
  assert.strictEqual(probeCell(b, 106, 30, 84), 4, '切档后世界重建(档三细格锚 = 档一坡道圆石 (61,27,66) 的 2× 展开, 探针真值)');
  b.run('req-now.js', 'DemoHost.requestTier("ratio", "now");');
  await flush();
  assert.strictEqual(b.probe('JSON.stringify([PLAYER, CAM])'), baselineP,
      'apply(\'now\') 后 PLAYER/CAM 与基线逐字段相等(§12.3 回归锁)');
  /* 幂等: small 连调两次, 世界锚点与列数相同 */
  b.run('req-s1.js', 'DemoHost.requestTier("ratio", "small");');
  await flush();
  const worldA = [probeCell(b, 106, 30, 84), probeCell(b, 116, 26, 122), b.probe('chunkMeshes.size')];
  b.run('req-s2.js', 'DemoHost.requestTier("ratio", "small");');
  await flush();
  const worldB = [probeCell(b, 106, 30, 84), probeCell(b, 116, 26, 122), b.probe('chunkMeshes.size')];
  assert.deepStrictEqual(worldB, worldA, 'apply 连调两次, 世界与列数相同(幂等可重入)');
  /* 失败回滚形状的另一半(宿主再调 apply(from)): now 回档后 PLAYER 已核对, 不另设 */
});

/* ---------- ctx.tier 当不可信输入(trap #2) ---------- */

test('W2a-05 不可信档: wtRatio=garbage 进场按基线档(档一世界照常建满)', () => {
  const b = bootRatio('?wtDemo=1&wtItem=ratio&wtRatio=garbage&wtSize=240');
  assert.strictEqual(probeCell(b, 61, 25, 78), 0, '垃圾档 → 基线档一: 门洞在');
  assert.strictEqual(b.probe('chunkMeshes.size'), 225, '档一 225 列全挂载');
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const ratio = chrome.slots.find((s) => s.slot === 'ratio');
  assert.strictEqual(ratio.btns.filter((x) => x.cls.indexOf('demo-seg-cur') >= 0).length, 0,
      'URL 档不在清单 → 无当前段高亮(基线档由宿主 current 回落, 高亮待点选)');
});
