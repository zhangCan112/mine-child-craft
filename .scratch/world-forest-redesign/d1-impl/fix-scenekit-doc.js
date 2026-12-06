/* D1 施工脚本(不入库): scene-kit 头注释与 heightAt 文档补 flats 行内 base */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const p = path.join(__dirname, '..', '..', '..', 'js', 'scene-kit.js');
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => {
  if (s.indexOf(a) < 0) throw new Error('missing: ' + a);
  if (s.indexOf(a) !== s.lastIndexOf(a)) throw new Error('multi: ' + a);
  s = s.replace(a, b);
};
rep('flats 压平圆列表 [{cx,cz,r}](世界坐标, 不随 org 平移),',
    'flats 压平圆列表 [{cx,cz,r,base?}](世界坐标, 不随 org 平移;\n' +
    '     行内 base 可选: 有则该圆向行内 base 过渡, 无则向全局 base, 缺省逐字节不变),');
rep('org 同款, T-W1c §4.5(c))\n',
    'org 同款, T-W1c §4.5(c); flats 行可选 base=行内压平基准, 缺省回落全局 base)\n');
fs.writeFileSync(p, s);
console.log('ok');
