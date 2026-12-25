// ESLint 配置: Google JS 基线 + 跨文件全局作用域静态检查(引擎分层/纯核心/-core/跨文件 const 写/脚本重名)
// 经典 <script> 共享词法环境无构建步骤: 加载时用 espree AST 扫描 js/ 顶层声明生成跨文件符号表。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as espree from 'espree';
import google from 'eslint-config-google';
import globals from 'globals';
import {builtinRules} from 'eslint/use-at-your-own-risk';

// eslint-config-google 含 ESLint 10 已移除的旧规则(valid-jsdoc 等), 按内置规则集过滤
const googleRules = Object.fromEntries(
    Object.entries(google.rules).filter(([id]) => builtinRules.has(id)));

const root = path.dirname(fileURLToPath(import.meta.url));
const rel = (p) => path.relative(root, p).replace(/\\/g, '/');

const ENGINE_EXPLICIT = new Set([
  'js/config.js', 'js/input.js', 'js/mesh-worker.js', 'js/icons.js', 'js/scene-kit.js',
]);

function layerOf(relp, src) {
  if (relp.startsWith('js/modes/')) return 'app';
  if (relp.startsWith('js/mob-look/')) return 'engine';
  if (relp === 'js/focus-paradigms.js') return 'app';
  const head = src.split('\n').slice(0, 12).join(' ');
  if (head.includes('引擎层') || ENGINE_EXPLICIT.has(relp)) return 'engine';
  return 'app';
}

function scanModuleIndex() {
  const names = new Set(['THREE']); // lib/three.min.js 注入
  const declsByFile = new Map();
  const globalOwner = new Map();

  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, {withFileTypes: true})) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(p);
      } else if (ent.name.endsWith('.js')) {
        const r = rel(p);
        const src = fs.readFileSync(p, 'utf8');
        const layer = layerOf(r, src);
        const decls = [];
        try {
          const ast = espree.parse(src, {ecmaVersion: 2023, sourceType: 'script'});
          for (const stmt of ast.body) {
            if (stmt.type === 'VariableDeclaration') {
              for (const d of stmt.declarations) {
                if (d.id.type === 'Identifier') {
                  names.add(d.id.name);
                  decls.push({name: d.id.name, kind: stmt.kind});
                  globalOwner.set(d.id.name, {file: r, layer, kind: stmt.kind});
                }
              }
            } else if ((stmt.type === 'FunctionDeclaration' || stmt.type === 'ClassDeclaration') && stmt.id) {
              const kind = stmt.type === 'FunctionDeclaration' ? 'function' : 'class';
              names.add(stmt.id.name);
              decls.push({name: stmt.id.name, kind});
              globalOwner.set(stmt.id.name, {file: r, layer, kind});
            }
          }
        } catch (e) {
          // 语法错误交给 ESLint 主解析器报错
        }
        declsByFile.set(r, {layer, decls});
      }
    }
  };
  walk(path.join(root, 'js'));

  // 按 index.html 实际加载序建立经典脚本顶层声明首次归属表, 抓静默重名覆盖
  const htmlPath = path.join(root, 'index.html');
  const firstScriptOwner = new Map();
  const duplicateScriptDecls = new Map(); // relp -> Map(name -> firstFile)
  if (fs.existsSync(htmlPath)) {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)]
        .map((m) => m[1]).filter((s) => s.startsWith('js/'));
    for (const s of scripts) {
      const info = declsByFile.get(s);
      if (!info) continue;
      for (const d of info.decls) {
        if (firstScriptOwner.has(d.name)) {
          if (!duplicateScriptDecls.has(s)) duplicateScriptDecls.set(s, new Map());
          duplicateScriptDecls.get(s).set(d.name, firstScriptOwner.get(d.name));
        } else {
          firstScriptOwner.set(d.name, s);
        }
      }
    }
  }

  const moduleGlobals = Object.fromEntries([...names].sort().map((n) => [n, 'writeable']));
  return {moduleGlobals, declsByFile, globalOwner, duplicateScriptDecls};
}

const {moduleGlobals, declsByFile, globalOwner, duplicateScriptDecls} = scanModuleIndex();

const CORE_PURITY_EXEMPT = new Set(['js/adventure-dims-core.js']); // spinner case 守卫面使用 THREE
const CORE_FORBIDDEN_GLOBALS = new Set([
  'THREE', 'document', 'window', 'localStorage', 'fetch', 'AudioContext', 'XMLHttpRequest',
]);

