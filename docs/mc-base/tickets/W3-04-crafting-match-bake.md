# W3-04 合成匹配核心 + 烘焙（recipe / 标签 / icon / gui 贴图 / 字体源）+ crafting 基场景
> 依赖：W3-01（屏幕段）、W3-02（`rules.json` 先合入）· 预估 2.0 d · 上游：m1-w3-plan §1.4 / §1.6、spec-v0.1 §2.2 M1-09、§5.1（jar `recipe/` / tags / 1.21.2+ 原料格式）、API §3.2（`match`）、§3.12（打包表 S-17）、§3.13（McRecipe / McItemDef）、§4.2、§6 T1 / T4；B2 §5 + 实现要点；S-11 · 对应验收 A4 · 写域 = B 线 · **本计划唯一 API 变更票**

## 目标
`Mc.recipes.match` 补齐标签 / 无序 / 候选序（2×2 与 3×3 同一函数）；VanillaPack 从 jar `recipe/` 烘焙配方表 + 物品标签 + 物品图标 + HUD 贴图 / 字体源文件；`crafting_base.tscn` 与两屏共用的合成消耗逻辑；"第一天"15 条配方 headless 全通。本票加 `McItemDef.icon`（D 53 → 54）并同步登记表与 API 文档（计划 §1.6 逐字）。

