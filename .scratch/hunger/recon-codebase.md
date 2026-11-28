# 饥饿系统 · 代码勘察报告（recon-codebase）

> 勘察工产出 · worktree：`C:\Users\user\.local\share\opencode\worktree\1631a8\hunger-system`
> 日期：2026-11-29 · 派单：scrum-master（12 项必查清单）
> 说明：本次会话 MCP code-review-graph 工具未挂载，全部结论以源码直读为准；行号为当前 HEAD 快照。

## 0. 一句话现状

- **HP**：探险模式「双账本」——`ADV.player.hp`（模式层镜像）+ `CombatKit.mkFighter` 实体 hp；伤害走 `advHitPlayer`（战斗，过盔甲漏斗）与 `advEnvHurt`（环境，原值直扣）两个漏斗；**无被动回血**。
- **进食**：交互链已完整——手持食物左键/右键/触屏轻点 → `advTryEat` → `advEatPolicy` 纯函数；`ITEMS.food` 字段=**直接回血**（物品注释多处明说「本游戏无饥饿系统」），满血拒吃不扣件。
- **物品**：ITEMS 注册表（items-core）+ 背包核心（inventory-core）+ 快捷栏（ModeKit.mkHotbar）齐备；食物消耗=`remove(advInv, slot, 1)` + `advSyncHotbar`。
- **饥饿系统是空白**：全仓无 hunger/saturation/exhaustion 概念（grep 证实），所有缝都要新开；但「纯核心+参数表+kit 装配+探险接线」的完整先例（篝火线）可逐环节照抄。

---

## 1. 玩家状态与 HP

### 1.1 PlayerState（无独立文件，勿找 js/player-state*.js）

- **`js/player-state*.js` 不存在**。「玩家状态（PlayerState）」是 GLOSSARY 词条（GLOSSARY.md:179-181），指 **voxel.js 玩家段六绑定**：`pos`/`vel`（带 set() 的 const 对象，js/voxel.js:214-219）+ `onGround`/`yaw`/`pitch`/`flyMode`（顶层 let，js/voxel.js:220-222）。
- 可写白名单唯一权威：js/voxel.js:196-213 头注释（physics 自身 / input.js 视角热路径 / math-world、robot-world 自持 rAF / tank 引擎同侪，逐类给理由）。
- 意图入口：`setFly(v)` js/voxel.js:241-244；`setGliderEquipped(on)` L250-252；`isGliding()` L254-256；传送/出生 → `ModeKit.spawn`（js/mode-kit.js）。
- 设计权威：docs/player-state-seam-design.md（全文；B 档拍板=收口裸写族+白名单登记+守门断言）。**红线**（该文 §背景证据）：js/combat-kit.js:37 `mkFighter` 把 pos/vel 可变引用别名进战斗实体——**意图入口只能原地改字段，不得替换绑定**。
- 守门：test/conventions.test.js:135-160「模式文件零直写玩家六绑定与滑翔旗标」三形状正则，扫 js/modes/。

### 1.2 HP 现在住哪（探险模式）

- 模式层镜像账本：`ADV.player = {hp: 30, maxHp: 30}`，js/modes/adventure.js:106-109（ADV 对象定义）。
- 战斗实体：`advGetPEnt()` 惰性建 `CombatKit.mkFighter({hp: ADV.player.hp, maxHp, dmg: 3, range})`，js/modes/adventure.js:1064-1071；实体形状 js/combat-kit.js:35-44（pos/vel 别名 + hp/maxHp/dead/deadT/flashT/staggerT）。
- **改 hp 必须双写**（共享词法环境惯例）：`e.hp = …; ADV.player.hp = …`——adventure.js:4089-4090（进食）、5629（读档）、1134-1135（环境伤）、1833（死亡）等 ~15 处先例。

### 1.3 伤害/治疗走什么接口

