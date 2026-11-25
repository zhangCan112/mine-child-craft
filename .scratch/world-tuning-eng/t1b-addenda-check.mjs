/* t1b-addenda-check.mjs — T1b 追令自证:两段逐字文案补入核对(可重跑)
   --------------------------------------------------------------------------------------------
   原文来源: t1b-addenda.md(需求线裁定、经理转存件的库内副本, 与 Temp 原件字节一致 hash 33372577;
     不把文案抄进本脚本)——
     解析规则: 找「逐字文案：」标记行, 取其后第一条非空行(去首尾空白)。
     第 1 处 = 复验环境留痕句; 第 2 处 = 组织者注记(K1-b 不过的处置, 整段一行)。
   核对(需求线裁定):
     ① 清单 t1b-selftest-walk.md: 组织者注记整段「有且仅有一次」逐字包含(子串计数 = 1);
     ② 清单 t1b-selftest-walk.md: 留痕句恰好一次, 且以独立行出现(该行去首尾空白后与原文全等);
     ③ 模板 t1b-selftest-record.md: 留痕句恰好一次, 同上全等判法。
   用法: node t1b-addenda-check.mjs [addenda路径] [清单路径] [模板路径]
   退出码: 0 = 三项全过; 1 = 有不过; 2 = 装具问题(文件读不到/原文解析不出)。
   -------------------------------------------------------------------------------------------- */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ADDENDA = process.argv[2] || path.join(HERE, 't1b-addenda.md'); /* 默认库内副本(Temp 原件过期无碍); 必要时可传 Temp 原件路径覆盖 */
const WALK = process.argv[3] || path.join(HERE, 't1b-selftest-walk.md');
const RECORD = process.argv[4] || path.join(HERE, 't1b-selftest-record.md');

function readText(p, tag) {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch (e) {
    console.error('装具问题: 读不到' + tag + ' ' + p + ' — ' + e.message);
    process.exit(2);
  }
}
const addenda = readText(ADDENDA, '补入件');
const walk = readText(WALK, '清单');
const record = readText(RECORD, '模板');

/* 解析: 每个「逐字文案：」标记后的第一条非空行 */
const markers = [];
const lines = addenda.split(/\r?\n/);
for (let i = 0; i < lines.length; i++) {
  if (lines[i].trim() === '逐字文案：') {
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].trim() !== '') {
        markers.push(lines[j].trim());
        break;
      }
    }
  }
}
if (markers.length !== 2) {
  console.error('装具问题: 补入件里应恰有 2 处「逐字文案：」标记, 实解析出 ' + markers.length + ' 处');
  process.exit(2);
}
const [SENT, NOTE] = markers;

const countSub = (text, needle) => text.split(needle).length - 1;
const countLine = (text, needle) => text.split(/\r?\n/).filter((l) => l.trim() === needle).length;

console.log('== T1b 逐字补入核对 ==');
console.log('原文: ' + ADDENDA);
console.log('留痕句(解析自补入件第 1 处): ' + SENT);
console.log('注记段(解析自补入件第 2 处): 长度 ' + NOTE.length + ' 字符, 开头「' + NOTE.slice(0, 12) + '…」');
console.log('');

let fail = 0;
const check = (name, ok, detail) => {
  if (!ok) fail++;
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  (' + detail + ')' : ''));
};

const wNoteSub = countSub(walk, NOTE);
check('清单·注记整段逐字包含(有且仅有一次)', wNoteSub === 1, '子串计数=' + wNoteSub);
const wNoteLine = countLine(walk, NOTE);
check('清单·注记整段独立成行', wNoteLine === 1, '整行全等计数=' + wNoteLine);
const wSentSub = countSub(walk, SENT);
const wSentLine = countLine(walk, SENT);
check('清单·留痕句恰好一次且独立成行(与原文全等)', wSentSub === 1 && wSentLine === 1, '子串=' + wSentSub + ' 整行=' + wSentLine);

const rSentSub = countSub(record, SENT);
const rSentLine = countLine(record, SENT);
check('模板·留痕句恰好一次且独立成行(与原文全等)', rSentSub === 1 && rSentLine === 1, '子串=' + rSentSub + ' 整行=' + rSentLine);
const rNoteSub = countSub(record, NOTE);
console.log('INFO  模板·注记段出现次数（无约束项，仅记录）=' + rNoteSub);

console.log('');
console.log('== 结论: ' + (fail === 0 ? 'PASS(三项全过)' : 'FAIL(' + fail + ' 项不过)') + ' ==');
process.exit(fail === 0 ? 0 : 1);
