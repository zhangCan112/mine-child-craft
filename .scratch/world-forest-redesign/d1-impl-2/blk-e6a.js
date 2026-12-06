test('T-FOR-15 E-6: 轴线通廊(x∈[304,468) |z-234.5|<=8) R0~R1 段零树干零树叶; R2~R3 段 band 0 零树干 + 中心 ±2 净空两格无树方块', () => {
  const w = worldFor(480, false);
  const TREE = treeIdSet(w);
  const denseAt = forestDenseFn(w);
  /* 〔D1-impl-2 改断言, design-lead 口径〕D1 §8 ① 缺省 A 密林: R2~R3 段(到小屋心距 > R1.dMax)路两侧
     4~8 格允许树——原「±8 全带零树干」红榜(323,230 / 328,228 / 344,230 / 372,240 … 全在 band 1、x ≥ 323)
     是设计本身。分段钉: R0~R1 段(规则 2 通视)±8 零树干 + band 0(z 231~238)零树叶不变; R2~R3 段 band 0
     (规则 1)零树干 + 中心 ±2(|z−234.5| ≤ 2, 床行两侧各 1 行)地表 +1/+2 净空两格无树方块(走路不被树叶
     挡头; 草丛/花按规则 1 照常, 不算)。分段按 advForestRing 同式取环带, 不按 x 阈值(到心距随 z 微变) */
  const AZ = 234.5; /* 东径轴 z 心(轴表 a1/a2 = 内容 74/75 + o 160) */
  const trunks = []; const blocked = []; const leavesOpen = [];
  let denseCells = 0; let openCells = 0;
  for (let x = 304; x < 468; x++) {
    for (let z = 227; z <= 242; z++) {
      const dz = Math.abs(z - AZ);
      const dense = denseAt(x, z);
      if (dense) denseCells++; else openCells++;
      const top = ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
      let trunk = false; let lowTree = false; let leafBand0 = false;
      for (let y = 20; y < 44; y++) {
        const b = w.cell(x, y, z);
        if (b === 5 || b === 98) trunk = true;
        if (!TREE.has(b)) continue;
        if (dense) {
          if (dz <= 2 && y <= top + 2) lowTree = true;
        } else if (dz <= 3) leafBand0 = true;
      }
      const at = x + ',' + z;
      if (trunk && !(dense && dz > 3)) trunks.push(at + (dense ? '(密林段 band0)' : '(疏林段 ±8)'));
      if (lowTree) blocked.push(at);
      if (leafBand0) leavesOpen.push(at);
    }
  }
  assert.ok(denseCells > 100 && openCells > 0,
      '两段都有牙: 密林段 ' + denseCells + ' 格 / 疏林段 ' + openCells + ' 格');
  assert.strictEqual(trunks.length, 0,
      'E-6: R0~R1 段 ±8 零树干(基线实扫 6 干全让), R2~R3 段 band 0 零树干: ' + trunks.slice(0, 12).join(' '));
  assert.strictEqual(blocked.length, 0,
      'E-6 R2~R3 段中心 ±2 净空两格(地表 +1/+2)无树方块: ' + blocked.slice(0, 12).join(' '));
  assert.strictEqual(leavesOpen.length, 0,
      'E-6 R0~R1 段轴线中央行(z 231~238)零树叶(主径轴线一眼看穿门到塔): ' + leavesOpen.slice(0, 12).join(' '));
});
