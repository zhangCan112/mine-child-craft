'use strict';
/* 工程规范守门单测 — node --test
   运行: node --test test/conventions.test.js
   把 docs/conventions.md 的结构性约定从"文档"变成"断言"——文件命名语法、
   头注释契约、纯核心必配单测、文本卫生(LF/无 BOM/收尾换行)、模式层玩家
   状态零直写。手滑即红,
   与 mode-registry.test.js 的"注册表断言"同属一套执行哲学:
   口头约定 → 唯一权威数据源 → 测试对着产物逐条断言。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const walk = (d) => {
  const out = [];
  for (const e of fs.readdirSync(d, {withFileTypes: true})) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
};
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
const jsModules = [...walk(path.join(ROOT, 'js')), path.join(ROOT, 'server.js')];
const testFiles = walk(path.join(ROOT, 'test')).filter((p) => p.endsWith('.test.js')).map(rel);
const SUFFIXES = ['-core', '-registry', '-kit', '-levels', '-icons', '-worker'];

test('规范: 模块文件名一律 kebab-case, 后缀只许语义表内的几种', () => {
  for (const p of jsModules) {
    const relp = rel(p);
    const name = path.basename(p, '.js');
    /* mob-look/ = 造型档案, 文件名=declare 键(= MOB_TYPES id, 带下划线) —
       与 modes/(文件名=模式 id) 同理按注册表管, 豁免 kebab 断言
       (偏离登记见 docs/conventions.md §6) */
    if (relp.startsWith('js/mob-look/')) continue;
    assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*$/, relp + ' 不合 kebab-case');
    if (relp.startsWith('js' + path.sep) || relp.startsWith('js/')) {
      if (relp.includes('modes')) continue; // 模式文件 = 模式 id, 由注册表管
      const suffix = SUFFIXES.find((s) => name.endsWith(s));
      if (suffix && !SUFFIXES.includes(suffix)) assert.fail(relp); // 恒假, 保持结构清晰
    }
  }
});