## 契约
1. `mc_recipes.gd`（4 成员不变）：`match` 按计划 §1.4 重写内部：裁剪 → 包围盒尺寸相等 → 逐格 `_cell_ok(stack, key_str)`（`"#ns:tag"` → `Mc.items.in_tag(StringName(tag)).has(stack.item_id)`；否则 `String(item_id) == key`）→ 再试水平镜像；随后遍历 `CRAFT_SHAPELESS`：非空格与 `ingredients` 回溯配对（tag 成分可配任一成员，每格只用一次）；候选序 shaped 先、各按注册序；`register` 删除"`#` 标签键永不匹配"的 warning；`_from_dict(d: Dictionary) -> McRecipe`（字段 `kind / pattern / key / ingredients / result_id / result_count / input / xp / cook_ticks`；缺 `result_count` = 1；`pattern` → `PackedStringArray`、`key` 键为单字符 String、值为 String、`ingredients` → `Array[StringName]`）。
2. `mc_packs.gd` `_register_data`：`recipes/*.json` → `Mc.recipes._from_dict` → `register`；新 kind `tags`（`tags/*.json`：Array of `{"tag": String, "ids": [String]}` → `Mc.items.register_tag(StringName(tag), ids)`，归属本包自动回滚）；未知 kind 的 warning 文案更新为"W3 起支持 blocks / items / recipes / tags"。
3. `mc_item_def.gd`：`@export var icon: Texture2D`；`mc_items.gd` `_JSON_FIELDS` 加 `"icon"`，`_from_dict` 对 String → `load(path)`（缺 / null 不报）；`godot/api_registry.json`：`version "0.1.4"`、McItemDef `fields` 加 `"icon"`、`totals.fields` 53 → 54；`docs/mc-base/engine-api-v0.1.md` 四处按计划 §1.6 逐字改（**本票唯一允许的设计文档改动**）。
4. 烘焙器 `godot/tools/bake-vanilla-recipes.mjs`（Node ≥ 20 零依赖，风格照 `bake-vanilla-blocks.mjs`）：输入 `raw/recipe/*.json` + `raw/tags/item/*.json`；输出 `packs/vanilla/recipes/vanilla_recipes.json`（Array[Dictionary]）：`crafting_shaped` → `kind "CRAFT_SHAPED"`（`pattern` 原文；`key` 值为 `"#tag"` 字符串或 `{"tag"}` / `{"item"}` 对象 → 归一为 `"#ns:tag"` / `"ns:id"`）· `crafting_shapeless` → `"CRAFT_SHAPELESS"`（`ingredients` 字符串数组）· `smelting` → `"SMELT"`（`input`、`result_id`、`result_count`、`xp: 0`、`cook_ticks: 200`）· 其余类型（`crafting_special_*` / `crafting_transmute` / `blasting` / `smoking` / `campfire_cooking`）跳过计数；原料含未知形式 → 跳过 + 计入 `unknown_ingredient` 并写 `.scratch/mc-engine/recipes-skipped.md`；`result` 取 `{"id", "count"}`。同时输出 `packs/vanilla/tags/vanilla_item_tags.json`（`[{tag, ids}]`，只保留 `minecraft:` 命名空间）；`--verify`：重算 sha1 比 `bake-manifest.json`（追加两件）并打印 `{shaped, shapeless, smelting, skipped}`，四者之和 ≠ 1370 → exit 1。
5. `bake-vanilla-blocks.mjs` 扩展：物品表每项加 `icon`（`textures/item/<name>.png` 存在 → `"res://packs/vanilla/textures/item/<name>.png"`；`place_block != ""` 则取 `textures/block/<place_block 名>.png`）；方块表 `crafting_table` 加 `"screen": "crafting"`、`furnace` 加 `"screen": "furnace", "inventory_size": 3`（`_JSON_FIELDS` 已含两字段）。`import-vanilla.mjs` 条目集加 `assets/minecraft/textures/gui/**` 与 `assets/minecraft/font/**`，产物拷到 `packs/vanilla/textures/gui/**`（去 `assets/minecraft/textures/` 前缀）与 `packs/vanilla/font/default.png`（去 `assets/minecraft/font/` 前缀）；`raw-manifest.json` 与 `test/mc-engine/vanilla-raw.test.js` 的计数同步。
6. `packs/vanilla/manifest.json` `data` 加 `"recipes": "recipes/*.json", "tags": "tags/*.json"`（标签由 glob 自动登记，`vanilla_pack.gd` 不加代码）。
7. `internal/hud/hud_crafting.gd`（无 `class_name`）：`setup(craft_inv: McInventory, width: int, result_inv: McInventory, player_inventory: McInventory)`；订阅 `craft_inv.changed` → `recipe = Mc.recipes.match(<width² 个 get_slot>, width)` → `result_inv.set_slot(0, recipe ? Mc.items.stack(recipe.result_id, recipe.result_count) : 空栈)`；订阅 `result_inv.changed` → 结果格由非空变空（取走）→ `consume()`：每个非空合成格 −1 → `Mc.events.emit(&"recipe_crafted", [_recipe, _recipe.result_count])`；结果格 `interaction_mode = 1`（只拿）；`unbind()` 断连接（回包由 `hud_screen.gd` 做）。
8. `public/hud/crafting_base.tscn`：根 / 脚本同 `inventory_base.tscn`（`screen_id = &"crafting"`）：`Craft`（3×3，临时 `McInventory(9)`）→ `Result`（1）→ `Main` → `Hotbar`；`inventory_base.tscn` 的 `Craft` / `Result` 接 `hud_crafting.gd`（width 2）；`hud_screen.gd` 在 `bind` 末尾建 `hud_crafting`、`unbind` 前断开。
9. 第一天 15 条 = B2 §5 表前 15 行（木板 · 木棍 · 工作台 · 木镐 · 石镐 · 木斧 · 石斧 · 木锹 · 石锹 · 木剑 · 石剑 · 熔炉 · 火把 · 箱子 · 面包）；第 16 行打火石为加分用例（双材料无序）。

