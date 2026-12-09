'use strict';
/* W2-07 — JS 批量桥 Node 对拍锁（票 docs/mc-base/tickets/W2-07-js-batch-adapter.md 验收 2）
   ① vm 跑 mesh_gen_bridge.gd 的 JS_SRC（// <js-batch> … // </js-batch>）：
      scan 16 区段 → 出参与 GDScript scan 记录 wire 逐字节相同；
      gen 9 区块 → 解码 canonical pal/ids SHA 与 fixture 逐区段相同；
   ② fixture 记参考文件 SHA（chunk_mesher.gd / gen/*.gd）：源码变更未重生成 fixture → 红并提示重生成命令。
   fixture 由 godot/tools/bridge_fixture.tscn 生成（票内备用 tscn 路径，-s 直跑 gen/*.gd 编译不可行）。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');
const FIXTURE = path.join(ROOT, 'godot', 'tests', 'unit', 'fixtures', 'bridge_fixture.bin');
const BRIDGE_GD = path.join(ROOT, 'godot', 'mc_engine', 'internal', 'mesh_gen_bridge.gd');

const SEA_LEVEL = 63;

function parseFixture() {
  const raw = fs.readFileSync(FIXTURE);
  assert.strictEqual(raw.subarray(0, 7).toString('ascii'), 'MCBFX01', 'fixture magic');
  let p = 7;
  const u8 = () => raw[p++];
  const u16 = () => { const v = raw.readUInt16LE(p); p += 2; return v; };
  const u32 = () => { const v = raw.readUInt32LE(p); p += 4; return v; };
  const i32 = () => { const v = raw.readInt32LE(p); p += 4; return v; };
  const take = (n) => { const b = raw.subarray(p, p + n); p += n; return b; };
  const nSec = u8();
  const sections = [];
  for (let i = 0; i < nSec; i++) {
    const np = u8();
    const opaque = Uint8Array.from(take(np));
    const solid = Uint8Array.from(take(np));
    const border = Uint8Array.from(take(1536));
    const vox = Uint8Array.from(take(4096));
    take(4096); take(4096); take(np); take(np * 6); // sky/block/tint/cells
    take(1536); take(1536); // W5-01：emit 邻格采样光照边界 sky_border/block_border
    const n = u32();
    assert.strictEqual(n, 1, 'scan wire n');
    const hdr = u32();
    const cnt = (hdr & 0xffff) + (hdr >>> 16);
    const recsWire = raw.subarray(p - 8, p + cnt * 4);
    p += cnt * 4;
    const goldenSha = take(32).toString('hex');
    sections.push({ np, opaque, solid, border, vox, recsWire });
  }
  const genLen = u32();
  const genIn = Uint8Array.from(take(genLen));
  const nChunks = u8();
  const chunks = [];
  for (let i = 0; i < nChunks; i++) {
    const cx = i32();
    const cz = i32();
    const h = Uint8Array.from(take(256));
    const ns = u8();
    const secs = [];
    for (let k = 0; k < ns; k++) {
      const sy = u8();
      const palLen = u8();
      const pal = Array.from(take(palLen));
      const ids = Uint8Array.from(take(4096));
      const sha = take(32).toString('hex');
      secs.push({ sy, pal, ids, sha });
    }
    chunks.push({ cx, cz, h, secs });
  }
  const nFiles = u8();
  const files = [];
  for (let i = 0; i < nFiles; i++) {
    const nameLen = u16();
    const name = take(nameLen).toString('ascii');
    const sha = take(32).toString('hex');
    files.push({ name, sha });
  }
  assert.strictEqual(p, raw.length, 'fixture 应解析到末尾');
  return { sections, genIn, chunks, files };
}

function loadJsSrc() {
  const src = fs.readFileSync(BRIDGE_GD, 'utf8');
  const a = src.indexOf('// <js-batch>');
  const b = src.indexOf('// </js-batch>');
  assert.ok(a > 0 && b > a, 'JS_SRC 标记缺失');
  return src.slice(a, b);
}

function makeBatch(jsSrc) {
  const sandbox = { window: {}, btoa, atob };
  vm.createContext(sandbox);
  vm.runInContext(jsSrc, sandbox, { timeout: 30000 });
  return sandbox.window.__mcBatch;
}

function rd64(str) { return Uint8Array.from(atob(str), (c) => c.charCodeAt(0)); }
function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 1024) {
    s += String.fromCharCode.apply(null, bytes.slice(i, i + 1024));
  }
  return btoa(s);
}
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

test('W2-07 fixture 参考文件 SHA 未漂移（chunk_mesher.gd / gen/*.gd 变更须重生成 fixture）', () => {
  const fx = parseFixture();
  assert.ok(fx.files.length > 0, 'fixture 应带参考文件 SHA');
  const drifted = [];
  for (const f of fx.files) {
    const p = path.join(ROOT, 'godot', f.name);
    const sha = sha256(fs.readFileSync(p));
    if (sha !== f.sha) drifted.push(f.name);
  }
  assert.deepStrictEqual(drifted, [],
    '参考文件已变更而 fixture 未重生成: ' + drifted.join(', ') +
    ' → 运行 BENCH(bridge_fixture.gd, --sections=16 --chunks=9)' +
    '（godot --headless --path godot res://tools/bridge_fixture.tscn -- --sections=16 --chunks=9）');
});

test('W2-07 JS scan 与 GDScript scan 记录逐字节相同（16 区段）', () => {
  const fx = parseFixture();
  const batch = makeBatch(loadJsSrc());
  assert.strictEqual(batch.ping(), 42, 'ping');
  for (let i = 0; i < fx.sections.length; i++) {
    const s = fx.sections[i];
    const parts = [Uint8Array.of(1), Uint8Array.of(s.np), s.opaque, s.solid, s.border, s.vox];
    const total = parts.reduce((n, b) => n + b.length, 0);
    const input = new Uint8Array(total);
    let o = 0;
    for (const b of parts) { input.set(b, o); o += b.length; }
    const out = rd64(batch.scan(toB64(input)));
    assert.ok(Buffer.from(out).equals(Buffer.from(s.recsWire)),
      `区段 ${i} JS scan 出参应与 GDScript 记录 wire 逐字节相同`);
  }
});

// gen 出参解码（镜像 mesh_gen_bridge.decode_gen_output：canonical 去重 + land_top 依 h）
function decodeGen(rawBytes, hsets) {
  let p = 0;
  const u8 = () => rawBytes[p++];
  const u16 = () => { const v = rawBytes[p] | (rawBytes[p + 1] << 8); p += 2; return v; };
  const n = u8(); // n_cols（出参无角色表）
  const cols = [];
  for (let c = 0; c < n; c++) {
    const h = hsets[c];
    const canonOf = (role, cellIdx) => {
      if (role === 4) {
        const lx = cellIdx & 15;
        const lz = (cellIdx >> 4) & 15;
        return h[lx + 16 * lz] >= SEA_LEVEL ? 4 : 3;
      }
      return role;
    };
    const nSec = u8();
    const secs = [];
    for (let s = 0; s < nSec; s++) {
      const sy = u8();
      const palLen = u8();
      const roles = [];
      for (let i = 0; i < palLen; i++) roles.push(u8());
      const nRun = u16();
      const slotCanon = new Array(palLen).fill(-1);
      const pairs = [];
      let ci = 0;
      for (let r = 0; r < nRun; r++) {
        const cnt = u8();
        const v = u8();
        if (slotCanon[v] < 0) slotCanon[v] = canonOf(roles[v], ci);
        pairs.push([cnt, v]);
        ci += cnt;
      }
      const pal = [];
      const slotMap = new Array(palLen).fill(0);
      for (let i = 0; i < palLen; i++) {
        if (slotCanon[i] < 0) slotCanon[i] = 0;
        let pos = pal.indexOf(slotCanon[i]);
        if (pos < 0) { pal.push(slotCanon[i]); pos = pal.length - 1; }
        slotMap[i] = pos;
      }
      const ids = new Uint8Array(4096);
      ci = 0;
      for (const [cnt, v] of pairs) {
        for (let j = 0; j < cnt; j++) ids[ci++] = slotMap[v];
      }
      secs.push({ sy, pal, ids });
    }
    cols.push(secs);
  }
  return cols;
}

/* 票 R2-04：JS scan 三态（pal_opaque / border 值 2 = 分层实心）口径锁 —— 与 GUT test_layers_cull_self 同夹具同预期：
   叶(0,0,0) 叶(1,0,0) 石(2,0,0)，border 全 0 → 16 面：叶0 六 / 叶1 五（+X 邻石剔）/ 石2 五（−X 邻叶 ≠0 仍遮挡）；
   ao 每字段 ≤ 3 且记录高位 0（三邻和钳位 mini(·,1)，2 不溢 2 bit 字段）。 */
