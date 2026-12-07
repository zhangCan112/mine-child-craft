/* ==== sample-all.mjs ====
 * 名称: molang_sample_all
 * 职责: R1-01 采样驱动——对 bedrock-samples 动画文件（缺省 zombie / creeper / humanoid 三文件）逐动画跑
 *       Molang 子集采样 → 常量关键帧 JSON 写入 godot/.cache/molang-samples/<file>.json（R1-02 烘 AnimationPlayer 的输入），
 *       打印 skipped 统计（skipped / 含表达式轨道），超过阈值退出码 2（门禁）
 * 用法: node godot/tools/molang/sample-all.mjs [--files zombie,creeper,humanoid] [--fps 20] [--out <dir>] [--max-skipped 30]
 * 边界: 纯 Node、只读 .cache；不写 packs/**（产物由 R1-02 烘）；本票不运行 Godot
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadAnimationFile, FOCUS_FILES } from './census.mjs';
import { loadInputs } from './inputs.mjs';
import { sampleAnimation, SAMPLE_FPS } from './sampler.mjs';

export const DEFAULT_OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../.cache/molang-samples');

function parseArgs(argv) {
  const a = { files: FOCUS_FILES, fps: SAMPLE_FPS, out: DEFAULT_OUT, maxSkipped: 30 };
  for (let i = 0; i < argv.length; i += 1) {
    const k = argv[i];
    if (k === '--files') a.files = argv[++i].split(',').map((s) => s.trim());
    else if (k === '--fps') a.fps = Number(argv[++i]);
    else if (k === '--out') a.out = path.resolve(argv[++i]);
    else if (k === '--max-skipped') a.maxSkipped = Number(argv[++i]);
  }
  return a;
}

export function sampleAll(files, opts = {}) {
  const table = opts.table || loadInputs();
  const fps = opts.fps ?? SAMPLE_FPS;
  const perFile = [];
  const total = { animations: 0, tracks: 0, exprTracks: 0, skipped: 0 };
  const results = [];
  for (const f of files) {
    const r = loadAnimationFile(`${f}.animation.json`);
    if (!r.ok) { perFile.push({ file: f, error: r.error }); continue; }
    const anims = [];
    const agg = { file: f, animations: 0, tracks: 0, exprTracks: 0, skipped: 0, reasons: {} };
    for (const [name, anim] of Object.entries(r.data.animations || {})) {
      const s = sampleAnimation(anim, name, table, { fps });
      anims.push(s);
      agg.animations += 1;
      agg.tracks += s.stats.tracks; agg.exprTracks += s.stats.exprTracks; agg.skipped += s.stats.skipped;
      Object.assign(agg.reasons, s.stats.reasons);
    }
    perFile.push(agg);
    total.animations += agg.animations; total.tracks += agg.tracks; total.exprTracks += agg.exprTracks; total.skipped += agg.skipped;
    results.push({ source: `${f}.animation.json`, fps, animations: anims, stats: agg });
  }
  const ratio = total.exprTracks ? (100 * total.skipped) / total.exprTracks : 0;
  return { perFile, total, ratio, results };
}

function fmtReasons(reasons, max = 12) {
  const entries = Object.entries(reasons);
  return entries.slice(0, max).map(([k, v]) => `    ${k}: ${v.join(' | ')}`).join('\n') + (entries.length > max ? `\n    … 共 ${entries.length} 条` : '');
}

export function formatReport(rep) {
  const lines = [];
  for (const f of rep.perFile) {
    if (f.error) { lines.push(`${f.file}: 解析失败 ${f.error}`); continue; }
    const pct = f.exprTracks ? (100 * f.skipped) / f.exprTracks : 0;
    lines.push(`${f.file}: 动画 ${f.animations} · 轨道 ${f.tracks} · 含表达式轨道 ${f.exprTracks} · skipped ${f.skipped}（${pct.toFixed(1)}%）`);
    if (f.skipped) lines.push(fmtReasons(f.reasons));
  }
  lines.push(`合计：动画 ${rep.total.animations} · 含表达式轨道 ${rep.total.exprTracks} · skipped ${rep.total.skipped} · skipped 占比 ${rep.ratio.toFixed(1)}%`);
  return lines.join('\n');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const rep = sampleAll(args.files, { fps: args.fps });
  fs.mkdirSync(args.out, { recursive: true });
  for (const r of rep.results) {
    fs.writeFileSync(path.join(args.out, `${path.basename(r.source, '.animation.json')}.json`), `${JSON.stringify(r, null, 1)}\n`, 'utf8');
  }
  console.log(formatReport(rep));
  console.log(`输出：${args.out}（${rep.results.length} 文件）`);
  if (rep.ratio > args.maxSkipped) { console.log(`门禁：skipped 占比 ${rep.ratio.toFixed(1)}% > ${args.maxSkipped}%`); process.exit(2); }
}
