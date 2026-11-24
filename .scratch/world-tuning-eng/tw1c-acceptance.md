# T-W1c 验收记录(红方主 · 2026-11-24)

票: docs/world-tuning-tickets.md T-W1c(外扩·居中机制 + 分带最小生成 + 尺寸档开发开关, 默认 M = 1)。
分支 tw1c(起点 = feat/world-tuning tip 6f0a7df), 施工卡 W1c-00..W1c-09(卡序即提交序, 蓝本 §5)。
本文件是票面证据的分支内落盘; 日志与探针脚本不入库(仓外 C:\Users\user\AppData\Local\Temp\opencode\ 留痕)。
引用纪律: 一律「文件 + 函数名 / 锚名」, 不写裸行号。
性能口径: 开发机(Node v24 / Windows)实测; iPad 5 零实测。

## 基线核对(开工)

- 分支 tw1c = feat/world-tuning tip 6f0a7df(HEAD 逐值一致, 工作区干净); 基线 npm test 2673 pass / 0 fail / 1 skip(T7 门控), lint 零错。
- tw1-p2(权威表清表 + 合成纯角夹具)截至 W1c-01 开工**未入集成分支**(feat/world-tuning tip 仍 6f0a7df)——W1c-05 开工前按派令复核。

## 卡账(每卡: 提交号 + 红绿证据 + 陷阱自检)

### W1c-00 基线锁扩面(绿 → 绿, 零变化锁不凑红)——提交 032cec5

- 证据: test/size-tiers.test.js 段 A(新建场入口快照: 建造 basement/house 两场景 + 坦克场 worldCells sha256、体验馆账本 7746 条逐条目串 sha256)+ 段 B(结构锚点字面夹具: TANK_RANGE / MATH_WORLD / SHOWROOM / 跳一跳 tier 1/5/10 路界 / 指挥官原点公式 / 竞技场中心 / 镇 op 流前 6 条 / 镇出生意图与回程线 / ADV_NETHER / ADV_DEN / 远征三图回程门)+ 有牙自证(翻转一格哈希必变)。锁值取自基线 6f0a7df 实跑探针(仓外 wt1c00-probe*.js), 不凭记忆。
- 装具扩面(test/helpers/sized-world.js): 装载链镜像 index.html 补 7 件(save-slot / sync / world-journal-core / modes/build / modes/tank-range / showroom-core), vm 桩三件(document = fake-dom mkEl 记忆化、Tank = 顶层钩子注册空转、addEventListener = pagehide 兜底空转)。**160² 七场景哈希逐值不变**(探针 match 全 true, oob 全 0)——扩面零影响实证。
- 陷阱自检: 探针不入库(仓外临时件); 假 DOM 走 test/helpers/fake-dom.js mkEl(conventions §7.2); vm 域产物 JSON 往返(跳一跳路界首版踩「vm 域摊平门面」假红——actual 与 expected 打印同形而 deepStrictEqual 红, 按蓝本 §10 陷阱 JSON 往返修复); 160² 越界哨兵零命中(三新入口 + 账本派生两次建场仿真)。
- 全量: 2686 pass / 0 fail(基线 2673 + 新 13), lint 零错。

### W1c-01 开关 + 存档隔离 + 中心常量(原子卡)

- 红证据(红方主自证, 提交 032cec5 后、派绿前): test/size-tiers.test.js 段 C 五红——
  - 四条 ReferenceError(新接口, **装具炸, 非断言红**, 如实标注): WT_SIZES / WT_SIZE / PHASE1_CENTER 未定义(缺省路径 / ?wtSize=320 选档 / 非白名单回默认 / PHASE1_CENTER 恒等四档);
  - 一条 AssertionError(开发档存档隔离: 假 fetch 记账非空、假 localStorage 有写入、SYNC_KEYS 含 build_world_save)。
  - 两条现状绿收编(零变化锁): 默认档注册制(build_world_save 照常注册)、装具口径(160² vm 域无 location / 无 localStorage)。
