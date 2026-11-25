/* t1b-consistency-check.mjs — 评审漏网修复的检索自证(可重跑)
   --------------------------------------------------------------------------------------------
   核对(清单 t1b-selftest-walk.md + 模板 t1b-selftest-record.md):
     ① 禁串计数 = 0:「W＋Shift＋D」(相对视线固定 45° 斜走的旧写法, 进不了门);
        「横移 3 块」与「横移3块」(45° 档旧站位, 与口诀 4 块自相矛盾);
     ② 「横移」每一处逐条列出(文件:行号:该行去首尾空白), 供一眼核对三档的数彼此一致
        (口径: 15°=1 块·约 14° / 30°=2 块·约 27° / 45°=4 块·约 45°)。
   用法: node t1b-consistency-check.mjs [清单路径] [模板路径]
   退出码: 0 = 禁串全零且横移清单非空; 1 = 有禁串残留或无横移行; 2 = 装具问题。
   -------------------------------------------------------------------------------------------- */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WALK = process.argv[2] || path.join(HERE, 't1b-selftest-walk.md');
const RECORD = process.argv[3] || path.join(HERE, 't1b-selftest-record.md');

const read = (p, tag) => {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch (e) {
    console.error('装具问题: 读不到' + tag + ' ' + p + ' — ' + e.message);
    process.exit(2);
  }
};
const files = [
  {name: '清单', p: WALK, text: read(WALK, '清单')},
  {name: '模板', p: RECORD, text: read(RECORD, '模板')},
];

const BANNED = ['W＋Shift＋D', 'W＋D', 'W＋A', '横移 3 块', '横移3块']; /* 裸 W＋D / W＋A 是必改 1 的原始病灶(相对视线固定 45° 斜走, 进不了门)——D7/D8 写法是「不松 W, 补按 D/A」, 不含这两个字面, 不会误伤 */
console.log('== T1b 旧写法检索自证 ==');
let fail = 0;
for (const b of BANNED) {
  for (const f of files) {
    const n = f.text.split(b).length - 1;
    if (n !== 0) fail++;
    console.log((n === 0 ? 'PASS' : 'FAIL') + '  「' + b + '」×' + n + '  @' + f.name);
  }
}
console.log('');
console.log('-- 「横移」逐条清单 --');
let hits = 0;
for (const f of files) {
  f.text.split(/\r?\n/).forEach((l, i) => {
    if (l.includes('横移')) {
      hits++;
      console.log(f.name + ':' + (i + 1) + ': ' + l.trim());
    }
  });
}
if (hits === 0) fail++;
console.log('');
console.log('横移出现处合计: ' + hits);
console.log('== 结论: ' + (fail === 0 ? 'PASS(禁串全零, 横移清单如上)' : 'FAIL(' + fail + ' 项)') + ' ==');
process.exit(fail === 0 ? 0 : 1);
