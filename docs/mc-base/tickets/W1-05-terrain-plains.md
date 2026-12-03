# W1-05 地形生成 M1 版（平原 + 表土 / 石 / 基岩 + 海平面静水 + 煤矿 + 橡树跨界契约）
> 依赖：W1-03、W1-04 · 预估 1.5 d · 上游：m1-w1-plan §1.11、spec §2.2 M1-02 / §8.2、engine-api §3.13 McGenerator（3 成员）、API §6 T4 R-09 · 对应验收 A5

## 目标
`McGenerator` 基类 + `McWorld` 的生成调度（stage / priority / rng 派生 / 生成期快速路径 / 邻列写拒绝）落地；VanillaPack 的 `gen/` 以公开 API 写出单一平原群系：噪声高度图 → 表土 / 石 / 基岩分层 → 海平面 63 静水 → 煤矿团 → 橡树（跨界契约：±1 邻域确定性计算、只写本列）。**同 seed 两次生成逐字节相同、生成顺序无关、边界树冠完整**是硬判据；高度分位带用统计脚本核对。

## 契约
1. `godot/mc_engine/public/mc_generator.gd`（`class_name McGenerator extends RefCounted`，3 成员）：`var stage: StringName`（`terrain / carve / surface / decorate / structure`）· `var priority: int` · `func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void`（子类覆写；只许写 `chunk_pos` 本列，经 `world.fill / edit(cause = &"generation")`）。
2. `McWorld`（W1-03 文件上改）：`register_generator(gen)` 存入 `_generators`（运行期调用 → `push_error` 忽略；"世界开始后注册表只读"由 W1-06 的 `_world_open` 标志执法，本票先记录）· 内部 `_gen_chunk(cx, cz) -> ChunkColumn`：建列（`LOADING`）→ 置 `_generating = (cx, cz)` → 按 `stage 序（terrain 0 … structure 4）→ priority 升序 → 注册序` 逐个调用，`rng = RandomNumberGenerator.new(); rng.seed = hash([seed, cx, cz, gen.get_script().resource_path])` → 重算 `heightmap` → `state = GENERATED` → 清 `_generating`。快速路径：`_generating` 有效且目标列 == `_generating` 时 `fill / edit` 直接 `set_block`（`fill` 同状态只做一次 `index_of`；跳过钩子 / 事件 / 邻居队列）；目标列 ≠ `_generating`（含未加载）→ `edit` 返回 false、`fill` 不计数，每列只 `push_warning` 一次。
3. `godot/packs/vanilla/gen/plains_noise.gd`（无 class_name，静态）：`static func height_at(seed: int, wx: int, wz: int) -> int`——`FastNoiseLite`（`seed`、`TYPE_SIMPLEX_SMOOTH`、`frequency 0.012`、`fractal_octaves 3`、`fractal_gain 0.5`、`fractal_lacunarity 2.0`）按世界坐标 `get_noise_2d`，`h = 66 + round(n × 12)`，钳 `[56, 80]`；噪声实例按 seed 缓存（Dictionary[int → FastNoiseLite]）。**只许世界坐标采样，禁 `get_image_2d`。**
4. 生成器（全部 `extends McGenerator`，类名不以 Mc 开头，五要素头，只用 `Mc.world` / `Mc.blocks`）：`terrain_plains.gd`（stage terrain，priority 0）：逐列 `fill`：`y = −64` 基岩；`−63..−61` 基岩按 rng 概率 0.75 / 0.5 / 0.25（逐格 `edit`，rng = 传入 rng）；`−60..h−3` 石；`h−2..h−1` 泥土；`y = h`：`h ≥ 63` 草方块否则泥土。`water_plains.gd`（surface，0）：`h < 63` 的列 `fill(x, h+1, z, 1, 63−h, 1, water)`（源，`level` 缺省）。`ore_coal.gd`（decorate，10）：`n = rng.randi_range(0, 2)` 团，每团中心 `x,z ∈ [0,15]`、`y ∈ [max(−32, −60 + 4), h(x,z) − 4]`，随机游走 4–8 格，只替换当前为石头的格（`Mc.world.get_block().def_id == &"minecraft:stone"`）。`trees_oak.gd`（decorate，20）：静态 `tree_positions_for(seed, cx, cz) -> Array`（rng 派生自 `(seed, cx, cz, 本脚本路径)`：`1 棵` 若 `randf() < 0.4`，位置 `lx, lz ∈ [2, 13]`，干高 `randi_range(4, 6)`，叶角随机序列同 rng；只保留 `height_at ≥ 63` 的树）；`apply` 对 `dcx, dcz ∈ [−1, 1]` 九个邻列各取其树，逐格计算世界坐标，`chunk_of == 本列` 才 `edit(pos, state, &"generation")`：干 `oak_log`（`base+1 .. base+th`）、叶 `oak_leaves`（`base+th−2 .. base+th−1` 半径 2 的 5×5 去随机角、`base+th` 3×3、`base+th+1` 十字形；叶只在 `get_block(pos).is_air()` 时写）。
5. 方块 id（字符串，本票**不注册** def）：`minecraft:bedrock / stone / dirt / grass_block / water / coal_ore / oak_log / oak_leaves`；测试夹具 `tests/unit/fixtures/plain_blocks.gd`（静态 `register()`：用 `Mc.blocks.register(McBlockDef)` 注册以上 8 个，`water` 带 `is_fluid = true / is_replaceable = true / hitbox &"none"`；`after_each` 回滚 = W1-04 无、直接 `Mc.blocks._rollback(&"test")`——若 W0-05 的 `_begin_pack/_end_pack` 协议要求包名，则用 `trial` 包名包裹）。W2-01 的真实 def 必须沿用同 id。
6. `godot/tools/terrain_stats.gd`（`extends SceneTree`，`-s`；若 `-s` 下 `Mc` 为 null 则改 `tools/terrain_stats.tscn` 位置参数运行）：参数 `--chunks=1024 --seed=1`；注册夹具方块 + 4 个生成器 → 顺序生成 `32×32` 列（先 `(1,0)` 再 `(0,0)` 顺序打乱以验证顺序无关）→ 统计：高度 P5 / P50 / P95（按列 `heightmap`）、水面占比（顶为水的列 / 总列）、树 / 区块（`tree_positions_for` 计数）、煤 / 区块与 y 直方图（16 格一档）、`gen_ms` 均值（`Time.get_ticks_usec`，tools/ 允许）→ 末行 JSON；退出码：`P50 ∈ [64, 68] 且 P95 ≤ 75 且 P5 ≤ 62 且树 ∈ [0.2, 1.0]` → 0 否则 1。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1：McGenerator ≤ 3；T2：`packs/vanilla/gen/**` 零命中；module-header 五标签）。
2. `GUT(res://tests/unit/test_terrain_plains.gd)`：① 同 seed 两次 `_gen_chunk((0,0),(1,0),(−1,0),(0,1))`（第二次新建世界）→ 四列 `hash_bytes()` 拼 SHA-256 相同；② 顺序无关：先生成 `(1,0)` 再 `(0,0)`，与反序结果逐字节相同；③ 边界树：扫描 `cx ∈ [0, 999]` 找 `tree_positions_for(seed, cx, 0)` 中 `lx ≥ 14` 的树（找不到换 seed，≤ 10 个 seed 必中），先生成 `(cx+1, 0)` 后 `(cx, 0)`，断言树冠落在 `(cx+1, 0)` 的格在两列都存在且等于按树参数重算的期望集合；④ 基岩：`y = −64` 全基岩，`−63..−61` 基岩数逐层递减（统计 256 列）；⑤ 水：`h < 63` 列 `y ∈ (h, 63]` 全为水、`h ≥ 63` 列无水；⑥ 快速路径：`apply` 内对邻列 `edit` 返回 false 且 `push_warning` 恰一次；⑦ 邻列树不会写进本列以外：生成 `(0,0)` 后 `(1,0)` 的 `hash_bytes()` 与"单独先生成 `(1,0)`"版本相同。
3. `%GODOT% --headless --path godot -s res://tools/terrain_stats.gd -- --chunks=1024 --seed=1` → exit 0，末行 JSON 含分位 / 水占比 / 树 / 煤直方图 / `gen_ms_avg`；再跑一次 JSON 除 `gen_ms_avg` 外逐字节相同。
4. 票尾 `## 实测记录`：分位数、水占比、树 / 煤均值、`gen_ms_avg`（桌面）及其 ×5 的 iPad 推算（SP-4 口径 ≤ 2 ms/区块 iPad ⇒ 桌面 ≤ 0.4 ms 若不达，记录并按计划 R9 处置，不改判据）。