test('R2-04 JS scan 三态：叶|叶不剔、叶|石互剔、AO 钳位（与 GUT 同口径）', () => {
  const batch = makeBatch(loadJsSrc());
  const idx = (x, y, z) => x + 16 * (z + 16 * y);
  const vox = new Uint8Array(4096);
  vox[idx(0, 0, 0)] = 2;
  vox[idx(1, 0, 0)] = 2;
  vox[idx(2, 0, 0)] = 1;
  const opaque = Uint8Array.of(0, 1, 2);
  const solid = Uint8Array.of(0, 1, 1);
  const border = new Uint8Array(1536);
  const parts = [Uint8Array.of(1), Uint8Array.of(3), opaque, solid, border, vox];
  const input = new Uint8Array(parts.reduce((n, b) => n + b.length, 0));
  let o = 0;
  for (const b of parts) { input.set(b, o); o += b.length; }
  const out = rd64(batch.scan(toB64(input)));
  const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
  assert.strictEqual(dv.getUint32(0, true), 1, 'n');
  const sf = dv.getUint32(4, true) & 0xffff;
  const df = dv.getUint32(4, true) >>> 16;
  assert.deepStrictEqual([sf, df], [16, 0], 'sf 16 / df 0');
  const keys = [];
  for (let i = 0; i < sf + df; i++) {
    const r = dv.getUint32(8 + i * 4, true);
    keys.push(`${r & 15},${(r >> 4) & 15},${(r >> 8) & 15},${(r >> 12) & 7}`);
    assert.strictEqual(r >>> 24, 0, '记录高位 0');
    for (let k = 0; k < 4; k++) assert.ok(((r >> (15 + k * 2)) & 3) <= 3);
  }
  const want = [];
  for (let f = 0; f < 6; f++) want.push(`0,0,0,${f}`);
  for (const f of [1, 2, 3, 4, 5]) want.push(`1,0,0,${f}`);
  for (const f of [0, 2, 3, 4, 5]) want.push(`2,0,0,${f}`);
  assert.deepStrictEqual(keys, want, '逐面键 = GUT test_layers_cull_self 同预期');
  // 两叶孤块 12 面（单棵×2 − 公共剔面 0）；旧口径叶=1 时 10 面（对照，确认规则生效）
  const vox2 = new Uint8Array(4096);
  vox2[idx(0, 0, 0)] = 2;
  vox2[idx(1, 0, 0)] = 2;
  const run = (op) => {
    const pp = [Uint8Array.of(1), Uint8Array.of(3), op, solid, border, vox2];
    const inp = new Uint8Array(pp.reduce((n, b) => n + b.length, 0));
    let q = 0;
    for (const b of pp) { inp.set(b, q); q += b.length; }
    const oo = rd64(batch.scan(toB64(inp)));
    return new DataView(oo.buffer, oo.byteOffset, oo.byteLength).getUint32(4, true) & 0xffff;
  };
  assert.strictEqual(run(opaque), 12, '叶|叶 12 面');
  assert.strictEqual(run(Uint8Array.of(0, 1, 1)), 10, '旧口径（叶=1）10 面');
  // border 三态：叶 (0,0,0) 的 −X 面 —— border[1] 填 2 → 发面（6）；填 1 → 剔（5）
  const vox1 = new Uint8Array(4096);
  vox1[idx(0, 0, 0)] = 2;
  const runB = (bv) => {
    const bd = new Uint8Array(1536);
    bd.fill(bv, 256, 512);
    const pp = [Uint8Array.of(1), Uint8Array.of(3), opaque, solid, bd, vox1];
    const inp = new Uint8Array(pp.reduce((n, b) => n + b.length, 0));
    let q = 0;
    for (const b of pp) { inp.set(b, q); q += b.length; }
    const oo = rd64(batch.scan(toB64(inp)));
    return new DataView(oo.buffer, oo.byteOffset, oo.byteLength).getUint32(4, true) & 0xffff;
  };
  assert.strictEqual(runB(2), 6, 'border=2（邻区段叶）→ −X 面不剔');
  assert.strictEqual(runB(1), 5, 'border=1（邻区段石）→ −X 面剔');
});

