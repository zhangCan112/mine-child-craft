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
- **SYNC_KEYS 补证(2026-11-25, 经理令; 两版独立探针互证)**: architect 版(boot.test 口径全链)与我版(index.html 全序全链 + 开发档 http 注入 + 记账桩, 仓外 wt1c03-sync-probe.js)读数一致——开发档 320² 下 SYNC_KEYS = [daily_budget_save, play_extra_save, camp_rotation_save] 共 3 键, 来自 js/daily-budget.js 与 js/camp-rotation-core.js 的 registerSyncKeys 直调(不经 slot, 各一处, 源锚实读)。我检查点报的「SYNC_KEYS.length = 0」是 sized-world 装具子集口径(装具 FILES 不含 daily-budget/camp-rotation/main, 只覆盖经 slot 的 8 键), 不是产线行为错误, 但表述只对 slot 键成立——已按经理令修正 sync.js slot 注释(零行为, 随 03 提交带上)。3 键在开发档: SYNC_KEYS 无消费方(init 旁路, 回填/补传不跑)纯登记; 数据读写走 SyncDB.get/set 内存表(实测 SyncDB.get('daily_budget_save') 返回 main.js 初始化预算的内存值, camp_rotation_save miss 为 null), 假 localStorage 写 0 条、假 fetch 0 条——零真实存储触碰。默认档对照: SYNC_KEYS = 11(8 slot + 3 直调), 注册制原样。T-W2 宿主复用口径: WT_DEV_STORE 是唯一内存面, 判定面并为一行 `WT_DEV_SYNC = WT_SIZE !== 160 || WT_DEMO` 与本实现语义兼容(直调键的登记不受 WT_DEV_SYNC 影响, 属同步基建非档数据)。

### W1c-02a 家园核·地层与高度场——提交见 git log(随卡入库: js/adventure-core.js · js/scene-kit.js · test/size-tiers.test.js 段 D · test/scene-kit.test.js W1c-02a 段 · 本记录)

- 红证据(红方主自证, 合并 3d5ca42 后): test/size-tiers.test.js 段 D 三红(地表平移等价 320² / 矿散布 320² / 矿散布 240² 非对齐偏移, 全 AssertionError——现状高度场噪声与矿散列吃世界坐标); test/scene-kit.test.js 两红(heightAt org 噪声平移协变 / 压平圆锚世界 + amp 回调内容格)。假红自查: 160² 对 160² 自比零失配(索引公式无误), 320² 地表失配 23776 格为实现真红。
- 绿施工(新起 implement-engineer, 只动 js/adventure-core.js +132/-52 与 js/scene-kit.js +23/-7): advContentOffset/ADV_O 装载序前移到地图常量段(派生表 ADV_FLATS/ADV_HUT_C 装载期消费 ADV_O 的次序前提; 前移不进同源 grep 允许面, W1-07 实证绿); advShift/advShiftAll(逐字段显式, 嵌套 ore/steps/y0/salt 不平移)与 advContentRand 三件新符号进 exports 手工清单; 17 张坐标表装载期派生(字面量原位); advHeightAt 传 org=ADV_O + amp 回调世界坐标换算(i·16+ADV_O); 核区散列调用点 7 处改 advContentRand(矿种子/y 选取/簇长/游走×2/湖黏土/坑壁矿化), 带与角 fs.rand 零触碰; heightAt 加可选 opts.org(噪声内容坐标/压平圆锚世界/amp 回调内容格/缺省零偏移 IEEE 恒等)。
- 红方主裁决留痕: 绿方首版为适配红测试「amp 回调终见下标」断言改了 heightAt 四角求值序(a,b,c,d → d,c,b,a)——裁定为**测试缺陷非实现需求**(断言不该依赖求值序), 红方修测试为「收集全部回调下标的集合」(恰 4 次 + 集合 = {(3,4) 格}), 绿方恢复原求值序, 产线 diff 收窄到只剩 org 语义。
- 验收(红方主亲自): size-tiers + scene-kit 39/39; npm test 全量 2701 pass / 0 fail / 1 skip(T7 门控)——七场景快照、段 A 全部 sha256、edge-geometry 51 条全矩阵、boot 冒烟原样绿; npm run lint 零错; 160² 零漂移(ADV_O 零向量下全部新路径数学恒等); 建场函数体零字面量偏移散写(diff 核过, 唯一 + ADV_O 在派生钦定位)。

### W1c-02b 家园核·结构段与植被——提交见 git log(随卡入库: js/adventure-core.js · js/prefab-kit.js · test/size-tiers.test.js 段 E · test/prefab-kit.test.js W1c-02b 段 · 本记录)

- 红证据(红方主自证, 02a 提交后): test/size-tiers.test.js 段 E 三红(I2 全量 320² / 240² 非对齐 / 480² 步长 7 抽样, AssertionError——植被/树/巢丘掷点现状吃世界坐标); test/prefab-kit.test.js 两红(mound org 平移协变与 org 缺省恒等, 红因 =「未知 v 键 org」守卫 throw——新 v 键未实现的合法新接口红, 如实归类; 首版协变条的红因是红方自错 k.record 不存在, 已修为装具 spySet().rec() + JSON 往返)。
- 绿施工(新起 implement-engineer, 只动 js/adventure-core.js +61/-22 与 js/prefab-kit.js +13/-4): advInCore 新纯函数([32,128)×[24,128), 进 exports); advTreeSpots 分治(候选循环 advInCore 排除非核格 + 散列 advContentRand——「内容 ∈[2,158)² 减带足印」与 advInCore 域数学恒等, 160² 零过滤, 排序并列键吃世界坐标平移不变保序); 树家族核区两调用点传 org=ADV_O(tree 的 salt 传 undefined 占位保缺省口径 / pine 显式 g.salt+1); advBuildNest 的 place 传 v.org=ADV_O; 黑巢 advBuildDenNest 丘体掷点 5103 改 advContentRand(绿方偏差处置: 该函数无 place 调用——mound 行注释原文「黑巢异形巨丘不属此行」, 经手写循环的掷点内容化等价达成, 裁定收); 核区散列 11 处改 advContentRand(草丛 9101 / 石阵 7801 系 / 松林候选 7701 / 花田 7901 系×2 / 花丛 9201/9202 / 牧场环带 7400/7500 系), 巢避让判据保世界坐标吃平移表不内容化; prefab-kit mound 行 defaults 加 org(未知 v 键守卫按 defaults 键集派生自动放行, 守卫本体零改动), 掷点减 e.org。
- 验收(红方主亲自): size-tiers + prefab-kit 121/121; npm test 全量 2706 pass / 0 fail / 1 skip——七场景快照、段 A 全部 sha256、edge-geometry 51 条、boot 冒烟原样绿; npm run lint 零错; 160² 零漂移; diff 全 hunk 核过(带与角 fs.rand 零触碰, maps/dims/scene-kit 零改动)。

