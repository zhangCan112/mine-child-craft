# D1-impl-2 回执(终稿素材; 批次 C 待填)

## 1. commit 链(feat/forest-redesign, 逐路径 add, 每段独立可回滚)
- `2bcb2f7` 步骤0 防爆: 11 个建场测试文件 deepStrictEqual(清单, []) → strictEqual(清单.length, 0)
- `982e800` 步骤1 建场耗时回到 1.08×(480² 孤立中位 2903ms → 1613ms), 三处纯早退几何零变
- `f1ef602` 步骤2 改断言: E-6×2 分段钉 + 核区 37 橡逐棵钉 / W4-02 环带表加权期望 ±15% / W1c-10×2 归因后重定 / count 85
- `8830e5b` 步骤3 诊断两条: 冠净空修 advForestCrownClear + 东径/通廊两枚改断言
- `d10a3f1` 步骤4 松叶接线: B_PINE_LEAVES=101 + layout 整格 84 + pine() 第 6 参 ids + 三处调用换皮
- `5692d14` 步骤5 480² 差分整批重定基线: 六文件各加锚 *_BASE_D1 = d10a3f1, 「差分 ⊆ 票面足迹」改零变化锁
(链上 1c25193 / 0b7a8a0 是别人的提交)

## 4. 建场耗时终读(HEAD 5692d14 串行干净)
- probe-leak 480 5: 1766 / 1646 / 1648 / 1644 / 1643, 中位 1646 ms(优化前 2903 ms); 五次堆 13~20 MB / 外存 44~45 MB 无逐次增长
- probe-ratio(旧 = 515b3f6 覆盖 adventure-core + paths-core, 与耗时测试同口径): old 1577,1482,1473,1486,1473 中位 1482 / new 1726,1624,1625,1630,1623 中位 1625 = 1.096×(判据 ≤1.5×; 优化前 1.96×)
- 480² home sha256 终值 d5c0403de58882d437818d1d571fe811f13b905fc11770113085771183815db2(probe-ratio / probe-d1 首建 + 5 次重建同值)
- 链: 3428a59c(② 优化前后相等) → d2930d49(④ 冠修 −98 格) → d5c0403d(⑤ 松叶)

## 8. 探针读数(d1-impl-2/probe-d1.js 0fa93cf → probe-out.txt)
- 树调用 2088(基线 398): 核区 44 / 簇 455(18 簇) / 林带 58 / 基质 1531
- 分带: R3a 544(橡 268 / 桦 126 / 松 150; 林带内 23) R3b 287(150/68/69; 0) R2 610(239/178/193; 159) R1 89(58/28/3; 14) R0 1
- 分方位(R3): N 228 橡 .14 桦 .35 松 .51 | S 193 .70/.00/.30 | E 241 .78/.22/.00 | W 169 .36/.37/.27
- ② 相邻高差>1 邻对 0
- ③ band0/外环通廊树干 新区 0; 核区受保护 4 [192,229] [275,232] [200,250] [222,254]; 落点安全区 0; band1 新区 36 落 R0/R1 0 核区 16; ③b band0 新区树干全段 0; ③c band0 地表 +1/+2 树方块 10 格 = 核区受保护橡 8 + T13 料堆申报件 (201,25/26,248) 2
- 让树表 17 处仍有树干 0; 清扫器移除 0; oob 0
- 草丛 10022 / 黄花 210 / 白花 166; 叶格 松叶(101) 28,924 / 橡叶 48,675 / 桦叶 23,760
- 核区树清单 37, 基线 37 逐棵相等; 37 橡逐棵包络旧 5/7 格 1976 被改 0
- ④ 分带期望: R3b 287/309.7 R3a 544/577.9 R2 610/625.0 R1 89/93.8 R0 1/0.18
- 建场耗时同 vm 连建 5 次 1654/1644/1634/1633/1633 中位 1634 ms, 重建后 hash 同值
- 全图差分(本探针装具 = 旧 adventure-core + scene-kit 覆盖, 其余现态; 与 design-lead probe-diffsize 182,221 口径不同) 166,547 格: 0>7 36485 / 0>101 26008 / 0>99 21510 / 2>3 16075 / 1>2 10819 / 0>1 10683 / 3>2 7523 / 0>5 5899 / 0>40 5713 / 2>1 5520 / 0>2 5197 / 1>0 5133 / 7>101 2840 / 0>98 2454
- 对上一任读数(d1-impl/probe-out.txt 2026-12-01): 树调用 2090 → 2088(R3a 546 → 544 = ④ 冠净空拒绝的 2 棵橡), 其余分带/簇锚/草丛花/核区 37 逐位相同

