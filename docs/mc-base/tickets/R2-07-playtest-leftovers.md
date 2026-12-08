# R2-07 试玩遗留小缺陷五项（任务 5）
> 依赖：R2-05（GUT user:// 沙箱）· 预估 1 d · 实现者 leftovers-a（glm-5.3-flash；单项卡住超过 3 轮定位即停下报 lead 升 5.4）· 上游：PO 指令「先做 1、3、5、6」· 五项相互独立，按 ①→⑤ 顺序做，每项独立可交付

## 目标
M1.5 期间已定位、已归档未修的五项小缺陷一次清还。每项：定位 → 最小修复 → 用例锁定。

## 五项（事实均为 lead 既往定位结论，动手前先读对应源码复核）

### ① 触屏点按落在非首帧即丢（`mc_player.gd` ≈ :729）
- 现象：点按的攻击/使用锁存只在刻的首帧被消费，点按事件到达时若当前刻已过首帧，要等到下一刻；与 R1-04 ⑩「点按刻首帧消费」的隔离补丁是同一处逻辑。
- 要求：点按在本刻内任意物理帧到达都能被消费一次（且仅一次），不改变长按语义。**先复现**（写一个会在修复前失败的用例），再改。

### ② `Mc.save.register_fragment` 无注销面
- 现象：存档片段登记后没有反注册入口；包卸载后残留悬空 fragment（M1.5 ⑱ 只做了隔离）。
- 要求：补 `unregister_fragment(id)`（或在包卸载回滚里自动摘除本包登记的片段，与 `McHUD` 皮肤归属 `_skin_owner` 同口径——二选一，选后者须说明理由）；公开成员预算 T1：`McSave` N 预算紧，新增公开方法须登记 `t1` 登记表并在本票写明。卸包 → fragment 表不再含该包项；重复注销无副作用。

### ③ 贴区块列缘的实体逃离不可达抖动
- 现象：实体贴列（chunk column）边缘执行「逃离」目标时，目标点落在未加载/不可达侧，导航来回抖动（M1.5 ⑮ fox flake 的根因，当时只挪了夹具列中心）。
- 要求：逃离目标点选取时把目标钳回**当前已加载且可达**的列内（复用 `nav_grid` 现有可达判定，不新造）；用例：实体置列缘、威胁在外侧 → 连续 N 刻位移方向稳定、不出现往返。**若复现后发现根因与上述不符，停下报 lead，不要扩大改动。**

### ④ creeper 膨胀动画静态（`swell_amount = 0`）
- 现象：creeper 引爆前膨胀的模型动画输入恒 0，动画不动。
- 要求：查 vanilla 实体模型 `creeper` 的 molang/动画里 `swell_amount`（或同名变量）由哪个引擎字段供给，接上真实膨胀进度（引爆倒计时比例，数值口径以 VanillaPack 数据为准，不在引擎写死）；用例：creeper 进入 swell 后该输入随刻单调增。参考 `docs/mc-base/facts/molang-census.md`。

### ⑤ 触屏有效灵敏度偏低（`touch_look_sens 1.0 × 0.0022`，约为旧网页版一半）
- 现象：触屏转向灵敏度只有旧网页版的一半，孩子要划两下。
- 要求：**数值由 PO 定**，本票不自行改数——做成 VanillaPack `rules.json` 里一个已有的 rule 键（查 `touch_look_sens` 是否已是 rule；不是则升为 rule，零包缺省保持现值不变，T3 口径），并在「实测记录」里给出 1.0 / 1.5 / 2.0 三档下「划过半屏 = 转多少度」的对照表供 PO 选。同时把旧网页版的实际灵敏度算式查清写进记录（`js/` 下触屏视角代码，先查 GLOSSARY.md 找模块）。

## 验收
1. 每项至少一个修复前必红、修复后绿的 GUT 用例（⑤ 除外：⑤ 要有 rule 读取用例 + 对照表）。
2. 相关套件 `GUT_SELECT=test_player_touch,test_save,test_entities_*,test_hostile_*,test_hud_touch_input` 中涉及者绿（以实际存在的套件名为准，先 `glob` 确认）。
3. `npm run lint:gd` 零命中；`npm run test:fast` 绿；T8 基线不升；MC 数值只住 VanillaPack（T3）。
4. 每项在 `docs/mc-base/m1-report.md` 的 M1.5 清还表（或紧随其后的遗留表）里标「已修 + 提交号占位」。

## 不要做
- 五项之外不顺手重构；不碰 `mc_game.gd` / `streamer.gd` / `app/loading.gd`（R2-06 在改）、`chunk_mesher.gd` / `chunk_material.gdshader` / 方块纹理与着色数据（R2-08 在改）、addons/。
- 不 git 提交；不删 `.scratch` 已跟踪文件；不改 `.gutconfig.json`。
- **同一时刻只允许一个 Godot 实例跑 GUT**：第一阶段只写代码、不跑 Godot，完成后停下向 lead 报告，等 lead 给窗口再跑。PO 的游戏进程不要动；重启游戏禁止 `Get-Process Godot* | Stop-Process`。
- 每次 `read` ≤ 200 行。

## 实测记录
-（实现者按 ①–⑤ 分节填写）
