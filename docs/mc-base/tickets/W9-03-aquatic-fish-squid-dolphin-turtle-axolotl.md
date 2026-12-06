# W9-03 鱼族 4 + 鱿鱼 / 海豚 / 海龟 / 美西螈（9 种，水生物理）
> 依赖：W9-01 · 预估 2.0 d · **棘手项 → 5.4**（水中 `_integrate` + 离水窒息）· 上游：m1-w9-plan §1.1 表（aquatic 行）/ §1.1 末"`physics_kind` 口径" / §1.2 / §1.8 水生段 / §2 W9-03 行 / §3 R3 · spec §7.1 行 12–13 · §2.2 M1-06 静态水 · API §3.4 `data.wish3d` · W6-03 `water_*` rule 键 · 对应验收 E1c / E3 · 写域 = A 线（**`mc_entity.gd` `_integrate` 水中分支 + `_tick_mob` 离水窒息 = 本票唯一引擎改动，lead 授权**）

## 目标
让水生 9 种"在水里游、离水挣扎窒息"：`_integrate` 对 `category == aquatic` 的实体走三维水中积分（复用玩家 W6-03 阻力序列键），`Swim` 重写为随机游 + 躲玩家 + 目标钳水面下，`Puff`（河豚）、喷墨（鱿鱼）、跃出水面（海豚）、`PreyHunt`（美西螈 → 鱼族）；9 种 def / 模型 / 掉落 / goal 全通，夹具水池可断言。

## 契约
1. **引擎 `_integrate`（`mc_entity.gd`，≤ 25 行；W9-01 鸡缓降段之后追加）**：
   - 判水：`_in_water` 每刻算一次——身格中点 `global_position + Vector3.UP × hitbox.y × 0.5` 所在格 `is_fluid`（读法同 W7-05 燃烧段 `Mc.world.get_block(pos).def().is_fluid`；`0.5` 为结构常量登记 `file_allow[mc_entity.gd]`）。
   - `category == &"aquatic"` 且 `_in_water`：`_v = wish3d × move_speed × mult × 20`（`wish3d` 缺省 = `Vector3.ZERO`）；每刻 `_v *= rule("water_drag")`（W6-03 键 0.8，复用不新增）；无重力；`velocity = (_v + _impulse) * 20`…**注意**：现 flyer 分支已 `_v = w × move_speed`（无 ×20，`velocity` 才 ×20）⇒ 水中分支照 flyer 形态：`_v = w × move_speed × mult`，`velocity = (_v + _impulse) × 20`，再 `_v *= water_drag`。`is_on_floor()` 不参与。
   - `category == aquatic` 且不在水：走 character 分支（现有）+ `mult *= rule("aquatic_land_mult")`（0.5）；`_tick_mob` 加：离水累计 `data._dry`（随存档）每刻 +1，`% aquatic_drown_ticks == 0` → `damage(rule("drown_damage"), {kind: &"drown"})`（W6-01 键 2.0 / 300；`kind` 用现有枚举值——核 API §3.11 `kind` 是否含 `drown`，无则 `&"on_fire"` 不合语义 ⇒ 用 `&"attack"` + `source.drown = true`？**裁决**：`{kind: &"drown"}` 若名守卫拒则改 `{kind: &"attack", environmental: true}` 并记偏差）；回水 → `_dry = 0`。
   - 零包：`category` 非 aquatic 的实体行为零变（T3）；`aquatic_*` 键缺省 1.0 / 0 ⇒ 零包水生不窒息（T3 `world` 全空气无水，本就不触发）。
