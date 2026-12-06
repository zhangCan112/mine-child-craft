/* D1-impl-2 工具(不入库): 构造提交拆分用的中间态文件(落 states/, 不碰工作区)。
    A-adventure-paths-build  = HEAD + E-6 ×2 + 辅助函数(③ 态: 东径/通廊两块回到 HEAD 版)
    A-adventure-grove-build  = HEAD + count 85(③ 态)
    D-adventure-core / D-scene-kit = 当前 - ⑤ 松叶接线(④ 态)
    用法: node mk-states.js */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execSync} = require('node:child_process');
const ROOT = path.join(__dirname, '..', '..', '..');
const S = path.join(__dirname, 'states');
const head = (f) => execSync('git show HEAD:' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
const cur = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const rep = (src, oldS, newS) => {
  const k = src.split(oldS).length - 1;
  if (k !== 1) throw new Error('匹配数 ' + k + ': ' + oldS.slice(0, 80));
  return src.replace(oldS, () => newS);
};
/* 从 lines 里切出「含 startMarker 的行 .. 其后首条 trim===endLine 的行」 */
const block = (lines, startMarker, endLine) => {
  let s = -1;
  for (let i = 0; i < lines.length; i++) if (lines[i].indexOf(startMarker) >= 0) { s = i; break; }
  if (s < 0) throw new Error('startMarker 未找到: ' + startMarker);
  let e = -1;
  for (let i = s + 1; i < lines.length; i++) if (lines[i].trim() === endLine) { e = i; break; }
  if (e < 0) throw new Error('endLine 未找到: ' + startMarker);
  return lines.slice(s, e + 1);
};
const swap = (srcLines, startMarker, endLine, newBlock) => {
  let s = -1;
  for (let i = 0; i < srcLines.length; i++) if (srcLines[i].indexOf(startMarker) >= 0) { s = i; break; }
  if (s < 0) throw new Error('startMarker 未找到: ' + startMarker);
  let e = -1;
  for (let i = s + 1; i < srcLines.length; i++) if (srcLines[i].trim() === endLine) { e = i; break; }
  if (e < 0) throw new Error('endLine 未找到: ' + startMarker);
  return srcLines.slice(0, s).concat(newBlock, srcLines.slice(e + 1));
};

/* ---- A: paths-build ③ 态 ---- */
{
  const F = 'test/adventure-paths-build.test.js';
  const headLines = head(F).split('\n');
  const curLines = fs.readFileSync(path.join(S, 'pre6-' + path.basename(F)), 'utf8').split('\n');
  const eastHead = block(headLines, "test('T-FOR-15 东径零变化", '});');
  const corHead = block(headLines, "test('T-FOR-15 通廊:", '});');
  let out = swap(curLines, "test('T-FOR-15 东径零变化", '});', eastHead);
  out = swap(out, "test('T-FOR-15 通廊:", '});', corHead);
  fs.writeFileSync(path.join(S, 'A-' + path.basename(F)), out.join('\n'), 'utf8');
  console.log('A-paths: east block', eastHead.length, 'lines, corridor block', corHead.length, 'lines; total', out.length);
}

/* ---- A: grove-build ③ 态 = HEAD + count 85 ---- */
{
  const F = 'test/adventure-grove-build.test.js';
  let src = head(F);
  src = rep(src,
      "test('T-FOR-16 图集接线: layout 98=桦侧/桦顶 99=桦叶格 + count 84(A1 四格+A1 续水面三格在册, 本票零新格)', () => {",
      "test('T-FOR-16 图集接线: layout 98=桦侧/桦顶 99=桦叶格 + count 85(A1 四格+A1 续水面三格+A3 松叶格在册, 本票零新格)', () => {");
  src = rep(src,
      "  assert.strictEqual(t.count, 84, 'count 84(A1 四格 77~80 + A1 续水面候选 81~83 在册, 本票零新格)');",
      "  assert.strictEqual(t.count, 85, 'count 85(A1 四格 77~80 + A1 续水面候选 81~83 + A3 松叶格 84 在册, 本票零新格)');");
  fs.writeFileSync(path.join(S, 'A-' + path.basename(F)), src, 'utf8');
  console.log('A-grove: ok', src.split('\n').length);
}

/* ---- D: adventure-core / scene-kit ④ 态 = 当前 - ⑤(松叶接线) ---- */
{
  let src = cur('js/adventure-core.js');
  src = rep(src,
      "        SceneKit.pine(x, top + 1, z, ADV_FOREST.salt.pine, ADV_O, {log: 5, leaf: B_PINE_LEAVES}); /* 松叶皮(§6.1 #9) */",
      "        SceneKit.pine(x, top + 1, z, ADV_FOREST.salt.pine, ADV_O);");
  src = rep(src,
      "        SceneKit.pine(cd.x, y, cd.z, g.salt + 5, ADV_O, {log: 5, leaf: B_PINE_LEAVES}); /* 松叶皮(§6.1 #9) */",
      "        SceneKit.pine(cd.x, y, cd.z, g.salt + 5, ADV_O);");
  src = rep(src,
      "    /* 巨松皮(§6.1 #9): 锥冠分支的 leafId 换松叶, 干仍原木 5 */\n" +
      "    const skin = g.quota.giantBirch ? [B_BIRCH_LOG, B_BIRCH_LEAVES] :\n" +
      "        (g.quota.giantPine ? [5, B_PINE_LEAVES] : [5, 7]);",
      "    const skin = g.quota.giantBirch ? [B_BIRCH_LOG, B_BIRCH_LEAVES] : [5, 7];");
  if (src.indexOf('B_PINE_LEAVES') >= 0) throw new Error('adventure-core ④ 态仍含 B_PINE_LEAVES');
  fs.writeFileSync(path.join(S, 'D-adventure-core.js'), src, 'utf8');

  let sk = cur('js/scene-kit.js');
  sk = rep(sk,
      "干/叶 id 注入缺省 5/7 逐字节不变, E-14/N-M03 桦树消费) / pine(锥冠, 盐必传;\n" +
      "     第 6 参可选 ids 同 tree, D1 勘误 ⑪ 松叶换皮消费) /",
      "干/叶 id 注入缺省 5/7 逐字节不变, E-14/N-M03 桦树消费) / pine(锥冠, 盐必传) /");
  sk = rep(sk,
      "     可选 org=散列原点(同 tree 口径, 干高吃内容坐标); 第 6 参可选 ids=\n" +
      "     {log,leaf} 干/叶 id 注入(同 tree 先例, D1 勘误 ⑪ 松叶换皮消费)——\n" +
      "     缺省 5/7 逐字节不变; pineSnowy 内部按 5 参调本成员不传 ids, 覆雪松零变化 */\n" +
      "  pine(x, baseY, z, salt, org, ids) {\n" +
      "    if (!skInWorld(x, z)) return;\n" +
      "    const logId = (ids && ids.log) || 5;\n" +
      "    const leafId = (ids && ids.leaf) || 7;\n" +
      "    const th = skTrunkH(x, z, salt, org);\n" +
      "    for (let i=0; i<th; i++) setBlockRaw(x, baseY+i, z, logId);\n",
      "     可选 org=散列原点(同 tree 口径, 干高吃内容坐标) */\n" +
      "  pine(x, baseY, z, salt, org) {\n" +
      "    if (!skInWorld(x, z)) return;\n" +
      "    const th = skTrunkH(x, z, salt, org);\n" +
      "    for (let i=0; i<th; i++) setBlockRaw(x, baseY+i, z, 5);\n");
  sk = rep(sk,
      "          if (getBlock(lx, ly, lz)===0) setBlockRaw(lx, ly, lz, leafId);\n" +
      "        }\n" +
      "      }\n" +
      "    }\n" +
      "    setBlockRaw(x, top+1, z, leafId); /* 顶帽 */",
      "          if (getBlock(lx, ly, lz)===0) setBlockRaw(lx, ly, lz, 7);\n" +
      "        }\n" +
      "      }\n" +
      "    }\n" +
      "    setBlockRaw(x, top+1, z, 7); /* 顶帽 */");
  if (sk.indexOf('松叶') >= 0) throw new Error('scene-kit ④ 态仍含松叶接线');
  fs.writeFileSync(path.join(S, 'D-scene-kit.js'), sk, 'utf8');
  console.log('D-core / D-scene-kit: ok');
}
