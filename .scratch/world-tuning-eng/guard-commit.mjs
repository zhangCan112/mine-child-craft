#!/usr/bin/env node
'use strict';
/* guard-commit.mjs — 守卫式提交脚本(2026-11-26 守门红提交事故后的现行防线补丁)。
 *   流程: ① 跑守门(默认 test/conventions.test.js, --full 则 npm test 全量) → 退码非 0 即中止,
 *         不暂存不提交(打印退码 ≠ 执行守卫——2026-11-26 真实违规教训: 守卫必须 if-abort);
 *   ②     暂存区核查: staged 集合必须与 --files 白名单逐字一致, 多一件少一件都中止;
 *   ③     两关全过才 git commit。
 *   用法: node guard-commit.mjs --files "a.md,b.md" --message "..." [--full]
 *   退出码: 0=已提交; 1=守门红; 2=暂存不符; 3=参数缺失。零依赖(Node 内建)。 */
import { execFileSync } from 'node:child_process';

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const filesArg = opt('files');
const message = opt('message');
const full = argv.includes('--full');
if (!filesArg || !message) {
  console.error('ABORT(3) - 缺参数: 需要 --files "逗号分隔白名单" 与 --message "提交信息"');
  process.exit(3);
}
const files = filesArg.split(',').map((s) => s.trim()).filter(Boolean);

/* ① 守门: 退码非 0 即中止(execFileSync 对非零退码 throw = if-abort 落实) */
console.log('[guard] 守门开始(' + (full ? 'npm test 全量' : 'conventions 守门') + ')…');
try {
  if (full) {
    const r = execFileSync('cmd', ['/c', 'npm test'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    r.split(/\r?\n/).filter((l) => /ℹ|✖/.test(l)).slice(-6).forEach((l) => console.log('[guard]   ' + l.trim()));
    if (!/fail 0\b/.test(r) || /✖/.test(r)) throw new Error('全量守门红');
  } else {
    execFileSync('node', ['--test', 'test/conventions.test.js'], { stdio: 'inherit' });
  }
} catch (e) {
  console.error('ABORT(1) - 守门红: 不暂存不提交(' + (e.message || '').split('\n')[0] + ')');
  process.exit(1);
}

/* ② 暂存区核查 */
execFileSync('git', ['add', '--', ...files], { stdio: 'inherit' });
const staged = execFileSync('git', ['-c', 'core.quotepath=false', 'diff', '--cached', '--name-only'], { encoding: 'utf8' })
  .split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const want = files.slice().sort();
const got = staged.slice().sort();
const same = want.length === got.length && want.every((f, i) => f === got[i]);
if (!same) {
  console.error('ABORT(2) - 暂存区与白名单不符: 不提交');
  console.error('  期望: ' + want.join(' | '));
  console.error('  实际: ' + got.join(' | '));
  execFileSync('git', ['reset', '-q', '--', ...files], { stdio: 'ignore' });
  process.exit(2);
}
console.log('[guard] 暂存区核查通过(' + staged.length + ' 件)');

/* ③ 提交 */
execFileSync('git', ['commit', '-q', '-m', message], { stdio: 'inherit' });
console.log('[guard] 已提交: ' +
  execFileSync('git', ['log', '-1', '--format=%h %p'], { encoding: 'utf8' }).trim());