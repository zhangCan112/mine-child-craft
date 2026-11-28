# T-W3 架构设计：存档迁移 A（ADR 落笔）——布局记录驱动的纯平移

> 线别：world-tuning · T-W3 存档迁移 A（ADR 落笔）｜体裁：架构主持轮（ADR 骨架 + 逐键盘点 + 任务拆解；本岗不施工）
> 基线：集成 worktree `feat/world-tuning` @ `3beb8f0`（2026-11-26 实读，工作区干净）｜拍板值：K＝1（D1 路线 a 不缩）· 产线 M＝480² · o＝160（spec §5.8 行 1·2·10）
> 读法：§0 一页结论 → §2 逐键盘点（含可贴票面的文本） → §5 ADR 草案全文 → §6 卡面。§3 是 Q6 对齐核，§7 是要裁的问题，§8 是派主必写的陷阱。
> 本轮只读：未改任何 js / test / index.html / docs。四份只读探针在仓外（附录 A），对真实镜像只打印计数、不打印内容、不写数据。

---

## 0. 一页结论

### 0.1 结论先行

1. **迁移语义＝纯平移，没有换算。** K＝1 下 spec §2.5 规则 1 的「×K」是恒等：全部坐标键按 x′＝x＋Δx、z′＝z＋Δz 落位，y 不动。Δ＝o（当前尺寸档）− o（档内记录的尺寸档），两处 o 都走 `advContentOffset`（ADR 0023 决策 1），迁移代码里不出现第二个 `(S−160)/2`。
2. **逐键盘点实读结论，与 spec §2.5 的表有三处出入。** 探险档 15 个载荷键里 **8 个带坐标**（`edits` / `pos` / `furnaces` / `campfires` / `denPos` / `denMobs` / `golems` / `oreRegen`），7 个不带（其中 `livestock`、`pumpkinRegen` 与 `den` 的 `deadGuards` 是索引型）；史前顶层 `netherEdits` 也带坐标。spec「按名判读大概率带」的 5 个键里，**`livestock`、`pumpkinRegen` 实为索引型、不带**；spec 没点到的是 **`denMobs` 的家锚子字段 `hx` / `hz`**。建造档 2 键，只有 `edits` 分桶带坐标。门位确实不进存档。
3. **触发不靠版本号，靠档内布局记录。** 档内只记 `layout {w, d}`（尺寸档两数）：**不记偏移**（0023 决策 1，Q6 读法），不设比例字段（K＝1 是 ADR 层的决定，不是逐档数据）。每次读档对账：记录≠当前布局 ⇒ 平移并在下次落盘改写记录；相同 ⇒ 不动；无记录 ⇒ 读作史前档（160² 内容坐标帧）。于是 T-W3 先合的浸泡期坐标零变化（T-W4 契约 R1），切档后首启自动平移且只发生一次（R2），**W4-01 翻值不需要再写一行迁移代码**。版本号照升（探险 `_v` 2→3、建造 1→2），只作「带布局记录」的格式代标。
4. **迁移是 payload → payload 的纯函数，单独成核心。** 新件 `js/save-migration-core.js`（`-core` + 同名单测），interface 三个入口 `stamp` / `adv` / `build`；两个模式文件各改槽定义三处（`version`、encode 末尾写记录、decode 首句对账）。对账必须住在槽 schema 里，不能上提到 advStore / journal / init（陷阱 3）。
5. **失败不丢档的落法与边界。** 迁移函数全函数式（任何 JSON 值不抛，解析不了的键原样保留）；读档永不写存储；重放入口带界检查（T-W4 契约 R5）。**不设备份键**——实证：服务端镜像单次推送上限 204800 字符（server.js:130），最重真实设备现为 189,555（92.6%），迁移后约 198.7K（97.0%）；经 SyncDB 同步的备份键会立刻超限，镜像静默停更。首启回退走 T-W4 §4.5 的切档前镜像目录备份。
6. **真实档 dry-run 已通。** 按本设计对五份真实镜像的副本跑了一遍平移（仓外探针，只读）：零未解析键、键数守恒、进度键逐字节不变、二次施加为空操作、平移后全部坐标在 480² 界内、出生点落回内容核窗（附录 A）。
7. **ADR 编号是 0026，不是 0025。** 目录实查（`3beb8f0`）：main 最大 0022，`feat/world-tuning` 已有 0023 / 0024 / 0025（0025 开发态会话隔离，2026-11-25 入册），新件取 0026。落笔前再实查一次——T-W5 的 T14 松绑 ADR 若先落则顺延。
8. **Q6：规则 3 与 0023 无实质冲突，但有三处字面要订正。** 读法「只记尺寸档、偏移派生」下，规则 3 与 0023 决策 1 一致。需要需求线随手订正的是：spec §2.5 规则 3 的括注、ADR 0023 Consequences 的「老档零迁移」一句、GLOSSARY「扩容倍数」词条的两句（§3）。

### 0.2 取舍一览

| # | 取舍 | 一句话理由 |
|---|---|---|
| 1 | K＝1 写成「纯平移、无换算」，不落换算缝、档内不设比例字段 | 需求线明示勿过度设计；spec 规则 1 的 ×K 在 K＝1 下恒等 |
| 2 | 逐键盘点以实读为准，不凭 spec 表 | spec 按名判读的 5 键错了 2 个，漏了 `denMobs.hx/hz` 与史前 `netherEdits` |
| 3 | 布局记录 `{w, d}`，不记偏移 | 0023 决策 1：o 是派生量，进存档即违规 |
| 4 | 布局记录驱动、每次读档对账；否决版本号门控 | 切档卡零迁移代码；回退到含本件的构建可反向平移，不回落 defaults |
| 5 | 版本号照升但只作格式代标 | spec 规则 3 与验收 5 的字面要求；幂等由记录保证 |
| 6 | 新立 `js/save-migration-core.js`，否决并入 adventure-core | 一责一词一接口；两模式消费；Node 直测全矩阵（目标布局走参数，不需要 480 上下文） |
| 7 | 迁移函数全函数式 + 读档永不写 + 重放界检查；不设备份键 | 服务端 200KB 上限实证；备份键会打穿最重设备的镜像同步 |
| 8 | 漂移哨兵：真 encode 产物键集 ⊆ 分类表 | 「清单外还有带坐标键」由测试机械抓，不靠走查 |
| 9 | 手玩腿＝vm 预演 + 切档前的开发档预灌手玩；产线路径正式手玩并入 W4-08 | 切档前非产线档一律隔离，真实档走不到产线路径（T-W4 §4.3） |

### 0.3 需经理 / 需求线处理（详见 §7）

1. **Q6 读法确认**（需求线）：布局记录三项「尺寸 / 偏移 / K」里本方案只落「尺寸」——偏移派生不落盘，K 是决定常量不逐档记。若坚持 spec 字面，`stamp()` 多写一个 `k: 1` 字段即可（零逻辑），但必须在规则发布前定。
2. **三处字面订正**（需求线，随 ADR 0026 落笔）：spec §2.5 规则 3 括注；ADR 0023 加订正指针；GLOSSARY「扩容倍数」两句。
3. **GLOSSARY 与票面「无新增」的出入**：按本方案新立模块，按 conventions §1.8 判据 1 应补一条「存档迁移核心」词条；R5 落地还要给「世界改动日志」词条补一句。
4. **备份键不做**（经理知悉）：R4 走 T-W4 §4.5 的外部备份；T-W4 §4.5.1 必须先于孩子路径切档执行。
5. **R5 归属**：重放界检查纳入 W3-04（T-W1c 蓝本 §9 与 T-W4 R5 两条都指名给 T-W3）；若判过度设计可裁，裁掉须在票面留痕转后继。
6. **手玩腿签收时点**（T-W4 Q5）：建议 T-W3 内以「vm 预演 + 开发档预灌手玩」代签，产线路径正式手玩并入 W4-08 两票同签。
7. **顺带发现三条，均不在本票**：服务端 200KB 上限逼近；`budgetDateStr()` 缺实参的既有缺陷；README ADR 行漏登 0023 / 0024（§7 Q-G / Q-H / Q-I）。

---

## 1. 基线与现状证据

### 1.1 挂靠点 as-built（`3beb8f0`，本岗实读）