### W1c-03 分带 + 参数槽 + 地形屏障(原子卡)——提交见 git log(随卡入库: js/adventure-core.js · test/size-tiers.test.js 段 F · 本记录)

- 红证据(红方主自证, 02b 提交后): test/size-tiers.test.js 段 F 五红(参数槽键集 ReferenceError / 槽引用缺失 / 新区树数 0 / 草丛花比值 ≈1 / 屏障 ReferenceError)。红方口径修正两次留痕: ① 槽值守门首版泛匹配浮点字面量撞既有矿密度数值(0.003×3 处), 改「消费点引槽 + 消费行无数值」口径; ② 绿方暂停窗口实证三处统计缺陷, 红方裁定皆测试缺陷并修——草丛/花改列顶口径(装饰即列顶)、树改列内含原木(冠盖不住干列)、坡度钉测改 rim 自身序列相邻差 ≤ 1(蓝本红线钉在 rim 公式层 rimW ≥ 2·rimH; 丘体与 rim 叠加的局部 2 格差是两层各自 ≤1 的自然合成, 观感调优归 W1-3)。
- **配额暂停插曲(经理调度, 2026-11-24 深夜)**: architect 关键路径优先, 绿方安全收口(产线零开工)约数小时, 恢复后从实现步骤直接续跑——收口纪律与断点留痕按派令第六节执行。
- 绿施工(续用原绿方会话, 只动 js/adventure-core.js +144/-10): ADV_NEWLAND 槽(蓝本样例值, 注释「工程线临时样例待 W1-3 回填只改槽值」)、advNewlandBand(切比雪夫格距离, core 复用 advInCore)、advNewlandRim(山脊形 + 门洞走廊先判归零 + 东向 openZ 两行贯穿 + 角侧交叠取 max + core/带内恒零, 缺省 g=ADV_EDGE_GEOM)、advHeightAt 加屏障项、advPlantNewlandTrees(新函数逐格独立概率, 守卫序核→带→7002 引槽→homeGates 3 格→草皮/无物; 不进 advTreeSpots 清单——清单语义 = 核区树, 牧场避让复用; 建场序插核区树后草丛前, 「顶上无物」天然让位)、草丛/花分带路由(三重排除先带后核, 新盐 9401/9402/9403 引槽, 花显式巢 3 格守卫——新区无老路半径守卫且黑巢驻新区西段, 绿方实现取舍已核可), exports 四件同步。
- 红方一处键错位打回(绿方实证): assertBandRatio 的中文 label 被误用为 zones 键(键为英文 tree/tuft/flower)——修为四参(key + labelZh), 31/31 复跑绿。两卡连续两次测试侧缺陷(01 恒真断言 + 03 键错位), 红方自检流程已加严: 断言消息内的动态值必须来自真实读数(本条 0 与 NaN 的假红因静态文本掩盖)。
- **同批应修落点(经理预审两项, 各单独成笔)**: ① sync.js slot 注释口径修正 a8948b2(仅注释; 全链两版探针互证结论入注, 防误导 T-W2); ② 隔离测试恒真断言收紧 a9874ab(notStrictEqual undefined → null; 变异自证: 临时让开发档 get 恒返 null 时 18 号转红, 撤销复绿; 提交形态 = 换入法单行成笔, 与段 F 分离)。
- 验收(红方主亲自): size-tiers 31/31; npm test 全量 2711 pass / 0 fail / 1 skip——七场景快照、段 A 全部 sha256、edge-geometry 51 条、boot 冒烟原样绿; npm run lint 零错; 160² 零漂移(160² 全域 ⊆ core∪带 → rim 恒 0、新区树零掷点、草丛花路由恒走老路); diff 全 hunk 核过(新盐 7002/9401/9402/9403 无撞段)。
- 提交号: 见 git log W1c-03 行(随卡入库文件: js/adventure-core.js · test/size-tiers.test.js · 本记录)。

### W1c-04 东向主路接东门——提交见 git log(随卡入库: js/adventure-core.js · test/size-tiers.test.js 段 G 与段 E 豁免 · 本记录)

- 红证据(红方主自证, 03 提交 + 合集成分支 c2f92ec 后): 段 G 三红(主路连续性断口 99 列 / 链接段结构锁 / 链接段树禁区全 false, 全 AssertionError)+ 一条现状绿(160² 缺口回归锚, 零变化锁)。
- 绿施工(新起 implement-engineer, 只动 js/adventure-core.js +28/-1): ADV_PATH_EAST 东段行具名常量(单行常量拼进数组, 字面量仍一处); 链接段装载期追加 = ADV_EDGE_GEOM 求值行紧后 `if (ADV_O.x > 0) ADV_PATH.push({...})`(const 绑定不可变内容可变, 不改 let; 值取原字面量 + o 路径, 与蓝本 §4.8 公式逐字对应, 无新字面量); 三消费者(advBuildPath/advTreeBlocked/advLivestockHerdOk)零改动自动生效。实测链接行 320² = {189, 287, 154, 155} 与结构锁逐字段一致; 160² ADV_PATH 仍 5 行。
- **红方裁决留痕(链接走廊豁免)**: 绿方验收时实证段 G 与段 E 的结构冲突——I2 域 [35,125)×[27,125) 与链接段(内容 x 109..124 × z 74/75 铺装 + 缺口树 (110,75) 因走廊进树禁区而不再生成)相交, 失配 70 格; 三者交集为空证明(160² 缺口锁 × I2 平移等价 × G1 连续性)不可同时满足, 蓝本 §4.5(e) 与 §4.8 无协调条款。裁定: 采纳绿方建议 (a), 段 E coreFullPairAssert 增链接走廊豁免——内容 z ∈ [71,78] × x ∈ [106,125)(主路两行 ± 树冠缓冲 3), 语义 = 「链接走廊语义面在非默认档按当档语义生成(填断口/走廊不堵树), 不参与平移等价」, 如实反映语义交叠, 先例 = T-W1 带等价排除集; 域内其余格继续逐块等价(牙未松: 480² 抽样线仍穿豁免带, 域外失配仍会红)。240²/480² 同豁免(链接段语义与尺寸无关)。
- 红方 lint 修(自己段 G 代码 5 处格式, --fix 零语义)。
- 验收(红方主亲自): size-tiers 35/35; npm test 全量 2715 pass / 0 fail / 1 skip——七场景快照、段 A sha256、edge-geometry 51 条、boot 冒烟原样绿; npm run lint 零错; 160² 逐字节不变(绿方 A/B 直证 sha256 同值 + 守卫 ADV_O.x > 0); 东门镇界联动手玩腿仍待验(自动腿已由 G1/G3/G4 与 edge-geometry 钉测覆盖, 手玩并入 PO 一次手玩)。
- 提交号: 见 git log W1c-04 行。
### W1c-05 远征三图(原子卡)——提交见 git log(随卡入库: js/adventure-core.js · js/adventure-maps-core.js · test/size-tiers.test.js 段 H · 本记录)

