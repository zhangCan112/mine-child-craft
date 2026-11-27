# U1 素材交付 · 调色板对照表（I1–I5 物品图标）

> 派令: design-lead 2026-11-28 · U1 §10.3 I1–I5。色板 = **表 DB-PAL**（附录 A）= 母方块图标色板, **零新色**。
> 字符画数据见同目录 icons-16.txt（gen-icons.js 从稿 md 直出, 可重出）; 核对声明见 CHECKS.md。

## 表 DB-PAL（与母方块图标同板）

| 色键 | 木板系 | 圆石系 | 含义 | 同源锚（js/icons.js, fwt @ 3322801） |
|---|---|---|---|---|
| `l` | `#caa06e` | `#93989f` | 亮：受光的上沿、板面亮部、圆石顶缘 | `ITEM_PIX.planks.map.l` / `.cobble.map.l`（:1275 / :1324） |
| `m` | `#b1804f` | `#7a7f88` | 中调：板面 / 石面 | `ITEM_PIX.planks.map.m` / `.cobble.map.m`（同上） |
| `d` | `#7d5432` | `#5c6169` | 暗：板缝 / 石缝 / 横档下沿 / 柱的背光侧 | `ITEM_PIX.planks.map.d` / `.cobble.map.d`（同上） |

> `.` = 透明（不映射色; `js/icons.js:1431-1442` 的格式约定）。生成器断言: 表值 == 锚值逐格一致（零新色, DB-R7）。

## 每张图标 → 色板系映射

| 段 | 物品名（§10.3 建议名） | 色板系 | 非透明像素 | 实测 bbox |
|---|---|---|---|---|
| I1 | `slab_planks` | planks | 72 px | [2..13, 8..13] |
| I2 | `slab_cobble` | cobble | 84 px | [1..14, 8..13] |
| I3 | `stairs_planks` | planks | 108 px | [2..13, 2..13] |
| I4 | `stairs_cobble` | cobble | 126 px | [1..14, 2..13] |
| I5 | `fence_planks` | planks | 80 px | [2..13, 2..13] |

> 同一张字符画按物品系取色: planks 系三张（半砖 / 楼梯 / 栅栏）用木板列, cobble 系两张用圆石列——同键不同值是「同板双系」口径（表 DB-PAL 结构如此）, 不产生第五色。