/* 票 R2-11：JS scan 棱口径锁 —— 与 GUT test_edge_rim_ao_* 同夹具同预期：
   区段顶层边缘格 (15,15,5) / 底层边缘格 (15,0,5) / 角格 (15,15,0) 的孤立方块，四邻（边界面）全 0 →
   6 面照发（本票不改面数）、24 个 AO 字段全 0。修前 (15,15,5) 顶面 ao = 0220（棱格幻影实心）。
   对照：孤块放区段正中 (8,8,8) 时 24 个 AO 字段同为 0（棱清理不动区段内采样）。 */
test('R2-11 JS scan 棱：顶层 / 底层边缘格与角格的 AO 无幻影实心，面数不变', () => {
  const batch = makeBatch(loadJsSrc());
  const idx = (x, y, z) => x + 16 * (z + 16 * y);
  const border = new Uint8Array(1536);
  const runAt = (x, y, z) => {
    const vox = new Uint8Array(4096);
    vox[idx(x, y, z)] = 1;
    const parts = [Uint8Array.of(1), Uint8Array.of(2), Uint8Array.of(0, 1), Uint8Array.of(0, 1), border, vox];
    const input = new Uint8Array(parts.reduce((n, b) => n + b.length, 0));
    let o = 0;
    for (const b of parts) { input.set(b, o); o += b.length; }
    const out = rd64(batch.scan(toB64(input)));
    const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
    const sf = dv.getUint32(4, true) & 0xffff;
    const recs = [];
    for (let i = 0; i < sf; i++) recs.push(dv.getUint32(8 + i * 4, true));
    return { sf, recs };
  };
  for (const [x, y, z] of [[15, 15, 5], [15, 0, 5], [15, 15, 0], [0, 15, 0], [8, 8, 8]]) {
    const r = runAt(x, y, z);
    assert.strictEqual(r.sf, 6, `(${x},${y},${z}) 六面照发`);
    let aoSum = 0;
    for (const rec of r.recs) {
      assert.strictEqual(rec & 15, x, '记录 x');
      assert.strictEqual((rec >> 4) & 15, y, '记录 y');
      for (let k = 0; k < 4; k++) aoSum += (rec >> (15 + k * 2)) & 3;
    }
    assert.strictEqual(aoSum, 0, `(${x},${y},${z}) 24 个 AO 字段全 0（修前顶层边缘格顶面为 0220）`);
  }
});