- 红证据(红方主自证, 04 提交 + 合集成分支 tip a00203a 后): test/size-tiers.test.js 段 H 五红——36 号 ReferenceError(expeditionGates 缺失, 装具口径如实标注) + 37 号 AssertionError(三图 gate 字面量滞留) + 38 号(内容表滞留) + 39 号(POI 采样列不等价) + 41 号(斜坡屏障中位差 < 1 不满足), 另 40 号现状绿(160² 三门回归锚, 零变化锁)。
- 绿施工(新起 implement-engineer; 限流中断一次, 带原 sessionID 续跑完成, 上文断点记录即该中断留痕): 只动 js/adventure-core.js +29 与 js/adventure-maps-core.js +134/-51——
  - adventure-core: ADV_EDGE_BASE 加 expedition 节(重锚规则与 home 门同一条: 离边距离 d 不变、沿边 along + o; 160 基准锚形 = 三图旧字面量 desert(58,3)/snow(58,155)/swamp(154,70)); advEdgeGeom 输出增 expeditionGates({px,pz,face}), 160² 派生逐值 = 旧字面量(快照锁与 T8 门位测试零漂移的前提)。
  - maps-core: 三图 gate 改读 ADV_EDGE_GEOM.expeditionGates; POI 坐标表 advShift/advShiftAll 只平移点字段(r/trapY/kinds/salt 等非坐标原位); 散列内容坐标化 5 处(沙漠露头 salt+1、植物 salt+2/+3、雪原散布 salt+4、沼泽散布 salt+4 → advContentRand; 云杉 pine salt+5 未动——POI 列均在禁区, 候选已内容化, 干高不影响采样列, 裁量已核); heightAt 两图 opts.org=ADV_O; mound place v.org=ADV_O; 沼泽橡树 SceneKit.tree 第 4 参 undefined(保 hashRand 旧口径)第 5 参 ADV_O; advMapRimH 新纯函数并进 exports。
  - 屏障形态(蓝本 §4.9): 首行守卫 `ADV_O.x <= 0` 恒 0(160² 全域零抬升, 快照零漂移硬线); 四向 e < rimW 内 round(rimH × (1 − e/rimW)), 角侧交叠取 max(advNewlandRim 同款纪律); 门区压平圆内归零——desert/snow 用各自 flats[0], swamp 无 flats 表, 绿方申报形态裁量: 按 advGateZoneBlocked 同款 `gate.px+2` 口径内联构造 gateFlat {cx: gate.px+2, cz: gate.pz, r: 12}, 与三图植被禁区同一几何, 验收通过。
- 验收(红方主亲自): size-tiers 41/41; npm test 全量 2726 pass / 0 fail / 1 skip(既有 T7 门控)——七场景快照、段 A sha256、edge-geometry 51 条、boot 冒烟原样绿; npm run lint 零错; 160² 零漂移(W1-00 快照锁 sha256 + 段 A 三场景, 全量绿中覆盖); diff 逐 hunk 核过(adventure-core 全审 + maps-core 屏障/门/散列/org 关键 hunk 抽核, 无越权面)。
- 提交号: 见 git log W1c-05 行。
### W1c-06a 下界 + 副本(原子卡)——提交见 git log(随卡入库: js/adventure-dims-core.js · test/size-tiers.test.js 段 I · 本记录)

- 红证据(红方主自证, 05 提交 740b505 + 合并 feat/world-tuning tip f8553e7 后): test/size-tiers.test.js 段 I 七红(42 下界锚点 / 43 副本嵌套锚点逐字段 / 44 隧道折线 + 守卫布防双域对比 / 45 ADV_DIMS spawn 派生跟随 / 46 下界建场跟随·新锚门体旧锚无门 / 47 两维建场内容采样等价 / 48 散列直调退役 grep), 48 条 41 绿 7 红、红因全 AssertionError(零装具炸)。红方自证中修掉自己 grep 断言的注释中段行误报(L68 以标点开头的块注释行, 改语句行首小写关键字/标识符口径)。
- 开工前置: 合并 feat/world-tuning tip f8553e7 入 tw1c(经理预并 tw2 子集 W2-00..05b + T-W2a 纯文档), 零冲突, 合并后全量 2799 pass / 1 skip / 0 fail 亲验——全量基数自此为 2799+段 I 7 = 2806。
- 绿施工(新起 implement-engineer, 只动 js/adventure-dims-core.js +107/-32): NETHER portal/base 与 DEN 全嵌套(hall/gate/chest/base/altar/boss/loot + rooms 七间 x1/z1/x2/z2)装载期 dimsShift 逐字段点名(r/h/y/WAVE/RING/HP/SPD/DMG 数值原位); TUNNELS 原表字面 + .map 全点 + o; GUARDS advShiftAll(x/z 与 hx/hz, type/y 不动); 出生区豁免阈 44 + o; 六处散列退役 advContentRand; ADV_DIMS 两行 spawn 零改动(已派生, 自动跟随); module.exports 零新增。
- **红方裁决留痕(三笔)**: ① 熔岩片锚形态偏离——红方派令预判「片锚=内容坐标 3 的倍数」经绿方实算必破 160² 锁(旧输入是片索引 floor(x/3) 非片锚, 换锚即漂移), 绿方唯一形态 advContentRand(片索引+o) 在「160 锁+I7 禁直调+320² 协变」三约束下成立, 裁定接受, 测试未动; ② 窄域兜底别名(票外发现)——town-npc 三装具裸 vm 域装载 dims-core 无 adventure-core, 装载期 advShift 直名 ReferenceError, 绿方加 dimsO/dimsShift/dimsShiftAll typeof 守卫(完整链指真件/窄域 160 基准零偏移退化, 窄域只读 town 行不建场语义自洽, 不导出), 全量绿的最小必要改动, 裁定接受; ③ 两处票面未点名但随核平移的建场字面——advDenMineRoom 调用字面(104,73)/(104,87) +o(段 I 采样点直接执法)与 bossR 六支火把表 +o(房四至已平移, 火把是其家具, 据蓝本「副本随核平移」补齐, 无直接测试, 申报备查), 裁定接受。
- 验收(红方主亲自): size-tiers 48/48; npm test 全量 2806 pass / 0 fail / 1 skip(既有 T7 门控); npm run lint 零错; 160² 零漂移(W1-00 nether/den sha256 逐字节 + 段 A 三快照 + 段 B 维度锚, 全量绿覆盖); diff 关键 hunk 逐项核过(守卫别名/嵌套派生/豁免/片锚/六散列/矿腔火把), 无越权面。
- 提交号: 见 git log W1c-06a 行。
### W1c-06b 小镇(原子卡)——提交见 git log(随卡入库: 六产线文件 · test/size-tiers.test.js 段 J · test/helpers/sized-world.js 扩面 · 本记录)