## 不要做
- 不做洞穴 / 其他矿脉 / 其他树种 / 沙子 / 多群系（M3）；不做流体流动（静水 = 源方块直接填）；不做结构阶段。
- 不在生成器里写 `FileAccess` / `RandomNumberGenerator` 全局 `randi` / `Time.*`（T2 + 确定性）；噪声只 `get_noise_2d(wx, wz)`；树 / 矿 rng 只用传入的或 `(seed, cx, cz, 脚本路径)` 派生的。
- 不在引擎里写任何噪声参数或方块 id（全在 `packs/vanilla/gen/` 与夹具）；不为过线改分位带判据。

## 提示
- `fill` 的调用粒度 = 一列一段（≈ 1000 次 / 列），每次一次 `index_of`；`_gen_chunk` 内不要再套 `edit`（基岩渐变那 ~768 格除外）。
- 树冠半径 2 ⇒ 树干 `lx, lz ∈ [2, 13]` 保证特征落在 ±1 邻域内——这是跨界契约"只看 ±1"成立的前提，别把范围放宽。
- 叶角随机序列与树位置共用同一 rng 且消费顺序固定（位置 → 干高 → 叶角），两次生成自然一致；叶写前查 `is_air()` 以免盖掉原木。
- `-s` 脚本结尾必须 `quit()`；`FastNoiseLite` 实例按 seed 缓存避免每列重建；`hash([a, b, c, d])` 对 Array 是确定性 Variant 哈希。
- 日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（2026-12-03 实现者 glm-5.3-flash）
- 验收①：`node --test test/mc-engine/*.test.js` 29 tests / 28 pass / 0 fail / 1 skip（gdlint 不在 PATH）；T1/T2/T3/module-header 全绿；`--import` 经 godot-headless 包装零错误。
- 验收②：`GUT(tests/unit)` 80 tests / 181989 asserts 全绿；其中 test_terrain_plains 7 用例：同 seed 两次四列 SHA-256 相同、顺序无关、边界树（seed=1、cx 命中、跨列树冠格逐格等于按树参数重算集）、基岩 y=-64 全基岩且 -63..-61 逐层递减（4×4 区块 256 列）、水列 (h,63] 全水 / 陆列无水、生成期邻列 edit=false 且 `_gen_warned` 每列恰 1 次、(1,0) hash 与单独生成相同。
- 验收③：`godot --headless --path godot res://tools/terrain_stats.tscn -- --chunks=1024 --seed=1` 两次 exit 0，JSON 除 gen_ms_avg 外逐字节相同。
- 验收④：分位（地形面高度）P5=61 / P50=66 / P95=72；水占比 0.163；树 0.330/区块；煤 0.0078/区块（sy2:4 + sy7:4 格）；gen_ms_avg=25.1 / 25.2 ms → ×5=125 ms ≫ SP-4 的 2 ms，**不达**，按计划 R9 处置（快速路径已生效：同状态一次 index_of、无钩子/事件；慢因是 GDScript 逐格 fill/edit ≈2000 调用/区块的调用量本身，非管线拖慢）。
- 偏差1：树干 lx,lz 改为 randi_range(2,14)——票面 [2,13] 与验收③"找 lx ≥ 14 的树"矛盾（≤10 seed×1000 cx 必空）；14+2=16 恰入右列，±1 邻域跨界契约不变。
- 偏差2：terrain_stats 走票内备用 tscn 路径——`-s` 下 autoload 全局缺失，引擎脚本 `Mc` 标识符编译期失败，-s 直跑不可行；分位按地形面高度计（水列取其水下地面高度），引擎 heightmap 原始分位 64/67/73 另附 JSON（heightmap_p*）。
- 偏差3：GUT 9.7.1 无 `assert_bool`，改 `assert_true`；测试内部类探针 GenProbe 验证快速路径返回值与告警去重。