- 战斗受击唯一漏斗：`advHitPlayer(dmg, kdx, kdz, kpow, line)` js/modes/adventure.js:1192——先过 `advArmorFold(dmg, kpow)`（L1172-1176，equipment-core 的 `armorReduce`/`kbResist` 减伤+击退抗性）→ Mobs.hit → 命中磨损。怪物近战/苦力怕自爆/骷髅箭三链全走此漏斗（L1167-1171 注释）。
- 环境伤漏斗：`advEnvHurt(dmg, line, opts{mute})` js/modes/adventure.js:1132-1147——**原值直扣不经甲**（D8 差异登记）、双账本同写、血尽→`advPlayerDied()`、`opts.mute`=零 TTS（受击音/闪红/震屏保留）。现消费方：溺水 L5788、岩浆 L5792、篝火烫伤 L5800、摔落 L5818。**饥饿饿掉血/饥饿回血走这里最合缝**。
- 治疗：**无通用 heal 函数**。三处先例：进食 `e.hp = pol.hp`（L4089-4090）、回家满血 `advGoHome`（L1852-1853）、死亡 `plan.hp`（L1833）。
- 死亡政策：`advPlayerDied()` js/modes/adventure.js:1808-1839——读 `advProfile.death`：缺省 `'home'`（切图回出生点，满血+清场+flush）｜`'inPlace'`（原地满血复活，体验馆 dev）。政策缝对象 `advProfileDefault` js/modes/adventure.js:570-580（读面= death/sleepWakeSetsSpawn/nightLay/speak/sfx/toast/stationAlwaysOpen/hiddenRecipesOpen/leftoverDrops 八键，GLOSSARY.md:44-46「冒险壳政策缝（AdventureProfile）」）。纯函数：`advDeathPlan(player, spawn)` js/adventure-core.js:1996、`advMapDeathPlan` js/adventure-maps-core.js:636-637；复活五字段不变量 `CombatKit.resetFighter(e)` js/combat-kit.js:278。
- AdventureProfile 接法：饥饿若要在体验馆分叉（如 dev 永不饿），在 `advProfileDefault` 加一键（如 `hunger: true|false`）= U2 同款「往缝里加政策分支」正路；篝火对体验馆是「同口径开放」先例（campfire-spec §3.8），饥饿二选一由 spec 拍板。

## 2. 既有进食系统（探险专属）

- 「进食不进 place-kit、体验馆未接入」是登记过的红线：GLOSSARY.md:117（PlaceKit._Avoid_「把 TNT 点燃/床睡觉/进食/雪球塞进 kit——探险专属系统」）。但注意：**体验馆复用探险壳**（js/modes/showroom.js 整体换装 advProfile/advStore），吃逻辑物理上同在 js/modes/adventure.js。
- 交互实现：`advTryEat()` js/modes/adventure.js:4078-4097——读快捷栏选中槽 `advInv.slots[advHb.sel]` → `ITEMS[s.id].food == null` 则 false → `advEatPolicy(e.hp, e.maxHp, it.food, it.full)` → 满血 toast「现在饱饱的，还不饿哦！」恒算 attempt（L4085-4087）→ 否则双写 hp、`remove(advInv, slot, 1)`、`advSyncHotbar()`、sfx/speak/toast（L4089-4095）。
- 触发点（两路+滑翔禁列）：左键 js/modes/adventure.js:5881（吃优先于挖掘蓄力）、右键/触屏轻点 L5892（吃优先于雪球/使用档/放置）；均带 `!advGlideOn()` 守卫（滑翔中吃无效，R1-18）。
- 政策纯函数：`advEatPolicy(hp, maxHp, food, full)` js/adventure-core.js:2392-2395——回复钳 maxHp、满血 `canEat:false`（交互层据此不扣件）、`full` 旗标=金苹果直接回满（F3）。**注释明说（L2388-2389）：「本游戏无饥饿系统，MC 金苹果的饥饿+吸收+再生折算成一次回满」——改饥饿制=改这条政策语义，是不可逆决策候选，建议过 ADR**。
- 现有食物清单（js/items-core.js ITEMS，`food` 字段=回血值，L24 字段注释、L87 段注释「食物(点击吃回血, 政策在模式层)」）：
  - `rotten_flesh` 腐肉 food:2（L53）；`apple` 苹果 food:4（L88）；`bread` 面包 food:8（L89）；`golden_apple` 金苹果 food:30 + `full:true`（L90）；
  - 肉类八件：raw/cooked beef、porkchop、chicken、mutton（L93-100，生 2-3/熟 6-8）。