- 红证据(红方主自证, 06a 提交 713d697 + 合并 3ade2fc 后): test/size-tiers.test.js 段 J 六红(50 镇建场平移等价 / 51 出生+镇行 spawn / 52 保护判据采样等价 / 53 NPC 锚表双域 / 54 回程线源文本 / 段 B 回程线基线夹具迁移条), 54 条 48 绿 6 红、红因全 AssertionError;49 号 op 流零变化锁现状绿。段 B 回程线夹具按段头预告由红方迁移为派生口径(预告内迁移非绿方改测试)。红方自证中修自己一处装具口径错(52 号 run 取函数经 JSON 往返不可渡, 改批量表达式求值, 装具炸如实归类)。装具扩面: FILES 增 town-npc-anchor-core(index.html 相对位 dims 后 showroom 前, NPC 锚双域断言用)。
- 开工前置: 合并 feat/world-tuning tip 3ade2fc(T-W2 全卡并入 + 自测件撤除)零冲突, 合并后全量 2812 pass / 1 skip / 0 fail 亲验; 另按经理令完成设计线两笔注释订正前置(44186ce tree.near 实测口径 / c9ab6c5 rim 纯剖面口径, 各单独成笔)。
- 绿施工(新起 implement-engineer, 六产线文件 +112/−15): 缝① townConsumeOp 入口帧(浅拷贝平移 fill/recolor 四角与单点 x/z, tree/scrub 传 org, spinnerOf 同步, TOWN_MAP/townBuildSteps/townAssemblyOps 零改动); 缝② townSpawnIntent + o + 镇行 spawn 改派生自它; 缝③ townProtectedAt 入口换内容坐标(townO typeof 守卫, 判据字面量逐字不动, 同名单测 24/24); 缝④ TOWN_NPC_ANCHORS_RAW 保内容字面 + 装载期守卫派生平移表 + townAnchor(id) 单一出入口(未知 id 抛错, exports 增名)+ town-ui bellTowerAnchor / town-interact anchorById 守卫接线; 缝⑤ adventure.js ADV_TOWN_RETURN_Z = 132 + advO.z(advO 守卫)。
- **红方裁决留痕(T1a 双钉共存, 票外事项报经理)**: adventure-dims-core.test.js L613(T1a 旧钉)锁全文件含子串「const ADV_TOWN_RETURN_Z = 132;」, 与段 J/段 B 派生形态钉双测并存——绿方以声明后沿革注携带旧形字面维持两测全绿, 属字面兼容非本意统一; T1a 属 T1 线测试非本岗产物, 不越权迁移, 钉型是否随 06b 迁移转经理/票级评审定。
- 验收(红方主亲自): size-tiers 54/54; npm test 全量 2818 pass / 0 fail / 1 skip(既有 T7 门控); npm run lint 零错; 160² 零漂移(W1-00 七场景 sha256 + 段 A 账本 + 段 B 结构锚含镇 op 流/出生意图 160² 夹具); diff 六缝 hunk 逐项核过, 无越权面; 320² 镇建场越界哨兵零命中。
- 提交号: 见 git log W1c-06b 行。
### W1c-07 建造(原子卡)——提交见 git log(随卡入库: js/modes/build.js · test/size-tiers.test.js 段 K · 本记录)

- 红证据(红方主自证, 06b 提交 68747ca + T1a 迁移 1ee81bf + 证据落库 87d8f06 后): test/size-tiers.test.js 段 K 三红(55 两场景 8 锚格采样等价: 门洞/屋顶/楼梯/烟囱 / 56 场景出生点 + o / 57 野树干集合逐棵平移等价), 57 条 54 绿 3 红、红因全 AssertionError。160² 零变化锁由段 A 两场景 sha256 延续不重。
- 绿施工(新起 implement-engineer, 唯一产线文件 js/modes/build.js +129/−61): 垫片帧——模块级 let bfX/bfZ + bFill/bPut(转调加偏移), 场景与 prop 助手与 buildGrassField 内 SceneKit.fill→bFill 37 处、setBlockRaw→bPut 66 处机械改名; 野树判据 hashRand(cx+53, cz+91) 与保护矩形改内容坐标、循环直接迭代内容坐标(cx+bfX 写入)、SceneKit.tree 传 org({x:bfX, z:bfZ}); 出生 buildSpawnAt 加偏移; replay({block: setBlockRaw}) 原语原样保留。
- **红方裁决留痕(两笔形态裁量, 均接受)**: ① 帧包裹下沉——蓝本原案「loadScene 回调内设 bf」在装具路径(w.build() 直调行 build 绕开 buildLoadScene)下 bf 恒 0、三红永不转绿; 绿方改为 BUILD_SCENES 行 build 闭包 buildSceneFramed(进帧设 bf = PHASE1_CENTER−64 → 场景体 → finally 复位), 装载/重置/装具三路单点生效, replay 前复位语义不变(build 返回前复位), buildLoadScene/buildResetScene 零改动, 红测试权威裁决接受; ② 出生经 buildKitSpawn = ModeKit.spawn 装载期捕获——conventions 守门(模式层禁直写玩家六绑定, pos.set 直调正则)与 56 号钉联合约束下的合规形态, 捕获产线语义零变化, 守门全量绿背书。另定点树随核平移申报(院子 2 棵 + 小树林 2 环 + bfX/bfZ + org, 「全场景平移」意图, 57 号钉院子树)。
- 过程修正留痕(自证有牙): 首版野树循环保持世界坐标喂 bPut 致双重平移, oob 哨兵 320² 命中数百条(越界回卷污染对侧, 蓝本 §1.3 预警形态)、锚点错错相抵假绿——改内容循环后 oob 归零。
- 验收(红方主亲自): size-tiers 57/57; npm test 全量 2821 pass / 0 fail / 1 skip(既有 T7 门控); npm run lint 零错; 160² 零漂移(段 A basement/house sha256 893539e1/2212740a 与基线逐字节同 + 体验馆账本锁, 全量绿覆盖); diff 关键 hunk 逐项核过(垫片/帧包裹/野树内容循环/定点树/出生捕获/replay 保留), 无越权面。
- 提交号: 见 git log W1c-07 行。
### W1c-10 回家落点贴地(补卡, 2026-11-26)——提交见 git log(随卡入库: js/adventure-maps-core.js · js/adventure-core.js 1 行注释 · test/size-tiers.test.js 段 L · 本记录)

