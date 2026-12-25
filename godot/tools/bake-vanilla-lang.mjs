#!/usr/bin/env node
'use strict';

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
const KEY_RE = /^(item|block|enchantment)\.minecraft\./;
const KEY_EXTRA_RE = /^(menu|gui|death|options|effect|entity)\./;
const EXTRA_ZH = {
  'menu.gameMenu': '游戏菜单',
  'menu.saveAndQuit': '保存并退出',
  'options.resolution': '分辨率',
  'options.volumeMaster': '主音量',
  'options.volumeMusic': '音乐',
  'options.volumeSfx': '音效',
  'options.volumeVoice': '语音',
  'options.viewDistance': '视野距离',
  'options.skin': '皮肤',
  'options.touchClassicTap': '经典触控点按',
  'death.title': '你死了！',
  'death.respawn': '重生',
  'death.quit': '返回标题屏幕',
  'death.score': '分数',
  'death.message.fall': '你从高处摔了下来',
  'death.message.drown': '你淹死了',
  'death.message.starve': '你饿死了',
  'death.message.lava': '你掉进岩浆里烧死了',
  'death.message.fire': '你被烧死了',
  'death.message.in_wall': '你被方块卡住憋死了',
  'death.message.void': '你掉进了虚空',
  'death.message.cactus': '你被仙人掌扎死了',
  'death.message.freeze': '你被冻死了',
  'death.message.lightning': '你被闪电劈死了',
  'death.message.explosion': '你被炸死了',
  'death.message.explosion.mob': '你被%s炸死了',
  'death.message.tnt': '你被TNT炸死了',
  'death.message.magic': '你被魔法杀死了',
  'death.message.mob': '你被%s杀死了',
  'death.message.projectile': '你被%s射死了',
  'death.message.spit': '你被%s的唾沫喷死了',
  'death.message.potion': '你被%s的魔法药水砸死了',
  'death.message.bee': '你被%s蜇死了',
  'death.message.pufferfish': '你被%s刺死了',
  'death.message.goat': '你被%s撞死了',
  'death.message.shot': '你被射死了',
  'death.message.killed': '你被杀死了',
  'death.message.unknown': '你倒下了',
};
const sha1 = (p) => createHash('sha1').update(fs.readFileSync(p)).digest('hex');

const esc = (s) => s.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n');

function bakePo() {
  const j = JSON.parse(fs.readFileSync(RAW_LANG, 'utf8'));
  const keys = Object.keys(j).filter((k) => (KEY_RE.test(k) || KEY_EXTRA_RE.test(k)) && !String(j[k]).includes('%')).sort();
  const merged = {...j, ...EXTRA_ZH};
  const ordered = [...keys, ...Object.keys(EXTRA_ZH).filter((k) => !keys.includes(k)).sort()];
  const lines = [
    'msgid ""',
    'msgstr ""',
    '"Language: zh_CN\\n"',
    '"Project-Id-Version: vanilla 1.21.4\\n"',
    '"Content-Type: text/plain; charset=UTF-8\\n"',
    '"MIME-Version: 1.0\\n"',
    '',
  ];
  for (const k of ordered) {
    lines.push(`msgid "${esc(k)}"`);
    lines.push(`msgstr "${esc(String(merged[k]))}"`);
    lines.push('');
  }
  fs.mkdirSync(path.dirname(OUT_PO), {recursive: true});
  fs.writeFileSync(OUT_PO, lines.join('\n'), 'utf8');
  return keys.length;
}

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