| 件 | 位置 | 与迁移相关的要点 |
|---|---|---|
| 存档槽 | js/save-slot.js:16-58 | `load()` 永不抛：JSON 损坏 / 非对象 → defaults；`_v` 高于 schema → defaults（未来版本不猜形状）；migrate 链逐版调用 `migrate(s, from)`，抛 → defaults；随后 `delete s._v`、defaults 补缺、`decode`（抛 → defaults）。`save()` = encode → 注入 `_v` → 写。**load 全程不写存储** |
| 同步层 | js/sync.js:28 / 97-137 / 155-167 | `WT_DEV_SYNC = WT_SIZE !== 160 \|\| WT_DEMO`；隔离开时 get / set / remove 全走内存表 `WT_DEV_STORE`；`push()` 的 body 是 `JSON.stringify(this.cache)`，即整份镜像 |
| 世界改动日志 | js/world-journal-core.js:60-70 | `replay(set)` 逐键 `set.block(+x, +y, +z, id)`，无界检查；`setBlockRaw`（js/voxel.js:63-66）直接写 `worldCells[(y·D+z)·W+x]` |
| 探险世界档槽 | js/modes/adventure.js:231-301 | `version: 2`（:237）；`migrate: (s, from) => (from >= 1 ? advDoorIdsMigrate(s) : s)`（:238）；encode 15 键（:265-281）；decode（:282-300）；载荷钩子（:352-376，spec 引的 361-375 仍对得上） |
| 探险读档入口 | js/modes/adventure.js:5488 / 5506 / 5521-5525 / 5587 | `advStore.load()` → journal → slot；init 对 `advLoad` 再归一一次桶；`pos` 不做二次校验直接落位；重放经 journal |
| 建造档槽 | js/modes/build.js:420-426 / 431 / 460 | 无 `version`（缺省 1）、无 `migrate`；载荷只有 `scene` + `edits`；建场偏移 `bfX/bfZ = PHASE1_CENTER − 64`（:44），恒等 ADV_O（size-tiers I1 钉测） |
| 既有迁移先例 | js/adventure-core.js:4335-4371 | `advDoorEditBuckets` 枚举三代 edits 档形（现行分桶对象 / 一代裸数组 / 二代顶层 `netherEdits`）；`advDoorIdsMigrate` 原地移位 |
| 带外备份先例 | js/daily-budget.js:184-224 | 「校验新值 → 备份只写一次 → 才动旧值；损坏的原样保留，下次启动重试」 |
| 装载序 | index.html:335-338 / 363 / 366 / 403 | save-slot → sync → world-journal-core → backpack → … → **modes/build.js（363）** → adventure-core（366）→ … → modes/adventure.js（403）。注意 build.js 先于 adventure-core |

### 1.2 真实档结构元数据（只读探针，不打印内容）

来源：`E:\my-craft-demo\data\` 四份 + 集成 worktree `data\` 一份服务端镜像。

| 设备 | 探险 `_v` | edits 条数（分桶） | 其它 | 建造档 | 推送体 / 204800 |
|---|---|---|---|---|---|
| dv-muth1… | 2 | 2406（home 2192 / snow 149 / den 38 / desert 23 / swamp 3 / town 1 / nether 0） | furnaces 2（裸键 `63,25,79`）；oreRegen 205；golems 1 条 `{x:77,z:63,hp:110}`；den.deadGuards 8 个表序 | `_v:1`，basement 2751 + house 400 | 189,555 / 92.6% |
| dv-mv0t0… | 2 | 1723（全在 home） | livestock 死畜索引 10 个；den 5 个 | `_v:1`，477 | 26.8% |
| dv-mvdc… | 2 | 1849（全在 home） | — | `_v:1`，1 | 21.6% |
| dv-mvj1… | **1** | 107 | 键不全：无 campfires / denMobs / den / armor / oreRegen / pumpkinRegen / golems；livestock 是二代数组形 | `_v:1`，0 | 1.7% |
| dv-mwxg… | 2 | 375 | — | 无此键 | 7.4% |

读数要点：

- edits 的值形只有两种：裸数字 id、流体格 `{id, lv}`。五份档的 edits 键**全部**是整数三元组，x∈[0,159]、z∈[1,159]、y∈[7,34]；没有任何 id 63。
- `pos` 是世界米制浮点（如 `113.66, 34, 65.69` 加 yaw）。`denPos` / `denMobs` 现有档里都是空，键形只能靠代码读。
- 仓内既有夹具 test/fixtures/progress-device-a.json / b.json 的 `build_world_save` **没有 `_v`**（版本 0），是现成的「真实建造旧档」。
- `oreRegen` 的值有 205 条是 `"NaN-NaN-NaN"`——既有缺陷，见 §7 Q-H；迁移不碰值。

### 1.3 读档链与既有失败语义（「失败不丢档」的现状基线）

mkSaveSlot 的 `load()` 在任何一步出错都回落 defaults，且全程不写存储——出错那一刻原档在存储里逐字节不变。但游戏会带着 defaults 往下走，**下一笔落盘会用 defaults 起步的新档覆盖原档**。这是今天对「读不懂的档」的既有行为，不是 T-W3 引入的；T-W3 能做且应做的是把「迁移读不懂」的面压到零（§4.6）。

### 1.4 Q0：W4-00 状态

`3beb8f0` 的 js/ 与 test/ 里没有 `WT_PROD_SIZE`——**W4-00 已裁定先行，但尚未合入**。本文件 §6.3 的测试写法在 W4-00 合入前后两态通用：只用显式定档（`?wtSize=160` / `?wtSize=480` / `{size: …}`），不写「无参数＝160」的假设，不需要 `{prod: true}`。

---

## 2. 逐键盘点清单（票面要求 1）

### 2.1 探险档 `adventure_world_save`

判据是实读 js/modes/adventure.js 的 encode / decode 与各键的清洗、归一函数，不凭键名。

| # | 键 | 档形（实读） | 带坐标 | 迁移 | 依据（`3beb8f0`） |
|---|---|---|---|---|---|
| 1 | `edits` | 现行 `{场景: [["x,y,z", id \| {id,lv}]]}`；史前两形：一代裸数组、二代顶层 `netherEdits` | **是**（键） | 键的 x、z 加 Δ，y 不变；值不动；三种档形原形平移（归一仍交给 decode） | adventure.js:135-162、:265；adventure-core.js:4335-4344 |
| 2 | `map` | `'home'` / `'desert'` / `'snow'` / `'swamp'` | 否 | 原样 | adventure.js:283 |
| 3 | `pos` | `{x, y, z, yaw}` 或 null，世界米制浮点 | **是** | x、z 加 Δ；y、yaw 不动 | adventure.js:364、:5521-5525 |
| 4 | `hp` | 数值或 null | 否 | 原样 | adventure.js:286 |
| 5 | `furnaces` | `[["[前缀]x,y,z", 炉态]]`；前缀表 `{home:'', desert:'d\|', snow:'s\|', swamp:'w\|', nether:'n\|', den:'k\|', town:''}` | **是**（键） | 键平移，前缀保留；炉态（input / fuel / out / heat / prog）不动 | adventure.js:269、:287、:2530-2536；adventure-core.js:3437 |
| 6 | `campfires` | `[["[前缀]x,y,z", {left}]]`，前缀同炉键族 | **是**（键） | 键平移；`left` 不动 | adventure.js:270、:288；adventure-core.js:3469、:3490 |
| 7 | `den` | `{day, wave, chestDone, deadGuards: [守卫表序]}` | 否（索引） | 原样 | adventure.js:195-202、:273 |
| 8 | `denMobs` | `[{t, x, y, z, hp, mhp, gi, wv, spd, dmg, hx, hz}]`，坐标是世界米制（两位小数） | **是**（x、z，另含家锚 hx、hz，可为 null） | x、z、hx、hz 加 Δ（null 保持 null）；y 与其余不动 | adventure.js:210-230、:2902-2920、:2934 |
| 9 | `denPos` | `{x, y, z, yaw}` 或 null | **是** | x、z 加 Δ | adventure.js:203-209、:359 |
| 10 | `armor` | `{helmet, chestplate, leggings, boots, glider}` | 否 | 原样 | adventure.js:276、:294；equipment-core.js:145 |
| 11 | `livestock` | `{场景: {dead: [初始畜索引], bred: [{k, b, sheared?}], sheared: {索引: dayTime}}}` | **否**（索引） | 原样。前提：群位表跨档同长同序 | adventure.js:163-172；adventure-core.js:2893 |
| 12 | `oreRegen` | `{"场景:x,y,z": "Y-M-D"}` | **是**（键） | 键平移（经 `advOreKey` / `advOreParseKey`）；日期值不动 | adventure.js:173-182；adventure-core.js:3123-3135 |
| 13 | `pumpkinRegen` | `{"0".."2": dayTime}` | **否**（索引） | 原样。前提：南瓜点表跨档同长同序 | adventure.js:183-194；adventure-core.js:3160-3171 |
| 14 | `golems` | `{场景: [{x, z, hp}]}`，整数格坐标，无 y | **是**（x、z） | x、z 加 Δ；hp 不动 | adventure.js:259、:280、:298；adventure-core.js:3310 |
| 15 | `dayTime` | 0..TICKS | 否 | 原样 | adventure.js:281、:299 |
| — | `netherEdits`（史前顶层） | 裸数组 | **是** | 同 `edits` | adventure.js:151-155；adventure-core.js:4342 |
| — | `_v` | 2（史前档可为 1 或缺） | — | 升 3 | adventure.js:237 |

合计：15 个载荷键＝8 个带坐标＋7 个不带（其中 3 个索引型）；史前顶层另 1 个带坐标。

**七个场景共用同一个 Δ。** home / desert / snow / swamp / nether / den / town 都按 ADV_O 平移（adventure-dims-core.js:83-86 `dimsO = ADV_O`，守卫表 `ADV_DEN_GUARDS = dimsShiftAll(...)` 在 :241），所以不需要按场景分 Δ。炉键与篝火键里 home 与 town 都是空前缀，两图同坐标本就共用一个键，平移前后行为一致。

### 2.2 建造档 `build_world_save`

| # | 键 | 档形（实读） | 带坐标 | 迁移 | 依据 |
|---|---|---|---|---|---|
| 1 | `scene` | `'basement'` / `'house'` / null | 否 | 原样 | build.js:421-425 |
| 2 | `edits` | `{场景: [["x,y,z", id \| {id,lv}]]}` | **是**（键） | 键的 x、z 加 Δ，y 不变；值不动 | build.js:423-425、:431、:460 |
| — | `_v` | 1（史前档可缺，版本 0） | — | 升 2 | build.js:420 |

建造档不存玩家位置：出生点取自 `BUILD_SCENES` 行加偏移（build.js:411-417）。

### 2.3 其余存档键扫描（票面只点了两档，这里把面收干净）

真实镜像里除两档外还有 12 个键：`inventory_save`（背包，js/backpack.js:21）、`adventure_quest_save`、`adventure_chest_save`、`focus_camp_save`、`math_camp_save`、`robot_camp_save`、`camp_rotation_save`、`daily_budget_save`、`daily_budget_migrate_backup`、`play_extra_save`、`play_time_save`、`tnt_escape_progress`。逐个看过形状：都是物品槽、任务计数、星级、图章、预算、日期账，**没有世界坐标**。票面「两个存档都迁」的范围成立。

### 2.4 与 spec §2.5 表的出入

| spec 的说法 | 实读 | 处置 |
|---|---|---|
| `livestock` 按名判读大概率带坐标 | 索引型，不带；位置不存档，重进回群位锚点 | 不迁；把「群位表跨档同长同序」钉成测试 |
| `pumpkinRegen` 按名判读大概率带坐标 | 索引型（点位下标 `'0'..'2'`） | 不迁；同上钉南瓜点表 |
| （未提）`denMobs` | 带 x、y、z，另有家锚 `hx` / `hz` 两个子字段 | 迁，四个字段一起 |
| （未提）史前档形 | 一代裸数组 `edits`、二代顶层 `netherEdits` 在 decode 仍被兼容 | 同 `edits` 平移，复用 `advDoorEditBuckets` 的枚举 |
| 门位核对结论 | 15 键里没有任何门位键 | 沿用 |

### 2.5 可贴票面的文本（票尾小节，文案供需求线逐字取用）

> **逐键盘点（T-W3 要求 1，2026-11-26 实读 `3beb8f0`）**
> 探险档 `adventure_world_save` 十五键——**带坐标、迁（8）**：`edits`（键 "x,y,z"，三代档形含史前顶层 `netherEdits`）· `pos` · `furnaces`（键）· `campfires`（键）· `denPos` · `denMobs`（x/z 与家锚 hx/hz）· `golems`（x/z）· `oreRegen`（键 "场景:x,y,z"）；**不带坐标、不迁（7）**：`map` · `hp` · `den` · `armor` · `dayTime`，以及索引型的 `livestock` · `pumpkinRegen`（`den.deadGuards` 同属索引型；三者的前提是被索引清单跨档同长同序）。建造档 `build_world_save`——`edits` 分桶迁，`scene` 不迁。平移规则（spec §2.5 规则①，K＝1）：x、z 加 Δ＝o（当前尺寸档）− o（档内记录的尺寸档），y 与所有值不动；无记录的史前档 o 记 0，首迁即「旧坐标 + o」。门位不进存档，结论沿用。

---

## 3. Q6 对齐核：spec §2.5 规则 3 与 ADR 0023

| # | 文本 | 字面 | 与本方案的关系 | 处置 |
|---|---|---|---|---|
| 1 | spec §2.5 规则 3 | 档内记录自身布局参数（**尺寸 / 偏移 / K**）并升版本号 | 与 0023 决策 1「o 永远是派生量，进存档即违规」字面相抵 | 读法：**只记尺寸档**，偏移由尺寸档经 `advContentOffset` 现算即满足规则 3；K＝1 是决定常量不逐档记。无实质冲突 |
| 2 | ADR 0023 决策 1 | o 不落盘；**尺寸档本身是真源** | 支持「档内记尺寸档」 | 一致，无需动 |
| 3 | ADR 0023 Consequences 第一条 | 「存档永远只存世界尺寸与内容坐标……换尺寸档重进即重锚，**老档零迁移**」 | 「老档零迁移」与 spec §2.5（A 迁移）、ADR 0025（「迁移要等拍板之后」）及事实相抵：存档坐标键记的是**世界坐标**（T-W1c 蓝本 §9「存档坐标 = 内容坐标 + o」），换档必迁 | **出入**。零迁移只对生成物成立。建议 0023 加一行带日期的订正指针指向 0026 |
| 4 | GLOSSARY「扩容倍数」词条 | 「M 本身不落盘……（换档重进即重锚、老档零迁移——0023 硬约束）」；_Avoid_「把 M 或 o 写进存档」 | 同上的「老档零迁移」；「M 不落盘」在 T-W3 后与实况不符（档内将记尺寸档） | **出入**。改述为：运行期尺寸档是真源、o 不落盘；存档侧自记尺寸档并按 Δo 迁移坐标键。_Avoid_ 收窄为「把 o 写进存档」 |
| 5 | T-W1c 蓝本 §9 | 「档内新增的尺寸档是真源，o 是派生量、不落盘；迁移不得把 o 写进档」 | 与本方案完全一致 | 一致 |
| 6 | T-W4 契约 R3 | 「只记尺寸档与 K；……读法请需求线定（Q6）」 | 本方案只记尺寸档（见 §7 Q-A） | 请需求线一并定 K 是否入档 |

结论：**规则 3 按「只记尺寸档、偏移派生」落笔，与 0023 决策 1 无冲突**；要动笔的是第 3、4 两行的陈旧表述和第 1 行的括注，都归需求线，建议随 ADR 0026 落笔同批做。

---

## 4. 设计

### 4.1 迁移语义

对每个带坐标的键，x′＝x＋Δx、z′＝z＋Δz，y 与所有非坐标值不动。

- **Δ 的来源**：Δ＝`advContentOffset(WORLD_W, WORLD_D)` − `advContentOffset(rec.w, rec.d)`；档内无记录时第二项取 `{x: 0, z: 0}`。迁移代码因此不需要「160」这个数——史前档就是「内容坐标帧」，它的 o 是 0。
- **K＝1**：没有换算。spec 规则 1 的「×K」「y 只乘 K」在 K＝1 下都是恒等，不写任何比例分支。
- **值一律不动**：edits 的 id 与 `{id, lv}`、炉态、`{left}`、日期串、hp、yaw 原引用带过。
- **解析不了的条目原样保留**：键不是整数三元组、对象缺数值字段时，该条目不改，交给既有 decode 的过滤（「非法条目整条拒收不抛」是全文件现行纪律）。迁移函数不删数据。
- **带内改动随核平移**（票面要求 4，spec §8-16）：对旧档每一格一致适用，包括旧南带 z∈[128,159]、旧东带 x∈132..159 足印内的改动。规则上没有特例，只在测试里单列一类抽检。

### 4.2 触发与幂等：布局记录驱动，每次读档对账

读档路径不变，仍是 mkSaveSlot：`load()` →（`_v` 低于 schema 时走 migrate 链）→ `delete _v` → defaults 补缺 → `decode`。改动只有一处：**decode 的第一句做对账**。

```
记录 = sv.layout 读得出合法的 {w, d} ？ → 是：源布局 = 记录
                                        → 否（无记录 / 坏记录）：源布局 = 史前档，o = 0
