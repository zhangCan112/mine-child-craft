# T-W3 验收记录(W3-05 手玩验证 · vm 预演 + 开发档预灌代签)

日期:2026-11-27 · 基线:worktree `tw3-save-migration` 分支 `tw3` @ 1a046b3(W3-04 后)
拍板档:产线 M=480²(ADR 0026;spec §5.8 行 10)· K=1 纯平移 · 数据来源:服务端镜像仓外副本

## (a) vm 预演(自动化,真 SaveMigration + 真槽)

- 前置:按 T-W4 §8.2 ① 取副本——`E:\my-craft-demo\data\` 整目录复制到仓外
  `C:\Users\user\AppData\Local\Temp\opencode\tw3-manual-data-20261127\`(带时间戳,含孩子的数据,
  **不进仓库、不进文档**;本记录只含计数与哈希)。
- 探针:`.scratch/world-tuning-eng/tw3-vm-preview.cjs`(本票新增,可复跑:
  `node .scratch/world-tuning-eng/tw3-vm-preview.cjs <副本目录>`)。附录 A 的 dry-run
  探针是平移逻辑的探针内复刻,本预演按蓝本 §6.2 要求全部换成真链:坐标平移只走
  js/save-migration-core.js 的 SaveMigration(经真槽 decode 对账,`mkBoot` 480 全链
  真槽 + `mkSizedWorld` 480 真 journal 重放),零复刻代码。
- 机械口径:每份镜像 160/480 双槽对照——八坐标键以 160 侧产物为基准对照 480 侧
  平移形;**七个非坐标键与进度键逐字节相等 = 「迁移零碰」的机械口径**;二次 load
  投影逐字节相同 = 幂等;存回读 `_v`/`layout` = 记录代标;`mkWorldJournal` 真 replay
  后 `oob()` 计数 = 零越界;原南带(z∈[128,159])键相对 `ADV_SPAWN` 位置跨布局守恒。
- 报告全文:`tw3-vm-preview-report.txt`(同目录)。读数摘要(哈希取 sha256 前 12 位):

| 设备(掩码) | 探险哈希 | edits 条数 | 平移计数(e/p/f/c/dp/dm/g/ore) | 未解析 | 非坐标键 | 幂等 | 存回记录 | 重放 oob | 旧南带键 | 建造哈希 | 建造条数 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| dv-muth1… | 90d2d59182ee | 2406(七桶) | 2406/1/2/0/0/0/1/205 | 0 | OK | OK | _v:3+layout OK | 0 | 364 守恒 | b88dfcfc82ad | 3151 |
| dv-mv0t0… | d827ef3866b0 | 1723 | 1723/1/0/0/0/0/0/0 | 0 | OK | OK | OK | 0 | 250 守恒 | c25ffda3840e | 477 |
| dv-mvdco… | 351682d18a18 | 1849 | 1849/1/0/0/0/0/0/0 | 0 | OK | OK | OK | 0 | 248 守恒 | 6c08a1196ebe | 1 |
| dv-mvj1e… | 61a5d2bf70a1 | 107 | 107/1/0/0/0/0/0/0 | 0 | OK | OK | OK | 0 | 0 | f7106daa56f6 | 0 |

- **总判定 PASS**:四份镜像(覆盖蓝本 §1.2 全部档形:_v:2 重档 / 单桶轻档 / _v:1 键不全档 /
  建造无 `_v` 版本 0 档)全部零未解析键、零越界、二次 load 幂等、非坐标键 160/480 逐字节
  零碰、存回带 `_v:3`/`_v:2` 与 `layout {480,480}`、旧南带内改动相对出生点守恒。
- 与附录 A dry-run 读数对照:平移条数(edits 2406/oreRegen 205/pos 1/furnaces 2/golems 1)、
  建造条数(3151/477/1/0)逐数一致——复刻与真实现的分叉面为零。
- 如实登记两处既有语义(非本票引入,迁移未碰):dv-muth1 的 `oreRegen` 存在 NaN 值
  (Q-H 既有缺陷,键形合法照迁、值原样);`denPos`/`denMobs` 真实档恒空,平移计数 0,
  键形覆盖由同名单测 G5/G6 钉。

## (b) 浏览器手玩(开发档预灌)——本票代签范围与转后继

- **已代签(自动化面)**:开发档预灌路径「`?wtSize=480` 隔离(存储走内存表)→
  `SyncDB.set(key, 副本文本)` → 进模式读档」已由同名单测钉死并全绿——G 组
  (`mkBoot` 480 预灌→八键平移→存回幂等→旧版本号不误迁)、H 组(建造真槽含
  progress-device-a/b 真实夹具)、N 组(异常档界检查)、L 组(异常档原档逐字节保留)。
- **转后继(人肉走查)**:小屋/农田/孩子搭的东西「都在、都到得了」、上次下线位置/箱子/
  炉/篝火/傀儡抽检、「在旧边缘带内下线再进」的悬空或嵌入观察——并入 W4-08 产线路径
  正式手玩签收(需求线 Q-F 已裁,蓝本 §6.2 W3-05 (c))。预灌操作步骤(供 W4-08 取用):
  打开 `index.html?wtSize=480`(W4-01 翻值前,或旁路 origin),控制台
  `SyncDB.set('adventure_world_save', <副本文本>)` 与 `SyncDB.set('build_world_save', …)`,
  再进探险与建造;**只能在翻值前的构建上做,翻值后 `?wtSize=480` 即产线路径**。

## 红绿证据链(同票各卡)

- W3-02:红 21t/20f(全 AssertionError)→ 28/28 绿,提交 7756377(含变异自证 3 抓红)
- W3-03:红 4 条接线面(全 AssertionError)→ 全量 3024 pass,提交 01ac970(变异 3 抓红;
  打回轮:绿方六点档形实证成立红方修夹具、产线兜底块裁定撤换改装具铺容器名)
- W3-04:红 M/N 两条 + L 现状锁 → 全量 3027 pass,提交 1a046b3(打回轮:红方计数断言
  与史前帧 seed 两处笔误实证修正;变异 2 抓红)

## 给 T-W4 的交接声明(蓝本 §9, 收口留痕)

1. **W4-01 翻值不写迁移代码。**平移步自带触发条件(档内尺寸 ≠ 当前产线档, decode 对账
   只认 `layout` 不读 `_v`)——切档卡零迁移代码, 已由 G 组「存回档 `_v` 改回 2 再读仍不
   平移」+ C 组纯核心同款背书。
2. **切档前先做外部备份**(T-W4 §4.5.1)。本票没有备份键(Q-D 已接受), 那是首启回退的
   唯一手段; **T-W4 §4.5.1 必须先于孩子路径切档执行**。
3. **回退只能退到含 T-W3 的构建。**含本票的构建读 `layout {480,480}` 的档会反向平移回
   160²(整数坐标无损; 更早的构建读 `_v:3`/建造 `_v:2` 档回落 defaults)。
4. **服务端镜像体量**:真实档迁移后实测读数见上表(哈希口径), 蓝本 §4.5 的安全网里任何
   「多存一份」的做法都要先过 200KB 上限这条(Q-G 另票)。
5. **W4-00 与本票都改 test/helpers/sized-world.js**(各一行, 本票在 FILES 清单
   world-journal-core 后补 save-migration-core 一行)——先合先得, 后合者 rebase。
6. **W4-08 的 H1 抽检**建议加一项:在旧边缘带内下线再进(迁移后落新区, 可能悬空或嵌入,
   记入走查记录不作失败); 预灌操作步骤见上节(b)。
7. **开档即平移已在产线态生效**:本票合入后(默认档仍 160)每次读档对账, 真实档首读即
   升 `_v:3`/`_v:2` 并记 `layout {160,160}`(坐标零变化)——浸泡期语义由 F 组钉死;
   T-W4 无需再为新档读写写任何兼容代码。

## 计划内改测试与装具扩装清单(蓝本 §6.4 授权, 留痕)

| 处 | 改义 | 提交 |
|---|---|---|
| test/adventure-core.test.js 守门 | 钉 `version: 3`、`from === 1`、encode 写 `SaveMigration.stamp(`、decode 首句 `SaveMigration.adv(sv,`;**新增加强断言 decode 体零 `sv.` 直读**(陷阱 2 机械抓);窗口扩 1200→6500 并收窄体界防误盖后续槽 | 01ac970 |
| test/adventure-mode.test.js:835 | `saved._v === 2` → `=== 3` 并补 `layout` 断言 | 01ac970 |
| test/adventure-mode.test.js(:454 后) | 装具扩装:铺 `globalThis.SaveMigration` 容器名(壳 schema 调用期消费;初版 Object.assign 铺键形态经 W3-03 打回轮裁定改容器名,mkWorldJournal 先例同辙) | 01ac970 |
| test/adventure-nether.test.js(:509 后) | 同款铺容器名 | 01ac970 |
| test/showroom-mode.test.js(:378 后) | `eng.SaveMigration = require(...)`(vm context 属性面) | 01ac970 |
| test/helpers/sized-world.js FILES | world-journal-core 后补 `js/save-migration-core.js` 一行 | 01ac970 |
| test/save-migration-core.test.js | 本票主红测件:W3-02 A–E+装载序守门、W3-03 F–K、W3-04 L/N 续写(28 条) | 7756377/01ac970/1a046b3 |
| test/world-journal-core.test.js | W3-04 M 组续写(注入形态+缺省现状锁) | 1a046b3 |

随接线注释顺改四处(如实化,无行为):adventure.js 槽注释 v3 改述 / adventure-core.js
:4332 接线注释 / build.js:419 补布局记录 / adventure-core.test.js:2617 断言消息。

## 孩子数据零入库声明

本记录与探针只含计数、哈希(sha256 前 12 位)与设备名掩码;真实镜像副本仅在仓外
临时目录,未入 git、未进任何文档字段。