- 食物来源链：树叶 4% 掉苹果（js/config.js:479、561）；3 小麦→面包（js/craft-core.js:214-216，配方默认隐藏，首收小麦解锁——js/adventure-core.js:3266 `bread: (c) => (c.collect_wheat || 0) >= 1`）；金苹果=8 金锭+苹果工作台（js/craft-core.js:205-207）；牛/猪/鸡/羊击杀掉生肉（mob-registry MOB_DROPS）；副本宝箱掉苹果×10（js/adventure-dims-core.js:283、294）。
- 交互注册表面：食物**不在**使用动作注册表（js/item-use-registry.js 只收 bow_item/wheat_seeds/bone_meal/bag_upgrade/shears 五键，GLOSSARY.md:196）——吃走左键/右键通用路径，无专属键；触屏 tap=aimClick(2) 同右键（GLOSSARY.md:156）。若饥饿制要给食物加「长按吃」之类新交互，可走 item-use-registry 加行+模式执行器表 `advUseRun` 绑行为（现有四键先例）。
- 相关联税先例：金苹果首获仪式 advGoldRite（js/modes/adventure.js:5199-5208）与吃 toast 文案（L4095「生命 +N」）——饥饿制下文案要改。

## 3. 物品/背包/快捷栏

- **物品核心** js/items-core.js（GLOSSARY.md:187-189）：`ITEMS` 注册表（材料/放置型/食物/工具四类，加物品=加一行）+ `stackMax`/`mkStack`/`isTool`/`toolOf` 纯函数。放置型 `block` 字段存数字方块 id；`icon` 是 emoji 占位，正式图标归 js/icons.js 的 `itemIcon`/`iconOf`（GLOSSARY.md:216）。
- **背包核心** js/inventory-core.js（GLOSSARY.md:200）：`mkInventory · add · count · canAfford · take · remove · moveSlot · damageTool · serialize · deserialize`；槽 0~8=快捷栏直显、9~26 主格、扩容至 33；入包并堆/拒收、按 cost 扣料、点选搬运、耐久、存档往返全在这。探险实例：`advInv`（js/modes/adventure.js，跨 load 引用稳定）。
- **背包壳** js/backpack.js（GLOSSARY.md:240）：全游戏唯一背包存档键持有者（ADR 0002），`mkBackpack() → {inv, load, save}`。
- **快捷栏** `ModeKit.mkHotbar(opts)` js/mode-kit.js:250-330：`items[]` 槽形 `{item, cnt(), dur()}`（item 型渲染像素图标+计数+耐久条，L267-277）；`select(i)` 是点选/数字键/滚轮统一漏斗（L310-318，顺带 item-hint 气泡）；`refresh`=sync 轻刷新、`show`/`render`。探险实例 `advHb`，`advHb.sel` 是选中槽号。
- **拿起/选中/消耗链**（食物视角）：选中=`advHb.sel`；消耗=`remove(advInv, slot, 1)`（inventory-core）→ `advSyncHotbar()`（js/modes/adventure.js:727，换物重渲染/只变数量走轻刷新）；放置链同缝 `PlaceKit.mkEditor opts.onConsume: advSyncHotbar`（js/modes/adventure.js:3737，GLOSSARY.md:116）——**饥饿制下「吃一口扣一件」直接复用此链，零新缝**。
- 手持观感：`ModeKit.mkHeldSync`（js/mode-kit.js:162）+ HeldItems.defFor（js/held-item.js；食物落 mkPlateDef 薄片，苹果/面包色板 js/held-item.js:402）。
- 食物页签：合成面板 `{key: 'food', icon: 'apple'}` js/mode-kit.js:388；隐藏配方清单 `KIT_HIDDEN_RECIPES = ['bread', ...]` js/mode-kit.js:374（解锁经 advProfile.hiddenRecipesOpen/任务键，js/modes/adventure.js:823-827）。

## 4. HUD 结构