test('规范: 每个模块文件以 "use strict" 开头且有 ==== 包边的头注释契约', () => {
  for (const p of jsModules) {
    const src = fs.readFileSync(p, 'utf8');
    assert.ok(/^['"]use strict['"];/.test(src), rel(p) + ' 缺 "use strict"; 首行');
    const head = src.split('\n').slice(0, 15).join('\n');
    assert.ok(/={5,}/.test(head),
        rel(p) + ' 缺 ==== 包边的模块头注释(首 15 行须含至少 5 个 = 的横幅边界)');
  }
});

test('规范: -core/-registry 纯核心与注册表必有同名单测(可测性是后缀语义的一部分)', () => {
  for (const p of jsModules) {
    const name = path.basename(p, '.js');
    const suffix = SUFFIXES.find((s) => name.endsWith(s));
    if (suffix === '-core' || suffix === '-registry') {
      assert.ok(testFiles.includes('test/' + name + '.test.js'),
          rel(p) + ' 是' + suffix + '后缀, 必须配 test/' + name + '.test.js');
    }
  }
});

test('规范: 源文件文本卫生 — LF 行尾 · 无 BOM · 收尾换行 · 无尾随空白', () => {
  const dirs = ['js', 'css', 'test'];
  if (fs.existsSync(path.join(ROOT, 'docs'))) dirs.push('docs');
  const extras = ['index.html', 'server.js', 'eslint.config.mjs', 'stylelint.config.mjs'];
  for (const name of fs.readdirSync(ROOT)) {
    if (name.endsWith('.md')) extras.push(name);
  }
  const files = [...jsModules, ...extras.map((f) => path.join(ROOT, f))];
  for (const d of dirs) for (const p of walk(path.join(ROOT, d))) files.push(p);
  for (const p of files) {
    if (!/\.(js|mjs|cjs|css|html|md|json)$/.test(p)) continue;
    const buf = fs.readFileSync(p);
    assert.ok(!(buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF),
        rel(p) + ' 有 UTF-8 BOM');
    const src = buf.toString('utf8');
    assert.ok(!src.includes('\r'), rel(p) + ' 含 CR(全库统一 LF, 见 .editorconfig/.gitattributes)');
    assert.ok(src === '' || src.endsWith('\n'), rel(p) + ' 缺收尾换行');
    const isMd = p.endsWith('.md');
    if (!isMd) {
      src.split('\n').forEach((L, i) => {
        assert.ok(!/[ \t]$/.test(L), rel(p) + ':' + (i + 1) + ' 行尾空白');
      });
    }
  }
});

/* ---------- 现存 Markdown 相对链接零死链(不硬编码文档清单) ---------- */
test('规范: 现存 Markdown 相对链接零死链', () => {
  const mdFiles = [];
  for (const name of fs.readdirSync(ROOT)) {
    if (name.endsWith('.md')) mdFiles.push(path.join(ROOT, name));
  }
  if (fs.existsSync(path.join(ROOT, 'docs'))) {
    for (const p of walk(path.join(ROOT, 'docs'))) {
      if (p.endsWith('.md')) mdFiles.push(p);
    }
  }
  for (const p of mdFiles) {
    const src = fs.readFileSync(p, 'utf8');
    for (const m of src.matchAll(/\]\(([^)#\s]+\.md)\)/g)) {
      if (m[1].includes('://')) continue;
      assert.ok(fs.existsSync(path.resolve(path.dirname(p), m[1])),
          rel(p) + ' 链接 ' + m[1] + ' 解析到不存在的文件(死链)');
    }
  }
});

/* ---------- 运行时零 npm 依赖守门(替代散文技术栈约束) ---------- */
test('规范: 运行时零 npm 依赖 — package.json 无 dependencies, server.js 与 tools/*.mjs 只引 Node 内建或本地路径', () => {
  const {builtinModules} = require('node:module');
  const builtins = new Set([...builtinModules, ...builtinModules.map((m) => 'node:' + m)]);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const deps = Object.keys(pkg.dependencies || {});
  assert.strictEqual(deps.length, 0,
      'package.json 运行时 dependencies 必须为空(工具链只放 devDependencies): ' + JSON.stringify(deps));
  const runtimeFiles = [path.join(ROOT, 'server.js')];
  if (fs.existsSync(path.join(ROOT, 'tools'))) {
    for (const p of walk(path.join(ROOT, 'tools'))) {
      if (/\.(js|mjs|cjs)$/.test(p)) runtimeFiles.push(p);
    }
  }
  for (const p of runtimeFiles) {
    const src = fs.readFileSync(p, 'utf8');
    const specs = [
      ...[...src.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]),
      ...[...src.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1]),
    ];
    for (const sp of specs) {
      if (sp.startsWith('./') || sp.startsWith('../')) continue;
      assert.ok(builtins.has(sp),
          rel(p) + ' 禁止引入三方运行时包 \'' + sp + '\'(只允许 Node 内建模块或相对路径)');
    }
  }
});

/* ---------- index.html 挂载完整性与 CSS 覆盖顺序守门 ---------- */
test('规范: index.html 挂载完整性 · 零外链 · Worker 不直挂 · 全量非 demo 脚本在册 · CSS 顺序', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  const links = [...html.matchAll(/<link[^>]+href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 100, 'index.html script 列表应 ≥100 条');
  assert.strictEqual(scripts[0], 'lib/three.min.js', 'lib/three.min.js 必须是首条 script');
  for (const s of scripts) {
    assert.ok(!/^https?:\/\//i.test(s), 'index.html 禁止外链 script(须支持离线/file://): ' + s);
    assert.ok(!s.includes('-worker.js'), 'Worker 入口禁止直挂 index.html: ' + s);
    assert.ok(fs.existsSync(path.join(ROOT, s)), 'index.html 挂载了不存在的脚本: ' + s);
  }
  const cssLinks = links.filter((l) => l.endsWith('.css'));
  for (const l of links) {
    assert.ok(!/^https?:\/\//i.test(l), 'index.html 禁止外链 link(须支持离线/file://): ' + l);
  }
  assert.strictEqual(cssLinks[0], 'css/style.css', 'css/style.css 必须首位加载(桌面基线)');
  assert.strictEqual(cssLinks[cssLinks.length - 1], 'css/touch.css',
      'css/touch.css 必须末位加载(触屏覆盖桌面)');
  const scriptSet = new Set(scripts);
  for (const p of walk(path.join(ROOT, 'js')).filter((f) => f.endsWith('.js'))) {
    const r = rel(p);
    if (r.endsWith('-worker.js') || /^js\/demo-/.test(r)) continue;
    assert.ok(scriptSet.has(r), r + ' 未在 index.html 挂载(遗漏脚本在浏览器中不会加载)');
  }
});

/* ---------- 代码与测试零 .scratch/ 运行时依赖守门 ---------- */
test('规范: js/ 与 test/ 源码不读取 .scratch/ 临时工件', () => {
  const files = [...walk(path.join(ROOT, 'js')), ...walk(path.join(ROOT, 'test'))]
      .filter((p) => p.endsWith('.js'));
  const IO_SCRATCH = /(?:path\.join|path\.resolve|readFileSync|existsSync|readdirSync|require)\s*\([^)\n]*\.scratch/;
  for (const p of files) {
    const src = fs.readFileSync(p, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
    if (rel(p) === 'test/conventions.test.js') continue;
    assert.ok(!IO_SCRATCH.test(src),
        rel(p) + ' 代码/测试不得直接读写 .scratch/ — 持久化测试夹具应放在 test/fixtures/');
  }
});

/* ---------- tools/desktop Windows 编码守门(替代 tools/desktop/README.md 维护注意) ---------- */
test('规范: tools/desktop/*.ps1 必须带 UTF-8 BOM, *.bat 必须纯 ASCII(Windows PS5.1/cmd 兼容)', () => {
  const dir = path.join(ROOT, 'tools', 'desktop');
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const buf = fs.readFileSync(p);
    if (name.endsWith('.ps1')) {
      assert.ok(buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF,
          rel(p) + ' 必须保留 UTF-8 BOM(Windows PowerShell 5.1 无 BOM 按 GBK 解析中文会乱码)');
    } else if (name.endsWith('.bat')) {
      assert.ok([...buf].every((b) => b < 128),
          rel(p) + ' 必须保持纯 ASCII(cmd 按 OEM 代码页解析 bat)');
    }
  }
});

/* ---------- MISSION 认知科学安全与儿童反馈红线守门 ---------- */
test('规范: 专注训练营零 n-back 范式 · 三训练营家长面板含诚实免责 · 表扬话术零能力标签/羞辱词', () => {
  for (const f of ['js/focus-levels.js', 'js/focus-paradigms.js']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/\bn-?back\b/i.test(src), f + ' 禁止引入 n-back 范式(<8 岁无实证)');
  }
  for (const f of ['js/modes/focus.js', 'js/modes/math.js', 'js/modes/robot.js']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(/不宣称提升(?:数学成绩或)?智|不用于诊断或治疗/.test(src),
        f + ' 家长面板必须保留诚实免责声明(不宣称治疗/提升智商)');
  }
  const FORBID_PRAISE = /聪明|天才|笨|蠢|智商|治疗|ADHD/;
  for (const [file, varName] of [
    ['js/modes/focus.js', 'FOCUS_PRAISE'],
    ['js/modes/math.js', 'MATH_PRAISE'],
  ]) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const m = src.match(new RegExp('const\\s+' + varName + '\\s*=\\s*\\[([\\s\\S]*?)\\];'));
    assert.ok(m, file + ' 应定义 ' + varName);
    assert.ok(!FORBID_PRAISE.test(m[1]),
        file + ' 的 ' + varName + ' 含禁词(夸过程努力, 不贴能力标签/羞辱词): ' + m[1]);
  }
});

/* ---------- 玩家状态守门(C7-T2 + T-G02 §1.10 裁决) ----------
   玩家六绑定(pos/vel/onGround/yaw/pitch/flyMode, 定义在 voxel.js 玩家段)与
   滑翔旗标 gliding(T-G02 引擎滑翔态, 写面=physics 自身 + setGliderEquipped 意图
   入口; §1.10 裁决随票记录: 与 flyMode 同待遇入正则 — 模式层手滑直写会绕过意图
   API 且炸在运行时, 判据两条全中; 闩锁/落差累计为纯内部态不入口)。
   可写白名单与例外登记, 唯一权威是 js/voxel.js 玩家段头注释: physics 自身 /
   input.js 视角热路径 / math-world.js 自持 rAF / tank.js 引擎同侪——四类例外
   文件都不在本断言扫描范围, 本断言只管模式层 js/modes/*.js(玩家状态的
   消费方): 传送/出生一律 ModeKit.spawn, 飞行态一律 setFly, 滑翔态读写一律
   setGliderEquipped / isGliding(voxel.js)。
   扫描面扩项(T-W2 W2-00, 蓝本 §5.3): js/demo-*.js 原型 demo 宿主与子项 —
   demo 不在 js/modes/ 但同样是玩家状态的消费方(传送走 ModeKit.spawn, 不变量
   I12), 规则同源不另抄一份正则, 只扩扫描面不动判据。
   正则的 (?<!\.) 排除属性访问: m.yaw/T.onGround 是怪物/载具字段, 不是玩家
   绑定(arena.js m.yaw 判例); 正则曾对全仓 js/ 预检, modes 目录零误报命中。 */
test('规范: 模式文件零直写玩家六绑定与滑翔旗标 — 传送/出生走 ModeKit.spawn, 飞行态走 setFly, 滑翔态走 setGliderEquipped/isGliding', () => {
  const rules = [
    ['顶层绑定直写', /(?<!\.)\b(yaw|pitch|onGround|flyMode|gliding)\s*(?:\+=|-=|\*=|\/=|=)(?!=)/],
    ['成员直写', /(?<!\.)\b(pos|vel)\.(?:x|y|z)\s*(?:\+=|-=|\*=|\/=|=)(?!=)/],
    ['鸭子 set 直调', /(?<!\.)\b(pos|vel)\.set\(/],
  ];
  const modeFiles = jsModules.filter((p) =>
    rel(p).startsWith('js/modes/') || /^js\/demo-/.test(rel(p)));
  assert.ok(modeFiles.length >= 7, 'js/modes 应至少 7 个模式文件 — 扫描空集 = 守门静默失效');
  for (const p of modeFiles) {
    fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      for (const [name, re] of rules) {
        assert.ok(!re.test(line), rel(p) + ':' + (i + 1) + ' [' + name + '] ' + line.trim() +
            ' — 玩家状态传送/出生走 ModeKit.spawn, 飞行态走 setFly, 滑翔态读写走' +
            ' setGliderEquipped/isGliding(js/voxel.js); 例外白名单唯一权威在 voxel.js 玩家段头注释');
      }
    });
  }
});

/* ---------- 怪物位移守门(候选⑤便宜的半边, 2026-11-04) ----------
   模式可写引擎字段的白名单唯一权威在 mobs.js 头注释——「模式不直写引擎的
   位移字段」此前只有评论执法(advHerdTick 曾直写栏内钳制, 候选②已改走
   Mobs.setPos)。口径: 只禁水平位 pos.x/z(pos.y 是白名单垂直特技——跃起砸地/
   悬浮压制, arena 六处 gp.y 直写合法); (?!=) 防 == 误报; 已知盲区=别名写法
   (const gp = m.pos; gp.x = …)抓不到——现存模式层为零(双口径 grep 验证),
   真出现靠评审/后续别名登记规则补; 只扫 js/modes/(js 根壳按 C7-T2 同款不在面)。 */
test('规范: 模式文件零直写怪物实体水平位移 — 位移走 Mobs.move/setPos(内部序贴地)', () => {
  const re = /\.pos\.(?:x|z)\s*(?:\+=|-=|\*=|\/=|=)(?!=)/;
  const modeFiles = jsModules.filter((p) => rel(p).startsWith('js/modes/'));
  assert.ok(modeFiles.length >= 7, 'js/modes 应至少 7 个模式文件 — 扫描空集 = 守门静默失效');
  for (const p of modeFiles) {
    fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      assert.ok(!re.test(line), rel(p) + ':' + (i + 1) + ' [怪物实体水平直写] ' + line.trim() +
          ' — 位移走 Mobs.move/setPos(引擎内部序贴地); 白名单唯一权威在 mobs.js 头注释');
    });
  }
});