## 验收
1. `node godot/tools/import-vanilla.mjs` → `node godot/tools/bake-vanilla-blocks.mjs` → `node godot/tools/bake-vanilla-recipes.mjs` 三者 exit 0；三者 `--verify` exit 0；recipes 打印四计数且和 = 1370；`vanilla_items.json` 31 项全有 `icon` 且文件存在；`vanilla_blocks.json` 的 `crafting_table.screen == "crafting"`、`furnace.inventory_size == 3`。
2. `npm test` 全绿：T1 D 54（`api_registry.json` 与 `engine-api-v0.1.md` §0 表逐行同步）；T2 vanilla 零命中；T3；`vanilla-raw.test.js` 新计数；`bake-vanilla-blocks.mjs --verify`。
3. `GUT(res://tests/unit/test_recipes_match.gd)`（加载 vanilla）：15 条逐条构造 grid（按 B2 §5 图案放 `Mc.items.stack`；`P` = `oak_planks`、`S` = `stick`、`C` = `cobblestone`、`K` = `coal`、`W` = `wheat`（未注册亦可））→ `match(grid, 3 | 2).result_id` 逐条相符；镜像：木斧 `["PP","PS",".S"]` 水平翻转仍中 `wooden_axe`；无序：火把 `stick + coal` 任意两格 → `torch`、`result_count == 4`；标签：`Mc.items.in_tag(&"minecraft:planks").has(&"minecraft:oak_planks")`；2×2 放木镐图案 → null；面包 → `bread`；工作台 2×2 → `crafting_table`；反例：空 grid → null、木镐少一棍 → null、`cobblestone` 换 `dirt` → null；候选序：用 `test` 协议注册一对同 grid 的 shaped + shapeless → 回 shaped。
4. `GUT(res://tests/unit/test_crafting_screen.gd)`（grabbed 实例在树）：`crafting_base.tscn.bind(null)` → 桥放 3×3 木镐图案 → 下一帧 `Result.get_item_at_position(0, 0).count == 1`；`Result._grab_stack(0, 1)` → 合成格每格 −1、`recipe_crafted` 载荷 `[McRecipe, 1]`（成员变量接）、结果格空；`Result` 视图 `_quick_transfer_anywhere`（白盒）→ 玩家背包出现 `wooden_pickaxe`；合成格剩 `stick ×2` 时 `unbind()` → 回包；`inventory_base.tscn` 2×2 放 `PP/PP` → 结果 `crafting_table`。
5. 集成：世界放 `crafting_table`（vanilla def），玩家面向它 `mc_use` → 栈顶 `screen_id == &"crafting"`。
6. 票尾 `## 实测记录`：四计数、跳过清单路径、SP-3 计时（加载 `vanilla_recipes.json` + 构造 McRecipe 的 ms，单帧 > 100 ms 则上报）、偏差。

## 不要做
- 不做配方书 / 自动补格；不做 Shift 连续合成到材料耗尽（M1 一次一组）；不做烧炼实装（SMELT 只入表，`smelt_result` W5–6）；不做 blasting / smoking / campfire；不做等距方块图标；不做箱子 UI。
- 不改 15 条配方数据凑过；不在引擎写任何配方 / 物品 id / 烧炼数值；不改 A 线文件（`hud_screen.gd` 只按契约 8 加两处调用）；不动 `addons/**`。

## 提示
- jar 1.21.4 格式：`key` / `ingredients` 值可能是 `"#minecraft:planks"` 字符串或 `{"tag": …}` / `{"item": …}` 对象（两者都收）；`pattern` 行内空格 = 空位；`result` 为 `{"id", "count"}`（1.21.2+ 无 `item` 键）。
- 文件名排序 = 注册序（`_collect_data` 已 sort）；`Mc.items.in_tag` 只返回已登记 id（`vanilla_items.json` 的 `tags` 全空 ⇒ 标签全靠 tags 表）；`Mc.items.stack` 不校验 id 存在 ⇒ 面包 / 箱子可 headless 匹配。
- `icon` 路径一律 `res://` 正斜杠；`.scratch/mc-engine/recipes-skipped.md` 新建只追加；改 `api_registry.json` / 新 `class_name` 字段后先 `--import` 再跑 T1。
- `hud_crafting` 的 `match` 用 `get_slot` 快照（Array[McStack]），别传桥里的 ItemStack；结果格只拿：`interaction_mode = 1`。
- `vanilla-raw.test.js` 计数表在文件顶部常量，改后跑 `node --test test/mc-engine/vanilla-raw.test.js`。

