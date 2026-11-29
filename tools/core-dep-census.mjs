'use strict';
/* ============================================================
   装载闭包普查器 (core-dep-census) — 工程环境工具, 零依赖 Node 内建
   ============================================================
   职责: 对 js/ 全树逐模块做 vm 孤立装载, 记录装载期(顶层语句执行时)
   读取的未定义全局名, 映射到声明它的 js/ 文件, 产出「模块→顶层依赖闭包」
   对表提案 — 供 test/conventions.test.js 的 CORE_TOP_DEPS 表登记与复核。
   方法(错误捕获迭代): 空沙箱装载 → ReferenceError 即记一个顶层全局读取
   → 以万能桩补入后重装 → 直至装载完成(上限 300 轮)。属性链读取用
   万能 Proxy 桩吸收, 不产生 TypeError 假中断。
   边界(照实):
   - 只记「装载期」读取; 调用期解析的依赖(如 mesh-core 的 BLOCKS)探不到,
     需以模块头注自 declare 为证补登(mesh-core.js:19-22 先例)。
   - 声明方不在 js/ 的全局(THREE/document/localStorage 等浏览器/挂载面)
     记入 unresolved, 不进对表 — 测试装具以桩注入属合法装载。
   - 桩值会影响装载期分支, 产出是提案; 每对登记前须过现仓全清单绿验证
     (表增量不误拦), 终审权在 conventions.test.js A2 守门实跑。
   用法: node tools/core-dep-census.mjs [--json]
     默认输出 CORE_TOP_DEPS 表体提案; --json 输出完整普查记录。
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import vm from 'node:vm';

const ROOT = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const MAX_ITER = 300;

/* 万能桩: 任意属性读取/调用/展开/原始值转换都吸收, 只为装载期不 TypeError */
function makeStub() {
  const stub = new Proxy(function stubFn() {}, {
    get(target, key) {
      if (key === Symbol.toPrimitive) return () => '';
      if (key === Symbol.iterator) return function* () {};
      if (key === 'toString' || key === 'valueOf') return () => '';
      if (typeof key === 'symbol') return undefined;
      if (key === 'then') return undefined;
      return stub;
    },
    apply() {
      return stub;
    },
    construct() {
      return stub;
    },
    has() {
      return true;
    },
  });
  return stub;
}

/* 顶层声明名静态扫描(与 eslint.config.mjs scanModuleGlobals 同口径的轻量版):
   只需「名字→声明文件」映射, 不需要跨文件无歧义 */
function scanDeclares() {
  const map = new Map();
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, {withFileTypes: true})) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(p); continue;
      }
      if (!ent.name.endsWith('.js')) continue;
      const relp = path.relative(path.join(ROOT, 'js'), p).replace(/\\/g, '/');
      const names = new Set();
      for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
        const m = line.match(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/) ||
            /^(?:function|class)\s+([A-Za-z_$][\w$]*)/.exec(line);
        if (m) names.add(m[1]);
      }
      map.set('js/' + relp, names);
    }
  };
  walk(path.join(ROOT, 'js'));
  return map;
}

/* 孤立装载一个模块: 返回 { reads: [顶层全局读取名...], error: null|str }
   §7.1 铁律 1 应用: vm 域抛出的 ReferenceError 在宿主域 instanceof 必假阴,
   判定只认 e.name/e.message 探针, 不认 instanceof。 */
function isolatedLoad(relPath, source) {
  const reads = [];
  const stubs = {};
  for (let i = 0; i < MAX_ITER; i++) {
    const sandbox = Object.assign({}, stubs);
    try {
      vm.runInNewContext(source, sandbox, {filename: relPath});
      return {reads, error: null};
    } catch (e) {
      const m = (e && e.message || '').match(/^(\w+) is not defined/);
      if (!m || (e && e.name !== 'ReferenceError')) {
        return {reads, error: (e && e.name) + ': ' + (e.message || '').split('\n')[0]};
      }
      const name = m[1];
      if (!reads.includes(name)) reads.push(name);
      stubs[name] = makeStub();
    }
  }
  return {reads, error: '迭代上限(' + MAX_ITER + ')未收敛'};
}

const declares = scanDeclares();
const records = {};
for (const [mod] of declares) {
  const source = fs.readFileSync(path.join(ROOT, mod), 'utf8');
  const r = isolatedLoad(mod, source);
  const deps = new Set();
  const unresolved = new Set();
  for (const g of r.reads) {
    let hit = null;
    for (const [f, ns] of declares) {
      if (f !== mod && ns.has(g)) {
        hit = f; break;
      }
    }
    if (hit) deps.add(hit);
    else unresolved.add(g);
  }
  records[mod] = {
    loadError: r.error,
    reads: r.reads,
    deps: [...deps].sort(),
    unresolved: [...unresolved].sort(),
  };
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(records, null, 2));
} else {
  const mods = Object.keys(records).sort();
  const byRoot = {};
  for (const mod of mods) {
    const deps = new Set(records[mod].deps);
    if (deps.size) byRoot[mod] = [...deps].sort();
  }
  console.log('/* CORE_TOP_DEPS 表体提案(core-dep-census 孤立装载普查) */');
  for (const mod of Object.keys(byRoot).sort()) {
    const items = byRoot[mod].map((d) => '\'' + d + '\'').join(', ');
    console.log('  \'' + mod + '\': [' + items + '],');
  }
  console.log('/* 装载失败未普查的模块 */');
  for (const mod of mods) {
    if (records[mod].loadError) console.log('   ' + mod + ': ' + records[mod].loadError);
  }
  console.log('/* unresolved 全局(声明方不在 js/, 装具桩合法注入面) */');
  const allUnresolved = new Set();
  for (const mod of mods) for (const u of records[mod].unresolved) allUnresolved.add(u);
  console.log('   ' + [...allUnresolved].sort().join(', '));
}