/* ---------- 竞技场列边判据单源(候选④, 2026-11-04; C8 改名 groundHeightUnder) ----------
   arena 本地 stepMove 的地面查询注入必须走引擎 Mobs.groundHeightUnder(墙拦/
   洞底贴地唯一权威)——旧 groundTop 注入停在穿墙票/②内部序两代之前, 玩家
   在场内搭悬空结构即可触发分歧(头顶桥挡路/吸怪上桥)。源码钉防静默回潮:
   arena-mode 零测试夹具, 有人把注入改回 groundTop 只有这条钉能红。 */
test('规范: 竞技场列边判据注入引擎 groundHeightUnder — 地面语义单源, 本地只留圆形边界', () => {
  const arena = jsModules.find((p) => rel(p) === 'js/modes/arena.js');
  assert.ok(arena, 'js/modes/arena.js 应在模块清单内 — 扫描空集 = 守门静默失效');
  const src = fs.readFileSync(arena, 'utf8');
  assert.ok(/MobCore\.stepMove\(m, mx, mz, \(bx, bz\) => Mobs\.groundHeightUnder\(/.test(src),
      'arena stepMove 注入必须走 Mobs.groundHeightUnder(引擎列边判据唯一权威)');
  assert.ok(!/MobCore\.stepMove\(m, mx, mz, groundTop\)/.test(src),
      '旧 groundTop 注入必须绝迹(候选④: 列边语义单源)');
});

/* ---------- 第一人称手持视图装载序 (first-person-hand T2a) ----------
   装载序 held-item → hand-view → avatar 是设计契约(docs/first-person-hand-design.md
   Interface 块装载序注)。hand-view.js 对 HeldItems/CameraRig 全部调用期解析 —
   序错了不抛错, boot 冒烟探不到, 只有源文本序断言能抓手滑挪行
   (mode-registry.test.js 的 script 序断言同款口径)。 */
test('规范: hand-view.js 装载序 held-item → hand-view → avatar(经典脚本顺序即依赖)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const at = (f) => html.indexOf('src="js/' + f + '"');
  for (const f of ['held-item.js', 'hand-view.js', 'avatar.js']) {
    assert.ok(at(f) > 0, 'index.html 缺 script: js/' + f);
  }
  assert.ok(at('held-item.js') < at('hand-view.js'),
      'hand-view.js 必须晚于 held-item.js 装载(消费 HeldItems)');
  assert.ok(at('hand-view.js') < at('avatar.js'),
      'hand-view.js 必须先于 avatar.js 装载(design Interface 装载序)');
});

/* ---------- 形状核心装载链 (T-W6a C2, 拆解件 §12.2) ----------
   shape-core.js 是引擎硬依赖(同 BLOCKS/PLAYER, 缺装当场炸不静默降级):
   index.html 挂载 config → shape-core → voxel 与 shape-core → mesh-core;
   Worker importScripts 同链。序错了不抛错(全调用期解析), boot 冒烟探不到
   挪行, 只有源文本序断言能抓。
   测试装具面原第三条计数断言(凡装载 voxel/mesh-core 必同列 shape-core)
   已退役(R2, 2026-11-29): 规则面由 A2 闭包守门承接并扩表(CORE_TOP_DEPS
   15 根含 voxel/mesh-core→config+shape-core), §12.2 历史锚移注 A2 段。 */
test('规范(T-W6a C2): index.html 链序 config → shape-core → voxel 且 shape-core → mesh-core(经典脚本顺序即依赖)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const at = (f) => html.indexOf('src="js/' + f + '"');
  for (const f of ['config.js', 'shape-core.js', 'voxel.js', 'mesh-core.js']) {
    assert.ok(at(f) > 0, 'index.html 缺 script: js/' + f + '(T-W6a C2 挂载)');
  }
  assert.ok(at('config.js') < at('shape-core.js'),
      'shape-core.js 必须晚于 config.js 装载(形状身份读 BLOCKS 行字段)');
  assert.ok(at('shape-core.js') < at('voxel.js'),
      'shape-core.js 必须先于 voxel.js 装载(体素模型装配 mkPolicy)');
  assert.ok(at('shape-core.js') < at('mesh-core.js'),
      'shape-core.js 必须先于 mesh-core.js 装载(网格化核心消费七谓词)');
});