- **函数归属急核订正(最急件, 需求线/design-lead 裁定 + 红方读码确证)**: 回家落点权威 = advMapArriveAt(js/adventure-maps-core.js, ADV_GATE_FACE 查表 + 门心内推 2.5 + y 恒 ADV_GROUND+1), 回家链 = 壳层 advMapArriveAt(advHomeArriveGate(advDim))(「进界唯一出口」); advPortalExit 是 home↔下界往返出口记账——补卡早期文本误钉后者, 红方段 L 首版亦误, 经理急核后段 L 六条全部按真算式重写。真落点 320²: (140.5,25,26)/(136.5,25,286)/(34,25,152.5)/(314.5,25,155)(东门站 advEdgeEastArrivePad 垫墩, design-lead 逐字节吻合)。
- 红证据(红方主自证): 段 L 六条——58 八落点矩阵可站立(真链调 advMapArriveAt(advHomeArriveGate(来向)), 盒较差判准) / 59 320² 四门 y25 恒等(零变化锁) / 60 physics 三帧 y 稳 / 61 西门沿边真盒较差序列基线(零变化锁, 重采) / 62 五态绝对账(零变化锁, 真盒重测 {di1:5, di2:22, mai:22} 与 {ping:1, di1:7, di2:18, mai:23}, 达标 5/49·8/49 与票面一致) / 63 质量层终版(WA-15)。自证 63 条 60 绿 3 红(58/60/63), 红因全 AssertionError——480² 北/南真落点 (220.5,25,26)/(216.5,25,446) 脚头四格实心 id2/1: **补卡核心结论(480² 北/南埋)在真算式口径下成立**。(歧义注: 此 3 红快照是 63 号判据修正前的旧态——修正后 63 现状绿, 段 L 终态红 = 58/60 两条, 经理反向验证 2 败与终态一致。)
- **两绿竞态处置(流程失误留痕)**: 判准口径续令误开新会话未察觉, 原绿/续令绿一度并行写同文件——经理点破后串行化: 原绿冻结停笔(其 +48/−5 半成品归续令岗接管, 工时如实入账), 续令岗独占写域; 后续续令核对返回 ID。
- 绿施工(续令岗, maps-core +45 + adventure-core 1 行注释): advPortalExit 三处改动还原至 HEAD 逐字节(票外清零, git diff 核证); advMapArriveAt 贴地——typeof 守卫(getBlock/collides 调用期解析, Node 直调域恒等, maps-core 同名单测零回归)、盒 legal 闭包(collides 快速预判注明终判在盖格 + 盖格 floor(x±PLAYER.hx)×floor(z±PLAYER.hz) 逐格脚/头非 0 即不可站, 与 58 oracle 同构)、恒等守卫 legal(p.y) 原样返回(320² 四门全合法恒等)、向上搜 k=1..16 + WORLD_H 头格 break + 搜满原样返回交 voxel 兜底(禁区未碰); 注释订正「观感调优归 W1-3」→「屏障观感调优归 Wave 2 U3;demo ② 只回填槽值不调形态」(经理转 design-lead, 同卡一笔)。
- **红方裁决留痕(63 号打回, 绿方铁证成立)**: 63 号三目 `top >= 25 ? 99` 把高1(25)/高2(26)错折成埋级, 与同测试注释「预期高 2 走廊内」自相矛盾——红方判据错误非实现问题(63 量的是落点处地形态, 与实现返回 y 零耦合); 修正为 `top >= 27`(七态: 25=高1/26=高2 为合法表达标, 打回修正留痕 2026-11-26)。修后 63 现状绿(480² 北/南 top26+cheb3/2.5 走廊内 = 合法高 2; 320² 四值零变化锁)。
- **东门门件事实订正(订正早前误报)**: 灯柱(z152/157)距真落点盒 (154/155) 各 2 格, **真落点不碰门件**——早期「东门门件挡落点」系 advPortalExit 假落点上的观测; W1c-11(挪灯柱)已撤卡(未动工记零), 台账口径照经理令。
- 验收(红方主亲自): size-tiers 63/63; npm test 全量 2828 总 / 2827 pass / 0 fail / 1 skip(既有 T7 门控); npm run lint 全仓零错(段 L 12 处排版残差红方自修); 160² 零漂移(段 A sha256, 全量绿覆盖)。验收留痕: 八格矩阵真算式探针读数入本记录(320² 四门可站立 y25 恒等 / 480² 北南埋 2 修补后贴地高 2 走廊内); **交互注(需求线)**: W1c-10 验收按现状站门件旁 y27 高 2 走廊内, W1c-11 撤卡后如内容票挪灯柱落地东门自动回 y25 平位, 观感随扩容预览留痕确认。
- 提交号: 见 git log W1c-10 行。
### W1c-10·附 槽值回填(W1-3 定稿落地, 独立小笔)——提交见 git log

- design-lead 解禁(亲验批(二-d) eec6931 后发), 经理排期 W1c-10 检查点后。槽值只动 3 数: tree.near 0.003→**0.0044**〔WA-2, 局部密度口径定稿〕、flower 0.02/0.004→**0.005/0.001**;tuft 0.045/0.012 双值不变(工程现值即定稿);far 双值均不变。
- 491 号加定稿值牙(tree/tuft/flower deepStrictEqual 定稿值, 再回填仍只改此处期望与槽值);注释口径同步(定稿 §WA-2 引用、旧样例实测口径留档)。
- **段 F 花条打回裁决(红方判准缺陷自修)**: 花近圈统计含花田溢出常数项(~70 朵, 定稿 §花行「164 = 70 + 槽撒」背书)——比值判准在常数项下失义(旧 0.02 占比小侥幸绿, 定稿 0.005 后必红, 绿方探针溯源 155 = 84.5 槽撒 + 70.5 花田);改成分断言: 远圈纯槽贴 ±40%(主牙)+ 近圈 = 槽×格 + 70 ± 25%(花田只加);槽值本身由 491 定稿牙防守。修后实测 155 vs 期望 154.5、远圈 30 vs 30.7。
- 验收(红方主亲自): size-tiers 63/63(491 加牙不加条);npm test 全量 2828 总 / 2827 pass / 0 fail / 1 skip;lint 全仓零错;默认档零变化(160² 新区零掷点, 段 A sha256);段 F 树/草丛槽现读自适应佐证绿。
- 提交号: 见 git log W1c-10·附 行。
### W1c-08a 数学岛 + 跳一跳 + 指挥官——提交见 git log(随卡入库: js/math-build-world.js · js/hop-world-core.js · js/math-world.js · js/robot-world.js · test/size-tiers.test.js 段 M · 本记录)

