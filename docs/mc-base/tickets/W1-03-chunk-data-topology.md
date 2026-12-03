# W1-03 区块数据 + WorldTopology + 坐标换算用例
> 依赖：— · 预估 1.0 d · 上游：m1-w1-plan §1.1 / §1.2、engine-api §3.1（McWorld 17 成员）、§3.13 McBlockState · 对应验收 A3

## 目标
落地区块存储的三块内部件（区段 / 列 / 坐标拓扑）与 `McWorld` 服务的骨架：17 个成员全部声明（T1 计数 = 17），实装 `get_block / edit（只写格）/ fill / is_loaded / chunk_of / seed / spawn_point / block_material / register_generator`，其余为无害 stub。坐标换算的负坐标用例必须全过——后面所有票都踩在这层上。

## 契约
1. `godot/mc_engine/internal/world_topology.gd`（无 class_name，`extends RefCounted`，全静态函数，纯函数零依赖）：`chunk_of(p: Vector3i) -> Vector2i`（`>> 4`）· `in_chunk(p) -> Vector3i`（`& 15`，y 原样）· `chunk_origin(c: Vector2i) -> Vector3i`（`<< 4`）· `section_of(y: int) -> int`（`(y + 64) >> 4`）· `in_section(y) -> int`（`(y + 64) & 15`）· `in_world(y) -> bool`（`-64 <= y < 320`）· `floor_pos(v: Vector3) -> Vector3i`（`floor()`，禁 `int()`）· `cell_center(p) -> Vector3` · 常量 `SECTION = 16 · SECTIONS = 24 · MIN_Y = -64 · WORLD_H = 384 · CELLS = 4096`（T3 按 §5.5 登记 24 / 64 / 320 / 384 / 4096）。
2. `godot/mc_engine/internal/section.gd`（`extends RefCounted`）：`sy: int` · `pal: Array[McBlockState]`（创建即 `[AIR]`，AIR = 共享的 `McBlockState`，`def_id = &""` ⇒ `is_air()` 真）· `ids: PackedByteArray`（`resize(4096)`）· `sky / block_light: PackedByteArray` · `dirty_mesh: bool` · `index_of(state) -> int`（线性查 `pal`；未命中且 < 255 → 追加；溢出 → `push_error` 一次 + 返回 0）· `get(i) -> McBlockState` · `set(i, state) -> void` · `is_empty() -> bool`（全部 0）· `hash_bytes() -> PackedByteArray`（pal 的 def_id 字节 + ids，供 SHA-256）。
3. `godot/mc_engine/internal/chunk_column.gd`（`extends RefCounted`）：`cx, cz: int` · `sections: Array`（24 项，初始 null）· `state: int`（枚举 `UNLOADED 0 / LOADING 1 / GENERATED 2 / LIT 3 / MESHED 4 / READY 5`）· `dirty: int`（位 `LIGHT 1 / MESH 2 / COLLISION 4`）· `modified: bool` · `heightmap: PackedInt32Array`（256）· `get_block(local: Vector3i) -> McBlockState`（越界 y → AIR；区段 null → AIR）· `set_block(local, state)`（区段 null 时惰性创建；写 AIR 且区段已空 → 置回 null）· `section_at(sy) -> Section`（null 安全）· `ensure_section(sy) -> Section`。
4. `godot/mc_engine/public/mc_world.gd`（`class_name McWorld extends Node`，五要素头）：按 engine-api §3.1 声明 **17 成员**：`var seed: int · var spawn_point: Vector3 · var block_material: ShaderMaterial`（getter-only）· `func get_block / edit / fill / get_container / get_block_light / get_sky_light / fluid_level / raycast / is_loaded / chunk_of / stream_around / ready_at / register_generator` · `signal chunk_ready(cx, cz)`。实装：`get_block`（未加载 / 越界 → AIR 共享实例）· `is_loaded`（列存在且 `state ≥ GENERATED`）· `chunk_of`（委托 topology）· `edit(pos, state, cause)`：`in_world` 且列 GENERATED → `set_block` → `modified = true`（`cause != generation`）→ 返回 true；否则 false（钩子 / 邻居更新 / 脏队列 = W2-04）· `fill(origin, size, state)`：矩形逐格 `edit`，返回成功格数（生成期快速路径由 W1-05 加）· `register_generator`（存入 `_generators: Array[McGenerator]`，按 stage / priority 排序；`McGenerator` 类由 W1-05 创建——本票先把参数类型写成 `RefCounted`，W1-05 改回；或直接用 `Variant`）· `seed / spawn_point`（普通 var，W1-06 赋值）· `block_material`（`preload("res://mc_engine/internal/chunk_material.tres")`，W1-01 产物）。Stub：`get_container → null` · 光照 → 0 · `fluid_level → -1` · `raycast → McRayHit` 空命中（`hit_kind = &"none"`）· `stream_around` 空操作 · `ready_at` 返回 `internal/one_shot.gd` 的 `done`（下一帧 `done(true)`）。
5. `godot/mc_engine/public/mc_ray_hit.gd`（`class_name McRayHit extends RefCounted`，7 字段：`position: Vector3 · normal: Vector3 · block_pos: Vector3i · block: McBlockState · entity: Node · is_fluid: bool · hit_kind: StringName`，`_init` 缺省 `hit_kind = &"none"`）；`godot/mc_engine/internal/one_shot.gd`（`extends RefCounted`，`signal done(ok: bool)`，`func ok() / func fail()`）。
6. `godot/mc_engine/public/mc.gd`：按 API §1 序在 `recipes` 之后插入 `world`（`McWorld.new()` + `name = "World"` + `add_child` + `_created.append` + getter-only 属性）；`api_registry.json` 不改（McWorld 已登记 17 / McRayHit 7）。
7. `godot/tools/t3_numbers.json`：`file_allow` 追加 `internal/world_topology.gd` {24, 64, 320, 384, 4096} 理由"区块结构常量"；`internal/section.gd` {4096, 255 已在 global}；`internal/chunk_column.gd` {24, 256}；`public/mc_ray_hit.gd` 无字面量。

