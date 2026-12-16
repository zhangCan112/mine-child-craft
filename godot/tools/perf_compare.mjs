import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'test-results');
const PRE = {
  hud_effects_tick_16: 'hud_effects_pre',
  hud_effects_tick_16_touch: 'hud_effects_pre',
  hud_all_tick_steady: 'hud_effects_pre',
  hud_all_tick_loaded: 'hud_all_tick_loaded_pre',
  door_opener_moving_no_door: 'door_opener_moving_pre',
  nav_natural_edit: 'nav_natural_edit_pre',
};

const load = (tag) => {
  const file = path.join(ROOT, `perf_task_modules${tag}.json`);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const out = {};
  for (const row of json.rows) out[row.case] = row.ns_per_op;
  return out;
};

const fmt = (ns) => {
  if (ns >= 1e6) return `${(ns / 1e6).toFixed(2)} ms`;
  if (ns >= 1e3) return `${(ns / 1e3).toFixed(2)} us`;
  return `${ns.toFixed(0)} ns`;
};

const net = (m, c) => (PRE[c] && m[PRE[c]] !== undefined ? Math.max(m[c] - m[PRE[c]], 0.001) : m[c]);

const [beforeTag = 'before', afterTag = 'after'] = process.argv.slice(2);
const a = load(beforeTag);
const b = load(afterTag);
const rows = [];
for (const c of Object.keys(a)) {
  if (!(c in b) || c.endsWith('_pre') || c === 'noop') continue;
  rows.push({c, b: net(a, c), a: net(b, c), g: a[c] / b[c]});
}
console.log('| case | before | after | speedup (net) | speedup (gross) |');
console.log('|---|---|---|---|---|');
let ge100 = 0;
let ge10 = 0;
let ge2 = 0;
for (const r of rows) {
  const x = r.b / r.a;
  if (x >= 100) ge100++;
  if (x >= 10) ge10++;
  if (x >= 2) ge2++;
  console.log(`| ${r.c} | ${fmt(r.b)} | ${fmt(r.a)} | ${x.toFixed(1)}x | ${r.g.toFixed(1)}x |`);
}
const main = rows.filter((r) => !r.c.startsWith('diag_'));
const mean = (list) => (list.length ? Math.exp(list.reduce((s, r) => s + Math.log(r.b / r.a), 0) / list.length) : 0);
const changed = main.filter((r) => r.b / r.a >= 1.15 || r.b / r.a < 0.87);
const regressions = main.filter((r) => r.b / r.a < 0.87);
console.log(`\ncases=${rows.length}  >=100x: ${ge100}  >=10x: ${ge10}  >=2x: ${ge2}`);
console.log(`geometric mean speedup, all ${main.length} non-diag cases: ${mean(main).toFixed(2)}x`);
console.log(`geometric mean speedup, ${changed.length} cases the optimization touches (>=1.15x or <0.87x): ${mean(changed).toFixed(2)}x`);
console.log(`regressions (<0.87x): ${regressions.map((r) => r.c).join(', ') || 'none'}`);
