#!/usr/bin/env node
/* 工具(丢弃式 · 不入库) —— 物化 T1b 自测基线 feat/world-tuning@4803fde 的两个引擎文件到指定目录(按字节)
   ---------------------------------------------------------------------------------------
   为什么不开 worktree: 物理面只依赖 js/config.js + js/voxel.js(input.js 的 keys/touchMove/touchSprint
   由探针用占位替代)。按字节抽取这两个 blob 并核 git blob 哈希, 零仓库状态改动, 又能审计「跑的就是那个提交的码」。
   用法: node t1b-materialize.cjs <仓根> <输出目录>
   退出码: 0 = 两文件树内/计算/落盘三哈希一致; 2 = 哈希不符或取数失败。
   纪律: 对仓库零写入; 一律 node 直写字节(不走 PowerShell 重定向 —— 会重编码)。 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {execFileSync} = require('child_process');

const REV = '4803fde';
const FILES = ['js/config.js', 'js/voxel.js'];
const [REPO, OUTDIR] = process.argv.slice(2);
if (!REPO || !OUTDIR) {
  console.error('用法: node t1b-materialize.cjs <仓根> <输出目录>');
  process.exit(2);
}
const git = (args) => execFileSync('git', args, {cwd: REPO, maxBuffer: 64 * 1024 * 1024});
const blobOf = (buf) => {
  const h = crypto.createHash('sha1');
  h.update('blob ' + buf.length + '\0');
  h.update(buf);
  return h.digest('hex');
};
let ok = true;
try {
  const full = git(['rev-parse', REV]).toString('utf8').trim();
  console.log('REV ' + REV + ' = ' + full);
  for (const f of FILES) {
    const buf = git(['show', REV + ':' + f]);                       /* 字节级: 不经任何文本解码 */
    const treeBlob = git(['ls-tree', REV, f]).toString('utf8').trim().split(/\s+/)[2];
    const dst = path.join(OUTDIR, f);
    fs.mkdirSync(path.dirname(dst), {recursive: true});
    fs.writeFileSync(dst, buf);
    const disk = blobOf(fs.readFileSync(dst));
    const same = treeBlob === blobOf(buf) && treeBlob === disk;
    if (!same) ok = false;
    console.log(f + '  bytes=' + buf.length + '  blob=' + treeBlob.slice(0, 12) + '  落盘=' + disk.slice(0, 12) + '  一致=' + same);
  }
} catch (e) {
  ok = false;
  console.error('取数失败: ' + (e && e.message ? e.message : e));
}
console.log(ok ? 'OK -> ' + OUTDIR : 'FAIL');
process.exitCode = ok ? 0 : 2;
