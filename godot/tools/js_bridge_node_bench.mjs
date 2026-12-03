// ==== js_bridge_node_bench.mjs（tool）====
// 名称：js_bridge_node_bench
// 职责：W1-02 桥开销模型 —— ① 同一热循环（16³ 面剔除掩码）在 Node 的 JS 吞吐上界；
//       ② base64 编解码字节数与 JavaScriptBridge.eval 往返的理论搬运量（推算，非实测）。
// 边界：纯 Node 推算，量不到 Godot 桥本身；Web 实测走 serve-web.mjs + Chrome（见票）。
// 依赖：node 内建；无第三方包。
// 变更：W1-02 新建。
import { performance } from 'node:perf_hooks';

const CELLS = 4096;
const SECTIONS = Number(process.argv[2] ?? 180);
const WARMUP = Number(process.argv[3] ?? 10);

// 体素：确定性 50% 实心（xorshift32，与 GDScript RNG 分布口径一致，不必逐位相同）
let s = 7 >>> 0;
const ids = new Uint8Array(CELLS);
for (let i = 0; i < CELLS; i++) {
  s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
  ids[i] = (s & 1);
}

// 同一热循环：6 位可见面掩码（+X −X +Y −Y +Z −Z，邻格为空气才置位，出界视为实心）
function maskLoop() {
  const mask = new Uint8Array(CELLS);
  let faces = 0;
  for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const i = x + 16 * (z + 16 * y);
    if (ids[i] === 0) continue;
    let m = 0;
    if (x < 15 && ids[i + 1] === 0) m |= 1;
    if (x > 0 && ids[i - 1] === 0) m |= 2;
    if (y < 15 && ids[i + 256] === 0) m |= 4;
    if (y > 0 && ids[i - 256] === 0) m |= 8;
    if (z < 15 && ids[i + 16] === 0) m |= 16;
    if (z > 0 && ids[i - 16] === 0) m |= 32;
    mask[i] = m;
    faces += (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1) + ((m >> 4) & 1) + ((m >> 5) & 1);
  }
  return { mask, faces };
}

let facesRef = 0;
let maskUsec = 0;
for (let n = 0; n < WARMUP + SECTIONS; n++) {
  const t0 = performance.now();
  const r = maskLoop();
  const t1 = performance.now();
  if (n === 0) facesRef = r.faces;
  if (n >= WARMUP) maskUsec += (t1 - t0) * 1000;
}
const gdNodeMs = maskUsec / 1000 / SECTIONS;

// base64 字节数（Godot Marshalls 同为标准 base64，长度可精确推算）
const b64 = Buffer.from(ids).toString('base64');
const b64Bytes = Buffer.byteLength(b64, 'latin1');
const outBytes = CELLS * 4 / 3; // 掩码 4096 字节 → btoa 后同长度口径
// eval 整段 JS 源 = 模板前缀 + 输入 b64 + 输出 btoa 尾；搬运量按 2 字节/字符（JS 字符串 UTF-16 过桥，推算保守）
const prefixBytes = 800; // 热循环 JS 源模板约 0.8 KB（不含输入串）
const srcBytes = prefixBytes + b64Bytes;
const roundTripBytes = srcBytes + outBytes;
const roundTripChars = roundTripBytes; // 1 字符 1 字节 latin1 口径；UTF-16 过桥 ×2 记入倍率

const line = JSON.stringify({
  kind: 'node_upper_bound+model',
  node: process.version,
  cpu: process.env.PROCESSOR_LEVEL ?? '',
  js_node_ms_per_section: +gdNodeMs.toFixed(3),
  faces: facesRef,
  sections: SECTIONS,
  warmup: WARMUP,
  model: {
    ids_bytes: CELLS,
    b64_in_bytes: b64Bytes,
    b64_out_bytes: Math.ceil(outBytes),
    eval_src_bytes: srcBytes,
    roundtrip_bytes_latin1: roundTripBytes,
    roundtrip_bytes_utf16_x2: roundTripChars * 2,
    note: '桥本体开销（marshal/拷贝/调度）量不到，此为每次 eval 至少要搬运的字节数推算',
  },
});
console.log(line);