Δ = o(当前布局) − o(源布局)
Δ = 0 → 原对象原样返回（浸泡期坐标零变化）
Δ ≠ 0 → 返回平移后的新载荷；下次 encode 把 layout 写成当前布局
```

四条路径合起来覆盖全部情形：

| 档 | 读档时的产线档 | 结果 |
|---|---|---|
| 史前 `_v:2` | 160（T-W3 合入后的浸泡期） | Δ＝0，坐标不动；下次落盘 `_v:3`、`layout {160,160}` |
| 史前 `_v:2` | 480（浸泡期没上线的设备，切档后首启） | Δ＝o(480)，平移一次；落盘 `layout {480,480}` |
| `_v:3`、`layout {160,160}` | 480（浸泡过的设备，切档后首启） | Δ＝o(480)，平移一次 |
| `_v:3`、`layout {480,480}` | 480 | Δ＝0，不动——幂等 |

- **为什么幂等靠记录不靠版本号**：migrate 链只在 `_v` 低于 schema 时跑一次。浸泡期升到 `_v:3` 的档在切档后版本号已是最新，链不会再跑——如果平移挂在链上，W4-01 必须同时再升一版并再写一个迁移步，漏写就是浸泡过的档静默错位。挂在 decode 上则切档卡零改动。
- **「用旧版本号读取新档不会误迁移」（验收 5）**：对账只看 `layout`（mkSaveSlot 在 decode 前已 `delete s._v`，对账根本看不到版本号）。把已迁移档的 `_v` 改回 2 再读，记录仍是当前布局，不会再平移。
- **回退面**：含本件的构建读 `layout {480,480}` 的档会反向平移回 160²。整数坐标无损；浮点位置往返有 1e-14 米量级的尾差（附录 A 实测），不影响使用。
- **史前档读法为什么成立**：「无记录的落盘档只能是 160²」由两条保证——T-W3 合入时产线默认档仍是 160（T-W4 §4.1 分批），以及非产线档一律隔离、永不落盘（ADR 0025 决策 3）。

### 4.3 布局记录形状

档内新增一个顶层键 `layout: {w, d}`，两个正整数，由 `SaveMigration.stamp({w: WORLD_W, d: WORLD_D})` 产出。

- **不记偏移**：0023 决策 1。
- **不设比例字段**：K＝1 是本件的决定。日后若 K≠1，须另立 ADR 与新版本步，届时给记录加比例字段，v3 档缺该字段即读作 1。
- **不进 defaults**：defaults 是静态补缺，记录是动态字段；史前档经 defaults 补缺后 `layout` 仍是 undefined，正好读作史前。
- **记 w 与 d 两个数**而不记单个边长：`advContentOffset(W, D)` 的签名就是两入参，记录镜像它的输入。

### 4.4 模块与缝

**新件 `js/save-migration-core.js`（应用层纯核心，零 THREE · 零 DOM · 加载零副作用）+ `test/save-migration-core.test.js`。**

```
interface: SaveMigration
  stamp(cur)          cur {w, d} → 布局记录 {w, d}（encode 侧写档的唯一出口）
  adv(sv, cur)        探险档：payload → payload。按 §4.2 对账，必要时按 §2.1 平移
  build(sv, cur)      建造档：同上，只平移 edits 分桶
  ADV_KEYS            逐键分类表 {shift: [8 键], keep: [7 键]}（漂移哨兵的对照面）
