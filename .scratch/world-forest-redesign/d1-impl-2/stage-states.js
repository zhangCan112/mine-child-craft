/* D1-impl-2 工具(不入库): 按状态文件暂存到 git index(工作区随后还原), 供提交拆分。
    用法: node stage-states.js <pairs-file>
    pairs-file 每行: <工作区相对路径>=<状态文件绝对或相对路径>
    流程: 逐对 读状态内容 → 写入工作区 → git add → 还原工作区为原内容。全部成功才落(任一步失败即中止并还原)。 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const ROOT = path.join(__dirname, '..', '..', '..');
const pairs = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
const backups = [];
try {
  for (const line of pairs) {
    const eq = line.indexOf('=');
    const target = line.slice(0, eq).trim();
    const stateFile = line.slice(eq + 1).trim();
    const tPath = path.join(ROOT, target);
    const orig = fs.readFileSync(tPath);
    backups.push([tPath, orig]);
    fs.writeFileSync(tPath, fs.readFileSync(stateFile));
    execFileSync('git', ['add', '--', target], {cwd: ROOT, stdio: 'inherit'});
    console.log('staged', target, '<-', path.basename(stateFile), fs.statSync(tPath).size, 'bytes');
  }
} finally {
  for (const [p, buf] of backups) fs.writeFileSync(p, buf);
  console.log('worktree restored for', backups.length, 'file(s)');
}