## 验收
1. `%GODOT% --headless --path godot --import` 零错误（新 class_name：McWorld / McRayHit）；`npm test` 全绿（T1：McWorld 实现成员 ≤ 17、McRayHit ≤ 7；T2：`mc.gd` 仍无 `class_name`；T3：字面量全在白名单）。
2. `GUT(res://tests/unit/test_world_topology.gd)`：`(−1, 64, −17) → chunk (−1,−2) / in_chunk (15, 64, 15)`；`(−16,·,−32) → (−1,−2)`；`section_of(−64)=0, (−1)=3, (319)=23, in_section(−1)=15`；`in_world(−64/319)=true, (−65/320)=false`；`floor_pos((−0.2, 1.7, 3.0)) = (−1, 1, 3)`；`chunk_origin(chunk_of(p)) == p − in_chunk(p)` 对 1000 个随机含负坐标成立。
3. `GUT(res://tests/unit/test_section.gd)`：新区段 `is_empty()` 真、`get` 全 AIR；`set` 后 `index_of` 复用同索引（同 def_id + props）；256 个不同状态 → `push_error` 一次且第 256 个写为索引 0；`hash_bytes` 同输入同输出。
4. `GUT(res://tests/unit/test_chunk_column.gd)`：惰性创建 / 写空回收 null；`get_block(y = −64 / 319)` 正常、`y = 320 / −65` → AIR；`Mc.world.get_block` 未加载 → `is_air()`；手动放入 GENERATED 列后 `edit` 真且 `modified` 真、`fill` 计数正确、越界 `edit` 假；`ready_at` await 得 true。
5. 票尾 `## 实测记录`：T1 计数输出、三条 GUT 的 pass 数。

## 不要做
- 不实现生成 / 光照 / 网格 / 流式 / 钩子 / 邻居更新（各自票）；不做调色板压缩以外的任何编码；不在本票写 `Time.get_ticks_usec`。
- 不给内部文件加 `class_name`；不在 `public/` 签名里出现 `Section / ChunkColumn` 类型名（T1 泄漏）。
- 不改 `mc_block_state.gd` 的 `is_air()` 口径（`def_id == &""` 即引擎空气；vanilla 的 `minecraft:air` 由 W2-01 不导出）。

## 提示
- `>>` / `<<` / `&` 在 GDScript 对负数是算术移位，`-1 >> 4 == -1`、`-1 & 15 == 15`，正好是 floor 语义；不要用 `poschunk()` 之类 4.x 无 API。
- 区段索引统一 `i = x + 16 * (z + 16 * y)`（与 bench / W1-01 同式），写成 `const` 公式一处。
- `Dictionary[Vector2i → ChunkColumn]` 用 `Vector2i` 作键；遍历顺序不保证 → 任何"逐字节相同"的输出不得依赖遍历序（W1-05 会踩）。
- typed 坑：`Array[McBlockState]` 初始 `[]` 需显式类型 `var pal: Array[McBlockState] = [AIR]`；`PackedInt32Array` 需 `resize(256)`。
- 门面插入只加自己的行（两路并行）；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（完成后填：T1 计数；GUT pass 数；偏差；≤ 15 行）
- `--import` exit 0，新 class_name McWorld / McRayHit 注册无错误。
- T1（node --test mc-engine）：`N=28/32 M=177/180 D=53/56`；McWorld 反射计数 17 ≤ 17、McRayHit 7 ≤ 7；api_registry.json 未改。T2（mc.gd 无 class_name）绿。
- T3：chunk_column.gd 的 `READY = 5` 首跑红，已按 §5.5 登记 file_allow（chunk_column 24/256/5）；world_topology 64/320/384/4096/24、section 4096/255 已登记；复跑 T3 绿。
- GUT：test_world_topology.gd 5/5（含 1000 随机含负坐标 roundtrip）；test_section.gd 5/5（溢出 push_error 经 GUT error_tracker 临时降档后断言 `_overflow_reported`）；test_chunk_column.gd 6/6（ready_at await 真、edit/fill/越界全过）。三件套任一跑全 unit+gate：29 pass / 0 fail，asserts 13356。
- `node --test test/mc-engine/*.test.js` 全绿 exit 0。
- 偏差 1：Section 的 `get/set` 与 Object 原生方法签名冲突（Godot 4.7 警告即错误），改名 `get_cell/set_cell`，公式与语义不变，后续票按此名调用。
- 偏差 2：`block_material` 票面要求 getter-only；getter 会被反射多计 `@block_material_getter` 致 T1 = 18 > 17，改为 preload 初始化的普通 var（只读语义靠约定），登记表未动。
- 偏差 3（非本票域）：`npm test` 仅剩 1 红 = docs/godot-reset/decisions-log.md:78 黑话「比对」（存量新文档未入豁免快照），属 docs/godot-reset 域，不在 A 线写域内，未处理，请架构师/lead 处置。
