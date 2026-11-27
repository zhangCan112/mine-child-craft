# ADR 0025 · 开发态会话的入口与存档隔离(单一判定面)

日期:2026-11-25 · 状态:已采纳(world-tuning T-W2 W2-02 随原子卡入册; 决策原文 .scratch/world-tuning-eng/arch-tw2-demo-host.md §10 拟文要点与 §4 判定面; 前向指针:T-W1c 预留的 ADR 0024 讲内容坐标系, 与本件主题不同——两件互不替代)

## Context

三项对比 demo(方块比例/地图尺寸/远处简化)是 PO 拍板的唯一依据, 它是给 PO 用的工具——不得出现在儿童可见入口, 更不得读写 PO/孩子的真实存档: 真实档是 160² 坐标系下的 edits, 载进放大的图正是坐标错位(docs/world-tuning-spec.md §2.6.1)。先例两条: docs/dev-mode-design.md 的 D2——`?dev=1` 预算全开但**存档照常写, 不是隔离**; docs/showroom-design.md 的 D1-C——独立入口页已否决(重复主循环基建、boot 冒烟不守 script 序)。T-W1c 已为非默认尺寸立了内存隔离(WT_DEV_SYNC/WT_DEV_STORE, js/sync.js): demo 若再立第二套隔离, 就是同一个判定面上长出两套规则, 后来者无所适从。

## Decision

六条(蓝本 §10.2 照录):

1. **开发态会话一律由 URL 参数进入, 不另开入口页**; 入口旗标收口 js/config.js(参数读取单一出口, `?dev=1` 同款)。
2. **存档隔离只有一个判定面**: `WT_DEV_SYNC = WT_SIZE !== 160 || WT_DEMO`(js/sync.js)。新的开发态入口**只许往这个析取式加项**, 不许另立第二张表、第二套判定。
   **增量指针（2026-11-27，D2 拍板产线默认 480² 后）**：本条判定面公式的基准随转正更新——`WT_SIZE !== 160` 的「160」自产线默认切 480² 起读作「非产线默认档」（对照值＝spec §5.1 回填后的产线 M）；开发态判定语义不变（非产线默认＝开发态），公式字面以 js/sync.js 同改实现为准（T-W4 architect 拆解 v1.1：config.js 与 js/sync.js 判定行必须同改——防产线 480² 会话被误判为开发态、进度关页即失）。
3. **隔离形态 = 内存空命名空间**(起初为空、永不落盘, 复用 WT_DEV_STORE)。不是只读沙盒(旧档坐标系与放大图不相容), 不是前缀键(在 PO/孩子的设备上留持久数据)。
4. **隔离的证明口径固定三条**: 两会话逐字节钉测(判据 = 零 `/id` 零 `/progress` ＋ 真实存档键逐字节不变 ＋ 写入落 WT_DEV_STORE 的阳性对照; **不以 SYNC_KEYS.length === 0 为判据**——全链装载下隔离开时仍有 3 个直调注册键, 无消费方, 蓝本 §4.3)＋ demo 源文本键扫(零存储 API 名含注释)＋ 服务端镜像文件哈希的手玩核对。「真实存档键」= 经 SyncDB 的全部键 ＋ 服务端镜像; 音量偏好与 PerfKit 心跳不计。
5. **接管启动的唯一口子 = js/main.js 的 bootOverride**。旁路宿主经它接管, 不进 MODES 映射、不进模式注册表、不另开入口页; 宿主装载失败(onerror)退回正常启动。
6. **丢弃式**: demo 文件以 `demo-` 文件名前缀识别(顶层声明一律 demo 前缀, 前缀即命名空间); 拍板后整族删除或按正式票重做, 不留半截; 主线留下的只有三处入口缝(js/config.js 旗标、js/sync.js 判定行析取项、js/main.js bootOverride 与装载器)。

## Considered Options

- **独立入口页**(否决): showroom-design D1-C 的理由至今成立——第二份脚本清单必漂移、boot 冒烟只守 index.html。
- **服务端按参数改写 HTML**(否决): 只在「文件 diff 为零」的读法下才需要; 需求线已裁定按行为 diff 口径(文件 diff 限三处入口缝)。
- **启动后接管**(否决): 白建一次竞技场(iPad 5 的时间与内存), 启动到接管的闪现窗要另盖。
- **只读沙盒**(否决): 真实档是 160² 坐标, 载进放大图正是红线点名的错位; 迁移(T-W3)要等拍板之后。
- **前缀键命名空间**(否决): 在 PO/孩子的设备上留持久数据要另写清理, 且与 T-W1c 已立的内存表构成两套。
- **不立 ADR、只留代码注释**(否决): 判定面会被下一个开发态入口复制成第二套——「并成一个判定面」正是本件的立档理由, 反转(改第二套隔离或独立入口页)= 已发布的入口参数、URL 形态、隔离钉测全部回迁。

## Consequences

- **无参数路径多一次对空串的判断**, 行为零变化; 文件 diff 限三处入口缝(需求线裁定, 票面验收项带括注)。
- **开发态会话每次重载都从默认档起**: 上一档里挖放的方块不带到下一档——对受控对比是想要的性质, 不是缺陷。
- **SYNC_KEYS 在隔离开时仍有 3 个直调键**(js/daily-budget.js 与 js/camp-rotation-core.js 的顶层注册)——无消费方, 无害, 不作案据(蓝本 §4.3)。
- **后来者的义务三条**: 往析取式加项(不动六个分支与 WT_DEV_STORE); 把自己的入口参数加进两会话钉测的用例; 不写任何持久存储。
- **交叉指针**: js/sync.js WT_DEV_SYNC/WT_DEV_STORE(单一判定面与内存表) · js/config.js WT_DEMO/WT_DEMO_SRC(入口旗标单一出口) · js/main.js bootOverride(接管口子) · test/demo-host-isolation.test.js(两会话钉测与删析取项的有牙自证) · test/demo-entry.test.js(键扫与入口零变化锁) · .scratch/world-tuning-eng/arch-tw2-demo-host.md §2/§4/§10(决策原文与取证) · docs/world-tuning-spec.md §2.6.1(错位红线)/§4.8(主线红线) · docs/adr/0022-expansion-tradeoff-principles.md(取舍原则先例) · docs/adr/0023-content-offset-single-authority.md(同款「规则面不可逆」论证; 内容偏移权威与本件分工——它锁内容坐标系, 本件锁开发态会话的入口与隔离) · ADR 0024(T-W1c 预留, 内容坐标系主题; 落笔时与本件互写增量指针)。

- **增量指针(2026-11-28, T-W4 W4-01; 需求线 Q3 裁定: 带日期的增量指针, 不新立 ADR)**: 产线默认档翻 480(js/config.js WT_PROD_SIZE)后, 本件隔离语义自动跟档——WT_DEV_SYNC 判定读常量不写档位字面, 只认产线档(现 480), 白名单其余档(160/240)仍隔离进内存表(WT_DEV_STORE); 新增语义面: 切档会话(如 ?wtSize=160)的世界尺寸与产线图不同构, 其预灌/存回改走内存表, 史前档浸泡零变化语义逐条保留(test/save-migration-core.test.js F 组有牙)。