- 红证据(红方主自证, 槽值小笔 2b63b0c 后): test/size-tiers.test.js 段 M 三红——64 MATH_WORLD 四角平移(mini vm 桩: ADV_O/PHASE1_CENTER/mkHotbar/document/setTimeout; 现状 48 滞留) / 65 hopPathPlan org(require 直调纯核; line 真/假两形态路界整体平移 + 160² 缺省零变化锁; 现状第二参被忽略) / 66 指挥官棋盘原点(robot-world mini vm 桩面: robot-levels 系/RobotCore 混合 Proxy/ROBOT_BLOCKS/CameraRig/Mobs/relayHandover/setBlockRaw 记账抓包围盒左缘, 相对断言免硬编码; 现状 54 滞留)。66 条 63 绿 3 红, 红因全 AssertionError(桩面逐炸补齐过程如实: mkBoardUnique→loadScene→board.cells/RobotCore.DIRS→board.goal→RobotCore.parSolution 五轮, 最终 RobotCore 混合 Proxy)。
- 装载事实订正(绿方实读, 派令形态修正): math-build-world/robot-world 装载序在 adventure-core.js **之前**(index.html defer 序)——派令原「字面 + ADV_O」形态在真实装载期恒得零偏移; 绿方改 **PHASE1_CENTER − 64 通道**(config 排首位, 装载/运行期都可用; 恒等式经 config 钉测守, 无分道风险)。红测试沙箱 ADV_O/PHASE1_CENTER 双桩已备, 两形态皆可绿。
- 绿施工(新起 implement-engineer, 4 文件 +99/−55): hopPathPlan(p, org) 加 org 参(x0/z0 公式 + off, bounds/route 自动; 非坐标字段零改动); **计划外重构申报(裁决接受)**: 零变化锁 deepStrictEqual 对函数字段比引用致假红——at/value/isDecade 从闭包提到模块级 HOP_METHODS 方法表, plan 挂共享引用, 全仓 26 处调用形态核实均为 plan.at(i) 点调用契约不变; MATH_WORLD_BASE 基线四角字面在位(W1c-00 声明锚精确匹配) + wwO 派生 MATH_WORLD(消费点 64 字面 **10 处**随核——票面称 8 处与源码不符, 绿方如实申报, 红方核认); math-world 消费侧 mWO = PHASE1_CENTER−64 守卫派生传 org(出生 s0 随 plan 自动, 核对零改动); robot-world 形态 (b) 变体(build 加 org 第三参 + PHASE1_CENTER 兜底; 未选 (a) 引 ARENA.cx——cx=图心直引会 +16 破恒等式, cx−16 又引入新字面, 裁决接受): 基线两行原字面在位(W1c-00 锚精确匹配)+ x0w/z0w 派生贯穿 17 处改名, 观景台 fill(63..65)→boardCx±1、出生 64.5→boardCx+0.5(modes/robot.js 两参调用走兜底运行期自动平移)。
- 验收(红方主亲自): size-tiers **66/66**(绿方打回两笔闭环: ① 64 号 colBlock deepStrictEqual 跨 realm 假红——裸 vm 返回域对象违 conventions §7.1-1 JSON 往返门面, 红方自修(段 L 已守此门面, 段 M 64 号疏漏), 打回采纳; ② 段 M L1379 indent 残差红方自修); npm test 全量 2831 总 / 2830 pass / 0 fail / 1 skip; npm run lint 全仓零错; 160² 零漂移(四同名单测 30/30 + 段 A sha256, 全量绿覆盖)。
- 提交号: 见 git log W1c-08a 行。
### W1c-08b 坦克(原子卡)——提交见 git log(随卡入库: js/modes/tank-range.js · test/size-tiers.test.js 段 N · 本记录)

- 红证据(红方主自证, 08a 提交 81c937e + 合集成分支 7a44304(tw2a 六卡, 52 项新测试全绿, 坦克面不相交)后): test/size-tiers.test.js 段 N 两红——67 草海满铺(320² groundY 层空气 === 0; 现状 **86016**, 与蓝本算术 102400 − 128² 逐格精确命中) / 68 TANK_RANGE 派生(尺寸 96 不变 + 四角 16+o + 场心 64+o 恒等式 + 坦克/出生位随场; 现状字面滞留), 69 号现状绿(160² 零变化锁: 原值 16..112 + 草海缺口 9216)。69 条 67 绿 2 红, 红因全 AssertionError。
- **恒等式发现(写红时确认, 留痕)**: 「一期 128 区居中」= 64 居中, 160² PHASE1_CENTER = 64 → 现值 16..112 就是 PHASE1_CENTER 派生的自然结果——「160² 快照不变」与「PHASE1_CENTER 派生」自洽(修补后 160² 不变是派生结果非特判)。
- 绿施工(新起 implement-engineer, 唯一产线文件 js/modes/tank-range.js +42/−26): 模块级 TR_O(typeof PHASE1_CENTER 守卫兜零)——表六项派生(x0/z0/x1/z1/tank/spawn + o; groundY/targetId 不动); 垫片帧场内结构字面 + TR_O 共 16 处 fill(丘陵 4/峡谷 2/乱石 1——掷点 rand 吃索引不动、+o 落 fill 坐标/爬坡 1/瞭望台 1/旗杆 1/蓝旗 1/靶排 1/中距靶墙 1/靶屋 2(hx===36 内容坐标比较不动)/远距靶塔 1)+ 环心散靶掷点表达式 1 处(票面明示形态); 围栏 4 处走 R 自动跟随; Tank.place 走表零改动。
- 草海满铺形态: `edgeX = (TR_O.x === 0 && TR_O.z === 0) ? 127 : WORLD_W − 1`(z 同理)——恒等式驱动、零尺寸数字面; Node require 域 TR_O 兜零走 127 分支不碰 WORLD_W(无 ReferenceError 面)。
- 同名单测核对: **存在** test/tank-mode.test.js(Node require 域无 config)——typeof 守卫兜零生效, 25/25 零回归; TR_O 未入 exports(无消费面)。
- **票外申报(deployMobs 未动, 报经理/需求线裁)**: 撒怪域 `24 + rand·80`(128 区字面)与游荡栅栏 wander {18..110} 未随核——320² 下怪物撒在场地西侧围栏外草海(不悬空但不在场内, 玩法面)。票面要点未列、红测试不测, 绿方按最小实现纪律不擅扩票正确; 是否开小票(撒怪域随核)由需求线裁定。
- 验收(红方主亲自): size-tiers 69/69; npm test 全量 2883 总 / 2882 pass / 0 fail / 1 skip; npm run lint 全仓零错; 160² 零漂移双证(69 号缺口锁 + 段 A tank sha256)。
- 提交号: 见 git log W1c-08b 行。
### W1c-08c 体验馆（原子卡）——提交见 git log(随卡入库: js/showroom-core.js · js/modes/showroom.js · test/size-tiers.test.js 段 O · 本记录)

