// D3 站点间距机算复核（设计自检，只读；与 spec-mobs §1.2 / §2.4 对照）
const C = {x: 221, z: 241};
const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const sites = {den: {x: 66, z: 262}, K09: {x: 261, z: 172}, K10: {x: 288, z: 158}, K11: {x: 168, z: 160}, K19: {x: 311, z: 284}};
const groves = {G_N1: [184, 98, 13], G_N2: [256, 66, 12], G_N3: [266, 136, 12], G_N4: [376, 134, 12], G_S1: [262, 306, 14],
  G_S2: [112, 278, 14], G_S3: [338, 362, 13], G_S4: [152, 416, 10], G_N5: [340, 186, 12], G_N6: [140, 180, 10],
  G_W1: [66, 184, 10], G_W2: [94, 190, 12], G_S5: [336, 294, 11], G_S6: [250, 374, 11], G_S7: [190, 332, 10],
  G_K1: [172, 186, 7], G_K2: [292, 250, 6], G_K4: [168, 284, 6]};
const land = {L1a: [319, 176, 6], L1b: [319, 196, 6], L2: [118, 186, 7], L3: [262, 344, 8], L4a: [212, 104, 6], L4b: [226, 104, 6],
  L5: [232, 84, 8], L6: [310, 80, 7], L7: [290, 412, 8], L8: [196, 404, 8], L9a: [70, 104, 5], L9b: [70, 120, 5], L10: [382, 164, 7],
  L11: [392, 268, 8], L12a: [112, 368, 5], L12b: [112, 384, 5]};
const segDist = (p, a, b) => {const dx = b[0] - a[0], dz = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x - (a[0] + t * dx), p.z - (a[1] + t * dz));};
const paths = {westPath: [[34, 232], [160, 233]], northPath: [[221, 236], [219, 40]], eastPath: [[253, 234], [320, 234]],
  ringJ5J6: [[300, 138], [342, 234]], ringNNE: [[222, 118], [300, 138]], ringWNW: [[104, 233], [134, 138]],
  innerI3I4: [[221, 168], [276, 200]], innerI2I3: [[194, 208], [221, 168]]};
for (const [k, p] of Object.entries(sites)) {
  const dg = Object.entries(groves).map(([g, [x, z, r]]) => [g, (d(p, {x, z}) - r - 5).toFixed(1)]).sort((a, b) => a[1] - b[1]).slice(0, 2);
  const dl = Object.entries(land).map(([l, [x, z, r]]) => [l, (d(p, {x, z}) - r - 16 - 5).toFixed(1)]).sort((a, b) => a[1] - b[1]).slice(0, 2);
  const dp = Object.entries(paths).map(([n, [a, b]]) => [n, segDist(p, a, b).toFixed(1)]).sort((a, b) => a[1] - b[1]).slice(0, 3);
  console.log(k, 'd=', d(p, C).toFixed(1), '| 簇缘→丘缘', JSON.stringify(dg), '| 地形渐变带→丘缘', JSON.stringify(dl), '| 路线距', JSON.stringify(dp));
}
console.log('den guard anchor→west path band0 edge (z=236):', (270 - 4.5 - 236).toFixed(1), '| mound N edge→path bed:', 257 - 233);
console.log('K09↔K10:', d(sites.K09, sites.K10).toFixed(1), '| den↔S13(120,356):', d(sites.den, {x: 120, z: 356}).toFixed(1), '| den↔S06(120,248):', d(sites.den, {x: 120, z: 248}).toFixed(1), '| den↔landing(34,232.5) corner(61,257):', Math.hypot(61 - 34, 257 - 232.5).toFixed(1));
