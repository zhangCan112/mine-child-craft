test('T-FOR-15 东径零变化: 床行 z∈[234,235] x∈[253,479] 床层逐字节同旧(豁免草丛/花: D1 规则 1 照常)', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  const strideY = w.W * w.D;
  /* 床层 = y∈[20,26](地表 ±1 与床面层): 「零几何变化」保护的是路床几何;
     让树冠撤除发生在 y29+(E-6 设计目的即冠不遮通廊), 不属床行变化。
     豁免一格 (281,25,234) = I-6 家向石西臂第二格(稿面点位 (279,232) 与
     尖指家派生的内在张力, 登记规格偏离请设计线追认——红方裁决 2026-12-01)
     〔D1-impl-2 诊断①〕D1 后 3 格差分全为草丛(id 40)落在床行地表 +1(309,24,234 /
     372,25,235 / 385,25,234): 地形高度新旧同值、附近零地形件——不是地形件压路床, 是
     D1 §2.2 规则 1「路床永远无树(草丛 / 花照常)」的密度效应(R2 草丛 0.012 → 0.065)。
     排除草丛会抹掉已验收机位 D1-R2-grass-closeup(轴心脚下 12 丛), 故不改排除, 改断言:
     床层差异只许「旧空气 → 新草丛/花」且恰在地表 +1(十字片非固体可穿行), 其余逐字节同旧 */
  const PLANT = new Set(w.run('[B_GRASS_TUFT, B_FLOWER_Y, B_FLOWER_W]'));
  const bad = [];
  let plants = 0;
  for (let x = 253; x <= 479; x++) {
    for (const z of [234, 235]) {
      const top = ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
      for (let y = 20; y <= 26; y++) {
        if (x === 281 && y === 25 && z === 234) continue;
        const i = y * strideY + z * w.W + x;
        if (a[i] === b[i]) continue;
        if (a[i] === 0 && y === top + 1 && PLANT.has(b[i])) {
          plants++;
          continue;
        }
        bad.push(x + ',' + y + ',' + z);
      }
    }
  }
  assert.strictEqual(bad.length, 0, '东径床层零变化(零几何变化; 草丛/花豁免 ' + plants +
      ' 格): ' + bad.slice(0, 8).join(' '));
});
