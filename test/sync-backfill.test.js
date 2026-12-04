'use strict';
/* 进度同步层 (js/sync.js) 回填新旧判定单测 — node --test (零依赖)
   运行: node --test test/sync-backfill.test.js
   背景(2026-12 用户票 存档回退修复): 启动镜像回填旧口径盲目以服务器为准——
   上会话尾部推送丢失(800ms 防抖窗口内关页/pagehide 补发被浏览器掐/超限被
   server 拆线, 全静默)后, 新会话一开机就把本地最新档冲回服务器旧快照,
   玩家看到「摆放的方块回退到之前的状态」。修复口径: 每键 '<key>.ts' 时间戳,
   回填本地较新(或服务器无时间戳)保本地并补推, 服务器较新才收养。
   装具: vm 装载 config.js(产线档: search 无 wtSize)+sync.js, localStorage/
   fetch/addEventListener 全假件; fetch 桩按 URL/方法分流(/id、GET progress、
   POST push 三路)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

/* 产线档同步层装具: 返回 {ctx, store, pushes, waitReady}
   store = localStorage 假件(键→值); serverBlob = /progress GET 下发的镜像 */
/* W4-00 钉档: 默认产线档(search 不带 wtSize → WT_SIZE=WT_PROD_SIZE),
   存档回退修复守的就是产线同步链 */
function bootSync(serverBlob, opts = {prod: true}) {
  const search = opts.prod ? '' : '?wtSize=160';
  const store = Object.create(null);
  const pushes = [];
  const sandbox = {
    console: {log() {}, warn() {}, error() {}},
    location: {protocol: 'http:', search},
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => {
        store[k] = String(v);
      },
      removeItem: (k) => {
        delete store[k];
      },
    },
    fetch: (url, opts) => {
      if (url.indexOf('/id') >= 0) {
        return Promise.resolve({json: () => Promise.resolve({id: 'dev-1'})});
      }
      if (opts && opts.method === 'POST') {
        pushes.push({body: JSON.parse(opts.body), opts});
        return Promise.resolve({ok: true, json: () => Promise.resolve({ok: true})});
      }
      return Promise.resolve({ok: true, json: () => Promise.resolve(Object.assign({}, serverBlob))});
    },
    addEventListener() {},
    setTimeout, clearTimeout,
    performance: {now: () => 0},
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'config.js'), 'utf8'), ctx,
      {filename: 'config.js'});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'sync.js'), 'utf8'), ctx,
      {filename: 'sync.js'});
  return {
    ctx, store, pushes,
    run: (code) => vm.runInContext(code, ctx),
    waitReady: () => vm.runInContext('SyncDB.ready', ctx),
  };
}

test('回填新旧判定: 本地较新保本地不被旧镜像覆盖, 且补推本地', async () => {
  const t = bootSync({'k1': 'server-old', 'k1.ts': '100'});
  t.store.k1 = 'local-new'; /* 上会话尾部推送丢失后的本地最新档 */
  t.store['k1.ts'] = '200';
  await t.waitReady();
  assert.strictEqual(t.store.k1, 'local-new', '本地较新: localStorage 不被镜像冲回旧快照(存档回退根因)');
  assert.strictEqual(t.store['k1.ts'], '200', '时间戳保持本地值');
  assert.strictEqual(t.run('SyncDB.cache.k1'), 'local-new', '镜像缓存也装本地(get 缓存优先, 不装则本会话读脏)');
  assert.strictEqual(t.pushes.length, 1, '有分歧 → 补推本地');
  assert.strictEqual(t.pushes[0].body.k1, 'local-new', '推送携带本地新档');
  assert.strictEqual(t.pushes[0].body['k1.ts'], '200', '推送携带时间戳 meta');
});

test('回填新旧判定: 服务器较新才收养(另一设备推了更新的进度)', async () => {
  const t = bootSync({'k1': 'server-new', 'k1.ts': '9999999999999'});
  t.store.k1 = 'local-old';
  t.store['k1.ts'] = '100';
  await t.waitReady();
  assert.strictEqual(t.store.k1, 'server-new', '服务器较新: 收养镜像');
  assert.strictEqual(t.store['k1.ts'], '9999999999999', '收养时时间戳一并落本地');
  assert.strictEqual(t.run('SyncDB.cache.k1'), 'server-new', '缓存同步收养值');
});