依赖（经全局名，调用期解析）: js/adventure-core.js 的 advContentOffset / advOreKey / advOreParseKey
```

- 目标布局走参数 `cur`，所以纯核心测试在 160 上下文里就能跑全「→ 480」矩阵（`advContentOffset` 是 (W, D) 的纯函数），不需要造 480 上下文，也不需要对配置撒谎。
- 键形解析不写第二份：矿位键用 `advOreKey` / `advOreParseKey`，炉键与篝火键按「最后一个竖线之后是坐标段」处理（与 `advCampfiresDecode` 同形，adventure-core.js:3498）。
- **index.html 位置**：`js/world-journal-core.js` 之后（337 行后），与存档三件套相邻；新测试断言它在 `modes/build.js` 与 `modes/adventure.js` 之前（与 world-journal-core 的装载序守门同形）。build.js 先于 adventure-core.js 装载不影响——schema 里的调用都是调用期解析。

**两处槽接线**（示意，行号为 `3beb8f0`）：

```js
/* js/modes/adventure.js :231 起 */
const advWorldSlot = SyncDB.slot(ADV_WORLD_KEY, {
  version: 3,
  /* v3(存档迁移 A, ADR 0026): 布局记录驱动。migrate 链只留门号段步(1→2)——
     原 from >= 1 在 v3 下会让 2→3 步重跑一遍门号段扫描 */
  migrate: (s, from) => (from === 1 ? advDoorIdsMigrate(s) : s),
  defaults: { /* 原样，不加 layout */ },
  encode: (st) => ({ /* 原 15 键原样 */, layout: SaveMigration.stamp({w: WORLD_W, d: WORLD_D}) }),
  decode: (sv) => {
    const s = SaveMigration.adv(sv, {w: WORLD_W, d: WORLD_D}); /* 每次读档对账 */
    return { /* 原文逐键照抄，所有 sv.x 改读 s.x */ };
  },
});

/* js/modes/build.js :420 起 */
const buildSlot = SyncDB.slot(BUILD_SAVE_KEY, {
  version: 2,
  defaults: {scene: null, edits: {}},
  encode: (st) => ({scene: st.scene, edits: /* 原样 */, layout: SaveMigration.stamp({w: WORLD_W, d: WORLD_D})}),
  decode: (sv) => {
    const s = SaveMigration.build(sv, {w: WORLD_W, d: WORLD_D});
    return {scene: s.scene, edits: /* 原样，改读 s.edits */};
  },
});
```

**对账必须住在槽 schema 里。** 体验馆的 dev store（`mkShowroomStore`，showroom-core.js:493-555）用自带的内存槽喂同一个 `mkWorldJournal` 工厂，那份内存档没有 `layout` 记录、坐标恒为当前布局。对账若上提到 advStore / journal / init，体验馆的档会被当成史前档再平移一次。

### 4.5 逐键平移规则（实现契约，测试逐条对着写）

| 键 | 条件 | 动作 | 解析失败时 |
|---|---|---|---|
| `edits`（对象形） | 值是数组的桶 | 每条 `[键, 值]` → `[平移键, 值]`（值同引用） | 该条原样 |
| `edits`（裸数组） | — | 同上 | 同上 |
| `netherEdits` | 是数组 | 同上 | 同上 |
| `pos` / `denPos` | 对象且 x、z 是有限数 | 新对象，x、z 加 Δ | 原样 |
| `furnaces` / `campfires` | 条目是数组 | `[平移键, ...其余]` | 该条原样 |
| `oreRegen` | 键经 `advOreParseKey` 解析得出 | 新对象，键为 `advOreKey(scene, x+Δx, y, z+Δz)`，值同引用 | 键值原样带过 |
| `golems` | 桶是数组；条目 x、z 是整数 | 新条目，x、z 加 Δ | 条目原样 |
| `denMobs` | 条目是对象 | x、z、hx、hz 各自是有限数才加 Δ（null 保持） | 条目原样 |
| 其余全部键 | — | 同引用带过（含未知键） | — |

通用约束：不改动入参（调用前后入参 JSON 相等）；Δ＝0 时返回入参本身；返回的新载荷带 `layout = stamp(cur)`，所以「payload → payload」的产物本身就是一份当前布局的档，可以直接落盘（T-W4 契约 R6，切档前预演的前提）。

### 4.6 失败不丢档的落法（规则 5）与重放界检查（T-W4 R5）

1. **迁移函数全函数式。** 任何 JSON 值不抛：整档是 null / 数组 / 字符串、逐键类型错，都按 §4.5「解析失败时」处理。「迁移出错」里属于迁移自身的这一类被压到零。
2. **读档永不写存储。** mkSaveSlot 的 `load()` 全程只读，出错回落 defaults 时原档在存储里逐字节不变——这是既有行为，T-W3 用测试把它钉成验收项。
3. **重放入口带界检查。** 合法旧档平移后不可能越界（[0,160)² 加 160 落在 [160,320)²）；越界只来自异常档。`mkWorldJournal` 增一个可注入的 `inBounds(x, y, z)` 谓词：`replay` 对界外键跳过并计数，返回被拒条数（≥1 时 `console.warn` 一次带首条样本）；不注入时行为与今日逐字节相同。两个模式各传一行界谓词。界外键留在账本里照常写回，不丢。
4. **不设备份键。** 留底键经 `SyncDB.set` 会进 `cache`、进推送体。最重真实设备迁移后约 198.7K，离 204800 只剩约 6K；再加一份探险或建造档的备份必然超限，服务端 `req.destroy()`（server.js:130-132），镜像静默停更。设备本地直写 localStorage 则绕开 0025 的单一判定面。两条都不如 T-W4 §4.5.1 的切档前镜像目录备份。
5. **登记两条既有语义**（非本件引入，但与本件同屏）：
   - 读不懂的档回落 defaults 后，下一笔落盘会覆盖原档。T-W3 之后「读不懂」只剩 JSON 级损坏与非对象档——迁移自身读不懂的情形已由全函数式压到零。
   - `_v` 高于 schema 的档回落 defaults。**回退只能退到含 T-W3 的构建**：更早的构建读 `_v:3`（建造 `_v:2`）的档会显示成空档，继续玩就会覆盖。server.js 对代码文件发 `no-store`，陈旧缓存不会造成这种情况，但长时间不关的旧标签页会。

### 4.7 与 T-W4 契约 R1–R7 对账

| # | T-W4 的要求 | 本方案 | 落卡 |
|---|---|---|---|
| R1 | 默认档 160 下合入，对真实档坐标零变化 | Δ＝0 返回原对象；下次落盘只多 `_v:3` 与 `layout {160,160}` | W3-03 F 组 |
| R2 | 480² 平移步显式可判、幂等，只发生一次 | 触发条件＝档内尺寸 ≠ 当前布局；落盘后记录即当前 | W3-03 G / H 组 |
| R3 | 只记尺寸档与 K，o 派生 | 只记尺寸档；K 见 §7 Q-A | W3-01 |
| R4 | 首启可回退（备份键，或至少外部备份的执行记录） | 外部备份（T-W4 §4.5.1）；另含本件的构建可反向平移 | W3-05 前置 |
| R5 | 重放越界显式拒绝、计数留痕 | journal 注入界谓词 | W3-04 |
| R6 | 迁移是 payload → payload 纯函数，可在 vm 里对任意夹具跑 | `adv` / `build` 即是 | W3-02 |
| R7 | 新测试遵守钉档约定 | §6.3 | 全部新测试 |

### 4.8 否决的方案

- **版本号门控（平移挂 migrate 链，每代布局一个版本步）**：切档卡必须再改迁移代码，漏改即浸泡过的档静默错位；回退到不含新版本号的构建会回落 defaults。
- **档内记偏移 o**：0023 决策 1；两份真源必漂移。
- **实现 K≠1 的换算路径「以备万一」**：需求线明示勿过度设计；K≠1 是另立 ADR 的事。
- **迁移函数并入 js/adventure-core.js**：零新文件、零装具改动是真的，但建造档的迁移住进「探险核心」，且逐键表埋在四千多行里不好对账。否决。若经理要最省，这是退路。
- **同步备份键**：§4.6 第 4 条。
- **读档失败后写保护（save 变空操作）**：会改变所有槽对损坏档的既有行为，属于存档格式重构，票面「不做」。
- **对账上提到 journal 或 init**：体验馆 dev store 的内存档会被二次平移（§4.4）。
- **给 `pos` 加空腔校验（迁移首启时嵌入方块则回出生点）**：只影响「在旧边缘带内下线」这一种情形，现有测试大量用假位置，加校验会误伤。记为手玩抽检项（W3-05），实测确有困扰再立票。

---

## 5. ADR 草案（全文，供需求线落笔）

> 拟名 `docs/adr/0026-save-migration-strategy-a.md`。编号、日期与状态行以落笔时的目录实查和落笔日为准。体例照 0022–0025：半角标点、四段。若 W3-04 的重放界检查被裁（§7 Q-E），决策 5 的末句「重放入口带界检查……」同删。

```md
# ADR 0026 · 存档迁移策略 A: 布局记录驱动的纯平移(K=1)