- **探险 HUD 是 DOM**（非 canvas）。`<div id="hud"></div>` index.html:32；样式 css/style.css:1063-1073（fixed top:10px left:12px，monospace 12px，z-index:10）。触屏另有 css/touch.css:349。
- **mkMode 每帧 HUD 文本**：`mkMode(cfg)` 收 `cfg.hud(hit) → string[]`，包成 `mode.updateHud`——10Hz 节流 + `join('<br>')` + 内容不变跳过 innerHTML 写（js/mode-kit.js:1709-1722）。主循环每帧调 updateHud（main.js，经 MODES.cur）。
- 探险 HUD 行构造 `advHudLines(hit)` js/modes/adventure.js:5421-5456：图名行 / `❤️ 生命: N / 30`（L5438、5448）/ 位置 / 时段 / 怪物·击杀 / 背包·手上 / 任务 / 注视。**饥饿行加两行数组即可**（最便宜的接入面）；镇内安静模式只留横幅（L5435）。
- 头顶血条 `mkHpBar`：**canvas 贴图 Sprite 世界内**（js/combat-kit.js:305-316 画布绘制；探险实例 js/modes/adventure.js:1156-1158，visible 缝=镇内隐条），每帧喂 `advHpBar.update(hp, maxHp, x, y+2.2, z)`（L5853）——这是「怪/玩家头顶条」先例，不是屏幕 HUD，饥饿条不该抄它。
- **屏幕 HUD 条的两个先例（饥饿条该抄谁）**：
  - `ModeKit.mkBubbleBar(opts)` js/mode-kit.js:1466-1504——溺气泡条，**行为最像 MC 饥饿条**：DOM 十泡 `span.bub`、`update(frac)` 整数化 10 格、气满整条隐藏（`n < 10` 才显示，L1487）、剩 3 泡 TTS 提醒（L1494-1497）、`dispose()`；探险挂载 `advBubbles = mkBubbleBar()` js/modes/adventure.js:5549（init 建、cleanup 收）、每帧 `advBubbles.update(playerAirS / FLUID.airMaxS)` L5821。
  - `ModeKit.mkArmorBar(opts)` js/mode-kit.js:1516-1563——五槽穿戴条，**DOM 结构最像 MC 十格架**：`button.armorbar-slot` × N + `.off` 空槽虚位 + 签名节流 update（id 签名不变不重画）+ `root` 断言出口；探险挂载 L5554。
- **css 约定**：`.armorbar` css/style.css:74-111（fixed top:44px left:12px、黑底半透明 rgb(0 0 0 / 35%)、54×54 槽、img 40×40 pixelated）；`.bubblebar` css/style.css:153-175（fixed left:50% bottom:96px 居中挂快捷栏上方、20×20、`.off` = opacity 0.18 熄灭非消失）；安静档 `body.adv-dim-town .bubblebar` 淡档 css/style.css:144-150。**MC 正典饥饿条挂右下与血条（爱心 HUD 行）对称**——本项目无像素血条 HUD，饥饿条建议抄 bubblebar 的「格子条 + off 熄灭 + 满值隐藏(或恒显)」形态，新 class（如 `.hungerbar`）进 style.css 同段；slot 语言（54×54）属 armorbar 家族。
- 新增 HUD 件若进 js/mode-kit.js：竞技场/建造/坦克也会加载该文件但不用该件（零影响，mkBubbleBar/mkArmorBar 同款现状）；Node 单测用假 doc 注入（mkArmorBar 先例）。

## 5. 主循环与 tick 挂点

- **帧循环** js/main.js `loop(now)` L374-434：dt 钳 0.05s（L380）；**游玩段大门** `if (locked || touchPlaying)` L383——暂停（KeyB → `uiPause()` js/input.js:57-65 → exitPointerLock/touchPlaying=false → `locked` 假）时整段不跑，**模式 update 不被喂 → 饥饿 tick 自然冻结**（与 fluids/spinners/昼夜同口径，「暂停不推进」是模式政策惯例，GLOSSARY.md:49/65）。
- **喂序**（main.js）：`physics(dt)` L384 → `Tank.update` L385 → `pumpFluids(dt)` L386 → `SpinnerCore.tickSpinners(dt)` L387 → 引擎事件分发 L388-395 → `MODES.cur.update(dt)` **L396** → 昼夜 `Daylight.advance` L400-403 → `Fx.update` L404 → 预算 L406-411 → 门控外 `pumpRemesh(2)` L413。
- **探险 update(dt) 内喂序**（js/modes/adventure.js:5729-5853，饥饿 tick 插入点候选）：
  - L5730 `advStore.tick()`（5s 节流落盘）→ 滑翔/边界/城镇各 tick → 炉 `advFurnace.tick` L5760 → **篝火刻账切片循环 L5766-5768**（`for (cfT=0; cfT<dt; cfT+=0.4) advCampfires.tick(min(dt-cfT,0.4))`——20tps 整刻量化、单次 ≤8 刻防掉帧螺旋）→ TNT/睡觉/传送 → 挖掘/冷却 → **环境伤事件结算段 L5786-5801**（drownTick/lavaTick/fireTick 三事件：引擎计息到点置 worldEvents 旗，模式消费结算 HP）→ 怪物同规则 L5802 → land 摔落 L5810-5820 → `advBubbles.update` L5821 → `advArmorBar.update` L5822 → 主世界门禁段 L5823-5837（树苗/麦/牧场/夜怪/灯笼）→ 怪 AI → Mobs/箭矢/掉落物 → `advHpBar.update` L5853。
  - **建议插点**：饥饿节拍结算紧邻环境伤事件段（L5801 之后、L5821 之前）——「扣血走 advEnvHurt」同拍同观感；饥饿条刷新紧邻 L5821-5822（HUD 条逐帧喂先例位）。20tps 刻账若采用，抄 L5766 切片循环与 `advCampfireBurnStep(acc, dt, beatTicks)`（js/adventure-core.js:2997-3005，acc+=dt 满拍出一拍）。
