/* D1 施工脚本(不入库): grove-build 退役三件回撤判据装具(基线前滚后无回撤面) + 去 t14 依赖 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const p = path.join(__dirname, '..', '..', '..', 'test', 'adventure-grove-build.test.js');
const L = fs.readFileSync(p, 'utf8').split('\n');
const a = L.findIndex((l) => l.indexOf('/* 簇域判据(世界坐标 + 该档 o)') >= 0);
const b = L.findIndex((l) => l.indexOf('/* ============ config 两行') >= 0);
if (a < 0 || b < 0 || b <= a) throw new Error('anchors ' + a + ' ' + b);
L.splice(a, b - a,
  '/* 〔改造 D1 · 重定基线〕原「远圈密度回撤判据」(groveDomainAt/makeRetractJudge)与',
  '   「盒域干锚清单」(trunkColsInBox)随基线前滚退役: 差分锚 = D1 施工前, 240/320 差分',
  '   为空、480 差分归 D1 足迹(见建场① 四件); 回撤语义不再是本文件的判据面。 */',
  '');
const t14 = L.findIndex((l) => l.indexOf("const t14 = require('./helpers/t14-spec-tables.js');") >= 0);
if (t14 < 0) throw new Error('t14 require missing');
L.splice(t14, 1);
fs.writeFileSync(p, L.join('\n'));
console.log('ok', a, b, t14);