- 红证（红方主自证，08b 提交 253fafc + 合 tip 7a44304 up to date）：test/size-tiers.test.js 段 O 三红——64 SHOWROOM 平移(坐标字段 +o 全清单 + 非坐标不动 + 160² 原值对照; 现状 spawn.x 64.5 滞留) / 65 奖励箱入表(lootChest 字段缺失 + modes/showroom.js 源文本断言) / 66 账本平移等价(现状条数 160² 7746 vs 320² 9022——家营已随 02b 平移而表字面滞留 64 区, 展馆画上原始地形, diff 界异构), 69→72 基数、红因全 AssertionError。红方自误两笔修掉留痕: ①run() 口径初稿写成双程 JSON 处理(装具 run 已 JSON 往返, 会炸 SyntaxError 假红), 按段 A 先例(L46)改直取; ②71 号断言收紧(length>=3 → 恰三格坐标集合逐值随核, 形状裁量权留绿方, 坐标是规格)。奖励箱 y=ADV_GROUND+1 运行时派生不入表(表只放三对 (x,z), B_* id 留消费端)。
- 绿施（新起 implement-engineer, 两文件 +100/-34 域内）: js/showroom-core.js——SR_O = PHASE1_CENTER−64 + typeof 守卫兜零(08a/08b 通道先例; Node require 域同名单测兜零, 160² 恒等回原值); SHOWROOM 十二坐标字段装载期 +SR_O.x/+SR_O.z(spawn/house/door/spawnFurnace/kitchen/craftTables/bed/crateX·crateZ0/tables/basement/stairs/nightMobs; groundY/flatPad/crateStep/crateMax/yaw/type 非坐标不动); lootChest 三格入表(对象数组 small 标小箱, 160² 原值); **账本滞留点照修(派令预案内, 红因实际构成)**——paint 族四处表外字面入表: winXs(南北墙窗 x 列 4)/winZs(东西墙窗 z 行 3)/torchHouse(室内火把 16)/torchBasement(地下室火把 11)共 34 点, showroomPaintHouse/showroomPaintBasement 改读表; 井口一点 [s.x1−1, s.z1] 楼梯井派生留 paint 端(天然随核); 模块头 interface 与依赖两处登记。js/modes/showroom.js——showroomLootChest 三处 setBlockRaw 散落字面改循环读 SHOWROOM.lootChest(small 选 id; advMeshTouch 三点随格坐标, advMeshFlush 一次不缺, 行为同构)。
- 验收（红方主亲验）: size-tiers 72/72; npm test 全量 2886 / 2885 pass / 0 fail / 1 skip(既有 T7 门控); npm run lint 全仓零错; 160² 零漂移(段 A sha256 + 段 O 三条 160² 对照 + 段 N 69 号缺口锁, 全量绿覆盖); diff 两文件全审——SR_O 通道恒等式、零新尺寸字面、零 160² 特判、winXs 门线判据 x!==L.door.x 恒不相等行为同构逐 hunk 核过, 无越权面; 测试文件零触碰(88 行新增=段 O 三条, 本红方产物)。
- 提交号: 见 git log W1c-08c 行。
### W1c-08c 附 deployMobs 随核小笔（需求线 2026-11-26 裁定）——提交见 git log(随卡入库: js/modes/tank-range.js · test/size-tiers.test.js 段 P 与段 O 归位 · 本记录)

