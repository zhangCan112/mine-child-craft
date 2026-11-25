'use strict';
/* demo 记录表清单单测 — node --test (零依赖)
   运行: node --test test/demo-record-registry.test.js
   对应模块: js/demo-record-registry.js(-registry 契约: 清单唯一权威, 纯数据 +
   纯函数, 宿主域 require, 必有对着消费端断言的单测 — conventions §1.2)。
   覆盖面(蓝本 §6.7 + U9 定稿 §7.8 表 PERF / §8.5 走查记录表 / §8.7 拍板记录表):
   ① 三张表的列头与列序(走查 16 列 / 量测 PERF 15 列 / 拍板 6 列), 列文案逐字
      对 U9 锚; ② demoToCsvRow 的转义(逗号/引号/换行); ③ demoToCsv 整份以
      BOM 开头(表格软件直接打开), 列头行 = demoToCsvRow(列头清单) —
      消费端断言(T-W2d 的模板导出与 iPad 填表照此取数)。
   红绿形态: 红 → 绿。红基线: 模块缺席时 require 抛 MODULE_NOT_FOUND —
   属装具炸, 如实标(规范 §7.4); 转绿后变异自证(转义分支必红)。 */
const test = require('node:test');
const assert = require('node:assert');

const reg = require('../js/demo-record-registry.js');
const {DEMO_RECORD_COLUMNS, DEMO_PERF_COLUMNS, DEMO_DECISION_COLUMNS, demoToCsvRow, demoToCsv} = reg;

test('走查记录表: 16 列, 列序与列文案逐字对 U9 §8.5(列序即行序)', () => {
  assert.strictEqual(DEMO_RECORD_COLUMNS.length, 16,
      '走查记录表 16 列(U9 §8.5; 蓝本 §6.7)');
  assert.deepStrictEqual([...DEMO_RECORD_COLUMNS], [
    '日期', '机型 · 端', '系统 · 浏览器', '轮次', 'DPR', '子项', '档位',
    '站位 · 场景', '动作', '看什么(判据)', '观察记录', '命中混淆项',
    '专用读数 ①', '专用读数 ②', '备注', '记录人',
  ], '列头文案逐字(U9 §8.5 表「列」列), 一字不改');
});

test('量测记录表 PERF: 15 列, 列序与列文案逐字对 U9 §7.8(家族体例)', () => {
  assert.strictEqual(DEMO_PERF_COLUMNS.length, 15, '表 PERF 15 列(U9 §7.8)');
  assert.deepStrictEqual([...DEMO_PERF_COLUMNS], [
    '日期', '机型 · 端', '系统 · 浏览器', '画质档 · DPR', '子项', '档位',
    '建场时长(秒)', '帧率(稳态)', 'calls / tris', '常驻量', '翻转计数',
    'kills / ctxLost', '全程未被系统杀进程', '口径备注', '记录人',
  ], '列头文案逐字(U9 §7.8 表「列」列)');
});

test('拍板记录表: 6 列, 列体例对 U9 §8.7(决策项/选项/参数/PO 原话或签署 + 日期/记录人)', () => {
  assert.strictEqual(DEMO_DECISION_COLUMNS.length, 6, '拍板记录表 6 列(U9 §8.7)');
  assert.deepStrictEqual([...DEMO_DECISION_COLUMNS], [
    '决策项', '选项(单选)', '参数', 'PO 原话或签署', '日期', '记录人',
  ], '列头文案逐字(U9 §8.7 表头与底注)');
});

test('demoToCsvRow: 逗号/引号/换行的 CSV 转义(MC 表格软件口径: 引号翻倍 + 整值包引号)', () => {
  assert.strictEqual(demoToCsvRow(['a', 'b']), 'a,b', '无特字符原样直连');
  assert.strictEqual(demoToCsvRow(['a,b', 'c']), '"a,b",c', '含逗号整值包引号');
  assert.strictEqual(demoToCsvRow(['say "hi"', 'c']), '"say ""hi""",c', '引号翻倍');
  assert.strictEqual(demoToCsvRow(['两\n行', 'c']), '"两\n行",c', '含换行整值包引号');
  assert.strictEqual(demoToCsvRow([]), '', '空行');
  assert.strictEqual(demoToCsvRow(['带,逗号"和引号"']), '"带,逗号""和引号"""', '特字符组合');
});

test('demoToCsv: 整份以 BOM 开头, 首行 = 列头行的转义产物(消费端断言)', () => {
  const csv = demoToCsv([DEMO_RECORD_COLUMNS, ['2026-11-25', 'iPad 五代', '判读']]);
  assert.ok(csv.startsWith('\uFEFF'), 'UTF-8 带 BOM(表格软件直接打开)');
  const body = csv.slice(1);
  const lines = body.split('\n');
  assert.strictEqual(lines[0], demoToCsvRow([...DEMO_RECORD_COLUMNS]),
      '首行 = demoToCsvRow(列头清单) — 列序即行序的单一来源消费面');
  assert.strictEqual(lines[1], demoToCsvRow(['2026-11-25', 'iPad 五代', '判读']),
      '数据行同一转义通道');
  assert.ok(body.endsWith('\n'), '每行收 \n(含末行) — 行边界确定');
  assert.strictEqual(lines.length, 3, '两行数据 + 末行收尾切分出第三段空串');
});