## 9. 测试
- 六文件(⑥): grove-rail 9/9 home-build 23/23 k-landmarks-build 31/31 paths-build 14/14 underground-dress-build 20/20 mine-build 27/27
- 批次 A 36 文件全绿: size-tiers 91/91 adventure-core 158/158(1 skip) adventure-mode 340/340 demo-lod 14/14 demo-lod-core 24/24 demo-lod-mesh-core 16/16 demo-lod-replay 7/7 demo-lod-replay-core 5/5 demo-lod-registry 3/3 mesh-core 44/44 drops 34/34 items-core 22/22 world-integrity 19/19 light-core 18/18 fluid-core 20/20 shape-core 15/15 showroom-core 16/16 showroom-mode 71/71 item-hint-registry 9/9 den-guard 7/7 difficulty-wiring 17/17 nest-wiring 21/21 nether 49/49 maps-core 25/25 conventions 26/26 boot 10/10 voxel 101/101 loot-build 4/4 forecourt-build 5/5 k-core 9/9 underground-build 14/14 grove-build 19/19 scene-kit 17/17 cascade-core 30/30 blocks-fields 29/29 texture-atlas 75/75
- 批次 B 50 文件全绿(装载本票改动源文件的其余单测): adventure-den 26 difficulty-core 31 dims-core 29 junction-registry 8 loot-core 11 loot-registry 9 nest-core 22 underground-core 33 arena-core 43 avatar-polish 20 backpack 4 campfire-bench-c6 5 campfire-kit 28 craft-core 62 daily-budget 20 demo-entry 5 demo-ratio-core 9 demo-ratio-entry 2 demo-ratio-fine-parts 5 demo-ratio-layout-core 11 demo-ratio-mesh-core 10 demo-ratio-overlay 4 demo-size-core 6 edge-geometry 51 effects-campfire-sheet 11 equipment-core 25 furnace-kit 19 held-item 40 hunger-core 44 inventory-core 31 mob-look-d3 9 mob-registry 15 mode-registry 10 paired-block-core 5 place-kit 40 player-alignment 8 prefab-kit 107 save-migration-core 30 tank-core 24 town-assembly-core 30 town-interact-core 20 town-map-core 24 town-npc-anchor-core 24 town-ui 61 updraft-core 30 voxel-collide-extra 4 world-journal-core 12 world-night-glow 4 world-rings 12 world-vertexlight 7
- 批次 C(全链装载 demo-boot / veil-harness / sized-world): demo-ratio-registry 6/6 transition-page 12/12 demo-host 31/31 demo-host-chrome 8/8 demo-host-isolation 2/2 demo-ratio 7/7 demo-ratio-observe 5/5 demo-size 17/17
- 合计覆盖 100 / 165 文件全绿; 其余 65 个无装载本票四个改动源文件(config / adventure-core / scene-kit / texture-atlas)的路径(扫描 test/*.test.js 字面引用 + 全链装具 sized-world/veil-harness/demo-boot/tw6a-i1 + Node require 链 campfire-kit→adventure-core), 未跑(派令稿 §6 禁全量)
- 图谱已增量到 5692d14(head_matches_build true); git status 仅余 .opencode/agents/* (非本票) 与 .scratch/ 未跟踪

## 10. lint
npm run lint: eslint 0 错误 0 警告 / stylelint 0 / htmlhint no errors found, exit 0(提交 ⑥ 前)