- **「引擎计息 / 模式结算 HP」双半先例**：篝火烫伤——引擎内累积器 `fireAcc`（js/voxel.js:234-235，离火清零）到点置 `worldEvents.fireTick`，模式 `advEnvHurt(CAMPFIRE.burnHp, null, {mute:true})`（js/modes/adventure.js:5798-5800）。饥饿若要做「疾跑/跳跃耗竭」的动作采样，同样应住引擎 physics 采样、模式结算（引擎不知道玩法红线）。

## 6. 疾跑/移动

- **疾跑已存在**：js/voxel.js physics L310——`const spd0 = (keys['ShiftLeft']||keys['ShiftRight']||touchSprint) ? PLAYER.sprint : PLAYER.speed;`。即 **Shift 键或触屏摇杆推满向前=疾跑**（js/input.js:307 `touchSprint = (m > 0.92 && dy < -0.6)`，MC easy-sprint 同源；GLOSSARY.md:156）。无疾跑状态机、无 FOV 变化、无起跑门。
- 速度参数：js/config.js `PLAYER` L60-73——`speed: 5.0, sprint: 8.5, jump: 8.6, gravity: 26.0`（L65），另 flyVert/fallCap/substep/voidY/reach/autoJump。
- flyMode：js/voxel.js:222 定义 + `setFly` L241；飞行分支 L294-300 恒 `PLAYER.sprint` 平移（创造飞行口径）；滑翔水平操控 `GLIDE.speed`（5.0，**不享受疾跑**，config.js:83）。
- 泳/蹚水乘数 L311-312（`FLUID.swimMult/lavaMult`、蹚水 ×0.75）。
- **低饥饿禁疾跑的架构注意点（本特性唯一引擎层接缝风险）**：physics 是引擎层、全模式共享（建造/竞技场/坦克都跑同一 physics），**引擎不知道玩法**红线（conventions §1.6）——voxel.js 不能直接读探险饥饿值。可行缝方向：① voxel.js 挂注入式查询缝（如 `sprintGate()` 缺省恒真，模式 init 装 hunger 判据——`setGliderEquipped` 意图入口/PlaceKit opts 缝同风格）；② 或 worldEvents 式事件回传。**改动 voxel.js 必须 Node 单测过 test/voxel.test.js 的 vm 垫片**（let 绑定 getter/setter 垫片，docs/player-state-seam-design.md:37-38）且不破坏其余模式物理断言（test/voxel.test.js）。

## 7. 存档

- **深模块**：js/world-journal-core.js `mkWorldJournal(slot, opts{payload, onFlush, now, overSize})`（头注释 L1-19）——edits 差异账、脏标、5s 节流 `tick`、关页兜底 `pageHide`、双通道重放 `replay({block, fluid})`；档形政策全经 opts 注入，`fluidCell(id, lv, blocks)` 是流体格编码唯一判据（L24-26）。
- **探险档 payload 装配**：js/modes/adventure.js:351-381 `advJournal = mkWorldJournal(advWorldSlot, {payload, onFlush})`。payload 键全集（L361-375）：`edits / map / pos / hp / furnaces / campfires / livestock / oreRegen / pumpkinRegen / dayTime / golems / armor / den / denMobs / denPos`。GLOSSARY 词条说的「六键 pos/hp/furnaces/livestock/dayTime/netherEdits」是 ADR 0005 当时的形状快照，现已是 15 键（edits 分桶吸收了 netherEdits）。**`hp` 键已存在**（L367）——饥饿值/饱和度照 hp 键形加键即可。
- **档形政策三件**（js/modes/adventure.js save-slot 段）：`defaults` L247-261（hp:null 缺省；新键必须给 defaults——「两条路径都成立」纪律 L262-264 注释）、`encode` L265-281（`hp: (typeof st.hp === 'number') ? st.hp : null` L268 同式）、`decode` L282-300（`hp` 兜底 L286）。
- **读档消费**：init `advHpIn` js/modes/adventure.js:5514-5515（`hp >= 1` 才收，否则满血）→ `pe.hp = advHpIn; ADV.player.hp = advHpIn` L5628-5629。饥饿值同形：读档灌饥饿账本（建议满值兜底=儿童零惩罚）。
- **落盘时机**（无需新做）：5s 节流 `advStore.tick()`（update L5730）；死亡/回家即时 `advStore.flush()`（L1835、L1855）；关页 `onPageHide` L5658-5664。
- **建造模式档形分叉**：js/modes/build.js:390-392 `buildJournal = mkWorldJournal(buildSlot, {payload: () => ({scene: buildSceneId, edits: buildEdits}), overSize...})`——payload 只有 scene+edits（按场景分桶），**不装玩家状态**；饥饿新键只进探险 payload，建造零波及（「payload 分叉是刻意设计」，GLOSSARY.md:38）。
- **体验馆 dev store**：js/showroom-core.js `mkShowroomStore(bag)` L458-527 + `showroomWorldPayload` L408-421（篡改 payload **裸直供不走 decode**，`campfires: []` L417 先例）——饥饿新键要么进篡改 payload（体验馆同口径开放）要么靠 decode 缺省兜底（armor:null→空穿先例 L253）；二选一由 spec 拍板。
- 饥饿三值进档建议：饥饿值（0-20 整数）必进；饱和度进档保真（MC 也存）；耗竭度 MC 存档保留但值微小——按「整数入档零漂」红线（campfire-spec §4/§6-8）取整或截断，spec 定。

