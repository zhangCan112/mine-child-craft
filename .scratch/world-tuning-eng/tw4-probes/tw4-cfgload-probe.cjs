/* tw4-cfgload-probe.cjs — js/config.js 装载面普查探针(预载脚本, 不单独跑): 记录 vm 上下文里每一次
   js/config.js 求值——所在测试文件、经哪个 vm 入口(runInContext / runInNewContext / vm.Script)、
   装载前上下文有没有 location 及其 search / protocol、装载后的 WT_SIZE。
   跑法(经跑批器挂载, cmd 写法):
     set TW4_CFG_PROBE_OUT=<out.jsonl>
     set TW4_PROBE_PRELOAD=.scratch/world-tuning-eng/tw4-probes/tw4-cfgload-probe.cjs
     node .scratch/world-tuning-eng/tw4-probes/tw4-dryrun-run.cjs <cwd> <out.json>
   只在 node --test 的子进程里、且设了 TW4_CFG_PROBE_OUT 时生效, 否则整体空转; 对测试行为只读(只多做一次
   无副作用的表达式求值)。识别 config.js 靠两条: 源码含 WT_SIZES 声明行, 或文件名是 config.js / js/config.js。
   输出: 每次求值往 $TW4_CFG_PROBE_OUT 追加一行 JSON: {test, via, file, loc, wt}(loc 为 null = 装载前无
   location, 否则 {search, protocol}; wt = 装载后的 WT_SIZE)。汇总成表用 tw4-cfgload-aggregate.cjs。
   口径与读数见 arch-tw4-default-480.md 附录 A · C2、附录 B; 2026-11-26 入库, 取数时在仓外运行, 逻辑未动。 */
'use strict';
if (process.env.NODE_TEST_CONTEXT && String(process.env.NODE_TEST_CONTEXT).indexOf('child') === 0 &&
    process.env.TW4_CFG_PROBE_OUT) {
  const vm = require('vm');
  const fs = require('fs');

  const OUT = process.env.TW4_CFG_PROBE_OUT;
  const TEST = process.argv[1];
  const SIG = 'const WT_SIZES = [160, 240, 320, 480];';
  const SIZE_EXPR = 'typeof WT_SIZE !== "undefined" ? WT_SIZE : null';

  function isCfg(code, file) {
    if (typeof code === 'string' && code.indexOf(SIG) >= 0) return true;
    const f = file ? String(file) : '';
    return f === 'config.js' || /[\\/]js[\\/]config\.js$/.test(f);
  }
  function locOf(o) {
    try {
      const l = o && o.location;
      if (!l) return null;
      return {search: String(l.search || ''), protocol: String(l.protocol || '')};
    } catch (e) {
      return 'ERR';
    }
  }
  function sizeIn(ctx) {
    try {
      return vm.runInContext(SIZE_EXPR, ctx);
    } catch (e) {
      return 'ERR';
    }
  }
  function emit(via, file, loc, wt) {
    try {
      fs.appendFileSync(OUT, JSON.stringify({test: TEST, via, file: file || null, loc, wt}) + '\n');
    } catch (e) {
      /* probe must never break the test run */
    }
  }

  const origRunInContext = vm.runInContext.bind(vm);
  vm.runInContext = function(code, ctx, opts) {
    const r = origRunInContext.apply(null, arguments);
    if (isCfg(code, opts && opts.filename)) {
      emit('runInContext', opts && opts.filename, locOf(ctx), sizeIn(ctx));
    }
    return r;
  };

  const origRINC = vm.runInNewContext.bind(vm);
  vm.runInNewContext = function(code, sandbox, opts) {
    const before = locOf(sandbox);
    const r = origRINC.apply(null, arguments);
    if (isCfg(code, opts && opts.filename)) {
      emit('runInNewContext', opts && opts.filename, before, sizeIn(sandbox));
    }
    return r;
  };

  const OrigScript = vm.Script;
  const Probe = class ProbeScript extends OrigScript {
    constructor(code, opts) {
      super(code, opts);
      this.__code = String(code);
      this.__file = (opts && opts.filename) || null;
    }
    runInContext(ctx, opts) {
      const r = super.runInContext(ctx, opts);
      if (isCfg(this.__code, this.__file)) {
        emit('Script.runInContext', this.__file, locOf(ctx), sizeIn(ctx));
      }
      return r;
    }
    runInNewContext(sandbox, opts) {
      const before = locOf(sandbox);
      const r = super.runInNewContext(sandbox, opts);
      if (isCfg(this.__code, this.__file)) {
        emit('Script.runInNewContext', this.__file, before, sizeIn(sandbox));
      }
      return r;
    }
  };
  try {
    vm.Script = Probe;
  } catch (e) {
    /* non-writable in some versions: runInContext paths still covered */
  }
}
