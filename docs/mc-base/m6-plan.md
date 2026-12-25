# M6 实施计划：红石与机械自动化引擎

> 日期：2026-12-12 · 架构师 / 审查：GLM-5.4 · 实现：GLM-5.3-Flash（`#high`）· 基线 commit：`9a9bbc1c`
> API 影响：**0 公开 API 成员扩容**（保持 `N=28/32 M=193/195 D=56/56`，精准保留最后 2 槽给 M7 多维度）。全部数值走 `rule` 表，零包静默，零新 T8 seam，零注释（T9）。

## 0. 波次与写域互斥图

```
预置（lead 先行落盘并验证全绿）：
  M6 共享 rule 键（rule_defaults.gd + packs/vanilla/rules/rules.json + bake-manifest.json）：
  redstone_max_power / redstone_torch_delay / redstone_repeater_unit / redstone_button_ticks /
  redstone_tags / piston_push_limit / piston_immovable_tags / piston_slime_blocks /
  hopper_cooldown_ticks / rail_max_speed / rail_boost_accel

Wave 1（三票并行，写域严格互斥）：
  M6-01  红石强弱充能传播引擎与 10 类核心元件       ──► internal/redstone_engine.gd, tests/unit/test_redstone_engine.gd
  M6-02  活塞 / 粘性活塞 12 格推拉与粘液/蜂蜜粘连    ──► internal/piston_engine.gd, tests/unit/test_piston_engine.gd
  M6-03  漏斗面路由、发射器/投掷器与矿车铁轨引擎     ──► internal/automation_rails.gd, tests/unit/test_automation_rails.gd

Wave 2（Wave 1 合入后收口）：
  M6-04  VanillaPack 红石方块/物品数据、交互接线与 M6 端到端闭环 ──► tools/bake-vanilla-blocks.mjs, tools/bake-block-atlas.mjs, packs/vanilla/{blocks,items,bake-manifest.json,textures/atlas/*,m6_redstone.gd,vanilla_pack.gd}, tests/unit/test_vanilla_m6_e2e.gd
```

## 1. 关键架构契约

1. **红石充能传播（M6-01）**：区分强充能（`strong`：电源/中继器/比较器直充，可经实心块二次传导给邻粉）与弱充能（`weak`：红石粉直充，激活邻元件但不二次传粉），信号 `0..15` 每格衰减 `1`；支持粉、红石块、拉杆、按钮、压力板、火把（2 刻反相）、中继器（1–4 档延时 + 侧面锁存）、比较器（比较 / 作差 / 容器测满 `0..15`）、侦测器（1 刻脉冲）与红石灯。信号与状态经 `Mc.world.get_block_data / set_block_data` 持久化，零包 `redstone_max_power <= 0` 静默。
2. **活塞 12 格推拉与粘连（M6-02）**：基于 BFS/DFS 解析推动链——普通块串推，粘液块/蜂蜜块按 6 邻粘连扩展（两者互不粘连），不可推动方块（基岩/容器/黑曜石/已伸出活塞）阻断，可替换/附着块压毁掉落，总移动格数上限 `rule("piston_push_limit")`（12）；同步迁移被推格的 `block_data`；粘性活塞收回拉回前方 1 格（单刻短脉冲吐块）。
3. **漏斗、发射器与矿车铁轨（M6-03）**：漏斗按 `rule("hopper_cooldown_ticks")`（8 刻）受红石充能锁止、优先按 `facing` 推入目标容器、再从上方容器抽取或吸取上方 `mc:item`；投掷器/发射器红石上升沿随机抽槽投出/发射箭/点火/倒水；矿车沿铁轨（直/弯/充能轨加速制动/探测轨输出信号）运动。
4. **VanillaPack M6 集成（M6-04）**：纯公开 API 追加红石核心方块与 `m6_redstone.gd` 交互接线，保持既有 69 块顺序与 `bridge-parity` 全绿。