## 8. 参数表惯例

- config.js 参数表家族（形状=「注释头引设计稿节 + 键值行 + 行尾中文注释」）：
  - `PLAYER` L60-73（物理六参）；`GLIDE` L80-88（滑翔七参，注释注明「数值实现期可调不判需求变更」L79）；`FLUIDS` L126-129（**每流体一行**）+ `FLUID` L134-139（全局段）；`CAMPFIRE` L146-153（燃尽/气柱/烫伤六参——注释明说「本票仅 ticks 有消费者，其余五键先行落位防漂移」L144，**饥饿参数表可照此「键先行」**）。
- **饥饿参数表挂哪**：config.js 新增 `const HUNGER = {...}`，插 CAMPFIRE（L153）之后、TANK（L156）之前；消费方全经注入（hunger-core 不直读 config——fluid-core 同纪律，参数经 `mkSim/opts.params` 注入）；Node 装具缺 config 导出面时退 spec 初值的先例 js/campfire-kit.js:46。
- MC 正典数值（饥饿 0-20、饱和度上限、各动作耗竭增量、0.5 拍回血/饿血节拍）应由 spec/research 定（docs 惯例：先 mc-*-research.md 对表，差异登记附录 B；conventions §1.12「移植参考机制须连伴生状态机制」——饥饿的伴生=饱和度/耗竭/回血/饿血四件，逐条决定移植与否）。

## 9. 纯核心先例（hunger-core 模板）

- **js/fluid-core.js**（头注释 L1-31=五要素范本）：`mkPolicy(BLOCKS)` 身份派生 + `mkSim(env)` 工厂（env=`{read, write, readLv, policy, params, ids, mixIds, w, h, d}` **零全局全参数注入**）→ sim.notifyEdit/activate/step(now, budget)/pending；事件清单返回；**零墙钟零随机，同编辑序必同终态**（确定性重放红线）。饥饿的刻账/耗竭步进若要确定性，这是形状模板。
- **js/daylight-core.js**（头注释 L1-18）：常量表 `DAYLIGHT`（L22-36，TICKS/CLOCK_STEP/折线键）+ 纯函数组全局名导出（advance/isNight/…）——「常量表+纯函数」最简形态；饥饿 0-20 轴+节拍折线可同式。
- **js/updraft-core.js**：`mkSim({read, solidOf})` → add/remove/query/count/clear（GLOSSARY.md:124-129）——「注册表+查询」形态，缝未注入全程容忍（Node 零炸）。
- **篝火线=最近完工的完整先例（强烈建议照抄其结构）**：
  - 纯核心 js/campfire-fx-core.js（观感状态单源，`mkCampfireFx(opts)` 句柄制，GLOSSARY.md:119-121）；
  - 装配 kit js/campfire-kit.js（头注释 L1-55）：`CampfireKit.mkCampfireLedger(opts)`——台账 Map + `tick(dt)` 20tps 量化整刻（fluidAcc 同款 guard=8）；**纯函数宿主在 js/adventure-core.js**（`advCampfiresStep/advCampfiresClean/advCampfireQuenchHit`，L2997-3005 一例）；**装载序双栖解析**（classic script 共享词法全局名直用 / Node 走 CJS 导出面，js/campfire-kit.js:52-55）；opts 全可缺省（Node 装具零炸）；
  - 消费方 js/modes/adventure.js（kit 实例装配 L927-963、update 喂 tick L5766-5768、放置钩挂 PlaceKit onPlaced L3718-3722、payload 侧账键 L270-272/L288-290）；
  - 配套：config `CAMPFIRE` 参数表 + GLOSSARY 三词条 + docs/campfire-spec.md + campfire-tickets.md + ADR 0017-0021 + test 三件（campfire-kit.test.js / campfire-fx-core.test.js / adventure 侧行为断言）。