test('回填: 本地缺失收养镜像(清缓存找回进度口径不变)', async () => {
  const t = bootSync({'k3': 'sv', 'k3.ts': '55'});
  await t.waitReady();
  assert.strictEqual(t.store.k3, 'sv', '本地缺失: 收养镜像');
  assert.strictEqual(t.store['k3.ts'], '55', '时间戳随收养落本地');
});

test('回填: 服务器无时间戳的键, 本地有档就保本地(部署首日存量档不回退)', async () => {
  const t = bootSync({k1: 'server-no-ts'});
  t.store.k1 = 'local-mine';
  await t.waitReady();
  assert.strictEqual(t.store.k1, 'local-mine', 'localTs/serverTs 同读 0: 保本地(歧义不丢本地工作)');
});

test('回填: 本会话 dirty 键铁定不动(加载竞态防护保留)', async () => {
  const t = bootSync({'k4': 'server-stale', 'k4.ts': '999'});
  t.run('SyncDB.set(\'k4\', \'session-new\')'); /* 镜像在途时玩家已开写 */
  assert.strictEqual(t.store.k4, 'session-new', '本会话写入已落本地');
  await t.waitReady();
  assert.strictEqual(t.store.k4, 'session-new', 'dirty 键不被回填覆盖');
});

test('回填: ts meta 键不当数据直写', async () => {
  const t = bootSync({'lone.ts': '123'});
  await t.waitReady();
  assert.strictEqual(Object.prototype.hasOwnProperty.call(t.store, 'lone.ts'), false,
      '孤立 meta 键跳过(只随主键判定)');
});

test('set: 每键盖时间戳(local+cache), get 读得到', () => {
  const t = bootSync({});
  t.run('SyncDB.set(\'k9\', \'v9\')');
  assert.ok(/^\d+$/.test(t.store['k9.ts']), '本地时间戳 meta 落盘');
  assert.strictEqual(t.run('SyncDB.cache["k9.ts"]'), t.store['k9.ts'], '镜像缓存带同一时间戳');
  assert.strictEqual(t.run('SyncDB.get("k9")'), 'v9', 'get 照常');
});

test('set: 超单键上限只落本地不进镜像缓存(一颗大键不再连累其他键推送)', () => {
  const t = bootSync({});
  const big = 'x'.repeat(190001); /* > SYNC_KEY_MAX 190000 */
  t.run('SyncDB.set(\'big\', \'' + big + '\')');
  assert.strictEqual(t.store.big, big, '本地照存(超限不拦截本地=存档回退修复的一部分)');
  assert.strictEqual(t.run('SyncDB.cache.big'), undefined, '大键不进镜像缓存(整份 POST 不被 server 200KB 线拆连)');
  t.run('SyncDB.set(\'small\', \'ok\')');
  assert.strictEqual(t.run('SyncDB.cache.small'), 'ok', '小键照常进缓存');
  assert.strictEqual(t.run('SyncDB.get("big")'), big, '大键 get 走 localStorage 照常读回');
});

test('push: keepalive 开(关页补发不被浏览器掐)', async () => {
  const t = bootSync({});
  t.run('SyncDB.set(\'k\', \'v\')');
  await t.waitReady();
  t.run('SyncDB.push()');
  assert.strictEqual(t.pushes.length, 1, 'push 发出');
  assert.strictEqual(t.pushes[0].opts.keepalive, true, 'keepalive 开(unload 期 fetch 保活)');
});

test('remove: 数据键与时间戳 meta 一并清', () => {
  const t = bootSync({});
  t.run('SyncDB.set(\'k8\', \'v8\')');
  t.run('SyncDB.remove(\'k8\')');
  assert.strictEqual(t.store.k8, undefined, '数据键清除');
  assert.strictEqual(t.store['k8.ts'], undefined, '时间戳 meta 随清');
  assert.strictEqual(t.run('SyncDB.cache.k8'), undefined, '缓存清除');
  assert.strictEqual(t.run('SyncDB.cache["k8.ts"]'), undefined, '缓存 meta 清除');
});

test('本地有进度而服务器无键: 补传带时间戳(SYNC_KEYS 注册制)', async () => {
  const t = bootSync({});
  t.run('registerSyncKeys(\'k5\')'); /* 镜像在途时注册(slot 创建即注册的产线时序) */
  t.store.k5 = 'local-only';
  t.store['k5.ts'] = '42';
  await t.waitReady();
  assert.strictEqual(t.pushes.length, 1, '补推发生');
  assert.strictEqual(t.pushes[0].body.k5, 'local-only', '补传本地档');
  assert.strictEqual(t.pushes[0].body['k5.ts'], '42', '补传带时间戳(下次回填判定用)');
});