日期:2026-11-26 · 状态:已采纳(world-tuning T-W3 随票入册; 需求拍板 interview P3/N6「A 迁移——探险与建造旧档都保住」, PO 定稿确认 2026-11-23; K 与 o 的拍板 D1 路线 a / D2 产线 M=480², 2026-11-26, docs/world-tuning-spec.md §5.8 行 1·2·10; 决策原文 .scratch/world-tuning-eng/arch-tw3-save-migration.md §4/§5)

## Context

地图外扩·居中(0024)之后, 场景内容按 160 基准内容坐标书写、平移 o 落位(0023); 而存档里的坐标键——edits 的 "x,y,z"、玩家位置、炉/篝火/矿位键、傀儡与副本快照——记的是**世界坐标 = 内容坐标 + o**。旧档是 160² 布局(o=0)下的世界坐标, 载入 480² 布局(o=160)即整体错位(spec §2.5/§2.6.1 的错位红线)。档内现无尺寸/比例字段: 探险档 `_v:2` 十五键(另有史前顶层 netherEdits), 建造档 `_v:1` 两键, 辨识只能靠版本号或新增字段。PO 在四案里选了 A 迁移。真实档实证(2026-11-26, 服务端镜像五份的只读结构元数据): `_v` 为 2 的四份、1 的一份, edits 键全部是 [0,159]² 内的整数三元组, 最重一份探险 2406 条 + 建造 3151 条。

## Decision

五条:

1. **迁移 = 纯平移, 无换算**: 全部坐标键按 x′=x+Δx、z′=z+Δz 落位, y 不动。Δ = o(当前尺寸档) − o(档内记录的尺寸档), 两处的 o 都由 advContentOffset 从尺寸档派生(0023 决策 1; 本件不写第二份 (S−160)/2)。K=1 是本件的决定(路线 a 不缩): spec §2.5 规则 1 的「×K」在 K=1 下恒等, 不落换算缝、档内不设比例字段; 日后 K≠1 须另立 ADR 与新版本步(v3 档缺比例字段即读作 1)。
2. **两档都迁, 以逐键清单为准**: 探险档八个坐标键平移——edits(三代档形: 现行分桶对象 / 一代裸数组 / 二代顶层 netherEdits)、pos、furnaces(键)、campfires(键)、denPos、denMobs(含家锚 hx/hz)、golems、oreRegen(键); 七个非坐标键原样——map、hp、den、armor、livestock、pumpkinRegen、dayTime。建造档只有 edits 分桶平移, scene 原样。门位不进存档(代码常量表), 三向解锁由任务进度派生, 属进度类。逐键清单的权威在 js/save-migration-core.js, 与 spec §2.5 的按名判读表有出入处以该文件为准。
3. **带内改动随核平移**: 平移对旧档每一格一致适用, 包括旧边缘带足印内的孩子改动——带是生成物, 在新边缘重新生成; 孩子的改动保持它与出生点、小屋的相对位置(spec §8-16)。
4. **布局记录驱动, 每次读档对账**: 档内记自身布局 `layout {w, d}`(尺寸档两数)并升版(探险 `_v` 2→3, 建造 1→2)。**不记偏移 o**——o 是派生量, 进存档即违规(0023 决策 1); spec §2.5 规则 3 的「偏移」由尺寸档派生满足。读档时记录 ≠ 当前布局 ⇒ 平移, 下次落盘改写记录; 相同 ⇒ 不动。无记录的档读作史前档(160² 内容坐标帧, o=0)——这一读法由「本件合入时产线默认档仍是 160」与「非产线档一律隔离、永不落盘」(0025)共同保证。版本号只是格式代标(「带布局记录的档」): 幂等由布局记录保证, 不靠版本号。
5. **失败不丢档的落法**: 迁移是 payload → payload 的纯函数且全函数式——任何 JSON 值不抛, 读不出合法记录即按史前档读, 解析不了的键原样保留交既有 decode 过滤; 读档永不写存储; 重放入口带界检查, 越界键拒绝并计数留痕, 不静默写进别的列。

## Considered Options

- **A 迁移(采纳, interview P3/N6)**: 探险与建造都保住。代价是迁移规则一经发布不可再改, 所以配本件。
- **探险迁移·建造重开(否决)**: 建造档的形状在两档里最简单(只有 edits 分桶), 迁移成本最低; 而最重的一份真实档里, 建造档是最大的一个键——「重开」丢的恰是孩子搭得最久的东西, 省下的成本不成比例。
- **B 重开(否决)**: 零迁移成本, 两档里孩子的世界与作品全丢。PO 原话是「探险和建造都尽量保住」。
- **C 封存(否决)**: 旧档原样留在 160² 布局、不进新图。数据保住了, 但孩子的世界不再是他的主世界; 还要为「旧档入口」另开入口与隔离规则, 而 0025 已经封掉了第二套隔离。
- **版本号门控(否决)**: 每换一代布局升一版、各带一个迁移步(js/save-slot.js 的 migrate 链形态)。两条理由: 切档那一张卡必须同时再改迁移代码, 漏改即浸泡期已升版的档静默错位; 不含新版本号的旧构建读新档会回落 defaults(mkSaveSlot「未来版本不猜形状」), 回退只能整批回。
- **布局记录里写偏移(否决, 0023 决策 1)**: o 永远是派生量; 写进档即第二份真源, 与尺寸档漂移时无从判谁对。
- **同步备份键(否决)**: 留底键经 SyncDB 进推送体; 服务端镜像单次推送上限 200KB, 最重的一份真实档迁移后约占 97%, 加一份备份立刻超限、镜像静默停更。首启回退改走切档前的服务端镜像目录备份(T-W4 蓝本 §4.5)。

## Consequences