- **饥饿同构映射**：hunger-core（纯核心：mkSim/mkPolicy 或常量表+纯函数；输入=动作事件与 dt，输出=纯数据意图 {hungerDelta, regen: bool, starve: dmg}）+ config HUNGER 表 + js/modes/adventure.js 接线（update 喂 tick、结算走 advEnvHurt/进食改 advEatPolicy）+ 可选 hunger-kit（若装配段够厚）。会话级运行时状态记得登记 `advSessionResets` 注册表（js/modes/adventure.js:111-128——「新会话归零」唯一登记处）。

## 10. 测试与守门

- **test/conventions.test.js 守什么**（实测清单）：kebab-case 文件名与后缀语义表（L29-44，后缀只许 -core/-registry/-kit/-levels/-icons/-worker）；`"use strict"` 首行 + `====` 五要素头注释存在（L46-53；五要素正文 docs/conventions.md §1.7 L98-122：模块名/一句话职责/interface/依赖/可测性，叙事段 ≤15 行）；**-core/-registry 必配同名单测**（L55-64）；文本卫生 LF/无 BOM/收尾换行/无尾随空白（L66-87，扫 js/css/test/docs+根文件——**.scratch 不在守门面**）；文档指针零死链（L96-121）；模式文件零直写玩家六绑定与滑翔旗标（L123-160）；怪物位移直写（L161-177）；假 DOM 工厂单一来源——test/ 禁自定义 mkEl，一律 require test/helpers/fake-dom.js（L247-306，工厂面清单见 helpers 头注释 L1-24）；GLOSSARY 词条计数双向对齐（L307+）。
- **npm test 全链**：`node --test`（package.json:8）跑 test/ 全量 102 件，含 **boot.test.js 全链冒烟**（test/boot.test.js:1-18：按 index.html 真实顺序在共享 vm 里执行全部脚本、MODES 影子清单上锁、竞技场部署冒烟——**新 js 文件必须同步 index.html script 行**，否则 boot 探不到或顺序错）。npm run lint = ESLint(google) + Stylelint + htmlhint（package.json:9）。
- **新增 -core 模块必须配**：① test/hunger-core.test.js 同名（conventions L55 守门即红）；② index.html 加 `<script src="js/hunger-core.js" defer>`（加载序在消费方之前；篝火先例 campfire-tickets.md:46-48「文件计数双向：新增 js 须同步 index.html script 行与 GLOSSARY 计数测试」）；③ GLOSSARY 新词条（§1.8 判据：跨模块/有别名/层名）。
- **vm 装载规约**（conventions §7.1）+ 假 DOM（§7.2）；探险 harness 形态：test/adventure-mode.test.js:1-45——假 doc + vm 共享 context 装真引擎件（config/voxel/scene-kit/items-core/equipment-core/item-use-registry/inventory-core/craft-core/drops），模式层 fake 注入 replace-don't-layer；**harness 自铺玩家状态桩含 setFly 镜像桩**（docs/player-state-seam-design.md:96-97）——hunger 若动 voxel.js，此 harness 与 voxel.test.js 垫片都要过。
- 红基线红因分类留痕（§7.4）与 .scratch 工件口径（§7.7）：`node xxx.js` 式单链复现脚本放 .scratch（先例 .scratch/campfire/*、run-green.js）。

## 11. 模式清单与波及面

- **mode-registry.js 八行**（js/mode-registry.js:24-33）：arena（竞技场）/ focus / math / robot（三训练营）/ build（建造）/ tank（坦克演习场）/ adventure（探险，enter:true）/ showroom（体验馆，dev:true）。三重命名断言 test/mode-registry.test.js。**饥饿只挂 adventure，注册表零改动**。
- **共享文件与波及面**：
  - `js/voxel.js` physics + `js/main.js` 帧循环 + `js/input.js`（keys/touchSprint）= **全模式共享**。饥饿 tick 只进 adventure.update → 其他模式零影响；**疾跑门控是唯一必须开缝的引擎点**（见 §6）——不做注入缝而裸读探险状态 = 波及建造/竞技场/坦克且违分层。
  - `js/mode-kit.js` 若加 hungerbar 件：全模式加载但按需使用（mkBubbleBar/mkArmorBar 同款现状，零影响）。
  - `js/items-core.js` food 字段语义若改（回血→回饥饿）：**波及所有持食物路径**——focus 训练营奖励发 apple/bread（js/focus-levels.js:260-264）、math 奖池（js/math-levels.js:618-625）、探险掉落表（js/adventure-dims-core.js、js/config.js drop）。**安全方向：保留 food=回血语义并新增 `nutrition` 字段，或 hunger 制下 food 全链改语义（spec 拍板+全消费面走查）**。item-hint-registry 键集必须与 ITEMS 全键一致（GLOSSARY.md:192 守门）——新增物品字段不触发，新增物品才触发。
  - 体验馆：showroom.js 薄包装复用探险壳（js/modes/showroom.js:177-181 hud 包层、:192 pEnt getter）——饥饿经 advProfile 缝/篡改 payload 分叉，壳零改动。
- **零影响验证口**：test/boot.test.js（全模式装载）、各模式 test（arena-core/tank-mode/robot-world/showroom-mode 等）、test/world-integrity.test.js。

## 12. docs 惯例

- **spec 体例**（docs/campfire-spec.md:1-55）：标题「<特性> · 可施工规格（<topic>-spec）」；头引言块（`>` 生命周期=施工期工件；依据链 `.scratch/<topic>/interview.md`（拍板权威，⭐=PO 改推荐）→ ADR → research → spec；状态行）；§1 概述与**验收锚置顶**（具象画面一段）；§2 范围声明（2.1 范围内编号清单 / 2.2 范围外**表格**：不做项|依据）；§3 功能块（每块含验收标准）；§4 时钟语义（本项目口径：20tps 整刻游戏钟、零墙钟）；§5 UI；§6 红线登记（§6-1…编号）；整体验收口径=npm test 全绿（含规范守门）+ lint 零错 + `node server.js` 手工走查验收锚。
- **tickets 体例**（docs/campfire-tickets.md:1-50）：标题「<特性> · 票据」；头引言（spec 链接/ADR/拍板权威/集成分支=本 worktree）；「解票须知」（核 blocking edges/数值微调不判需求变更·规则形状钉死/纪律三件：worktree+建图谱+npm 独立装/收尾 npm test+lint）；「守门测试口径（全工单统一声明）」（配方计数断言/文件计数双向/音频扫描登记先于调用）；票号 `T-<缩写><序号>`（T-C1…）带 blocked-by，frontier=无未完成依赖的票。
- **文档三段式**（conventions §1.11 L153-162）：research → plan → design；不可逆决策进 `docs/adr/NNNN-<slug>.md`（**编号单调不复用，现存最大 0028**——`docs/adr/` ls 实测；hunger 改「食物=回血」语义、或饥饿参数进档策略若判不可逆，挂 0029 起候选）。完工 spec/tickets 不删，头加「已完工—权威后继」行。
- 拍板工作区：`.scratch/<topic>/`（campfire 先例 interview.md；本特性即 `.scratch/hunger/`，已建）。

---

## 附：拆票方向速览（供 scrum-master 参考，非拍板）

1. **spec/interview 票**：0-20/饱和/耗竭三值形状、food 字段语义（改 vs 双字段）、疾跑门控缝形、体验馆/dev 政策、进档三键——拍板权威 .scratch/hunger/interview.md。
2. **hunger-core + config HUNGER 表 + 同名单测**（纯核心，零依赖先行，可与 1 并行起草）。
3. **探险接线票**：update 喂 tick + advEnvHurt 回血/饿血 + advEatPolicy 改造 + payload 四点（payload/defaults/encode/decode/init）。
4. **疾跑门控票**：voxel.js 缝 + 单测 + 四模式物理回归。
5. **HUD 票**：mkHungerBar（mode-kit 或独立）+ css + advHudLines 行 + 安静档。
6. **文档收尾**：GLOSSARY 词条、index.html script 行、boot/守门全绿、（若判不可逆）ADR。