// 仓库结构与架构规则(AST 作用域级静态执法, 替代散文规范)
const localPlugin = {
  rules: {
    // 引擎层不得依赖应用层/模式层全局符号
    'no-engine-app-dep': {
      meta: {type: 'problem'},
      create(ctx) {
        const r = rel(ctx.filename);
        const info = declsByFile.get(r);
        if (!info || info.layer !== 'engine') return {};
        return {
          'Program:exit'(node) {
            const scope = ctx.sourceCode.getScope(node);
            for (const ref of scope.through) {
              const name = ref.identifier.name;
              const own = globalOwner.get(name);
              if (own && own.layer === 'app') {
                ctx.report({
                  node: ref.identifier,
                  message: `Engine module ${r} must not reference app-layer global '${name}' (${own.file})`,
                });
              }
            }
          },
        };
      },
    },
    // 跨文件写入顶层绑定必须声明为 let(禁写他文件 const)
    'no-cross-file-const-write': {
      meta: {type: 'problem'},
      create(ctx) {
        const r = rel(ctx.filename);
        return {
          'Program:exit'(node) {
            const scope = ctx.sourceCode.getScope(node);
            for (const ref of scope.through) {
              if (!ref.isWrite()) continue;
              const name = ref.identifier.name;
              const own = globalOwner.get(name);
              if (own && own.file !== r && own.kind === 'const') {
                ctx.report({
                  node: ref.identifier,
                  message: `Cannot write cross-file const '${name}' (declared const in ${own.file}; change to let)`,
                });
              }
            }
          },
        };
      },
    },
    // -core 纯核心禁引用 THREE/DOM/宿主全局
    'core-purity': {
      meta: {type: 'problem'},
      create(ctx) {
        const r = rel(ctx.filename);
        if (!r.endsWith('-core.js') || CORE_PURITY_EXEMPT.has(r)) return {};
        return {
          'Program:exit'(node) {
            const scope = ctx.sourceCode.getScope(node);
            for (const ref of scope.through) {
              const name = ref.identifier.name;
              if (CORE_FORBIDDEN_GLOBALS.has(name)) {
                ctx.report({
                  node: ref.identifier,
                  message: `Core module ${r} must not reference host global '${name}'`,
                });
              }
            }
          },
        };
      },
    },
    // 函数/块内局部变量未重新赋值一律用 const(顶层豁免跨文件赋值)
    'prefer-const-local': {
      meta: {type: 'suggestion'},
      create(ctx) {
        const checkScope = (scope) => {
          if (scope.type !== 'global' && scope.type !== 'module') {
            for (const v of scope.variables) {
              if (!v.defs.length) continue;
              const def = v.defs[0];
              if (def.type !== 'Variable' || def.parent.kind !== 'let') continue;
              if (def.parent.declarations.length !== 1 || !def.node.init) continue;
              const writes = v.references.filter((ref) => ref.isWrite());
              if (writes.length <= 1) {
                ctx.report({
                  node: def.node.id,
                  message: `Local variable '${v.name}' is never reassigned; use const`,
                });
              }
            }
          }
          for (const child of scope.childScopes) checkScope(child);
        };
        return {
          'Program:exit'(node) {
            checkScope(ctx.sourceCode.getScope(node));
          },
        };
      },
    },
    // index.html 加载的经典脚本顶层声明零重名(防 function 静默覆盖)
    'no-duplicate-script-global': {
      meta: {type: 'problem'},
      create(ctx) {
        const r = rel(ctx.filename);
        const dups = duplicateScriptDecls.get(r);
        if (!dups) return {};
        return {
          Program(node) {
            for (const stmt of node.body) {
              if (stmt.type === 'VariableDeclaration') {
                for (const d of stmt.declarations) {
                  if (d.id.type === 'Identifier' && dups.has(d.id.name)) {
                    ctx.report({
                      node: d.id,
                      message: `Duplicate global '${d.id.name}' already declared in ${dups.get(d.id.name)}`,
                    });
                  }
                }
              } else if ((stmt.type === 'FunctionDeclaration' || stmt.type === 'ClassDeclaration') &&
                  stmt.id && dups.has(stmt.id.name)) {
                ctx.report({
                  node: stmt.id,
                  message: `Duplicate global '${stmt.id.name}' silently shadows ${dups.get(stmt.id.name)}`,
                });
              }
            }
          },
        };
      },
    },
  },
};

// Google 基线 + 指南缺口补齐 + 本地适配
const googleBase = {
  ...googleRules,
  'no-eval': 'error',
  'eqeqeq': ['error', 'allow-null'],
  'no-undef': 'error',
  'max-len': [
    'error',
    {
      code: 120,
      ignoreUrls: true,
      ignorePattern: '^\\s*(?:[\\w$]+:\\s*\\{.*\\},?|BLOCKS\\[[\\w$]+\\]\\s*=\\s*\\{.*\\};?)\\s*(//.*)?$',
    },
  ],
};

export default [
  {
    // Godot 侧 JS 不归网页版 eslint 管(两套代码规范各管各的, 见 AGENTS.md): 那一侧由 test:fast / lint:gd / npm test 守门
    ignores: ['node_modules/', 'lib/', 'data/', '.pinpoint/', '.scratch/', '.code-review-graph/',
      'godot/', 'test/mc-engine/', 'tools/a1a8-compare.mjs'],
  },
  {
    files: ['js/**/*.js'],
    plugins: {local: localPlugin},
    languageOptions: {
      sourceType: 'script',
      ecmaVersion: 2023,
      globals: {
        ...globals.browser,
        ...moduleGlobals,
        module: 'writeable',
        require: 'writeable',
      },
    },
    rules: {
      ...googleBase,
      'no-unused-vars': 'off',
      'prefer-const': 'off',
      'local/no-engine-app-dep': 'error',
      'local/no-cross-file-const-write': 'error',
      'local/core-purity': 'error',
      'local/prefer-const-local': 'error',
      'local/no-duplicate-script-global': 'error',
    },
  },
  {
    files: ['js/mesh-worker.js'],
    languageOptions: {globals: {...globals.worker}},
  },
  {
    files: ['server.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {...globals.node},
    },
    rules: googleBase,
  },
  {
    files: ['test/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {...globals.node, ...moduleGlobals},
    },
    rules: {
      ...googleBase,
      'no-invalid-this': 'off',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.property.name=/^deep(Strict)?Equal$/]' +
              '[arguments.1.type=\'ArrayExpression\'][arguments.1.elements.length=0]',
          message: 'Use assert.strictEqual(x.length, 0, msg) — deepStrictEqual(x, []) OOMs Node 24 on large arrays.',
        },
      ],
    },
  },
  {
    files: ['tools/**/*.mjs'],
    languageOptions: {
      sourceType: 'module',
      globals: {...globals.node},
    },
    rules: googleBase,
  },
];