2. **`Swim` 重写**（`swim.gd`，`controls = MOVE`）：`can_start` = `e.data.get("aquatic", true)`?——**不判水**（计划 §1.7 裁决：引擎自动切，goal 不判）⇒ `can_start` 恒真、常驻 p=最低；`tick`：① 躲玩家（`Avoid(player)` 融合：玩家 ≤ `avoid_dist` → `wish3d` = 远离方向）；② 否则每 `wander_interval` 取目标 = 当前位置 + 球内随机点（半径 `wander_dist`，用 `e.rng`）钳 y ∈ [`_floor_y + 0.5`, `_water_surface − 1.0`]——水面 = 从身格向上扫到首个非流体格的 y（`Mc.world.get_block` 逐格，≤ 8 次）；③ `wish3d = (目标 − 当前).normalized()`（距 < 0.3 时取新目标）；④ `data["look_at"] = 目标`。`Avoid(player)` 独立 goal 保留（鹦鹉 / 豹猫用）。
3. **`Puff`**（新 `puff.gd`，`controls = MOVE`〔原地不动〕+ 可选 TARGET）：`can_start` = 玩家 ≤ `puff_trigger_dist`（7）；`start` `data["puff"] = 0.0`；`tick` `puff = min(1, puff + 1/puff_ticks)`、`e.visual.scale = Vector3.ONE × (1 + 0.5 × puff)`（`0.5` 表现常量 `file_allow`?——goal 在 packs 不受 T3；但 T2 `\.scale\s*=` 不在禁单 ⇒ 合法）；`puff ≥ 0.5` 时每 tick `Mc.entities.overlap(e.pos, hitbox.x × 0.75)` 含玩家 → 玩家 `damage(rule("puff_damage"), {kind: mob_attack, attacker: e})`（无敌帧 10 tick 自然限频）；`can_continue` = 玩家 ≤ `trigger × 1.5`，否则 `puff` 递减到 0 再 `stop`。
4. **鱿鱼喷墨**：`panic.gd` 加 `@export var ink := false`；`start` 时 `ink` → `data["ink"] = rule("squid_ink_ticks")`、`wish3d` = 远离 × `squid_flee_mult`；`visual` 变暗 = `data.ink > 0` 时 `modulate`?（3D 无 modulate ⇒ 跳过视觉，只做 `data.ink` 标记 + 加速逃逸；粒子 M2）。
5. **海豚跃出水面**：`Swim` 加 `@export var leap := false`；`tick` 若 `leap` 且 `目标.y ≥ _water_surface − 1.2` 且 `cd_leap == 0` → `e.launch(Vector3.UP × rule("dolphin_leap_v") × 20)`、`data["cd_leap"] = 100`；离水窒息对海豚放宽：`aquatic_drown_ticks` 对 dolphin 用 ×4（`data._dry` 判定读 `rule("dolphin_drown_mult")`?——**不增键**：海豚 def `category = aquatic` 但 `_tick_mob` 用同一键；原版海豚离水可活 ≈ 4 min，M1 简化为同鱼口径，记偏差）。
6. **美西螈**：goals = `Swim · PreyHunt(prey=[cod,salmon,tropical_fish,pufferfish]) → MeleeAttack(mob_attack 2) · Wander`；`PreyHunt` 复用 W9-01（`overlap` 过滤 `def.id ∈ prey`——水中目标同样可索）。
7. **海龟**：`category = aquatic`（原版两栖）：陆地 `mult × aquatic_land_mult`（0.5）、离水窒息不适用 ⇒ **`data._dry` 累计门控加 `def.id != turtle`?（引擎不认 id）**——用 def 字段？D 预算禁 ⇒ **裁决**：海龟 `category = &"passive"`（不窒息、陆地正常走）+ goals = `Swim · Wander`，`Swim` 在"不在水"时 `wish3d` 置零（引擎 character 分支 + `Wander` 接管）——**需 goal 知道在水否** ⇒ 违反 §1.7"goal 不判水"。**改**：海龟 goals = `Wander · Float · LookAtPlayer`（陆地走、水中上浮不窒息），不做主动游泳（记偏差，M1 简化）。
8. **def / 模型 / 掉落 / rule**：`entities/{cod,salmon,pufferfish,tropical_fish,squid,dolphin,turtle,axolotl}.tres`（HP / hitbox 照 §1.1 表；`category = aquatic` 除海龟 passive；`physics_kind = character`）；`GEO_ALIAS`：`cod / salmon / tropical_fish / pufferfish → {file: 'fish.geo.json', identifier: 'geometry.<id>'}`（先 `ls` 核 identifier；若各鱼独立 geo 则直取）、squid / dolphin / turtle / axolotl 直取；`cod` / `tropical_fish` 无 bedrock behavior ⇒ 片段手落 = salmon 片段，`fragments/<id>.json` 加 `"_handwritten": "no behavior_pack/entities/<id>.json（W9-03）"`；掉落：鳕鱼 `cod 1(75%) / bone 0–2(25%)`、鲑鱼 `salmon 1(75%) / bone 0–2`、河豚 `pufferfish 1`、热带鱼 `tropical_fish 1`（原版 17.5% 热带鱼 ⚠ jar 核）、鱿鱼 `ink_sac 1–3`、海豚 `0–1 raw cod`（原版受火影响 → 熟鱼标志同 W9-04 口径）、海龟 `scute 0–1 + bowl?`（原版 `seagrass 0–2`）——以 jar 为准；`rules.json` 水生段：`puff_trigger_dist 7 / puff_ticks 20 / puff_damage 3 / dolphin_leap_v 0.5 / aquatic_land_mult 0.5 / aquatic_drown_ticks 300 / squid_ink_ticks 20 / squid_flee_mult 2.0`；`mob_attack` +`pufferfish 3 / dolphin 3 / axolotl 2`；`passive_xp` 9 种 1–3。

