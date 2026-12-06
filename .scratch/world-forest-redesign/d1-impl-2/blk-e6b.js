test('T-FOR-15 E-6: 让树 16 处不复存 + 全为新地树(非核区) + 核区 37 棵橡树逐棵(干 + 叶)逐格不动', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  const TREE = treeIdSet(w); /* 〔D1-impl-2〕树干口径含桦干 98(D1 §4.1 ① 白桦出现) */
  for (const [cx, cz] of YIELDS) {
    const wx = cx + o.x; const wz = cz + o.z;
    let trunk = false;
    for (let y = 20; y < 44; y++) {
      const b = w.cell(wx, y, wz);
      if (b === 5 || b === 98) {
        trunk = true;
        break;
      }
    }
    assert.ok(!trunk, '让树位世界 (' + wx + ',' + wz + ') 不得再有树干');
    assert.strictEqual(w.run('advInCore(' + wx + ',' + wz + ')'), false,
        '(' + wx + ',' + wz + ') 须为新地树域(非核区, K 稿 G.5 只让新地树)');
  }
  /* 稿面两点的身份对表: 不在 480 核区树清单(清单树=37 不动) */
  const inList = w.run('advTreeSpots().some(function(s){return (s.x===307&&s.z===241)||(s.x===312&&s.z===239);})');
  assert.strictEqual(inList, false, '(307,241)/(312,239) 不在 advTreeSpots 核区清单(确为新地树)');
  const nSpots = w.run('advTreeSpots().length');
  assert.strictEqual(nSpots, 37, '核区树清单 37 棵不动(K 稿 G.5), 实 ' + nSpots);
  /* 〔D1-impl-2 改断言〕核区窗树层(原木 5/树叶 7, 窗 x∈[192,288) z∈[184,288) y∈[25,42)):
     〔T-FOR-13 红方裁决修测 2026-12-01〕语义精化 =「旧树格零缺失(让树零误伤的真正语义) + 新增格 ⊆
     t13 申报包络」——全等断言在 T13 落地后失准: 风车箍带原木(trim id 5)与料堆树叶(id 7)是申报件料
     非树木, id 扫描无法区分。D1 后原「旧树格零缺失」再红: 缺失 12 格全在窗缘(x=192 列 / z=184 行,
     y27/28 两层, 旧 7 → 新 0)——那是 D1 密度/树种变更撤掉的核外新区散布橡树的冠边, 不是核心橡树。
     拆成三枚钉(design-lead 口径): ① 37 棵逐棵(干 + 叶)逐格不动——清单新旧全等, 每棵以干锚为心 5×5
     冠包络内旧 5/7 格新世界仍是同值(探针 37/37; 包络内其它差异只能是申报件新增, 如 T13 风车轮毂原木
     (234,27,257), 归 ③); ② 窗树层「树格」口径放宽为任一树方块(5/7/98/99/松叶), 旧树格缺失只许在窗缘
     2 格(核外新区树冠溢进窗内的格, D1 面); ③ 新增格 ⊆ T-FOR-13 申报包络 ∪ 窗缘 2 格 */
  const spotsOld = JSON.stringify(oldW.run('advTreeSpots()'));
  const spots = w.run('advTreeSpots()');
  assert.strictEqual(JSON.stringify(spots), spotsOld, '核区树清单 advTreeSpots 新旧逐棵全等(37 棵核心橡树)');
  const bufA = oldW.cells(); const bufB = w.cells();
  const at = (buf, x, y, z) => buf[(y * w.D + z) * w.W + x];
  const hurt = [];
  let oakCells = 0;
  for (const s of spots) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let y = 25; y < 42; y++) {
          const oa = at(bufA, s.x + dx, y, s.z + dz);
          if (oa !== 5 && oa !== 7) continue;
          oakCells++;
          const nb = at(bufB, s.x + dx, y, s.z + dz);
          if (nb !== oa) hurt.push('树 (' + s.x + ',' + s.z + ') 包络 ' + (s.x + dx) + ',' + y + ',' + (s.z + dz) + ':' + oa + '>' + nb);
        }
      }
    }
  }
  assert.strictEqual(hurt.length, 0, '核区 37 棵橡树逐棵(干 + 叶)逐格不动(旧 ' + oakCells + ' 格零缺失, 零改值): ' +
      hurt.slice(0, 8).join(' | '));
  const treeSet = (buf) => {
    const out = new Set();
    for (let x = 192; x < 288; x++) {
      for (let z = 184; z < 288; z++) {
        for (let y = 25; y < 42; y++) {
          if (TREE.has(at(buf, x, y, z))) out.add(x + ',' + y + ',' + z);
        }
      }
    }
    return out;
  };
  const oldTrees = treeSet(bufA);
  const newTrees = treeSet(bufB);
  /* 窗缘 2 格: 核外新区散布树(干在窗外)的冠(rad 2)溢进窗内的格 */
  const nearEdge = (x, z) => x < 192 + 2 || x > 287 - 2 || z < 184 + 2 || z > 287 - 2;
  const lostFar = [...oldTrees].filter((k) => !newTrees.has(k)).map((k) => k.split(',').map(Number))
      .filter(([x, , z]) => !nearEdge(x, z));
  assert.strictEqual(lostFar.length, 0,
      '窗树层旧树格缺失只许在窗缘 2 格(核外新区树冠溢, D1 密度/树种面; 窗内 = 核心橡树域零缺失): ' +
      lostFar.slice(0, 6).map((c) => c.join(',')).join(' '));
  const rects13 = t13.footprintRects({x: 160, z: 160});
  const stray = [...newTrees].filter((k) => !oldTrees.has(k)).map((k) => k.split(',').map(Number))
      .filter(([x, y, z]) => !t13.inRects(rects13, x, y, z) && !nearEdge(x, z));
  assert.strictEqual(stray.length, 0,
      '窗树层新增格 ⊆ T-FOR-13 申报包络(件料非树, 新增有主) ∪ 窗缘 2 格(核外新区树冠溢, D1): ' +
      stray.slice(0, 6).map((c) => c.join(',')).join(' '));
});