test('规范(T-W6a C2): mesh-worker importScripts 含 shape-core.js 且先于 voxel.js 与 mesh-core.js(跨线程同链)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'mesh-worker.js'), 'utf8');
  const m = src.match(/importScripts\(([^)]*)\)/);
  assert.ok(m, 'mesh-worker.js 应有 importScripts 调用');
  const args = m[1];
  const at = (f) => args.indexOf('\'' + f + '\'');
  for (const f of ['config.js', 'shape-core.js', 'voxel.js', 'mesh-core.js']) {
    assert.ok(at(f) >= 0, 'mesh-worker importScripts 缺 ' + f + '(T-W6a C2 同链)');
  }
  assert.ok(at('shape-core.js') < at('voxel.js'),
      'Worker 链序: shape-core.js 先于 voxel.js(装配 mkPolicy 同主线)');
  assert.ok(at('shape-core.js') < at('mesh-core.js'),
      'Worker 链序: shape-core.js 先于 mesh-core.js(网格化消费谓词)');
});

/* ---------- 镇民链装载序 (T-NPC-10 接线, 备忘①) ----------
   链序 kit → town look×14 → interact-core → anchor-core → registry →
   town-npc.js 编码于 2 份测试装具(registry/town-npc 同名单测装载链)与
   2 份头注释(registry/town-npc 加载序注), 本票挂 index.html 后按
   hand-view 先例(:189)把序断言扩到挂载面: 相对序即依赖(经典脚本共享
   词法环境), 且全链先于两个消费方(壳层 adventure.js 建机/摆放, HUD
   town-ui.js)。序错不抛错(全调用期解析), boot 冒烟探不到, 只有源文本
   序断言能抓手滑挪行; 挂载清单覆盖面(漏挂)另守于 test/boot.test.js
   T-NPC-10 挂载覆盖测(静态+行为双面)。 */