test('W2-07 JS gen 与 GDScript 参考 canonical pal/ids SHA 逐区段相同（9 区块）', () => {
  const fx = parseFixture();
  const batch = makeBatch(loadJsSrc());
  const out = rd64(batch.gen(toB64(fx.genIn)));
  const cols = decodeGen(out, fx.chunks.map((c) => c.h));
  assert.strictEqual(cols.length, fx.chunks.length, '列数');
  for (let c = 0; c < cols.length; c++) {
    const got = cols[c];
    const ref = fx.chunks[c].secs;
    assert.strictEqual(got.length, ref.length, `列 ${c} 区段数 (got=${got.length} ref=${ref.length} gotSy=${got.map((s) => s.sy).join(',')} refSy=${ref.map((s) => s.sy).join(',')})`);
    for (let k = 0; k < ref.length; k++) {
      const buf = Buffer.concat([Buffer.from(got[k].pal), Buffer.from(got[k].ids)]);
      if (sha256(buf) !== ref[k].sha) {
        let d = -1;
        for (let q = 0; q < 4096; q++) { if (got[k].ids[q] !== ref[k].ids[q]) { d = q; break; } }
        console.log(`DIFF 列${c} sy${ref[k].sy} firstDiff=${d} gotIds[d-1,d,d+1]=${d > 0 ? got[k].ids[d - 1] : '-'},${got[k].ids[d]},${got[k].ids[d + 1]} ref=...${ref[k].ids[d - 1]},${ref[k].ids[d]},${ref[k].ids[d + 1]}`);
      }
      assert.strictEqual(sha256(buf), ref[k].sha,
        `列 ${c} sy ${ref[k].sy} SHA (gotPal=${got[k].pal} refPal=${ref[k].pal} gotSum=${got[k].ids.reduce((a, b) => a + b, 0)} refSum=${ref[k].ids.reduce((a, b) => a + b, 0)})`);
    }
  }
});
