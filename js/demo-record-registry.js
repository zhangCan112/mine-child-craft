'use strict';
/* ============================================================
   DemoRecordRegistry — 应用层(记录表清单唯一权威, 纯数据 + 纯函数)
   一句话职责: demo 家族三张记录表(走查 / 量测 PERF / 拍板)的列头清单与列序
   唯一权威, 以及 CSV 行与整份 CSV 的转义通道 — T-W2d 的模板导出与 iPad 填表
   照此取数, ②③ 子项直接沿用(只在专用读数两列填自己的口径)。
   interface: DEMO_RECORD_COLUMNS(走查 16 列, U9 §8.5) · DEMO_PERF_COLUMNS
     (量测 15 列, U9 §7.8 表 PERF) · DEMO_DECISION_COLUMNS(拍板 6 列, U9 §8.7) ·
     demoToCsvRow(values) → 一行(CSV 转义: 逗号/引号/换行 → 引号翻倍 + 整值
     包引号) · demoToCsv(rows) → 整份(UTF-8 带 BOM 开头, 每行收换行, 首行 =
     demoToCsvRow(列头))
   依赖(均经全局名, 调用期解析): 无(纯数据, 加载零副作用; 文件尾带 CommonJS
     导出守卫供单测)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-record-registry.test.js) ====
   列文案逐字对 U9 定稿(§7.8 / §8.5 / §8.7), 一字不改; 列序即行序 —
   「专用读数 ①②」两列是各子项的家族扩展位(U9 §8.5), 列位固定内容归子项。
   ============================================================ */

const DEMO_RECORD_COLUMNS = [
  '日期', '机型 · 端', '系统 · 浏览器', '轮次', 'DPR', '子项', '档位',
  '站位 · 场景', '动作', '看什么(判据)', '观察记录', '命中混淆项',
  '专用读数 ①', '专用读数 ②', '备注', '记录人',
];

const DEMO_PERF_COLUMNS = [
  '日期', '机型 · 端', '系统 · 浏览器', '画质档 · DPR', '子项', '档位',
  '建场时长(秒)', '帧率(稳态)', 'calls / tris', '常驻量', '翻转计数',
  'kills / ctxLost', '全程未被系统杀进程', '口径备注', '记录人',
];

const DEMO_DECISION_COLUMNS = [
  '决策项', '选项(单选)', '参数', 'PO 原话或签署', '日期', '记录人',
];

function demoToCsvRow(values) {
  return (values || []).map((v) => {
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',');
}

function demoToCsv(rows) {
  const body = (rows || []).map((r) => demoToCsvRow(r)).join('\n') + '\n';
  return '\uFEFF' + body;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DEMO_RECORD_COLUMNS, DEMO_PERF_COLUMNS, DEMO_DECISION_COLUMNS,
    demoToCsvRow, demoToCsv,
  };
}