## 实测记录
- 三烘焙器 exit 0、三者 `--verify` exit 0；recipes 四计数 `{shaped:655, shapeless:277, smelting:71, skipped:367}` 和 = **1370**（unknown_ingredient 0）；跳过清单 `.scratch/mc-engine/recipes-skipped.md`（367 行，全为 stonecutting/special/transmute/smithing/blasting/smoking/campfire 类型跳过）。
- `vanilla_items.json` 37 项（31 + W2-04 补数 6，未抹）全有 icon 且文件存在；`crafting_table.screen=="crafting"`、`furnace.screen=="furnace"` + `inventory_size==3`；gui 545 / font 7 已抽至 packs（raw-manifest + vanilla-raw.test.js 同步）。
- SP-3：JSON.parse 4 ms + 1003 条 McRecipe 构造 4 ms = **8 ms** ≪ 100 ms，不拆表。
- `GUT(test_recipes_match.gd)`：15 条全通（含产物数）+ 镜像斧 / 木炭火把 / 标签 in_tag / 2×2 木镐 null / 面包 / 工作台 / 反例（空格 / 缺棍 / 换 dirt）/ 候选序（shapeless 先注册仍回 shaped）。`GUT(test_crafting_screen.gd)`：3×3 → 结果、取走 −1 + `recipe_crafted:[McRecipe,1]` + 补新栈、`_quick_transfer_anywhere` 入背包、剩 stick×2 unbind 回包、背包屏 2×2 → 工作台，全绿。
- `node --test test/mc-engine/*.test.js`：T1 D 54 / T2 / T3 / vanilla-raw / 模块头（本票文件）绿；GUT 182/192 过——余 10 红全在 W3-03 / W2-06 在途文件（test_t4_trial_pack、test_events_hooks、test_item_entity、test_xp_orb、bench_web.gd 模块头），非本票写域。
- 偏差：① jar key/ingredients **数组多物品形态 63 处**（火把 X=煤|木炭 等含第一天配方）不按"未知形式跳过"，归一为合成标签 `#minecraft:_bake/<sha1-8>`（随 tags 表登记，卸包自动回滚）；② 标签嵌套 `#引用`（`*_tool_materials`=#planks）烘焙时递归展开，否则镐斧锹剑全不中；③ 候选序实现为**两遍扫**（单循环下 shapeless 先注册会抢先返回）；④ 取走消耗改**帧尾 deferred**（结果桥 push 回调内同步补栈被桥 `_busy` 守卫丢弃，镜像失真，实测 4.7.2）；⑤ crafting_table/furnace jar 无同名方块贴图，icon 回退 `<name>_side`/`_front`；⑥ 箱子图案按 jar 用木板（B2 §5 的 C 是笔误，verification #5）；⑦ SMELT `xp:0` 照票面（jar experience 未烘，W5–6 再取）；⑧ 集成验收 ⑤（use_block 开屏）依赖 W3-03 use 流程，待其收口后联测。
- 未决：无（本票写域内全绿）。

## 集成收口（2026-12-04）
- 集成验收 ⑤（use 开屏）联测完成：依赖的 W3-03 `_try_use` 四段流程已收口，`test_t4_trial_pack.test_container_and_use_block_hook`（四参 `use_block` 赢家 + unload→重载恢复）与 `test_container.gd` ④（use 开屏 furnace）/ ⑤（潜行不开屏）/ ⑥（钩子消费→不放置）在全量 GUT 中同绿，本票 crafting 屏用例（`test_crafting_screen.gd` / `test_recipes_match.gd`）不受名守卫与 `Mc.game.player` 注入切换影响。
- 遗留项四名守卫适配核查：本票测试事件/配方名均带 `ns:` 前缀或为 `recipe_crafted` 等表内名，零改动。
- 实测：GUT 全量 192/192 绿（前次余 10 红已清：test_t4 / test_events_hooks / test_item_entity / test_xp_orb）；`npm test` 仅余 W2-06 在途 `godot/app/bench_web.gd` 模块头一红（非本票写域）。
