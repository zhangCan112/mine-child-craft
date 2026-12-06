// merge-preview.cjs — 只读: 预演 main <- feat/forest-redesign 合并面(双方都改的文件 / 与 main 脏文件交集 / 冲突预演 / reparse 点)
const {execSync} = require('child_process');
const fs = require('fs');
const path = require('path');
const main = 'E:/my-craft-demo';
const wt = 'C:/Users/user/.local/share/opencode/worktree/1631a8/forest-redesign';
const outFile = 'E:/my-craft-demo/.scratch/world-forest-redesign/design-lead/audit/merge-preview.txt';
const out = [];
const p = (s) => out.push(s);
const run = (args, cwd) => { try { return {code: 0, out: execSync('git ' + args, {cwd, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']}).toString('utf8')}; } catch (e) { return {code: e.status, out: (e.stdout || '').toString('utf8'), err: (e.stderr || '').toString('utf8')}; } };
const g = (args, cwd = main) => run(args, cwd).out.trim();
try {
  const base = g('merge-base main feat/forest-redesign');
  p('merge-base ' + base);
  p('main HEAD ' + g('rev-parse --short main') + '  feature HEAD ' + g('rev-parse --short feat/forest-redesign'));
  p('ahead ' + g('rev-list --count main..feat/forest-redesign') + '  behind ' + g('rev-list --count feat/forest-redesign..main'));
  p('== main commits not in feature ==');
  g('log --format=%h %s feat/forest-redesign..main').split('\n').forEach((l) => p('  ' + l.slice(0, 150)));
  const mf = g('diff --name-only ' + base + ' main').split('\n').filter(Boolean);
  const ff = g('diff --name-only ' + base + ' feat/forest-redesign').split('\n').filter(Boolean);
  const both = mf.filter((f) => ff.includes(f));
  p('main changed ' + mf.length + '; feature changed ' + ff.length + '; both ' + both.length);
  both.forEach((f) => p('  BOTH ' + f));
  const dirty = g('status --short').split('\n').filter(Boolean).map((l) => l.slice(3).trim());
  const clash = dirty.filter((d) => ff.includes(d));
  p('== main dirty files that feature also changes (merge would refuse) ==');
  clash.forEach((f) => p('  CLASH ' + f));
  if (!clash.length) p('  (none)');
  p('== merge-tree dry run ==');
  const mt = run('merge-tree --write-tree main feat/forest-redesign', main);
  const lines = mt.out.split('\n').filter((l) => l.trim());
  p('  exit ' + mt.code + ' (0 = clean, 1 = conflicts)');
  lines.slice(0, 60).forEach((l) => p('  ' + l.slice(0, 160)));
  if (mt.err && mt.err.trim()) p('  stderr: ' + mt.err.trim().slice(0, 300));
  p('== reparse points under worktree root (depth 1) ==');
  for (const d of fs.readdirSync(wt)) {
    try { const st = fs.lstatSync(path.join(wt, d)); if (st.isSymbolicLink()) p('  LINK ' + d); } catch (e) { /* ignore */ }
  }
  let nm = 'absent'; try { nm = String(fs.lstatSync(path.join(wt, 'node_modules')).isSymbolicLink()); } catch (e) { /* absent */ }
  p('node_modules isSymbolicLink: ' + nm);
} catch (e) {
  p('ERROR ' + (e && e.stack || e));
}
fs.writeFileSync(outFile, out.join('\n'), 'utf8');
console.log('written ' + outFile);