test('规范: 镇民链装载序 kit → town_*×14 → interact-core → anchor-core → behavior-core' +
    ' → registry → town-npc.js, 全链先于消费方(经典脚本顺序即依赖)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const at = (f) => html.indexOf('src="js/' + f + '"');
  const LOOKS = ['town_a01', 'town_a02', 'town_a03', 'town_g01', 'town_v01',
    'town_v02', 'town_v03', 'town_v04', 'town_v05', 'town_v06', 'town_v07',
    'town_v08', 'town_v09', 'town_v10'].map((k) => 'mob-look/' + k + '.js');
  /* T-NPC-13 gate 扩列(数据跟随, §2.1 登记先例): 行为层推进者核心入链——
     消费 anchor-core(anchorOf/TOWN_NPC_ANCHORS), 故恒晚于 anchor-core;
     face→yaw 同式自铸 patrolYawOfFace(语义锚定维度段权威 townYawOfFace 同式,
     不引第二份模块依赖——core 头注纪律, 票面 §11.5 注记同口径); registry/
     town-npc/adventure/town-ui 不消费它, 位序取「紧随其依赖」最小扰动。 */
  const CHAIN = ['mob-look-kit.js'].concat(LOOKS, ['town-interact-core.js',
    'town-npc-anchor-core.js', 'town-npc-behavior-core.js', 'town-npc-registry.js',
    'town-npc.js']);
  for (const f of CHAIN) {
    assert.ok(at(f) > 0, 'index.html 缺 script: js/' + f + '(T-NPC-10 挂载, 备忘①/③)');
  }
  for (let i = 1; i < CHAIN.length; i++) {
    assert.ok(at(CHAIN[i - 1]) < at(CHAIN[i]),
        '装载序: ' + CHAIN[i] + ' 必须晚于 ' + CHAIN[i - 1] + '(备忘①链序, 经典脚本顺序即依赖)');
  }
  for (const f of ['town-interact-core.js', 'town-npc-anchor-core.js',
    'town-npc-behavior-core.js', 'town-npc-registry.js', 'town-npc.js']) {
    assert.ok(at(f) < at('modes/adventure.js'),
        f + ' 必须先于 js/modes/adventure.js 装载(壳层消费方: 建机 mkTownTargets/摆放 mkTownNpcPuppet)');
    assert.ok(at(f) < at('town-ui.js'),
        f + ' 必须先于 js/town-ui.js 装载(HUD 消费方)');
  }
});

/* ---------- 过渡页装载序 (W4-05, U6 稿) ----------
   链序 transition-page-core(纯核心) → transition-page(DOM 装配) → 两个消费方
   (js/modes/adventure.js 挂点乙 veilShow/veilArrived/veilStep/veilClear;
   js/main.js 挂点甲 cardArm/cardRelease/cardDone/cardWillBuild + 主循环 tick)。
   装配层对核心零 require、全裸名消费(经典脚本共享词法环境), 序错了不抛错、
   boot 冒烟探不到(裸名未定义只在首次按下/进渐晕才炸), 只有源文本序断言能抓
   (hand-view/镇民链同款口径); 拆解另记: W4-05 动 index.html 脚本清单别挪
   save-migration-core 的位次(其链序 gate 已在册)。 */
test('规范: 过渡页装载序 core → 装配 → modes/adventure.js 与 main.js(W4-05, 经典脚本顺序即依赖)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const at = (f) => html.indexOf('src="js/' + f + '"');
  for (const f of ['transition-page-core.js', 'transition-page.js']) {
    assert.ok(at(f) > 0, 'index.html 缺 script: js/' + f + '(W4-05 两新件挂载)');
  }
  assert.ok(at('transition-page-core.js') < at('transition-page.js'),
      '装配层必须晚于纯核心装载(裸名消费 dress/mk/表五张)');
  assert.ok(at('transition-page.js') < at('modes/adventure.js'),
      '装配层必须先于 js/modes/adventure.js 装载(挂点乙九缝之 veilShow/veilArrived/veilStep/veilClear)');
  assert.ok(at('transition-page.js') < at('main.js'),
      '装配层必须先于 js/main.js 装载(挂点甲 cardArm/cardRelease/cardDone/cardWillBuild + 主循环 tick)');
});

/* ---------- 假 DOM 装具单一来源(A1, 2026-11-14) ----------
   依据 docs/conventions.md §7.2: test/ 假元素一律 require test/helpers/fake-dom.js
   的 mkEl, 测试文件禁自定义元素工厂。缘起: T-UI-03/04 两度复发——本地副本假 DOM
   暴露非标准面(attrs 私有小平面/裸数组 children), 生产照装具形状写而非照真实
   DOM 契约写, 三门全绿真机即炸; 「第四站点」= 再造一份本地工厂继续撒谎。
   已登记例外(专用驱动桩, 非通用元素工厂, 各自装具理由见其文件头):
   - test/math-world.test.js mkFakeEl: id 注册表解析 + canvas getContext 专用装具
   - test/math-paradigms.test.js mkFakeEl: 惰性确定性桩(FIFO 时钟流程测试)
   - test/math-track.test.js mkFakeEl: 惰性确定性桩(同上族)
   - test/math-build-world.test.js mkFakeEl: 惰性确定性桩(canvas 共享 CTX_2D)
   - test/focus-paradigms.test.js mkFakeElDrv: 定时驱动观察桩(名字不匹配正则, 登记备查)
   不在扫描面: vm 笼源码串(town-ui.test.js __el, 已是标准面同形)、生产 headless
   (js/town-ui.js mkHeadlessDoc, 业务文件, 与工厂同形——收敛走工程线票)。 */
