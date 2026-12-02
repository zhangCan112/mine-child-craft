# 熔岩烤鸡店(shop-awning) v3/v4 电影保真改版 · 施工回执

> 日期:2026-12-01 · 执行:lead(用户直令「把冒险模式小镇里的熔岩烤鸡这个建筑做一下你最大的优化,让他尽量接近我的世界大电影里的那个水平」→ 二轮「房子主体参考电影图片再优化+多用贴图和薄片力求还原」)
> 考据:Movie:Steve's Lava Chicken! 布局(https://minecraft.wiki/w/Movie:Steve%27s_Lava_Chicken!)——
> 屋顶巨鸡雕像/外侧木柱撑檐/柱间红白条带/橱窗见鸡/鸡肉图标;上游规格
> docs/design/town-buildings-visual-spec.md §7.2/§8 去威胁红线维持。

## 1. 改动面

| 文件 | 内容 |
| --- | --- |
| `js/prefab-kit.js` | shop-awning 行 v3 重写: 屋顶巨鸡雕像(dy8..13)/前廊双粗柱+红白梁带(dy4 17/16)/左 3w 大橱窗(柜台+玻璃板+窗内小鸡装置+暖光灯)+右 2w 橱窗(窗内鸡肉图标)/侧墙 18 玻璃小窗/三级阶梯顶(dy5 10×9→dy6 8×6→dy7 6×4)/总高 dy13 封顶(foot y2=y+13); ids 键面 -awning/-awningTrim +glassSm/bandRed |
| `js/town-assembly-core.js` | TOWN_PALETTE shop-awning 行 v3 同步(键面与值) |
| `test/prefab-kit.test.js` | shop 六段测试 v3 重写(脚印/形状/变体/逐朝向/确定性/错误两档)+材质基线段 |
| `test/town-assembly-core.test.js` | PALETTE_WANT shop 行 v3 |
| `test/town-map-core.test.js` | §4.2 体量域表 shop 高度 7-8→14 层(y [14,14], 占地 min 9) |
| `test/adventure-dims-core.test.js` | 建筑件实拼格位 shop 段 v3 钉值(玻璃 dy2..3/柜台/砖檐/梁带/双柱让空/巨鸡腿身喙眼冠) |
| `test/adventure-core.test.js` | W1-00 快照锁 town 值随版重锁(57d0f914…, 探针实跑, 越界哨兵零命中) |
| `docs/design/town-prefab-specs.md` | §4.2 增补 v3 改写注记(v2 原文保留对照) |

## 2. 验证面

- `npm run lint` 零错误; 受影响六测试文件全绿; 全量 `npm test` 回执见 §4。
- 截图走查(.scratch/town-shop-v3/shots-v3b/, headless Chrome+CDP, 480² 世界
  坐标=content+ADV_O(160,160)): 巨鸡远读成立(广场/街景一眼认出鸡店)/红白
  梁带读作条纹雨棚/橱窗暖光透过玻璃/招牌立板与巨鸡同框不抢戏。

## 3. 设计裁决留痕

1. **总高 7→14 层**: 巨鸡入格的体量增量; 电影「Atop the building is a giant
   replica of a chicken」是建筑第一记忆点, 规格同步点已注记(prefab-specs §4.2),
   map-design §4.2 表由测试侧 §4.2 表接替为权威(旧文档高 7-8 作废)。
2. **「熔岩」去威胁口径维持 §8**: 零真实熔岩/明火; 暖橙=76 南瓜(腿/喙/招牌板)+
   19 灯块(窗内灯/鸡眼, 夜里「鸡还醒着」); windowGlow=none 只关窗内灯, 鸡眼
   属雕像本体不受轴管辖; signVariant=blank 只素招牌板, 巨鸡是建筑本体保留。
3. **门楣随门洞**: 门洞 dx∈[-1,0] 沿 v2, 门楣 trim dy4 同列; 左橱窗收 3w
   (dx∈[-4,-2])避让门洞列(初稿 4w 与门洞列打架, 施工中修正)。
4. **尾根三段翘背**(dy9..11, 红梢): 轮廓剪影优先, 逐格钉值随版。
5. **旧键 awning/awningTrim 撤除**: 布幔遮檐语义被「砖檐出挑+红白梁带」取代
   (电影口径); palette/测试/蓝图三处同 commit 值 5 收口。

## 4. 门禁

- 全量 `npm test`: **3400/3400 pass, 0 fail**(2026-12-01 实跑; 含 W1-00 快照锁
  新值与 boot 全链冒烟)。
- `npm run lint`: 零错误(2026-12-01 收口实跑)。

## 5. 后续候选(不在本票)

- 门前桌椅/桶箱陈设(电影 Live Event 版左右陈设)——归 scene 线摊位陈设范畴
  (checkpoint 旧裁决沿用), 需动 TOWN_MAP 布局权威另起票。
- 鸡冠中位加高/眼灯增亮等微调——观感迭代项, 低成本随下一轮走查。

---

## 6. v4 二轮(剧照保真, 2026-12-01 同日)

用户追加指令「房子主体参考电影图片再优化+多用贴图和薄片力求还原」。抓取电影
剧照与 Mojang 官方 Minecraft 重制帧逐张核对(ref/ 目录), 内核再重写为 v4:

| 剧照定案 | v4 落地 |
| --- | --- |
| 巨鸡=白头黑眼+黄喙横带+红肉垂, **无红冠**(两图均无) | 红冠撤(总高 dy13→dy12), 眼改 11 暗瞳, 喙改 76 三宽横带, 尾梢撤红 |
| 前廊=全开放凉亭(零前墙), 柜台退进一线 | 前脸 dz=3 零墙, 柜台 trim@dz=2+雕刻南瓜 77(带脸贴图)+白雪糕 52(snow cone 彩蛋), 柜台后暗膛衬墙 13+炉火光 2×2 glow+16 红烤箱 |
| 檐带=红-白-红三段(白面板居中), 非交替条纹 | dy4 fascia [9,9,17×4,9,9], v3 交替条纹与 bandRed/signLight/doorOpen/signVariant 撤 |
| 屋顶三角龛内活鸡群 | dy6/dy7 正面掏六宽龛, 龛内三只 1w×2h 小白鸡(52+红冠 16) |
| 店身奶油米黄 | 墙 6 木板→58 沙岩贴图墙身, 柱/角=17 石英浅柱 |
| 贴图/薄片件扩容 | 西侧真门叶 64/65(门贴图)+东西玻璃小窗 18+门廊薄片花 61/62 四盆(EXEMPT_SLOT_FLAGS 增 flower1/flower2)+台面雕刻南瓜 77 |

- 同步: palette/PALETTE_WANT/prefab-kit 六段测试 v4 重写/材质基线/枚举九轴
  (signVariant 撤)/map §4.2 表高 13 层/dims 实拼钉值 v4/W1-00 快照锁 town
  再重算(c58ba337…, 越界哨兵零命中)。
- 门禁: `npm test` **3400/3400** 全绿 + `npm run lint` 零错误(v4 收口实跑)。
- 截图走查(shots-v4d/): 西北 3/4 与鸟瞰两视角下巨鸡/暖光店面/龛内鸡群
  全部可读, 与电影 roaster.png 构图对位。