## 验收
1. `GUT(unit/test_passive_aquatic.gd)`（夹具：`edit` 造 5×5×4 水池于平地〔`minecraft:water` 经 `plain_blocks`〕，玩家岸上）：① 9 def 字段 = 表、`category` 正确；② 鳕鱼 `spawn` 水中 → 200 tick 内 y ∈ [池底 + 0.5, 水面 − 0.5] 恒成立、`is_on_floor()` 假、`_wish3d` 每 ≤ 121 tick 变化；③ 鳕鱼 `teleport` 到陆地 → 落地、`velocity` 水平 ≤ `0.25 × 0.5 × 20`、300 tick 后每 20 tick `health −2` 至死；放回水 → `_dry` 归 0 不再扣；④ 河豚：玩家 teleport 到 5 格 → ≤ 20 tick `data.puff == 1.0`、`visual.scale.x ≈ 1.5`、贴身 1 tick 内 `health −3`；玩家退到 12 格 → 40 tick 后 `puff == 0`；⑤ 鱿鱼 `damage(1, {attacker: 玩家})` → `data.ink == 20`、20 tick 内位移 ≥ 鱼同条件 2 倍；⑥ 海豚：100 tick 内 `velocity.y > 0.3 × 20` 至少 1 次；⑦ 海龟：陆地 `is_on_floor` 真、速度 = 0.25 × 20（不 × 0.5）、水中 100 tick `health` 不变；⑧ 美西螈 + 鳕鱼同池：≤ 40 tick `target() == 鳕鱼`、≤ 60 tick `entity_died`（鳕鱼）；⑨ 鱼族躲玩家：玩家入水 8 格 → 40 tick 距 ≥ 8；⑩ 掉落 / XP：鳕鱼 ×100 → `cod` 75% ±5、`bone` 25% ±5；鱿鱼 `ink_sac 1–3`；XP 1–3；零包：aquatic 实体 `spawn` 在空气中 `health` 200 tick 不变（`aquatic_drown_ticks` 0）。
2. `NODE(bake-entity-models.mjs --ids=cod,salmon,pufferfish,tropical_fish,squid,dolphin,turtle,axolotl)` → 8 件 bone ≥ 1；`BAKE_MANIFEST.geo_file` 记 fish 别名。
3. `npm test` 全绿：T1 M 179（`_integrate` 内部）；T3 零包（8 新键缺省中性 + `file_allow[mc_entity.gd]` 登记 0.5 理由"身格中点结构常量"）；T8 不升；既有 `test_hostile_*` / `test_goals_*` 零回归（drowned `category` 仍 hostile ⇒ 走 character 分支，溺尸游泳 M2）。

## 不要做
- 不做海龟下蛋 / 美西螈繁花洞穴 / 海豚船引导 / 鱼桶 / 鱿鱼 (发光) 变体；不做水中粒子 / 喷墨视觉；不做溺水 `/ 溺尸`。
- 不加 `physics_kind = swim`；不加 `McEntity.is_in_water()`（§1.7 裁决）；不动 W9-01 / W9-02 的 goal 文件（除 `panic.gd` 加 `ink` 一个 `@export`、`swim.gd` 重写）。
- 不改玩家水中物理（`mc_player.gd`）；不改 `goal_selector.gd`。

## 提示
- 水面扫描：`for i in range(1, 9): if not Mc.world.get_block(Vector3i(x, floor(y)+i, z)).def().is_fluid: return floor(y)+i`；`def()` 为 null 视为非流体。
- `is_fluid` 读法照 `mc_entity.gd` 燃烧段（第 765 行附近）。
- 夹具水池：`for x in 5: for z in 5: for y in 4: Mc.world.edit(Vector3i(60+x, 66+y, 60+z), water)`（海平面 63 以上造池；等 ≥ 2 物理帧让光照 / 流体判定就绪）。
- `data._dry` 下划线前缀键是"引擎解释的保留键"口径（同 `data._idle`，W7-05）；随存档无需额外处理（`data` 整体存）。
- 海豚 `launch` 的 `_impulse` 经 `_integrate` 合并后清零（W7-04 最终段 ③）⇒ 水中分支也要 `_impulse` 合并（照 flyer 分支）。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：9 种水中 y 区间实测、离水窒息 tick、Puff / 跃出 / 喷墨实测、海龟偏差、`fish.geo.json` identifier 实况、偏差、未决，≤ 15 行）