- 装具迁移(随红一起落盘): 尺寸注入从「源串替换 NCX」换为「给上下文 location.search 走 config 真解析器」(160 不带 location = 无参数路径同 boot 冒烟环境; 开发档另注入 http protocol 让 SyncDB.enabled=true 走真分支 + 记账假 localStorage/fetch/setTimeout 桩)。审计附录 A 的源串替换探针手法自此失效, 新探针一律走 location.search(蓝本 §10)。
- 红面边界: 160²(缺省路径)在实现前全绿(七场景快照 + 段 A/B 全部)——红恰好盖住「非默认档 + 隔离」两面, 与原子卡边界一致。
- 绿施工(新起 implement-engineer, 只动 js/config.js +41/-8 与 js/sync.js +41/-1): config 落 `WT_SIZES`/`WT_SIZE`(IIFE: typeof location 守卫 + try/catch + 正则解析 `?wtSize=`, 白名单取值, 缺省/非法回 160)、`NCX/NCZ = WT_SIZE / CHUNK` 改派生、`PHASE1_CENTER = {x: Math.round(WORLD_W/2)-16, z: Math.round(WORLD_D/2)-16}`(注释写明恒等式右边是图心 − 16、本卡只加不接); sync 落模块级 `WT_DEV_SYNC`(装载期判定, 在 enabled 语义之外)+ `WT_DEV_STORE` 单例内存表——init 整体旁路(不发 fetch、不写镜像键)、get/set/remove 分流、slot 不注册、push 显式空转; 默认档全部原路径。绿方回执的实现取舍四处(判定提常量/命名自定/miss 取 null 对齐 getItem/slot 注册守卫内联)均语义等价、已核 diff。
- 验收(红方主亲自): `node --test test/size-tiers.test.js` 20/20; `npm test` 全量 2693 pass / 0 fail / 1 skip(T7 门控)——含 test/edge-geometry.test.js 全矩阵(320²/480² 改由 ?wtSize 驱动)与七场景快照原样绿; `npm run lint` 零错; 160² 快照锁值零漂移; git diff 确认绿方零触碰 test/。
- 提交号: 见 git log W1c-01 行(随卡入库文件: js/config.js · js/sync.js · test/helpers/sized-world.js · test/size-tiers.test.js · 本记录)。
- 检查点证据补录(仓外探针 wt1c01-probe.js 实读, 2026-11-24): 开发档 320² —— fetchLog 空(0 次调用)、假 localStorage 全类记账空(0 次, 连 init 的 getItem 都不发生)、SYNC_KEYS.length = 0(build_world_save 未注册)、WT_SIZE = 320 / W = 320 / ADV_O = {x:80, z:80}(o 出入口照常派生); 默认档 160² —— WT_SIZE = 160 / NCX = 10 / ADV_O = {x:0, z:0} / SYNC_KEYS 含 build_world_save(注册制原样) / typeof location === "undefined" / typeof localStorage === "undefined"(无参数路径环境同旧, 隔离逻辑零触发)。
- 经理检查点回报三项记录项(票级评审单独核, 各补一行): ① 开发档关页收口——sync.js 顶层 pagehide 注册经装具 addEventListener 空转桩承接, 浏览器开发档下该回调走到 SyncDB.push, 其首行 `if (WT_DEV_SYNC) return;` 显式空转, 不触 localStorage 与网络; ② 服务端推送到档——开发档下 push 全路径空转, 服务端推送至多进 WT_DEV_STORE 内存表(实际: init 旁路无镜像, deviceId 恒 null, 无任何服务端数据进入口); ③ 音量偏好直存——js/audio-vol-ui.js 的 localStorage 直写是「这台设备喇叭的事」有意不进 SyncDB(经理盘点确认全仓唯一直写点), 开发档不隔离它属预期行为。

### W1c-02a 家园核·地层与高度场——提交见 git log(随卡入库: js/adventure-core.js · js/scene-kit.js · test/size-tiers.test.js 段 D · test/scene-kit.test.js W1c-02a 段 · 本记录)

