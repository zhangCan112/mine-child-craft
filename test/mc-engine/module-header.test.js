'use strict';
/* 模块头门禁（票 W0-02 / plan §1.4 五要素契约的 GDScript 版）
   godot 下 mc_engine/packs/tests/app 四目录全部 .gd 前 6 行须各含一行 `##` 标签行：
   模块名 / 职责 / interface / 依赖 / 可测性（顺序可乱，缺一红）；
   `class_name McXxx` ↔ 文件名 mc_<snake>.gd（McBlockDef → mc_block_def.gd）。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const TAGS = ['模块名', '职责', 'interface', '依赖', '可测性'];
const DIRS = ['mc_engine', 'packs', 'tests', 'app'];

const camelToSnake = (s) => s.slice(2).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

test('模块头五要素 + class_name↔文件名', () => {
  const problems = [];
  for (const dir of DIRS) {
    const root = path.join(GODOT, dir);
    if (!fs.existsSync(root)) continue;
    for (const f of walk(root, ['.gd'])) {
      const rel = path.relative(ROOT, f).replace(/\\/g, '/');
      const head = fs.readFileSync(f, 'utf8').split(/\r?\n/).slice(0, 6);
      // S9: 模块名 = 首行 `## <文件名> — <层>`；层取值精确枚举
      if (!/^## \S+ — (public|internal|pack|app|test|tool)\b/.test(head[0] || '')) {
        problems.push(`${rel} 首行须为「## <文件名> — public|internal|pack|app|test|tool」，实际「${head[0] || ''}」`);
      }
      // S9: 标签精确匹配 `^## <tag>[:：]`，防"可测性行含依赖二字"的子串误中
      for (const tag of TAGS.slice(1)) {
        const ok = head.some((l) => new RegExp(`^##\\s*${tag}\\s*[:：]`).test(l));
        if (!ok) problems.push(`${rel} 前 6 行缺模块头标签「## ${tag}:」`);
      }
      const cm = fs.readFileSync(f, 'utf8').match(/^\s*class_name\s+(Mc\w+)/m);
      if (cm) {
        const expect = `mc_${camelToSnake(cm[1])}.gd`;
        const base = path.basename(f);
        if (base !== expect) problems.push(`${rel} class_name ${cm[1]} 应在文件 ${expect}`);
      }
    }
  }
  assert.deepStrictEqual(problems, [], `模块头问题 ${problems.length} 处:\n${problems.join('\n')}`);
});