test('规范: 假 DOM 元素工厂单一来源 — test/ 禁自定义 fakeEl/mkEl 工厂, 一律用 test/helpers/fake-dom.js', () => {
  const FACTORY_RE = /(?:function\s+|\bconst\s+)(fakeEl|mkEl|mkFakeEl)\s*[=(]/g;
  const ALLOW = {
    'test/math-world.test.js': ['mkFakeEl'],
    'test/math-paradigms.test.js': ['mkFakeEl'],
    'test/math-track.test.js': ['mkFakeEl'],
    'test/math-build-world.test.js': ['mkFakeEl'],
  };
  assert.ok(fs.existsSync(path.join(ROOT, 'test', 'helpers', 'fake-dom.js')),
      'test/helpers/fake-dom.js 缺失 — 假 DOM 唯一来源被删, 守门静默失效');
  const hits = [];
  for (const p of testFiles) {
    const src = fs.readFileSync(path.join(ROOT, p), 'utf8');
    for (const m of src.matchAll(FACTORY_RE)) {
      const allowed = (ALLOW[p] || []).includes(m[1]);
      assert.ok(allowed,
          p + ' 自定义假 DOM 元素工厂 ' + m[1] + ' — 一律 require test/helpers/fake-dom.js ' +
          '的 mkEl(防非标准假 DOM 漂移); 确需专用驱动桩须在此处 ALLOW 表登记例外+理由');
      hits.push(p);
    }
  }
  assert.ok(hits.length >= 4, '例外登记应命中 ≥4 处 — 扫描空集 = 守门静默失效');
});

test('规范: 假 DOM 工厂 smoke — 标准面行为抽验(className↔classList / live children / 属性私有 / NotFoundError)', () => {
  const {mkEl} = require('./helpers/fake-dom.js');
  const el = mkEl('div');
  el.className = 'a b';
  assert.ok(el.classList.contains('a') && el.classList.contains('b'), 'className 赋值↔classList 同步');
  const kid = mkEl('span');
  el.appendChild(kid);
  assert.strictEqual(kid.parentNode, el, 'appendChild 挂 parentNode(标准名)');
  assert.strictEqual(kid.parent, el, 'appendChild 挂 parent(town-ui 生产 headless 历史名)');
  assert.strictEqual(el.children.length, 1, 'children live 视图 length');
  assert.throws(() => el.removeChild(mkEl()), /NotFoundError/, 'removeChild 非子件即抛(真 DOM 语义)');
  el.innerHTML = '<p>x</p>';
  assert.strictEqual(el.children.length, 0, 'innerHTML 赋值清空子件(真 DOM 覆盖语义)');
  el.setAttribute('data-k', 'v');
  assert.strictEqual(el.getAttribute('data-k'), 'v', '属性走 get/setAttribute 公开面');
  assert.ok(!('attrs' in el), '无 attrs 私有小平面(T-UI-03 教训: 生产不可照抄装具私有面)');
  assert.strictEqual(typeof el.children.push, 'undefined', 'children 无 push 变更法(S-1: 裸数组让 children.pop 假绿)');
  el.classList.add('x');
  assert.strictEqual(el.__classOps.add, 1, '__classOps 按调用次计数(签名门控观测面)');
});

/* ============ W4-00 尺寸档钉档守门(产线默认档唯一权威 WT_PROD_SIZE) ============
   T-W4 拆解 §2.2/§2.3/§3.3 W4-00: 「哪个档是产线」只许有一份具名常量——
   config 解析器三处回退与 js/sync.js 隔离判定行都引它, 不许再写档位字面
   (两处各写一遍字面, 改了一处漏一处 = 要么产线丢档、要么 160² 坐标写真实档)。
   测试侧(钉档约定, docs/conventions.md §7): 凡装载 config.js 的测试文件一律
   显式定尺寸档——?wtSize=160 钉回归基线档(走真解析器) / {prod: true} 产线路径
   (无 location) / {size} 开发档——或登记进免钉允许名单(只读常量表, 不依赖
   缺省档)。静态守门有盲区(裸文件名拼目录之外的间接装载: demo-boot 与
   index.html 全链、mesh-worker importScripts), 由 W4-00 的翻值预演兜底
   (拆解附录 A·C1); 全链引导写法(index.html 与 <script 同现)按拆解 §3.3
   建议纳入本守门识别面, boot.test.js(产线路径)与合成串守门件登记允许。 */
const PIN_ALLOW = new Set([
  /* 免钉 29(拆解附录 B: 只读常量表, 朴素切档预演不红不慢;
     hunger-core.test 为 hunger-system 线并入件——只查 HUNGER 键集, 不依赖缺省档) */
  'test/blocks-fields.test.js',
  'test/campfire-bench-c6.test.js',
  'test/craft-core.test.js',
  'test/demo-host-chrome.test.js',
  'test/demo-lod-core.test.js',
  'test/demo-lod-mesh-core.test.js',
  'test/demo-lod-registry.test.js',
  'test/demo-lod-replay-core.test.js',
  'test/demo-ratio-core.test.js',
  'test/demo-ratio-fine-parts.test.js',
  'test/demo-ratio-layout-core.test.js',
  'test/demo-ratio-mesh-core.test.js',
  'test/demo-ratio-observe.test.js',
  'test/demo-ratio-overlay.test.js',
  'test/demo-ratio.test.js',
  'test/demo-size-core.test.js',
  'test/drops.test.js',
  'test/effects-campfire-sheet.test.js',
  'test/held-item.test.js',
  'test/hunger-core.test.js',
  'test/item-hint-registry.test.js',
  'test/mesh-core.test.js',
  'test/mesh-worker.test.js',
  'test/player-alignment.test.js',
  'test/texture-atlas.test.js',
  'test/voxel-collide-extra.test.js',
  'test/voxel.test.js',
  'test/world-night-glow.test.js',
  'test/world-vertexlight.test.js',
  /* 不钉: 产线路径全链冒烟(无 search = 产线档, 按设计) */
  'test/boot.test.js',
  /* 只读源文本, 不装载 config */
  'test/mode-registry.test.js',
  /* 源文本含合成 HTML 串的守门件(断言主线零 demo 引用, 自身不装载 config) */
  'test/demo-entry.test.js',
  'test/demo-ratio-entry.test.js',
  /* 注释字样撞全链引导识别面(头注释提 index.html 相对序与 <script defer), 自身
     装载链六件无 config(附录 B 装载面普查零记录; 红相时被 adventure-den 先红掩盖) */
  'test/focus-paradigms.test.js',
  'test/math-levels.test.js',
  /* T-FOR-A3 档案直测只读 index.html 源文本断言挂载行(真 kit+造型声明,
     不装载 config.js): 断言串含 <script 字样撞全链引导识别面, 免钉同上先例 */
  'test/mob-look-miner.test.js',
  /* D3 新怪档案直测同款先例(真 kit+造型声明, 只读 index.html 源文本断言挂载行,
     不装载 config.js) */
  'test/mob-look-d3.test.js',
  /* demo 会话全链引导装具: 带不带 wtSize 由用例给(拆解 §1.3/附录 B——装具不在
     被钉之列, 求值记在调用方名下; 与 sized-world 同类, 后者自带钉档字样过门) */
  'test/helpers/demo-boot.js',
]);

test('规范: 产线默认档具名常量 WT_PROD_SIZE 在位 — config 解析器回退引常量零档位字面(W4-00)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8');
  const decl = src.match(/const WT_PROD_SIZE = (\d+);/);
  assert.ok(decl, 'WT_PROD_SIZE 具名常量在位(尺寸档段; 产线取值唯一权威)');
  const sizes = src.match(/const WT_SIZES = \[([^\]]*)\]/);
  assert.ok(sizes, 'WT_SIZES 白名单在位');
  const whitelist = sizes[1].split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n));
  assert.ok(whitelist.includes(Number(decl[1])), 'WT_PROD_SIZE ∈ WT_SIZES 白名单(产线档必是合法档)');
  const i0 = src.indexOf('const WT_SIZE = (()=>');
  assert.ok(i0 >= 0, 'WT_SIZE 解析器在位');
  const i1 = src.indexOf('})()', i0);
  const body = src.slice(i0, i1);
  const refs = (body.match(/WT_PROD_SIZE/g) || []).length;
  assert.ok(refs >= 3, '解析器三处回退(无匹配/非白名单/catch)引 WT_PROD_SIZE, 实测 ' + refs + ' 处');
  assert.ok(!/(return\s+160\b|:\s*160\b)/.test(body),
      '解析器体不得再写档位字面 160(手改回退漏改判定 = 隔离语义落后一个提交)');
});