- 红证据(红方主自证, 合并 3d5ca42 后): test/size-tiers.test.js 段 D 三红(地表平移等价 320² / 矿散布 320² / 矿散布 240² 非对齐偏移, 全 AssertionError——现状高度场噪声与矿散列吃世界坐标); test/scene-kit.test.js 两红(heightAt org 噪声平移协变 / 压平圆锚世界 + amp 回调内容格)。假红自查: 160² 对 160² 自比零失配(索引公式无误), 320² 地表失配 23776 格为实现真红。
- 绿施工(新起 implement-engineer, 只动 js/adventure-core.js +132/-52 与 js/scene-kit.js +23/-7): advContentOffset/ADV_O 装载序前移到地图常量段(派生表 ADV_FLATS/ADV_HUT_C 装载期消费 ADV_O 的次序前提; 前移不进同源 grep 允许面, W1-07 实证绿); advShift/advShiftAll(逐字段显式, 嵌套 ore/steps/y0/salt 不平移)与 advContentRand 三件新符号进 exports 手工清单; 17 张坐标表装载期派生(字面量原位); advHeightAt 传 org=ADV_O + amp 回调世界坐标换算(i·16+ADV_O); 核区散列调用点 7 处改 advContentRand(矿种子/y 选取/簇长/游走×2/湖黏土/坑壁矿化), 带与角 fs.rand 零触碰; heightAt 加可选 opts.org(噪声内容坐标/压平圆锚世界/amp 回调内容格/缺省零偏移 IEEE 恒等)。
- 红方主裁决留痕: 绿方首版为适配红测试「amp 回调终见下标」断言改了 heightAt 四角求值序(a,b,c,d → d,c,b,a)——裁定为**测试缺陷非实现需求**(断言不该依赖求值序), 红方修测试为「收集全部回调下标的集合」(恰 4 次 + 集合 = {(3,4) 格}), 绿方恢复原求值序, 产线 diff 收窄到只剩 org 语义。
- 验收(红方主亲自): size-tiers + scene-kit 39/39; npm test 全量 2701 pass / 0 fail / 1 skip(T7 门控)——七场景快照、段 A 全部 sha256、edge-geometry 51 条全矩阵、boot 冒烟原样绿; npm run lint 零错; 160² 零漂移(ADV_O 零向量下全部新路径数学恒等); 建场函数体零字面量偏移散写(diff 核过, 唯一 + ADV_O 在派生钦定位)。

### W1c-02b 家园核·结构段与植被——提交见 git log(随卡入库: js/adventure-core.js · js/prefab-kit.js · test/size-tiers.test.js 段 E · test/prefab-kit.test.js W1c-02b 段 · 本记录)

- 红证据(红方主自证, 02a 提交后): test/size-tiers.test.js 段 E 三红(I2 全量 320² / 240² 非对齐 / 480² 步长 7 抽样, AssertionError——植被/树/巢丘掷点现状吃世界坐标); test/prefab-kit.test.js 两红(mound org 平移协变与 org 缺省恒等, 红因 =「未知 v 键 org」守卫 throw——新 v 键未实现的合法新接口红, 如实归类; 首版协变条的红因是红方自错 k.record 不存在, 已修为装具 spySet().rec() + JSON 往返)。
- 绿施工(新起 implement-engineer, 只动 js/adventure-core.js +61/-22 与 js/prefab-kit.js +13/-4): advInCore 新纯函数([32,128)×[24,128), 进 exports); advTreeSpots 分治(候选循环 advInCore 排除非核格 + 散列 advContentRand——「内容 ∈[2,158)² 减带足印」与 advInCore 域数学恒等, 160² 零过滤, 排序并列键吃世界坐标平移不变保序); 树家族核区两调用点传 org=ADV_O(tree 的 salt 传 undefined 占位保缺省口径 / pine 显式 g.salt+1); advBuildNest 的 place 传 v.org=ADV_O; 黑巢 advBuildDenNest 丘体掷点 5103 改 advContentRand(绿方偏差处置: 该函数无 place 调用——mound 行注释原文「黑巢异形巨丘不属此行」, 经手写循环的掷点内容化等价达成, 裁定收); 核区散列 11 处改 advContentRand(草丛 9101 / 石阵 7801 系 / 松林候选 7701 / 花田 7901 系×2 / 花丛 9201/9202 / 牧场环带 7400/7500 系), 巢避让判据保世界坐标吃平移表不内容化; prefab-kit mound 行 defaults 加 org(未知 v 键守卫按 defaults 键集派生自动放行, 守卫本体零改动), 掷点减 e.org。
- 验收(红方主亲自): size-tiers + prefab-kit 121/121; npm test 全量 2706 pass / 0 fail / 1 skip——七场景快照、段 A 全部 sha256、edge-geometry 51 条、boot 冒烟原样绿; npm run lint 零错; 160² 零漂移; diff 全 hunk 核过(带与角 fs.rand 零触碰, maps/dims/scene-kit 零改动)。

## 待验与检查点

- W1c-01 提交后为**检查点**: 停下回报经理(存档隔离证据、开关缺省证据、装具迁移后 T-W1 全矩阵与七场景原样绿、对蓝本 §4.3/§4.4 的偏离), 放行后才进 02a。
- 东门镇界联动复核(T-W1 手玩腿)仍待验(上游 T-W1 验收记录 §5), W1c-04 / 06b / 09 相关腿自动腿先行、手玩并入 PO 一次手玩。
