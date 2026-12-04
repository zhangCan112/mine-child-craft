#!/usr/bin/env node
'use strict';
/* bake-vanilla-lang.mjs — 票 W4-04 契约 1/3：语言 + 位图字体烘焙器（Node >= 20，零依赖）
   输入 packs/vanilla/raw/lang/zh_cn.json（W3-04 import-vanilla 下载产物）
   输出 1: packs/vanilla/lang/zh_cn.po（UTF-8 无 BOM；头 msgid ""/msgstr ""，Language: zh_CN、
          Project-Id-Version: vanilla 1.21.4、Content-Type: text/plain; charset=UTF-8、
          MIME-Version: 1.0）；只收 item.minecraft.* / block.minecraft.* 纯名（值含 % 跳过）；
          每条 msgid "<键>" + msgstr "<中文>"（转义 " 与 \，换行 \n）
   输出 2: packs/vanilla/font/mc_ascii.fnt（BMFont 文本，95 个 ASCII 32..126；page file
          default.png）。行列映射以 default.png 像素核验校正：格 = (col=code%16,
          row=⌊code/16⌋)，非票面 32+i 的 i 序（810 B 索引色 PNG，16×16 格 8×8，
          'A'=code65→(row4,col1) ink18 实测，票面公式会错位 32 格）。
   --verify：重算 sha1 比 bake-manifest.json（追加制，不动其它条目）并打印 {keys}，
   keys < 1500 → exit 1。default.png 由 import 侧就位（jar textures/font/ascii.png 拷贝，
   见票尾实测），本工具只校验存在。 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const RAW_LANG = path.join(PACK, 'raw', 'lang', 'zh_cn.json');
const OUT_PO = path.join(PACK, 'lang', 'zh_cn.po');
const OUT_FNT = path.join(PACK, 'font', 'mc_ascii.fnt');
const PAGE_PNG = path.join(PACK, 'font', 'default.png');
const KEYS_MIN = 1500;
const KEY_RE = /^(item|block)\.minecraft\./;
const sha1 = (p) => createHash('sha1').update(fs.readFileSync(p)).digest('hex');

// PO 单串转义：\ 与 " 转义，换行 \n（合同：只收纯名，正常无换行）
const esc = (s) => s.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n');

function bakePo() {
  const j = JSON.parse(fs.readFileSync(RAW_LANG, 'utf8'));
  const keys = Object.keys(j).filter((k) => KEY_RE.test(k) && !String(j[k]).includes('%')).sort();
  const lines = [
    'msgid ""',
    'msgstr ""',
    '"Language: zh_CN\\n"',
    '"Project-Id-Version: vanilla 1.21.4\\n"',
    '"Content-Type: text/plain; charset=UTF-8\\n"',
    '"MIME-Version: 1.0\\n"',
    '',
  ];
  for (const k of keys) {
    lines.push(`msgid "${esc(k)}"`);
    lines.push(`msgstr "${esc(String(j[k]))}"`);
    lines.push('');
  }
  fs.mkdirSync(path.dirname(OUT_PO), {recursive: true});
  fs.writeFileSync(OUT_PO, lines.join('\n'), 'utf8'); // Node utf8 无 BOM；join 用 \n = LF
  return keys.length;
}

// BMFont 文本 .fnt（契约 3 定式 + 行列校正 facts）；default.png 须已就位（与 .fnt 同目录）
function bakeFnt() {
  if (!fs.existsSync(PAGE_PNG)) {
    console.error('bake FAIL: packs/vanilla/font/default.png 缺失（jar textures/font/ascii.png 拷贝，见票尾实测）');
    process.exit(1);
  }
  const lines = [
    'info face="mc_ascii" size=8',
    'common lineHeight=9',
    'page id=0 file="default.png"',
    'chars count=95',
  ];
  for (let code = 32; code <= 126; code++) {
    // 行列校正（facts）：col = code % 16，row = ⌊code / 16⌋（票面 32+i 序错位 32 格）
    const x = (code % 16) * 8;
    const y = Math.floor(code / 16) * 8;
    lines.push(`char id=${code} x=${x} y=${y} width=6 height=8 xoffset=0 yoffset=0 xadvance=7 page=0 chnl=0`);
  }
  fs.mkdirSync(path.dirname(OUT_FNT), {recursive: true});
  fs.writeFileSync(OUT_FNT, lines.join('\n') + '\n', 'utf8');
}

function bake() {
  const keys = bakePo();
  bakeFnt();
  // bake-manifest.json 追加两件（保留既有条目，只增不删）
  const mfPath = path.join(PACK, 'bake-manifest.json');
  const mf = fs.existsSync(mfPath)
    ? JSON.parse(fs.readFileSync(mfPath, 'utf8'))
    : {generated_at: '', note: '', files: {}};
  mf.generated_at = new Date().toISOString();
  mf.files['lang/zh_cn.po'] = sha1(OUT_PO);
  mf.files['font/mc_ascii.fnt'] = sha1(OUT_FNT);
  fs.writeFileSync(mfPath, JSON.stringify(mf, null, 2) + '\n');
  console.log(`baked: ${keys} keys -> lang/zh_cn.po`);
  console.log(`baked: 95 chars -> font/mc_ascii.fnt`);
  console.log(JSON.stringify({keys}));
}

function verify() {
  const mfPath = path.join(PACK, 'bake-manifest.json');
  if (!fs.existsSync(mfPath)) {
    console.error('verify FAIL: bake-manifest.json 不存在（先跑无参烘焙）');
    return false;
  }
  const keys = bakePo();
  if (keys < KEYS_MIN) {
    console.error(`verify FAIL: keys ${keys} < ${KEYS_MIN}`);
    return false;
  }
  const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
  const bad = [];
  for (const rel of ['lang/zh_cn.po', 'font/mc_ascii.fnt']) {
    if (!mf.files[rel]) { bad.push(`${rel}: manifest 无记录`); continue; }
    const abs = path.join(PACK, rel);
    if (!fs.existsSync(abs)) { bad.push(`${rel}: 文件缺失`); continue; }
    if (sha1(abs) !== mf.files[rel]) bad.push(`${rel}: sha1 与记录不符`);
  }
  if (bad.length > 0) {
    console.error(`verify FAIL:\n${bad.join('\n')}`);
    return false;
  }
  console.log(JSON.stringify({keys}));
  console.log(`verify OK: keys=${keys}, lang/font 2 件 sha1 一致`);
  return true;
}

if (process.argv.includes('--verify')) {
  process.exit(verify() ? 0 : 1);
}
bake();