test('规范: js/sync.js 隔离判定行零档位字面 — 判定只读 WT_SIZE/WT_PROD_SIZE/WT_DEMO(W4-00)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/sync.js'), 'utf8');
  const line = src.split('\n').find((l) => l.includes('const WT_DEV_SYNC') && l.includes('||'));
  assert.ok(line, '隔离判定行在位(析取式)');
  assert.ok(line.includes('WT_PROD_SIZE'), '判定行第一项读产线默认档常量: ' + line.trim());
  assert.ok(!/WT_SIZE\s*!==\s*\d+/.test(line),
      '判定行不得写档位字面(160 常量化, ADR 0025 决策 2 增量口径): ' + line.trim());
  assert.ok(line.includes('|| WT_DEMO'), '析取项 WT_DEMO 原样保留(demo 隔离与有牙自证依赖)');
});

test('规范: 装载 config.js 的测试侧文件一律显式定尺寸档或入允许名单(W4-00 钉档守门)', () => {
  const files = walk(path.join(ROOT, 'test')).filter((p) => p.endsWith('.js'));
  let hits = 0;
  for (const p of files) {
    const src = fs.readFileSync(p, 'utf8');
    /* 装载字样两种仓库惯用写法 + 全链引导写法(index.html 与 <script 同现;
       boot/build-mode 同款, 拆解 §3.3 W4-00 守门识别面扩列) */
    const loadsCfg = /['"](?:js\/)?config\.js['"]/.test(src) ||
        (src.includes('index.html') && /<script/.test(src));
    if (!loadsCfg) continue;
    hits++;
    const relp = rel(p);
    if (PIN_ALLOW.has(relp)) continue;
    /* 显式定档三形: URL 钉档(wtSize=) · 产线上下文({prod: true}) · 装具开发档({size} */
    const pinned = /wtSize=\d|\{\s*prod:\s*true\s*\}|\{\s*size/.test(src);
    assert.ok(pinned,
        '装载 config.js 须显式定尺寸档({size}/{prod:true}/wtSize=)或入 PIN_ALLOW 允许名单: ' + relp);
  }
  assert.ok(hits >= 25, '钉档守门匹配面自检: 命中 ' + hits + ' 件(拆解附录 B 钉档面 36+, 匹配面塌缩 = 守门静默失效)');
});

/* ---------- 装载清单完整性守门（retro A2 泛化: 模块→顶层依赖闭包） ----------
   tw6a 实证: voxel.js 顶层引入 ShapeCore 后票内清单改齐而 helpers/veil-harness.js
   漏网(装载即 ShapeCore is not defined)——「我票内的清单」≠「全仓装载点」。
   历史锚(R2): 原 T-W6a C2 测试装具计数断言(拆解件 §12.2 口径, 2026-11-29
   退役)由本守门承接 — 识别面同款(剥注释后单引号字面量, 带/不带 js/ 前缀
   归一), 规则面从 shape-core 计数比较泛化为 CORE_TOP_DEPS 闭包断言。
   扫描面抽成纯函数(test/helpers/core-dep-closure.js), fixture 模拟漏网
   断言拦下 + 现仓全清单断言零违例, 双面自证。 */

/* 顶层依赖闭包表: 键=根模块, 值=装载期硬依赖闭包(缺装当场炸/名不副实,
   同 §12.2 口径)。登记一行即纳入守门(数据唯一权威, 断言只认表)。
   产出与准入(R1): tools/core-dep-census.mjs vm 孤立装载普查(2026-11-29 快照,
   99 根全收敛)产对表提案, 逐对过「现仓全清单绿」准入 — 表增量不误拦是登记
   硬门槛(判定记录 .scratch/world-tuning-eng/tw-env-r1-safe-subset.log,
   census 全量 .scratch/world-tuning-eng/tw-env-r1-census.log); 缓登记对
   (avatar/main/world 等, census 探得但装具以桩注入合法替代真文件)补真清单
   后再纳。mesh-core→config 与 voxel→config 为头注自 declare 依赖没收
   (js/mesh-core.js:19-22「config.js 的 BLOCKS/CHUNK/faceColor; 装载期
   mkPolicy(BLOCKS) 装配」+ census 装载期直证, R1 名不副实直证)。 */
const CORE_TOP_DEPS = {
  'js/adventure-maps-core.js': ['js/adventure-core.js'],
  'js/arena-core.js': ['js/config.js'],
  'js/button-icons.js': ['js/icons.js'],
  'js/craft-core.js': ['js/items-core.js'],
  'js/demo-lod.js': ['js/demo-lod-registry.js'],
  'js/demo-ratio-layout-core.js': ['js/demo-ratio-registry.js'],
  'js/focus-levels.js': ['js/camp-core.js'],
  'js/input.js': ['js/touch-core.js'],
  'js/item-use-registry.js': ['js/items-core.js'],
  'js/math-levels.js': ['js/camp-core.js'],
  'js/math-track.js': ['js/math-paradigms.js'],
  'js/mesh-core.js': ['js/config.js', 'js/shape-core.js'],
  'js/paired-block-core.js': ['js/adventure-dims-core.js'],
  'js/texture-atlas.js': ['js/config.js'],
  'js/voxel.js': ['js/config.js', 'js/shape-core.js'],
};

const scanCoreDepClosure =
    require('./helpers/core-dep-closure.js').scanCoreDepClosure;

test('规范(A2): 模拟漏网 — 缺闭包依赖的装载清单被守门拦下(fixture 有牙自证)', () => {
  /* fixture 复刻 A2 漏网两型: ①装载 voxel 而无 shape-core(veil-harness 同构)
     ②装载 mesh-core 而无 config(R1 直证: mesh-core 头注 :19-22 自 declare
     「config.js 的 BLOCKS/CHUNK/faceColor; 装载期 mkPolicy(BLOCKS) 装配」,
     名不副实与漏装同级的装载期风险) */
  const cases = [
    {
      relPath: 'test/helpers/fixture-harness-missing-shape.js',
      text: 'load([\n  \'js/voxel.js\',\n]);\n',
      /* voxel 闭包 = config+shape, 两项全缺, 各记一条违例 */
      missing: ['js/config.js', 'js/shape-core.js'],
    },
    {
      relPath: 'test/helpers/fixture-harness-missing-config.js',
      text: 'load([\n  \'js/mesh-core.js\',\n  \'js/shape-core.js\',\n]);\n',
      missing: ['js/config.js'],
    },
    {
      relPath: 'test/helpers/fixture-harness-split-string.js',
      text: 'load([\n  \'js/vox\' + \'el.js\',\n]);\n',
      missing: ['js/config.js', 'js/shape-core.js'],
    },
    {
      relPath: 'test/helpers/fixture-harness-compliant.js',
      text: 'load([\n  \'js/config.js\',\n  \'js/shape-core.js\',\n' +
          '  \'js/voxel.js\',\n  \'js/mesh-core.js\',\n]);\n',
      missing: [],
    },
  ];
  const violations = scanCoreDepClosure(
      cases.map(({relPath, text}) => ({relPath: relPath, text: text})), CORE_TOP_DEPS);
  const expectTotal = cases.reduce((n, c) => n + c.missing.length, 0);
  assert.strictEqual(violations.length, expectTotal,
      'fixture 应恰拦 ' + expectTotal + ' 条违例(每缺一项闭包记一条): ' +
      JSON.stringify(violations));
  for (const c of cases) {
    for (const dep of c.missing) {
      const v = violations.find((x) => x.includes(c.relPath) && x.includes(dep));
      assert.ok(v, '未拦到 ' + c.relPath + ' 缺 ' + dep + ' 全部违例: ' + violations.join('; '));
    }
    if (!c.missing.length) {
      assert.ok(!violations.some((x) => x.includes(c.relPath)),
          '合规清单不得误拦: ' + c.relPath);
    }
  }
});

test('规范(A2): 现仓全清单绿 — 凡装载登记根模块的 test/ 清单必含其顶层依赖闭包', () => {
  const entries = walk(path.join(ROOT, 'test')).filter((p) => p.endsWith('.js'))
      .map((p) => ({relPath: rel(p), text: fs.readFileSync(p, 'utf8')}));
  const violations = scanCoreDepClosure(entries, CORE_TOP_DEPS);
  assert.strictEqual(violations.length, 0,
      '装具装载闭包违例(装载根模块必同列闭包文件): ' + violations.join('; ') + ' 实 ' + violations.length);
});

/* 规范(§7.7): eslint 全局 ignores 豁免 .scratch/ 与 .code-review-graph/ —— lint 范围
   卫生守门(T-FOR-00 登记, 本文件执法)。契约: eslint.config.mjs 顶层 ignores 块必须
   含 '.scratch/' 与 '.code-review-graph/' 两个工具区目录。缘起(impl-plan §B.1 实测,
   2026-11-29): 全仓 eslint 扫 499 文件, 其中 .scratch/ 159 个、.code-review-graph/
   1 个, 均不匹配任何 files 块(落 rules={}), 能致红的只有解析错误(UTF-16 坏档、带
   顶层 return 的探针脚本)而非规则违例——先例 DLG-01(2026-11-16)因此红过一次。
   豁免 lint 扫描不等于允许生成物入库: .scratch/ 入册口径仍由 §7.7 显式 git add
   纪律管, gen js 禁入仓库的实质约束不变。断言对着 eslint.config.mjs 产物逐条核对
   (口头约定 -> 唯一权威数据源 -> 产物断言); 文本抽取不 import 配置本体——npm test
   零 node_modules 依赖, import 配置会连带拉起 eslint 包断测试环境。 */
test('规范(§7.7): eslint 全局 ignores 豁免 .scratch/ 与 .code-review-graph/(lint 范围卫生)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'eslint.config.mjs'), 'utf8');
  const m = src.match(/ignores:\s*\[([^\]]*)\]/);
  assert.ok(m, 'eslint.config.mjs 缺顶层 ignores 块(配置结构漂移, 守门失锚)');
  const entries = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
  assert.ok(entries.length >= 2, 'ignores 块抽取塌缩: ' + JSON.stringify(entries));
  for (const dir of ['.scratch/', '.code-review-graph/']) {
    assert.ok(entries.includes(dir),
        'eslint 全局 ignores 缺 ' + dir + ' — .scratch 探针坏档会以解析错误致红' +
        'eslint 全局 ignores 缺 ' + dir + ' — .scratch 探针坏档会以解析错误致红');
  }
});