- 红证（红方主自证）：test/size-tiers.test.js 段 P 两红——73 撒怪域随核(deployMobs 落点 ∈ [24,104]+o; 现状落点 (91,98) 越 320² 场地西界 x=96, 撒围栏外草海) / 74 wander 栅栏随核({18,110} 滞留 64 区, 320² 下栅栏圈场外)，各带 160² 原值对照腿；自证 74 / 72 绿 / 2 红、红因全 AssertionError。装具口径：Mobs/SpeechKit/showToast 不在装具链——单条 run 内联桩(var 挂 context 全局, deployMobs 运行时解析可达)记账抓落点 + 先 build('tank') 再撒(贴产线序, 净空判据走真世界)。
- **段 O 错位归位（红方落盘失误订正, 经理已销账）**：08c 写红时 edit 锚撞段 L 63 号同构文本(「质量层态」断言两处各有), 段 O 曾插段 L 后(#64/65/66)——本笔移动归位段 N 后(#70/71/72), 段序=卡序恢复(A→…→L→M→N→O→P), 纯位置断言零变, 移动后全绿复验。
- 顺手扫（经理令第 3 条, 台账收口）: tank.js 全模型局部坐标/纹理像素/动画速率零世界字面; tank-core.js 零命中; tank-range.js 其余全核——L323/324 散靶掷点为「内容坐标 + fill 行 +TR_O」合法形态(08b 已核)、L227 bestD=64 为目标搜索距离参数非坐标。**无同类遗漏, 台账无新增, 本票即 08 系最后一处**。
- 绿施（新起 implement-engineer, 唯一文件 js/modes/tank-range.js 两 hunk）: 撒怪域 `24+rand·80` → `TR_O.x + 24 + rand·80`（z 同构）; wander 四界 → 各 + TR_O.x/TR_O.z——引 08b 既有模块级偏移同乘 o, 零新字面, 160² 兜零恒等回原值; 注释随核口径。其余不动（坦克脸判据 tk 已随核自动成立/净空/flyY/兜底播报）。
- 验收（红方主亲验）: size-tiers **74/74**; npm test 全量 **2888 / 2887 pass / 0 fail / 1 skip**(既有 T7 门控, 基数 2886+2 相符); npm run lint 全仓零错; 160² 零漂移(段 P 两条 160² 对照腿 + 段 N 69 号缺口锁 + 段 A sha256, 全量绿覆盖); 同名单测 test/tank-mode.test.js **25/25** 零回归(Node require 域 TR_O 兜零路径); diff 两 hunk 全审, 测试文件改动 = 段 P 新增 + 段 O 归位(本红方产物, 绿方零触碰)。
- 提交号: 见 git log W1c-08c附 行。
### W1c-09 收口——提交见 git log(随卡入库: docs/adr/0024-expand-and-center-content-coordinates.md · GLOSSARY.md 三词条 · 本记录)

- 红绿形态: 收口卡无产线代码改动、无红测试、无派绿（蓝本卡 09 六件全是文书/走查/计时面；产线面盘点后零改动，见下）。
- 产线面盘点（卡 09 第 3 件「横幅补名 + exports 同步 + config 注释」）: 蓝本 §6 冻结表 T-W1c 名字逐名核对其落位文件横幅——config.js(WT_SIZES/WT_SIZE/PHASE1_CENTER) ✓ · adventure-core.js 七名(ADV_NEWLAND/advShift/advShiftAll/advContentRand/advInCore/advNewlandBand/advNewlandRim) ✓ · adventure-dims-core.js townAnchor ✓ · scene-kit.js heightAt opts.org ✓ · prefab-kit.js v.org ✓ · hop-world-core.js hopPathPlan org ✓——各卡绿方施工时已按需登记, 09 零补; module.exports 手工清单各卡已随卡同步(03/05/06b/08a 回执留痕), 全量绿背书; config.js 尺寸旋钮注释(开关用法+默认档零变化+开发专属零可见+重载生效)已于 W1c-01 施工时落全(头注释亲读), 09 零改写。票外发现: js/adventure-dims-core.js 的 townO 不在蓝本 §6 定稿表(横幅亦未登记)——表增删归需求线, 记台账不擅补。
- 开关纪律走查: ?wtSize 全仓引用面 = js/config.js(解析+注释) + js/demo-host-core.js/js/demo-host.js(U9 demo 面板, dev 专属窗)——index.html 与全部模式文件零引用(儿童可见入口净); 无参数路径 WT_SIZE=160(段 C 钉测) + boot 冒烟全量绿; T7 防呆线不动(全量 1 skip = T7_PERF 门控既有, 零调阈)。
- 体验馆还原红线走查: 三层覆盖已闭环零改动——test/showroom-mode.test.js L484(两文件源文本零存储 API 名/零存档键字面量) + L1485(U4 换装生命周期: dev 会话真档零写入 · cleanup 还原缺省 · 冒险壳照常读真档) + L1905(T-C5 退场即清+零污染: 存档介质零新增写入+重进原装) + test/size-tiers.test.js 段 C(存档隔离: slot 不注册/零 localStorage/零 fetch)。
- 开发档建场时长(卡 09 第 5 件, 开发机 Node 单跑, 装具 mkSizedWorld+build('home'), 越界哨兵全零): 160² 装载 23ms/建场 677ms · 240² 14ms/1275ms · 320² 11ms/2080ms · 480² 13ms/4332ms——与蓝本 §4.13 参考量级(320² 约 1.9-2.0s · 480² 约 3.8-4s)吻合, 供 T-W2d。
- ADR 0024 落笔: 编号实查 docs/adr/ 现存最大 0025(T-W2 线落 0025 时**预留 0024 编号并要求互写交叉指针**——0025 原文前置指针与交叉指针两处已指 0024)——0024-expand-and-center-content-coordinates.md 落笔(外扩·居中走内容坐标系, 蓝本 §7 X2: 书写面缝派生/恒等式通道/判据面同源纪律/快照锁背书四条), 互写完成(0024 交叉指针指回 0025), 体例对照 0023。
- GLOSSARY 三词条(票面要求 7): 「扩容倍数（Expansion Multiplier M）」「外扩居中（Expand-and-Center）」「分带（Band Generation）」入「游戏模式」分区(world-tuning 家族先例: 边缘几何权威/回程门挪边/白闪变体同区), 一览计数 53→56(蓝本卡 09 数字吻合); 守门 conventions.test.js 词条确定性检查 13/13 绿。「外扩·居中」词条名避中点落「外扩居中」(守门按「·」切一览条目——字符集约束), 词条定义注明票面写法。
- I0–I10 全矩阵留痕(不变量 → 测试面映射): I0 默认档零变化=段 A 七场景 sha256+各卡 160² 锁条 · I1 恒等钉测=段 C(PHASE1_CENTER≡ADV_O config 钉测+竞技场图心) · I2 核区平移等价=段 D/E(240² 非对齐专条/320² 全量/480² 抽样) · I3 带等价=T-W1 edge-geometry 51 条 · I4 门与带对位=段 H gate 断言+edge-geometry(纯函数不建场) · I5 可步行性=段 L(八落点矩阵/BFS 形态) · I6 固定坐标场地=段 K/M/N/O/P(建造/数学岛/坦克/体验馆/撒怪域) · I7 分带可辨=段 F(491 定稿牙+花条分断言+rim 钉测) · I8 坐标表/账本逐项+o=段 E/H/I/J/O · I9 开关纪律=段 C+boot 冒烟 · I10 存档隔离=段 C。矩阵纪律(160² 全量/240² I1·I2抽样·I9/320² 全部/480² I2抽样·I5·I6)各段布防与蓝本 §4.13 一致。
- 票面验收标准逐条对账(8 条): ①默认档零变化 ✓(段 A+全量绿) ②开发档居中 ✓(段 D/E/I/J/K/M/N/O 平移等价族) ③对位成立 ✓(段 G 主路接东门+段 L 落点矩阵+edge-geometry; 手玩腿见待验) ④固定坐标模式 ✓(段 K/M/N/O/P+竞技场图心恒等) ⑤分带最小生成 ✓(段 F) ⑥开关纪律 ✓(段 C+wtSize 引用面走查+boot 冒烟) ⑦GLOSSARY 三词条+计数守门绿 ✓(本卡) ⑧补卡 480² 落点贴地 ✓(段 L 五条+W1c-10 提交留痕)。
- 待验声明: T-W1 手玩腿(东门镇界联动)归 PO 一次手玩(先前裁定); 开发档手玩(坦克场有怪/围栏内/扩容档走查/回家落点观感)归需求线/scrum-master 带会话(经理裁定 2026-11-26)——工程线义务=本记录+完工回报事实段落+本地服务可用(node server.js)。
- 红线自检: 全程未动 feat/world-tuning 与 main、未 push; 产线默认尺寸零改动(M=1 零变化红线全量绿背书); T7 钉测零调阈; 提交逐文件 add、探针脚本未入库。

## 待验与检查点

- **断点记录(2026-11-25, 05 卡限流中断)**: W1c-05 红方阶段已完成——test/size-tiers.test.js 段 H 五红自证(expeditionGates 缺失 / 三图 gate 字面量滞留 / 内容表滞留 / POI 采样列失配 / 斜坡屏障中位差 < 1;一条现状绿 160² 三门回归锚)。绿方(ses_df17f4c66ffe75q4IHCJnazyBz 前段为 ses_df17f4c66ffe75q4IHCJnazyBZ)连续两次撞账户级速率限制, **产线零开工**(git status 只剩段 H 红测试), 未 commit。**恢复动作**: 带原 sessionID 续令(派令全文已在其会话内)从开工处续跑 → 红方亲验(41 条 + 全量 + lint + 160²) → 提交 05 → 进 06a(下界+副本, 红未写) → 06b → 07 → 08a → 08b → 08c → 09。前置已核: tw1-p2 清表在集成分支(3d5ca42 起)。
- W1c-01 提交后为**检查点**(已过, 经理放行 2026-11-24)。
- 东门镇界联动复核(T-W1 手玩腿)仍待验(上游 T-W1 验收记录 §5), W1c-04 / 06b / 09 相关腿自动腿先行、手玩并入 PO 一次手玩。
