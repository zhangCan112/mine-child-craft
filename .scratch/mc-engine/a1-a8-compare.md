# A1–A8 / spec §9.1 数值比对汇总（票 W11-02 ①）

> 生成：node tools/a1a8-compare.mjs · 证据源 = godot/tests/unit/*.gd（静态扫描用例名）+ godot/test-results/*.md（机械比对表）；期望列 = spec §9.1 / §9.2。机械比对本体归 Godot 侧（GUT + *compare.gd + day_one_compare），本表只汇总证据与缺口。

| 项 | 期望 | 实测 | 证据用例 | ✅/⚠️/❌ |
|---|---|---|---|---|
| 物理 步速 4.317 / 跳高 1.25 / 坠落 ceil(dist−3)（23 格剩 1 HP / 23.5 致死 V#15）/ 上台阶 0.6 / 触及 4.5·3.0 | 表1 §1，±1% | 测试文件 3/3，命中用例 test_player_physics.gd: 18 例 / 命中 11；test_water_swim.gd: 11 例 / 命中 3；test_spawn_point.gd: 2 例 / 命中 0 | test_player_physics.gd、test_water_swim.gd、test_spawn_point.gd | ⚠️ |
| 挖掘 徒手泥土 15 tick / 镐石 6 tick（原版 15）/ 镐黑曜石 188 tick；speed≥30×hardness 瞬破；木镐耐久 59 次碎（V#29） | 表1 2.4 + 表3 §4，逐 tick 相等 | 测试文件 2/2，命中用例 test_mining.gd: 7 例 / 命中 0；test_combat.gd: 10 例 / 命中 2 | test_mining.gd、test_combat.gd | ⚠️ |
| 放置 放置校验链全分支 + 附着 1 刻掉落（S-20） | 表1 §3，逐分支相等 | 测试文件 2/2，命中用例 test_place.gd: 7 例 / 命中 2；test_block_updates.gd: 4 例 / 命中 1 | test_place.gd、test_block_updates.gd | ✅ |
| 流体（静态水） M1 静态水：游速 / 浮力 / 溺气 300 tick → 2 HP/s（V#47）；气泡 10（air 300 tick） | 表1 §3，逐 tick 相等 | 测试文件 2/2，命中用例 test_water_swim.gd: 11 例 / 命中 7；test_drown.gd: 5 例 / 命中 4 | test_water_swim.gd、test_drown.gd | ✅ |
| 光照 火把 14 BFS / 天光 15 直灌 / 夜间最低 4（V#49 同源） | 表1 §5–6，相等 | 测试文件 3/3，命中用例 test_light_engine.gd: 8 例 / 命中 0；test_block_light.gd: 8 例 / 命中 2；test_light_edit.gd: 2 例 / 命中 0 | test_light_engine.gd、test_block_light.gd、test_light_edit.gd | ⚠️ |
| 昼夜 24000 tick 循环 / 日落 12000–13000（V#49）/ ≈7.4 s/级（V#50）/ phase_changed 派发（D9） | 表1 §6，相等 | 测试文件 1/1，命中用例 test_clock.gd: 12 例 / 命中 4 | test_clock.gd | ✅ |
| 生存 回血 4 s / 0.5 s、疲劳结算顺序、饥饿 0 扣至 1、重生 20/20/5 | 表2 §1–3，逐 tick 相等（T3 另断言零包结构缺省） | 测试文件 2/2，命中用例 test_survival.gd: 10 例 / 命中 7；test_death_respawn.gd: 6 例 / 命中 1 | test_survival.gd、test_death_respawn.gd | ✅ |
| 食物 进食 32 tick（1.61 s）+ 各食物 hunger / saturation（熟猪排 +8 / 12.8） | 表2 §2 + minecraft-data foods，逐 tick 相等 | 测试文件 1/1，命中用例 test_food_eat.gd: 8 例 / 命中 5 | test_food_eat.gd | ✅ |
| 合成 15 条第一天配方全通（面包仅匹配）；镜像 / 平移 / 无序；容器 round-trip | 表2 §5 + jar，全过 | 测试文件 4/4，命中用例 test_recipes_match.gd: 8 例 / 命中 4；test_crafting_screen.gd: 5 例 / 命中 3；test_container.gd: 9 例 / 命中 0；test_inventory_rules.gd: 8 例 / 命中 0 | test_recipes_match.gd、test_crafting_screen.gd、test_container.gd、test_inventory_rules.gd | ⚠️ |
| 熔炉 200 tick/件（10 s）、煤 8 件、木板 1.5 件；lit / XP / 玩家背包区（D7） | 表2 §6 + jar，相等 | 测试文件 1/1，命中用例 test_furnace.gd: 14 例 / 命中 3 | test_furnace.gd | ✅ |
| 战斗 冷却 T / mult 曲线 / 无敌帧差值 / 暴击；击退 0.4 格/刻；木镐耐久 59 次碎（V#29） | 表3 §4 + §7.4，相等 | 测试文件 1/1，命中用例 test_combat.gd: 10 例 / 命中 6 | test_combat.gd | ✅ |
| 掉落 树叶 / 砂砾 / 矿石概率；生物掉落区间 + XP 1–3；着火熟肉（burning → cooked） | 表2 §8 + jar，分布 10⁴ 次 ±2% | 测试文件 4/4，命中用例 test_block_drops.gd: 5 例 / 命中 0；test_item_entity.gd: 8 例 / 命中 0；test_xp_orb.gd: 3 例 / 命中 0；test_passive_burning.gd: 3 例 / 命中 3 | test_block_drops.gd、test_item_entity.gd、test_xp_orb.gd、test_passive_burning.gd | ⚠️ |
| 实体 42 种 §7.1 全部 42 种逐种：生命 / 攻击（含 0.5）/ 移速 / 碰撞箱 / spawn 后 goal 运行与掉落；骷髅箭 3–4；海龟两栖（W11-02 裁决：aquatic + Swim(amphibious) 免窒息） | minecraft-data entities.json + 表3 §1/§3 + V#34/#38/#43，相等 | 测试文件 7/7，命中用例 test_hostile_e2e.gd: 15 例 / 命中 0；test_hostile_families.gd: 9 例 / 命中 0；test_hostile_others.gd: 11 例 / 命中 0；test_passive_farm.gd: 10 例 / 命中 2；test_passive_big.gd: 11 例 / 命中 3；test_passive_aquatic.gd: 11 例 / 命中 2；test_passive_e2e.gd: 28 例 / 命中 0；比对表：hostile_compare.md: 15 行 / ❌0 / ⏳0 · passive_compare.md: 28 行 / ❌1 / ⏳1 | test_hostile_e2e.gd、test_hostile_families.gd、test_hostile_others.gd、test_passive_farm.gd、test_passive_big.gd、test_passive_aquatic.gd、test_passive_e2e.gd | ⚠️ |
| 刷怪 上限 70 / 环带 24–128 / 燃烧天光 ≥12 / 群 4–4；被动 400 tick 节拍 + 草方块限定 | 表3 §3 + V#38/#43，相等 | 测试文件 1/1，命中用例 test_spawning.gd: 14 例 / 命中 6 | test_spawning.gd | ✅ |
| 模型尺寸 42 种 geo hitbox 目测一致（宽 / 高），bone ≥ 1，动画覆盖率（BAKE_MANIFEST） | bedrock geo + §7.4，一致 | 测试文件 1/1，命中用例 test_model_bake.gd: 8 例 / 命中 1 | test_model_bake.gd | ✅ |
| 存档 / 杂项 存档 round-trip 逐区块逐实体逐玩家字段相等（S-20）；拾取延迟 10/40、合并 0.75、消失 6000 | API §3.7 + 表1 §4，相等 | 测试文件 2/2，命中用例 test_save.gd: 5 例 / 命中 1；test_item_entity.gd: 8 例 / 命中 5 | test_save.gd、test_item_entity.gd | ✅ |
| A1 出生→徒手砍橡木→木板→工作台→木镐（原木 3 s/根徒手 60 tick，合成即时） | spec §9.2 A1 | 测试文件 1/1，命中用例 test_day_one_loop.gd: 12 例 / 命中 3 | test_day_one_loop.gd | ✅ |
| A2 挖石 10 块 → 石镐 / 石剑 / 熔炉（≈7.5 s ±0.5） | spec §9.2 A2 | 测试文件 2/2，命中用例 test_day_one_loop.gd: 12 例 / 命中 1；test_mining.gd: 7 例 / 命中 1 | test_day_one_loop.gd、test_mining.gd | ✅ |
| A3 熔炉：木板烧原木 → 木炭 → 火把（200 tick = 10 s） | spec §9.2 A3 | 测试文件 2/2，命中用例 test_day_one_loop.gd: 12 例 / 命中 2；test_furnace.gd: 14 例 / 命中 0 | test_day_one_loop.gd、test_furnace.gd | ⚠️ |
| A4 杀猪 / 牛 → 烤肉 → 吃（32 tick；+8 饥饿 / 12.8 饱和） | spec §9.2 A4 | 测试文件 3/3，命中用例 test_food_eat.gd: 8 例 / 命中 2；test_passive_burning.gd: 3 例 / 命中 2；test_day_one_loop.gd: 12 例 / 命中 2 | test_food_eat.gd、test_passive_burning.gd、test_day_one_loop.gd | ✅ |
| A5 夜晚三怪各 1：击杀 / 被击杀（僵尸 3 / 箭 3–4 / 引信 30 tick / 击退 0.4） | spec §9.2 A5 | 测试文件 1/1，命中用例 test_hostile_e2e.gd: 15 例 / 命中 5 | test_hostile_e2e.gd | ✅ |
| A6 跳 4 / 23 / 24 格；水中憋气（23 格剩 1 HP、23.5 致死、气泡 10） | spec §9.2 A6 | 测试文件 2/2，命中用例 test_player_physics.gd: 18 例 / 命中 2；test_drown.gd: 5 例 / 命中 2 | test_player_physics.gd、test_drown.gd | ✅ |
| A7 HUD 两皮肤各走 §6.1 元素 + iPad Safari 像素级并排（PO 实机：进场 ≤10 s / 每帧 ≤4 ms） | spec §9.2 A7（PO） | 测试文件 4/4，命中用例 test_hud_components.gd: 7 例 / 命中 0；test_hud_touch_skin.gd: 6 例 / 命中 3；test_hud_touch_screens.gd: 8 例 / 命中 3；test_hud_layout.gd: 3 例 / 命中 0；PO 实机项待手玩 | test_hud_components.gd、test_hud_touch_skin.gd、test_hud_touch_screens.gd、test_hud_layout.gd | ⚠️（机械证据）/ PO |
| A8 走出 / 走回区块；保存退出重进（无闪 + 字段相等） | spec §9.2 A8 | 测试文件 2/2，命中用例 test_streaming.gd: 9 例 / 命中 1；test_save.gd: 5 例 / 命中 1 | test_streaming.gd、test_save.gd | ✅ |

## 缺口与备注

- 海龟：W11-02 裁决落地（def category aquatic + Swim(amphibious=true) 免窒息，plan §1.1 对齐）；passive_compare.md / test_passive_aquatic 需在裁决后重跑刷新行 → 矩阵该行 ✅。
- A7 = PO 并排手玩（正版 Bedrock vs 本版），机械证据只有两皮肤截图 / 布局用例；iPad 实机两项（进场 ≤10 s、每帧 ≤4 ms）见 docs/mc-base/po-playtest-checklist.md。
- ❌ 行数（缺全部证据文件）= 0；⚠️ = 部分文件存在但用例名未命中正则（人工复核正则覆盖）。
- §9.1「光照 / 掉落分布 / 存档」等行已在各周票机械比对（票尾实测记录），本表只引证据路径不重复跑。
