# W2-01 方块 / 物品注册表数据化 + VanillaPack 建包 + 规则表
> 依赖：W1-04（hooks / rule）· 预估 1.5 d · 上游：m1-w1-plan §1.10 / §1.11、spec §2.1 / §5.1（minecraft-data 3.117.0 + jar tags；硬度不在 jar）、engine-api §3.2 / §3.12 / §3.13 McBlockDef 19 字段、mc-canonical-verification V#1 / #6 / #7 / #29 / #30 · 对应验收 A8

## 目标
离线烘焙器把 minecraft-data `blocks / items / blockCollisionShapes` + jar `tags/block` 变成 VanillaPack 的**打包表**（`.json` 以 `JSON` 资源加载，S-17），`McPacks` 识别 Array[Dictionary] 逐条构造 `McBlockDef / McItemDef`；建 `packs/vanilla/manifest.json` + `vanilla_pack.gd`（`_setup` 注册 `rule` 表 = 计划 §1.10 的原版值）。 hardness / 工具速度·耐久等 1.21.4 jar 没有的数值全部来自数据表与补数表，**引擎零原版数字**。

## 契约
1. `godot/tools/bake-vanilla-blocks.mjs`（Node ≥ 20，零依赖，`--verify` 比对 `packs/vanilla/bake-manifest.json` 的 sha1）：输入 `godot/packs/vanilla/raw/minecraft-data/{blocks,items,blockCollisionShapes}.json` + `raw/tags/block/*.json` + `godot/tools/vanilla_tool_table.json`（补数：V#29 阶表 木 0/59/2 · 石 1/131/4 · 铁 2/250/6 · 钻 3/1561/8 · 合金 4/2031/9 · 金 0/32/12；V#30 攻速剑 1.6 / 镐 1.2 / 锹 1.0 / 斧 0.8–1.0；V#1 速度；attack_damage 取 items.json 有则用之）。输出 `godot/packs/vanilla/blocks/vanilla_blocks.json`、`items/vanilla_items.json`（均为 Array[Dictionary]）。
2. 方块子集 `BLOCK_SUBSET`（≥ 40，含 M1 第一天全部 + §9.1 用到的）：stone dirt grass_block cobblestone oak_log oak_leaves oak_planks sand gravel water bedrock coal_ore iron_ore copper_ore gold_ore diamond_ore redstone_ore lapis_ore emerald_ore obsidian crafting_table furnace torch oak_sapling short_grass dead_bush dandelion poppy blue_orchid allium oxeye_daisy cornflower lily_of_the_valley glass sandstone clay ice snow_block mossy_cobblestone coal_block iron_block gold_block diamond_block bookshelf tnt。**跳过 `minecraft:air / cave_air / void_air`**（引擎空气 = `def_id` 为空，W1-03 口径）。
3. 字段映射（blocks.json → McBlockDef）：`id`（`minecraft:<name>`）· `hardness`（基岩 −1、火把 0、水 100）· `blast_resistance = resistance` · `light_opacity`：`transparent == false` → 15，水 / 树叶 / 冰 → 1，玻璃 / cross 植物 / 火把 → 0 · `light_emission = emit_light`（火把 14）· `light_emission_lit`：熔炉 13，其余 −1 · `is_fluid`：水 · `is_replaceable = replaceable` · `support`：火把 / 树苗 / 花 / 草丛 / 枯灌木 → `floor`，其余 `none` · `hitbox`：`blockCollisionShapes` 键 `full` → `full`，`empty` → `none`，其他键（台阶 / 楼梯等）本票不收 · `render_kind`：cross 植物与火把 → `cross`，水 → `cube`（decor），其余 `cube` · `visual` null · `variants` [] · `tint`：草 / 树叶 true · `properties`：furnace `{facing: [north, south, west, east], lit: [false, true]}`、oak_log `{axis: [x, y, z]}`、torch `{attach: [floor, wall]}`，其余 `{}` · `tags` = jar `tags/block/*.json` 中含该 id 的全部标签（`minecraft:` 前缀保留）· `sound_group` = blocks.json `material` 归一到 stone/wood/grass/gravel/sand/glass/cloth/snow。物品子集 `ITEM_SUBSET`（≥ 16）：木 / 石 / 铁 / 钻 镐、斧、锹、剑 + stick coal charcoal oak_log oak_planks cobblestone dirt crafting_table furnace torch apple bread raw_iron diamond flint；`tool = {type, tier, speed, attack_damage, attack_speed}` 与 `durability` 取补数表；`place_block` = 同名方块 id；`max_stack` 工具 1 其余 64；`food` 面包 (5, 6) 苹果 (4, 2.4)。
4. `godot/packs/vanilla/rules/rules.json`（手写，内容 = 计划 §1.10 右列全部原版值，键名逐一相同；文件头 `_source` 字段列 V# 编号）；`godot/packs/vanilla/vanilla_pack.gd`（`extends McPack`，类名不以 Mc 开头）：`_setup()`：`var rules: Dictionary = (load("res://packs/vanilla/rules/rules.json") as JSON).data` → `Mc.hooks.set(&"rule", func(name: StringName, default: Variant) -> Variant: var k := String(name); if rules.has(k): return rules[k]; push_warning("vanilla: 未知 rule " + k); return default)`；`break_ticks / block_drops / can_edit / xp_reward` 在 W2-04 加。`manifest.json`：`{"id":"vanilla","version":"1.21.4","api":"0.1","priority":-1000,"depends":[],"entry":"vanilla_pack.gd","data":{"blocks":"blocks/*.json","items":"items/*.json"}}`。
5. `McPacks._register_data` / `McBlocks` / `McItems`（W0-05 文件上改）：glob 命中 `.json` → `ResourceLoader.load` 得 `JSON` → `data` 须为 Array → 每项 `McBlocks._from_dict(d) -> McBlockDef` / `McItems._from_dict(d) -> McItemDef`（`@export` 字段逐一赋值；`Vector2` 字段接受 `[x, y]`；缺字段用类型缺省并 `push_warning`）；`.tres` 路径不变。T1：下划线方法不计成员。
6. `.gitignore` 不变（`raw/` 已忽略；`blocks/ items/ rules/` 与 `bake-manifest.json` 入库）。`api_registry.json` 不改。