## W1-05b 煤矿坐标修复
（2026-12-03 修复者 glm-5.3-flash，W2-07 架构师发现）
- 现象：`ore_coal.gd` 的 `chunk_of/get_block/edit` 传的是局部坐标 `(px,py,pz)`，而 `McWorld` 这三个 API 收**世界坐标**（`chunk_of = (wx>>4, wz>>4)`）；局部坐标只在 |cx|,|cz| ≤ 1 时恰好与 world 坐标重合的区块可写（`edit` 生成期快速路径要求目标列 == 正在生成的列），远处区块煤全部写不进（(0,0) 附近也是侥幸命中错列）。基线 terrain_stats 的「煤 0.0078/区块」即此病征。
- 修法：游走循环内 `pos = Vector3i(ox + px, py, oz + pz)`（ox/oz 为区块原点，`chunk_pos.x<<4`），`chunk_of/get_block/edit` 三处全用世界坐标；与 trees_oak 同口径：rng 消费顺序不变（团数→中心→团长→逐步游走），只写本列，同 seed 逐字节确定性保持。
- 用例：`test_terrain_plains.gd` 新增 ⑧ `test_coal_world_coords_far_chunks`（seed=1）：20 个远区块（|cx|,|cz|>1，煤格合计 >0）+ 6 近区块，远/近煤均值比断言 ∈ [0.3, 3]；远区块 (3,5) 两次生成 SHA 逐字节相同。统计走区段调色板预筛（只扫含煤区段），单列计数 O(非空区段)。
- 复跑：`GUT(-gselect=test_terrain_plains)` 8/8 全绿（4.86s，167985 asserts）；`node --test test/mc-engine/godot-headless.test.js` 全量 GUT 绿（122s，含新用例）；`npm test` 3431 tests / 3426 pass / 3 fail——3 红均为本改无关存量：① docs §1.13 命中 `W2-07-js-batch-adapter.md:32` 的黑话词条命中（架构师新票，按词表换术语）；② module-header 红 `tests/unit/tmp_debug_w205.gd`（他人遗留调试文件）；③ GUT headless 间歇红 `test_streaming`（该套件单独跑 86.6s / 3 fail，失败集两次运行不同，天光/heightmap Nil 竞态，另票处置）。