- **规则发布后不可再改, 否则已迁移档二次错位**: 平移公式、史前档 = 160² 的读法、`layout {w, d}` 的形状、逐键盘点结论, 一经随版本发布即冻结。要改须新 ADR + 新版本步 + 从旧规则产物出发的迁移, 不得原地改。
- **浸泡期零位移, 切档首启自动平移**: 本件先合(默认档仍 160)时, 真实档被读一遍, 下次落盘升版并记 `layout {160,160}`, 坐标零变化; 切档后首启的触发条件 = 档内尺寸 ≠ 当前产线档, 确定性发生且只发生一次, 切档那一张卡不再写任何迁移代码。
- **布局记录的意义**: 下一次扩容不必猜旧档属于哪代布局——Δ 由两个尺寸档现算。偏移不入档, 所以尺寸档与偏移永远只有一份真源。
- **索引键不迁的前提成为长期约束**: livestock 的死畜/剪毛索引、pumpkinRegen 的点位索引、den.deadGuards 与 denMobs.gi 的守卫表序, 都依赖被索引的清单在任意尺寸档下同长同序——新尺寸档不得增删或重排初始牲畜、南瓜点、副本守卫表。
- **失败不丢档的边界**: 本件不设备份键。读不懂的档(JSON 级损坏)沿 mkSaveSlot 既有语义回落 defaults, 其后第一笔落盘会覆盖原档——这不是本件引入的行为, 但「迁移读不懂」的面已被全函数式压到零。**回退只能退到含本件的构建**: 更早的构建读 `_v:3`(建造 `_v:2`)的档会回落 defaults; 含本件的构建读记着 480² 的档会反向平移回 160²(整数坐标无损, 浮点位置往返差在 1e-13 米内)。
- **迁移使存档变大**: 坐标多一位数——最重的一份真实档, 探险档 50.0K→53.9K、建造档 75.6K→80.8K 字符, 服务端镜像 189.6K→198.7K / 上限 204.8K(约 97%)。
- **开发档隔离不变(0025)**: 非产线档仍是内存空命名空间; 槽逻辑与档位无关, 开发档的内存档走同一个函数。
- **交叉指针**: js/save-migration-core.js(SaveMigration: stamp/adv/build/ADV_KEYS, 逐键盘点的代码权威) · js/modes/adventure.js advWorldSlot(version 3, decode 首句对账) · js/modes/build.js buildSlot(version 2) · js/save-slot.js mkSaveSlot(migrate 链与失败回落语义) · js/adventure-core.js advContentOffset(o 单一权威)/advOreKey/advOreParseKey · docs/adr/0023-content-offset-single-authority.md(o 不落盘; 其 Consequences「老档零迁移」一句只对生成物成立, 存档坐标键见本件) · docs/adr/0024-expand-and-center-content-coordinates.md(平移只在书写面的缝上——本件是它在存档侧的对应面) · docs/adr/0025-dev-session-entry-and-save-isolation.md(非产线档永不落盘, 史前档读法的前提) · docs/adr/0022-expansion-tradeoff-principles.md(取舍原则先例) · docs/world-tuning-spec.md §2.5(迁移规则五条)/§4.6 #3/§4.7 缝 5/§5.8 行 10 · .scratch/world-tuning-eng/arch-tw3-save-migration.md §2(逐键盘点)/§4(设计)/§5(本件草案) · GLOSSARY「存档迁移核心」词条(链路速查)。
```

随 ADR 落笔的三处订正文案（需求线）：

- **spec §2.5 规则 3**：「迁移后档内记录自身布局参数（尺寸 / 偏移 / K）〔落笔读法见 ADR 0026：只记尺寸档两数；偏移由尺寸档派生、不落盘（0023 决策 1）；K＝1 是决定常量，不逐档记〕并升版本号……」
- **ADR 0023 末尾加一行**：「订正（2026-11-26，随 ADR 0026 落笔）：Consequences 第一条『存档永远只存世界尺寸与内容坐标……老档零迁移』只对生成物成立（带 / 边缘几何 / 建场件换档重锚）；存档坐标键记的是世界坐标，换档须迁移，见 docs/adr/0026-save-migration-strategy-a.md。『只存世界尺寸』自 0026 起落实为档内 `layout {w, d}`。」
- **GLOSSARY「扩容倍数」词条**：「M 本身不落盘：尺寸档是真源、o 永远派生（换档重进即重锚、老档零迁移——0023 硬约束）」改为「运行期尺寸档（`WT_SIZE`）是真源，o 永远派生、不落盘（0023 决策 1）；存档侧由世界档自记尺寸档并按 Δo 迁移坐标键（0026）——零迁移的只有生成物」；_Avoid_「把 M 或 o 写进存档（0023 决策 1）」收窄为「把 o 写进存档（0023 决策 1）；用版本号判布局迁移的幂等（0026 决策 4）」。

新词条草案（GLOSSARY，需求线落笔）：

> **存档迁移核心（SaveMigrationCore）**：应用层纯核心（js/save-migration-core.js，零 THREE · 零 DOM · 有同名单测）：世界档随尺寸档换布局时的坐标迁移唯一权威。档内 `layout {w, d}` 记录自身尺寸档（不记偏移、不记比例）；每次读档对账：记录（无记录＝史前档，读作 160² 内容坐标帧）≠ 当前布局 ⇒ 全部坐标键平移 Δ＝o(当前) − o(记录)，y 不动（K＝1 无换算）；相同 ⇒ 不动。interface：`SaveMigration{stamp(cur) · adv(sv, cur) · build(sv, cur) · ADV_KEYS}`。逐键盘点的权威（探险档八坐标键 / 七非坐标键，建造档 edits 分桶），决策全文 docs/adr/0026-save-migration-strategy-a.md。
> _Avoid_：存档格式升级（那是 mkSaveSlot 的版本链；布局迁移不挂版本号）、把偏移 o 或比例写进档（0023 决策 1 / 0026）、在 advStore / journal / init 层做对账（体验馆 dev store 的内存档没有记录，会被二次平移）

README ADR 行拟加：「 · [0026 存档迁移策略 A](adr/0026-save-migration-strategy-a.md)（布局记录驱动的纯平移：两档坐标键按 Δo 平移、y 不动、K＝1 无换算；档内只记尺寸档不记偏移，每次读档对账，史前档读作 160²；需求拍板 interview P3/N6，T-W3 随票入册 2026-11-26）」。

---

## 6. 任务拆解（卡面）

### 6.1 卡表

卡序即建议合入序，每卡合入时 `npm test` 全绿、`npm run lint` 零错误。

| 卡 | 目标 | 改动面 | 依赖 |
|---|---|---|---|
| **W3-01** | ADR 落册 + 逐键清单落票面 + 三处订正 | docs/adr/0026-*.md · docs/README.md ADR 行 · docs/world-tuning-tickets.md T-W3 票尾 · GLOSSARY.md（新词条 + 扩容倍数）· docs/adr/0023（订正行）· docs/world-tuning-spec.md §2.5 规则 3（括注） | 无；先于 W3-02 |
| **W3-02** | 迁移纯核心（红→绿） | js/save-migration-core.js（新）· test/save-migration-core.test.js（新）· index.html（一行） | W3-01 |
| **W3-03** | 两档接线 + 夹具迁移重放 + 幂等（红→绿） | js/modes/adventure.js（槽定义三处）· js/modes/build.js（槽定义两处）· test/save-migration-core.test.js（续写）· 改义既有钉测 2 处 · 装具扩装 4 处 | W3-02 |
| **W3-04** | 失败不丢档 + 重放界检查 R5（红→绿） | js/world-journal-core.js（replay）· 两个模式文件的 journal opts · test/world-journal-core.test.js · GLOSSARY「世界改动日志」一句 | W3-03 |
| **W3-05** | 手玩验证（真实旧档副本，拍板档） | 无产线改动；探针脚本 + 验收记录 | W3-03（与 W3-04 并行） |
| **W3-06** | 收口 | 票面验收勾选 · 验收记录 · 给 T-W4 的交接声明 | 全部 |

T-W1c / T-W4 的卡号是 W1c-NN / W4-NN，本票用 W3-NN。ADR 与 GLOSSARY / spec / 0023 订正是需求线的笔（票面要求 6：「需求线执行、派令方把关」）；文案本文件已备齐，经理若裁由工程线代落，逐字取用即可。

### 6.2 逐卡要点与验收

**W3-01 ADR 落册 + 清单落票面（文档笔）**

- ADR：§5 全文。落笔前目录实查编号（§7 Q-I）。
- README ADR 行登记 0026。实查该行现只有 0022 与 0025，0023 / 0024 未登（行内自注「索引登记随各自收口补」）——建议顺带补登。
- 票尾贴 §2.5 的逐键清单。
- GLOSSARY 新词条 + 「扩容倍数」改述；ADR 0023 订正行；spec §2.5 规则 3 括注。
- 验收：`test/conventions.test.js` 全绿（文档指针零死链、GLOSSARY 一览与正文双向对齐计数）；ADR 四段齐，Decision 五条与 §5 逐字一致。

**W3-02 迁移纯核心（红→绿）**

红（test/save-migration-core.test.js）：

- A 组 契约与拍板值：`advContentOffset(480, 480)` 深等于 `{x: 160, z: 160}`——全文件唯一一处拍板值字面，注释引 spec §5.8 行 10；其余断言一律相对式（期望值由 `advContentOffset` 现算）。`stamp({w: 480, d: 480})` 深等于 `{w: 480, d: 480}`。`ADV_KEYS.shift` 8 键、`keep` 7 键。
- B 组 逐键平移（目标布局走参数）：全 15 键夹具 + 史前两形。`adv(史前, {480, 480})` 后每个坐标键断言 x、z 各加 `advContentOffset(480, 480)`，y、值、前缀不动；7 个非坐标键 JSON 逐字节相等且与入参同引用；入参未被改写。
- C 组 对账：无记录按 o＝0 起点；记录 `{160,160}` → 当前 `{480,480}` 得 +160；记录＝当前返回同一引用（`strictEqual`）；记录 `{480,480}` → 当前 `{160,160}` 得 −160；坏记录（字符串 / 负数 / 缺字段）读作史前。
- D 组 全函数式：逐键类型错与整档 null / 数组 / 字符串 / undefined，一律不抛；能解析的照迁，不能的原样保留。
- E 组 建造：`build(史前, {480, 480})` 两桶键平移、值（含 `{id, lv}`）不动、`scene` 原样、坏桶原样。

绿：js/save-migration-core.js（`====` 五要素头注释）；index.html 加载行；装载序守门断言。

验收：同名单测绿；conventions 的 `-core` 配单测守门绿；js/ 除新文件与 index.html 一行外零改动。

**W3-03 两档接线 + 夹具迁移重放 + 幂等（红→绿）**

红（续写同文件；三套上下文见 §6.3）：

- F 组 探险真槽 · 160（`?wtSize=160` 全链）：史前 `_v:2` 全键夹具 → `advWorldSlot.load()` 两次，投影逐字节相同；坐标零变化；经真槽存回后 `_v === 3`、`layout` 为 `{w: 160, d: 160}`。
- G 组 探险真槽 · 480（`?wtSize=480` 全链，开发档内存档预灌）：史前夹具 → load → **八个坐标键各一个断言**（防 decode 里漏改一处 `sv.`）；非坐标键逐字节不变；存回再读不再平移、`layout` 为 `{480, 480}`；把存回档的 `_v` 改成 2 再读，仍不平移。
- H 组 建造真槽（`mkSizedWorld({size: 480})`）：史前夹具，以及仓内真实夹具 progress-device-a / b 的 `build_world_save`（无 `_v`）→ `buildSlot.load()`：两桶键平移、条数守恒、值不动；存回 `_v === 2` 并带 `layout`；再读不动。
- I 组 迁移 → 重放（`mkSizedWorld({size: 480})`，每档只建一次场）：合成夹具含小屋格、农田格、旷野放置、流体格，下界 / 副本 / 远征桶各一条，以及**旧南带 z∈[128,159] 与旧东带 x∈132..159 各一处改动**。建场后经真 `mkWorldJournal` 重放迁移后的桶 → cell 断言。旧带内改动：断言（改动 − `ADV_SPAWN`）的相对位置在 160 与 480 两个世界里相等。`w.oob()` 为空。建造两场景同款（结构锚可借 size-tiers W1c-07 的夹具）。
- J 组 索引键前提：160 与 480 两个 sized world 里，牧场初始清单按畜种同长同序、`advPumpkinSpots().length` 相同。守卫表已有 W1c-06a 钉着（size-tiers.test.js:844-853），引用不复写。
- K 组 漂移哨兵：真 encode 产物的顶层键集，探险 ⊆ `ADV_KEYS.shift ∪ ADV_KEYS.keep ∪ {layout}`，建造 ⊆ `{scene, edits, layout}`。日后新增载荷键而未分类即红——票面验收 1 的「清单外若还有带坐标键」由此机械抓。

绿：

- adventure.js：`version: 3`；`migrate` 改 `from === 1`；encode 末尾写 `layout`；decode 首句对账后全部读 `s`。
- build.js：`version: 2`；同款两处。
- 改义两处既有钉测、装具扩装四处（§6.4）。

验收：G 组八键 × 真槽逐一断言绿；计划内红清单如数转绿、无计划外红；全量 `npm test` 绿。

**W3-04 失败不丢档 + 重放界检查（红→绿）**

红：

- L 组 全链失败面（`mkBoot`）：`adventure_world_save` 种入损坏 JSON、非对象、含越界键 `'9999,25,9999'` 的异常档 → `MODES.adventure.init()` 不抛；init 之后 `SyncDB.get(key)` 与种入文本逐字节相同。
- M 组 journal（test/world-journal-core.test.js）：账本含界内与界外键，注入 `inBounds` 后 `replay` 界内照写、界外不写、返回被拒计数；不注入时与今日逐字节相同（现状绿零变化锁）。
- N 组 真重放入口（sized-world 480）：异常档经真槽 → 真 journal 重放 → `w.oob()` 为空（界外键没到 `setBlockRaw`）、计数为 1、界内格照落、账本仍保留该键。

绿：`mkWorldJournal` 的 `replay` 增 `o.inBounds`（缺省不检查）与返回计数；两个模式各传一行界谓词。

验收：L / M / N 绿；既有重放用例零变化。可裁项，见 §0.3 第 5 条。

**W3-05 手玩验证（真实旧档副本，拍板档 480²）**

- 前置：按 T-W4 §8.2 ① 取副本——复制服务端 `data/` 整目录到带时间戳的仓外目录。含孩子的数据，不进仓库、不进文档。
- (a) vm 预演（自动化）：探针读仓外副本 → 真 `SaveMigration` 与真槽 → 480² 重放，报告八键平移计数、零未解析键、非坐标键逐字节不变、零越界、幂等、旧带内改动抽检。报告只有计数与哈希，贴进验收记录。起点可用附录 A 的 dry-run 探针。
- (b) 浏览器手玩（开发档预灌）：打开 `index.html?wtSize=480`（隔离开，存储走内存表），控制台 `SyncDB.set('adventure_world_save', <副本文本>)` 与 `build_world_save`，再进探险与建造。走查：小屋、农田、孩子搭的东西都在、都到得了；原档有则抽检上次下线位置、箱子、炉、篝火、傀儡；**另抽「在旧边缘带内下线再进」**——该处迁移后落在新区，可能悬空或嵌入方块（T-W4 §8.2 ④ 同款告知项，记入走查记录不作失败）。**这一步只能在 W4-01 翻值之前的构建上、或在旁路 origin 上做**：翻值后 `?wtSize=480` 就是产线路径，预灌会写真实存储。
- (c) 产线路径的正式手玩即 T-W4 的 W4-08（H1 抽检），切档后合并签收。

验收：(a) 报告 + (b) 走查记录落 `.scratch/world-tuning-eng/tw3-acceptance.md`；孩子数据零入库。

**W3-06 收口**

- 票面 T-W3 八条验收逐条勾选；状态翻「已并入」归需求线。
- 给 T-W4 的交接声明落验收记录（§9）。
- 计划内改测试与装具扩装清单留痕。

### 6.3 测试写法约定（W4-00 钉档约定，两态通用）

| 面 | 写法 | 依据 |
|---|---|---|
| 装载 js/config.js 的 vm 上下文（纯核心测试的 160 上下文） | `location: {search: '?wtSize=160', protocol: 'file:'}`；装载序照 test/adventure-core.test.js 头部，再 `Object.assign(globalThis, Core)` 铺 `advContentOffset` 等 | T-W4 §2.4 P1 |
| 建造真槽与重放 | `mkSizedWorld({size: 480})` / `{size: 160}` | 装具现有签名，W4-00 前后同形 |
| 探险真槽（全链，不建场） | `mkBoot({search: '?wtSize=480', protocol: 'http:'})` 后 `b.load()`，在 vm 域取 `advWorldSlot` | test/helpers/demo-boot.js |
| 预灌 | 开发档存储走 `WT_DEV_STORE`，用 `SyncDB.set(key, 文本)`，不是 localStorage | js/sync.js:97-137 |
| 拍板值 | 只在一处锚：`advContentOffset(480, 480)` 为 `{160, 160}`；其余期望值相对式现算 | 票面「值引 spec 槽」；size-tiers I1 的相对断言先例 |
| 不写的假设 | 不写「无参数＝160」；T-W3 没有产线路径专属断言，不需要 `{prod: true}` | Q0 |
| 跨 realm | `slot.load()` 产物含 Map，在 vm 域用表达式投影成 JSON 再断言 | conventions §7.1-1 |
| 浮点 | `pos` 加减 o 有 1e-14 米量级尾差，用容差或同式计算期望值 | 附录 A |
| 红因 | 红必须是 AssertionError；装具炸（ReferenceError / TypeError）要如实标「装具炸」 | conventions §7.4 |

### 6.4 计划内改测试与装具扩装

| 处 | 现状 | 改义 | 性质 |
|---|---|---|---|
| test/adventure-core.test.js:2629-2637 | 源文本守门钉 `version: 2` 与 `from >= 1 ? advDoorIdsMigrate(s) : s` | 钉 `version: 3`、`from === 1`、encode 写 `SaveMigration.stamp(`、decode 首句 `SaveMigration.adv(sv,`。注意窗口 `src.slice(i, i + 1200)` 在槽字面量加注释后是否仍盖到 decode | 规格变更带来的钉测改义，红方主笔，不是绿方迁就 |
| test/adventure-mode.test.js:835 | `saved._v === 2` | `=== 3` 并补 `layout` 断言 | 同上 |
| test/adventure-mode.test.js:452-454 后 | 铺 adventure-core 到全局 | 其后铺 `require('../js/save-migration-core.js')`，须在 :491 require 探险壳之前 | 装具扩装（报备） |
| test/adventure-nether.test.js:509-532 | 同上 | 在 :532 `AM = require(...)` 之前铺 | 装具扩装（报备） |
| test/showroom-mode.test.js:378-392 | `Object.assign(eng, AdventureCore)` 后装探险壳 | :378 之后把新核心铺进 `eng` | 装具扩装（报备） |
| test/helpers/sized-world.js:56-63 | FILES 清单 | `'js/world-journal-core.js'` 之后补 `'js/save-migration-core.js'`。W4-00 也改这个文件，先合先得 | 装具扩装（报备） |

既有测试里对存档的断言都是子字段断言（`sv.pos`、`saved.campfires` 等），没有整档深等于，也没有拿「种入文本」与「存回文本」逐字节相比的用例；加 `layout` 不会波及。按 `_v` 断言的只有上表前两处。

随 W3-03 的注释顺改（如实化，无行为）：

| 处 | 现状 | 顺改 |
|---|---|---|
| js/modes/adventure.js:232-236 | 槽注释「落盘 _v:2 后不再进链」 | 改述为 v3：门号段步只在 1→2，布局对账在 decode |
| js/adventure-core.js:4332-4334 | 「接线: adventure.js advWorldSlot schema version 2 的 migrate 链(from ≥1 才跑……)，落盘 _v:2 不再进链」 | 同上改述 |
| js/modes/build.js:419 | 「存档: 当前场景 + 各场景改动表」 | 补「＋布局记录（ADR 0026）」 |
| test/adventure-core.test.js:2617 | 断言消息「落盘 _v:2 后同款不再进链」 | 消息顺改（可选，不改断言） |

### 6.5 票面验收 → 卡 → 证据

| 票面验收 | 卡 | 证据 |
|---|---|---|
| 1 逐键清单落票面，每键有结论 | W3-01 + W3-03 K 组 | 票尾小节；漂移哨兵 |
| 2 旧档夹具 → 迁移 → 重放；坐标键按规则①落位；进度键逐字节不变 | W3-02 B/E + W3-03 G/H/I | 同名单测 |
| 3 幂等：两次读取结果相同 | W3-03 F/G/H | 同名单测 |
| 4 失败不丢档：原档保留可读、游戏不崩 | W3-04 L/N | 同名单测 + journal 单测 |
| 5 布局参数入档且版本号已升；旧版本号读新档不误迁移 | W3-03 F/G | 同名单测 |
| 6 旧带内改动抽检 | W3-03 I | 同名单测 |
| 7 手玩：真实旧档副本在拍板档下进入 | W3-05 (a)(b)；产线路径归 W4-08 | 验收记录 |
| 8 ADR 落册 + README ADR 行；test 全绿、lint 零错 | W3-01 + W3-06 | 提交记录 |

---

## 7. 需求线 / 派令方要裁的问题

| # | 问题 | 归口 | 本岗建议 |
|---|---|---|---|
| Q-A | 布局记录三项「尺寸 / 偏移 / K」里，K 是否入档。本方案只落尺寸：偏移派生（0023），K＝1 是决定常量。与 spec §2.5 规则 3 字面及 T-W4 R3「只记尺寸档与 K」有出入 | 需求线 | K 不入档。存了却没有判定面读它是死字段；真出现 K≠1 时以新版本步加字段，v3 档缺字段读作 1。若坚持字面，`stamp()` 多写 `k: 1`（零逻辑），**必须在规则发布前定** |
| Q-B | 三处陈旧表述（§3 第 1、3、4 行） | 需求线 | 随 ADR 0026 落笔同批订正，文案见 §5 末 |
| Q-C | 票面写「GLOSSARY 无新增」；新立模块按 conventions §1.8 判据 1 应补词条，R5 还要给「世界改动日志」补一句 | 需求线 / 经理 | 补。不新立模块的退路是把函数并入 adventure-core（§4.8） |
| Q-D | 不设备份键；R4 走 T-W4 §4.5.1 的外部备份 | 经理知悉 | 同意本方案即接受：T-W4 §4.5.1 必须先于孩子路径切档执行；回退只能退到含 T-W3 的构建 |
| Q-E | R5 重放界检查归 T-W3 | 经理 | 纳入 W3-04。T-W1c 蓝本 §9 与 T-W4 R5 都指名给 T-W3；约五行加一条单测。裁掉须在票面留痕转后继 |
| Q-F | 手玩腿签收时点（T-W4 Q5） | 派令方 / 需求线 | T-W3 内以 vm 预演 + 开发档预灌手玩代签；产线路径正式手玩并入 W4-08 |
| Q-G | 服务端镜像上限 204800 字符，最重真实设备现 92.6%、迁移后约 97% | 另票 | 既有风险，迁移只是把它推近。建议另立票看 server.js 上限或镜像瘦身；不在本票 |
| Q-H | 既有缺陷：js/modes/adventure.js:3974、:1764、:3985 调 `budgetDateStr()` 不传实参，而 js/daily-budget.js:45 的 `budgetDateStr(t)` 必传——真实档 `oreRegen` 里 205 条 `"NaN-NaN-NaN"` 即此 | 另票 | 不在本票，迁移不碰值。后果是这些矿位在 `advOreRegenTick` 里恒不到期（adventure.js:4032 对 NaN 日序直接跳过），账只增不减 |
| Q-I | ADR 编号：任务书写「0025 候选」，实查 0025 已占用 | 经理 | 取 0026；落笔前再实查 |

---

## 8. 派主时必写的陷阱

1. **`from >= 1` 必须改 `from === 1`。** schema 升到 3 之后，原式会让 2→3 步再跑一遍门号段迁移。现行档的 63 永不进账本（adventure-core.js:4327-4329），所以重跑多半是空操作；但它让每次 2→3 读档白扫一遍全部 edits，且与改义后的源文本守门不符。
2. **decode 里漏改一处 `sv.`，那个键就不平移。** G 组要求八个坐标键在真槽上各一个断言，就是为了抓这个；纯核心测试绿不代表接线绿。
3. **对账只能住在槽 schema 里。** 体验馆 dev store 的内存档没有 `layout`、坐标恒为当前布局，上提即二次平移（§4.4）。
4. **对账看不到版本号。** mkSaveSlot 在 decode 前已 `delete s._v`；幂等与「旧版本号读新档」都只认 `layout`。
5. **`?wtSize=480` 是开发档。** 存储走 `WT_DEV_STORE`，预灌用 `SyncDB.set`。W4-01 翻值后它就是产线路径。
6. **480 上下文里别跑全量 init。** vm 域无 JIT，480² 的 home 建场约 4.4 秒（附录 A）；探险真槽用 `mkBoot` 只装载不进场（全链装载约 0.4 秒，读槽毫秒级），重放用例每档只建一次场。
7. **索引型键别顺手去平移**：`livestock`、`pumpkinRegen`、`den.deadGuards`、`denMobs` 的 `gi` / `wv`。
8. **`denMobs` 的 `hx` / `hz` 可为 null**；`golems` 只有 x、z 没有 y；炉键与篝火键的 home、town 前缀是空串。
9. **迁移函数不得改动入参**，Δ＝0 必须返回入参本身（F 组的「原样」靠它）。
10. **源文本守门的窗口**是 `src.slice(i, i + 1200)`，改义时核它是否仍盖到 decode。
11. **真实档副本不入库、不进文档**，探针只打印计数。
12. 提交纪律照 conventions §7.3：消息避 `~` `#` em-dash，日志工具直写不走管道。

---

## 9. 给 T-W4 的交接约束

1. **W4-01 翻值不写迁移代码。** 平移步自带触发条件（档内尺寸 ≠ 当前产线档）。
2. **切档前先做外部备份**（T-W4 §4.5.1）。本件没有备份键，那是首启回退的唯一手段。
3. **回退只能退到含 T-W3 的构建。** 含本件的构建读 `layout {480,480}` 的档会反向平移回 160²；更早的构建会回落 defaults。
4. **服务端镜像体量**：迁移后最重真实设备约 198.7K / 204.8K。§4.5 的安全网里任何「多存一份」的做法都要先过这条。
5. **W4-00 与本票都改 test/helpers/sized-world.js**（各一行），先合先得。
6. **W4-08 的 H1 抽检**建议加一项：在旧边缘带内下线再进（§4.8 末条）。

---

## 附录 A · 探针方法与读数

四份只读探针在仓外 `C:\Users\user\AppData\Local\Temp\opencode\`。前两份只读 `data/` 下的镜像文件，只打印键形、计数、值域与判定；后两份验证 §6 的测试装具路径在今天的代码上走得通。

| 探针 | 做什么 | 读数 |
|---|---|---|
| `tw3-real-archive-probe.cjs` | 逐份镜像打印顶层键、`_v`、分桶条数、edits 值形、坐标值域、id 63 计数、迁移后体积估算 | 五份档 edits 键全是整数三元组，x∈[0,159]、z∈[1,159]；id 63 为 0；最重设备推送体 189,555 |
| `tw3-shift-dryrun.cjs` | 按本文件 §4 的规则对五份探险档与五份建造档的副本平移到 480²，检查键数守恒、逐键＝原值＋160 且在界内、值不变、七个非坐标键逐字节不变、二次施加为空操作、往返 | 全部 OK。平移条数（最重设备）：edits 2406、oreRegen 205、pos 1、furnaces 2、golems 1；未解析 0。体积（字符）：探险 50060→53925，建造 75564→80840。`pos` 往返最大尾差 2.8e-14 |
| `tw3-harness-probe.cjs` | §6.3 的装具路径：`mkSizedWorld({size: 480})` 里 `SyncDB.set` 后读真 `buildSlot`；`mkBoot({search: '?wtSize=480'})` 全链装载后在 vm 域取真 `advWorldSlot` 并预灌读取 | sized-world 480 装载 15 ms；mkBoot 480 全链装载 366 ms，`advWorldSlot.load()` 1 ms，零 fetch；两处 `ADV_O` 都是 `{x: 160, z: 160}`；`typeof SaveMigration` 为 undefined（新件尚不存在，符合预期） |
| `tw3-replay-probe.cjs` | 480² 建场耗时；sized-world 里经真 `mkWorldJournal` 重放；今天的越界写行为 | home 建场 160² 674 ms、480² 4.4 s；house 44 ms、387 ms。重放双通道正常。`setBlockRaw(9999, 25, 9999, 6)` 今天不抛、无界检查（装具哨兵记 1 条）——R5 的前提 |

dry-run 里的平移逻辑是探针内的复刻，不是产线代码；W3-05 (a) 的预演要换成真 `SaveMigration` 与真槽再跑一遍。

## 变更记录

- 2026-11-26 v1.0：初版（架构主持轮）。基线 `3beb8f0`。
- 2026-11-27 v1.1：续令后复核，基线未变（集成 tip 仍 `3beb8f0`，W4-00 未合入，ADR 目录最大号仍 0025）。补：陷阱 1 措辞按 adventure-core.js:4327-4329 如实化；§6.4 增注释顺改表；§5 注明日期取落笔日、R5 被裁时决策 5 末句同删；§2.5 票面文案的平移规则改以 Δ 表述（原「加 o」照抄 spec 规则①，只对首迁成立，对幂等与回退路径不准）。