## 验收
1. `node godot/tools/bake-vanilla-blocks.mjs` → 生成四件 + `bake-manifest.json`；再跑 `--verify` → exit 0；改坏一个 sha1 → exit 1（还原后再 exit 0）。
2. `--import` 零错误；`npm test` 全绿：T2 对 `packs/vanilla/**` 零命中（`load()` 合法；无 `FileAccess / user:// / _Mc`）；t4-structure 的 P-18 前缀检查对 vanilla `.json` 的 `id` 通过（全部 `minecraft:`）；T1 不变；T3 不变（引擎无新字面量）。
3. `GUT(res://tests/unit/test_vanilla_pack.gd)`：`Mc.packs.load("res://packs/vanilla")` → `has(&"minecraft:stone")` 等 ≥ 40 方块、≥ 16 物品；硬度：泥土 0.5 / 石 1.5 / 黑曜石 50 / 基岩 −1 / 火把 0 / 水 100 / 橡原木 2.0；`in_tag(&"minecraft:replaceable")` 含水、草丛，不含任何花、树苗、火把；`mineable/pickaxe` 含石 / 煤矿；`needs_iron_tool` 含钻矿 / 红石矿；`needs_diamond_tool` 含黑曜石；火把 `support == floor`、`light_emission == 14`、`hitbox == none`、`render_kind == cross`；熔炉 `light_emission_lit == 13`；水 `is_fluid && is_replaceable`、`light_opacity == 1`；木镐 `tool == {type: pickaxe, tier: 0, speed: 2, …}`、`durability == 59`、`max_stack == 1`；钻镐 `speed == 8`、`tier == 3`；`Mc.items.stack(&"minecraft:stick", 99).count == 64`；`Mc.hooks.get(&"rule")` 有效且 `rule("gravity", 0) == 0.08`、`rule("jump_velocity", 0) == 0.42`、`rule("reach_block", 0) == 4.5`、`rule("item_despawn_ticks", 0) == 6000`、`rule("nope", 7) == 7`；`unload` 后 `has(&"minecraft:stone")` 为 false、`rule` 回缺省。
4. 票尾 `## 实测记录`：方块 / 物品计数、两表体积、T2 输出摘要。

## 不要做
- 不解析 blockstates / models / 贴图（W3 渲染票）；不导出 `minecraft:air`；不做配方 / 实体 / 战利品表（W2-04 只做精简掉落）；不写任何硬度 / 速度 / 耐久字面量进 `mc_engine/`。
- 不改 `McBlockDef / McItemDef` 字段数（19 / 8）；不新增公开成员（`_from_dict` 带下划线）；不用 `FileAccess` 读 json（走 `ResourceLoader`）。
- 不升级 minecraft-data 版本（锁 3.117.0 / 1.21.4，P-05）。

## 提示
- blocks.json 里 `transparent` / `filter_light` 字段名以实际文件为准（先 `node -e` 打印一条看键名）；`short_grass` 在 1.21.4 已替代旧 `grass`，以文件为准。
- `JSON.stringify` 输出用 2 空格缩进便于 diff；`.json` 文件进 `res://` 会被 Godot 当 `JSON` 资源导入——不要放进 `raw/`（有 `.gdignore`）。
- `ResourceLoader.load("res://…/x.json")` 在 headless 可用；若 4.7.2 对 `.json` 导入需 `--import` 一次，先跑。
- `in_tag` 返回 `Array[StringName]`：`Mc.blocks.in_tag(&"minecraft:replaceable")`。
- 日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（完成后填：计数 / 体积；T2 摘要；偏差；≤ 15 行）
- 2026-12-03 实现：方块 45 / 物品 31（契约 2/3 子集全收，跳过三种 air）；blocks/vanilla_blocks.json 26,493 B · items/vanilla_items.json 7,529 B · bake-manifest.json 474 B。
- 验收 1：`node godot/tools/bake-vanilla-blocks.mjs` exit 0（45+31 四件指纹）；`--verify` exit 0；篡改 blocks sha1 → exit 1；重烘焙还原 → exit 0。
- 验收 2：`--import` exit 0 零解析错误；`node --test test/mc-engine/*.test.js` = 29 tests / 28 pass / 0 fail / 1 skip；`npm test` = 3431 tests / 3429 pass / 0 fail / 2 skip exit 0；T2 对 packs/vanilla/** 零命中；T1 不变（`_from_dict` 带下划线）；T3 不变（mc_engine 无新字面量，白名单内）。
- 验收 3：`GUT` 全量 = 15 脚本 80 测试全过（Asserts 181,989）；test_vanilla_pack.gd 6 用例：45 方块 / 31 物品命中、硬度 7 值断言、replaceable 含水+草丛不含花/树苗/火把、mineable/pickaxe·needs_iron/diamond_tool、火把 floor/14/none/cross、熔炉 lit 13、水 fluid+replaceable+opacity 1、木镐 tier0/speed2/dur59/max1、钻镐 speed8/tier3、stick×99→64、rule 5 断言 + unload 回滚全过。
- 偏差 1：「生成四件」口径取 bake 产物两表 + 指纹刷新；rules.json / manifest.json 按契约 4 手写入库，其 sha1 纳入 bake-manifest 参与 --verify。
- 偏差 2：blocks.json 无 `replaceable` 键 → is_replaceable 从 jar tags/block/replaceable.json 派生（与 V#7 口径一致）；sound_group 的 blocks.json `material` 是工具材质非音效材质 → 子集按方块名定点映射 8 组 + material 兜底。
- 偏差 3：mc_packs.gd glob 解析重构（`**/*.tres` 旧口径保持兼容，`*/*.json` 单层新口径）；recipes 不支持 JSON 表。
- 坑：.mjs 头注释内 `**/` 会提前闭合块注释；GUT 无 assert_ge/assert_bool（后者坑了并行 W1-05 一阵）；Windows PowerShell 5.1 读 UTF-8 无 BOM JSON 会乱码，篡改测试改用 node 做。
