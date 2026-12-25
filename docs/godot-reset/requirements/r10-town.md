# R10 · 城镇（我的世界城镇 / 小镇维度）— 需求提炼（草稿 v0.1）

> **状态**：从旧项目（main `4fa622d`）提炼的**现有需求基线**，不是新项目的最终需求——PO 后续会修改与优化。
> **提炼日期**：2026-12-02 · **提炼人**：req-r10-town · **领域编号**：R10
> **审计修订**：lead 轻审，2026-12-03（三位审计员因运行时中断未完成）——6 项重点核实 ✅5/⚠️1：废弃文档标记、townProtectedAt（town-map-core.js:20）、town 维度行（adventure-dims-core.js:800）、灯火归家数值、与 r6 衔接均成立；镇民造型 `js/mob-look/town_*.js` 实数 **14**（非 15）。全表来源抽查与 §6 判别未复核，**中等置信**；报告见 `.scratch/godot-reset-audit/r10.audit.md`。
> **口径**：见 [../README.md](../README.md) §提炼原则；模板见 [_TEMPLATE.md](_TEMPLATE.md)。

## 0. 领域一句话

以电影版 Midport Village 为原型的祥和无威胁小镇：孩子沿冒险模式 home 图主路走到尽头，经白闪过场进入小镇维度，在 ~96×96 的广场/钟塔/店铺/民居/风车/农田里点选交互、与 14 实体（10 村民+铁傀儡+3 氛围动物）打招呼、做 30–90 秒轻任务、看灯火归家的夜镇，再沿主路走回草原——服务探险模式，是注意力训练的"安全漫游+点选交互"维度。旧项目规模：地图/装配/交互/NPC/UI 六个 core 件 + 13 个同名单测文件（约 60 万字节代码与测试）+ 4 份设计权威 + 14 份视觉/UI 定稿 + 6 份 ADR。

## 1. 玩家可见行为需求（FR）

### 1.1 进镇与出镇（入口缝 / 白闪过场 / 回程）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R10-FR-001 | 当孩子在 home 图东向主路走到尽头（触发带 x≥157 且 z∈[74,75]）时，能**无站桩、零弹窗**地经白闪过场进入小镇——越线瞬间直达，无二次确认、无进度条 | Core | `docs/town-map-design.md §6.3.0-§6.3.2`；ADR-0011 决策 2/3；GLOSSARY「边缘传送」「触发线」 | 恒开放拍板（§8 M9）：不挂任务解锁键、不设时段窗，条件开放变体一律挡回 |
| R10-FR-002 | 进入过场是**暖白径向渐变白闪**（0.4s 淡入+0.4s 淡出，硬顶 2s），满格瞬间同步完成切场景——孩子读到"一闪即到"，无加载感；**禁紫调遮罩**（紫=地图门语义） | Core | `docs/design/town-entry-transition-visual-spec.md §A.2/§A.3/§A.6` | 白闪语言="大地让开"；遮罩是到达仪式不是性能遮羞布 |
| R10-FR-003 | 触发/到达双播报：踩线时 TTS「我们去小镇啦！」、落地时「到小镇啦！」+ toast 🏘️；零机制词（不出现"传送/维度/加载"） | Important | `town-entry-transition-visual-spec.md §A.4` | 双播报叠加时 TTS 排队；兜底=只保留到达播报 |
| R10-FR-004 | 落地后孩子站在南主路上、**面朝正前方的广场开阔面与钟塔走廊**（spawn (79,112) 面北），不朝墙、不悬空、无"旋转找北"负担 | Core | `town-map-design.md §6.3.3 spawn 行`；`town-entry-transition-visual-spec.md §A.7` | 「剪影显影成真」：home 东带远望的钟楼剪影过场后变成可触达的真钟塔 |
| R10-FR-005 | 到达后屏幕出现镇名牌横幅「🏘️ 米德波特小镇 · 广场真热闹」（emoji+地名+气氛短语），常驻且安静档（无怪物行、无时段行） | Important | `town-entry-transition-visual-spec.md §A.7`；ADR-0017 P5；`town-map-design.md §6.3.3 hud 行` | showMobs:false；文案终稿归 UI |
| R10-FR-006 | 孩子在镇内沿主路走到南缘（z≥132 带式触发线，任意 x）即白闪回 home，落在主路尽头门口内侧（约 (154.5,75) **面西朝家**）——进出同一条心智规则："走到路口尽头就能去那边，再走回来" | Core | `town-map-design.md §6.3.5`；ADR-0011 决策 4 | 裁定双向边缘白闪、无门件；南彩蛋带（z94~127）零误触；到达播报「回到家啦！」 |
| R10-FR-007 | 回程近前有世界内预告：「再往前就回家啦！」（z≥126 一次性预告，z≤120 迟滞重臂，防反复触发骚扰） | Nice | `docs/design/town-side-gate-and-edge-fence-spec.md §2.1` | armed/重臂机制 |
| R10-FR-008 | 离镇后 home 侧昼夜照常推进、端点自动复位零残留；首版不做"出镇保温"（离镇时刻可能已入夜，home 夜怪为既有机制） | Important | ADR-0017 决策 3/P6 | PO 知会接受 |
| R10-FR-009 | 儿童时限语义随探险模式共享——进镇不产生独立时限面或新账本 | Core | `town-map-design.md §6.3.0 拍板④`；GLOSSARY「儿童时限」 | 旧小镇卡 gated:true 语义继承 |
| R10-FR-010 | 镇内轻状态不写入冒险存档分桶：镇维度期间玩家坐标不进档，关页重进回主世界（镇内无常驻续局状态） | Core | `town-map-design.md §6.3.3 三条全局判据`；ADR-0009 决策 3（存档边界条款存活） | |

### 1.2 城镇地图与建筑（布局 / 件库 / 材质权威 / 无威胁）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R10-FR-011 | 孩子可探索的核心区约 96×96（主广场 28×28、主路宽 4-5、支路 2-3），3–10 分钟可自由走完、不迷路；任意主路回望能看到钟塔或广场开阔面 | Core | `town-map-design.md §3.1/§4.3`；research §8#1 | 地形高差 ≤12；远景剪影区不可达 |
| R10-FR-012 | 首版地标 P0+P1 全入：中心广场+钟塔（竖向主焦点）、Steve's Lava Chicken!（暖光招牌店）、Steve's Secret Stash!（储藏小屋）、风车、小农田、民居 A/B、市集摊位；P2 彩蛋（高跳板水池、摊位变体）可选后置 | Core | `town-map-design.md §4.2`（P0-01..P2-02 表）；§8 M2 | 【电影原样】命名地标保留；体素简化转译 |
| R10-FR-013 | 路网可读：主路浅石铺装、轻微弧线但不迷宫分叉；交叉口用灯柱/花盆/路标色块轻提示；摊位沿广场边缘成组、中央保留直视钟塔的通廊 | Core | `town-map-design.md §4.3`；`town-buildings-visual-spec.md §6.1/§6.2` | |
| R10-FR-014 | 城镇观感是"热闹而祥和"：广场摊位+樱花+村民小簇站位表达人气（低密度可读热闹）；**无战斗、无怪物入侵、无死亡惩罚**，电影紧张线索只作远景叙事或和平化改写 | Core | `town-map-design.md §5.1`、§8 M4；research §【电影原样】vs【建议调整】清单 | |
| R10-FR-015 | 镇内**恒无怪**：维度门禁使主世界怪系统（巢穴/夜怪/涌出/牧场/繁育）在镇内天然停跑，进镇时实体清池、建场无怪播种 | Core | `town-map-design.md §6.3.4`；ADR-0011 决策 7；ADR-0017 决策 3（P3 拍板维持） | 门禁是维度判据非光照判据——昼夜解冻零牵动 |
| R10-FR-016 | 威胁意象和平化：Lava Chicken 只有暖橙装饰光（无真实熔岩/火焰）；跳板水池纯观赏去危险化；禁战损/血迹/焦痕/尖刺/铁笼压迫感材质 | Core | `town-map-design.md §5.2 禁止观感`；`town-buildings-visual-spec.md §8` | |
| R10-FR-017 | 风车叶片匀速慢旋（4–6 秒/圈，≥1s 无威胁节奏），是全镇唯一旋转体、不开通用动画系统 | Important | ADR-0011 增补①（TIDEA-01，PO 亲裁）；GLOSSARY「旋转核心」 | 第二件旋转体须再过 PO |
| R10-FR-018 | 植被挂树家族几何（圆冠/锥冠/覆雪/矮丛），樱花粉冠等材质差异由调用方覆写，不为单一城镇改引擎树内核 | Important | ADR-0010 决策 3；`town-prefab-specs.md §5.1` | 落位政策（密度/避让/包门禁）属调用方 |
| R10-FR-019 | 建筑件入库登记走统一蓝图契约：按形命名、材质 id 注入不焊死、变种显式覆写（拼写域抛错/数值域钳）、越界不写、脚印可纯查询差分比对 | Core | ADR-0010 决策 1/2；`town-prefab-specs.md §2.1`；GLOSSARY「蓝图件库」 | 城镇配色映射集中在应用层，PO 调色不触引擎 |
| R10-FR-020 | 镇内可自由漫游点选交互（landmark/npc/prop/task 四类、约 20 个注册交互锚点），交互态只有 active/done，零失败态 | Core | `docs/town-map-design.md §6.2`；GLOSSARY「城镇交互核心」 | |
| R10-FR-021 | 轻任务锚点可完成、可跳过、可重来：观察导览/寻找物品/回应帮助/集合/探索发现五类，单步 30–90 秒，无倒计时无惩罚 | Core | `town-map-design.md §6.2`；§8 M8 | |

### 1.3 镇民（图鉴 / 日程 / 对话 / 任务锚点）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R10-FR-022 | 镇内有 14 个命名实体的图鉴：10 位村民（阿面/麦芽/石匠阿砌/图图/铁匠炉火/朵朵/小厨乐乐/钟叔/牧童豆豆/跑跑妮妮）+ 铁傀儡守护者阿稳 + 3 种氛围动物（鸡/猫/羊驼），命名亲切、职业一眼可认（≥1 强识别符号） | Core | `docs/town-villagers-design.md §4`；GLOSSARY「镇民注册表」 | 最终命名【待 PO 确认】V2；动物零交互字段 |
| R10-FR-023 | 村民造型可读：大头+长鼻+袍体官方等比转译（高约 2.0 格，铁傀儡 2.7 格），皮肤-眼-服装三层对比至少跨 2 档亮度，默认微笑，危险感归零 | Core | `town-villagers-design.md §2/§3.2/§5.1`；`js/mob-look/town_v01.js` 头注释 | 像素 1px=1/16 格；官方结构比例自绘贴图（版权红线） |
| R10-FR-024 | 村民有日程感：清晨到岗→白天工作社交→傍晚向广场/钟塔聚集→夜间回屋；日程由全局昼夜钟四段（day/dusk/night/dawn）纯函数驱动，同 dt/dayTime 序列可确定性重放 | Core | `town-villagers-design.md §5.1 日程总则`；ADR-0017 决策 4；GLOSSARY「镇民行为层核心」（TOWN_SCHEDULE_PLANS/townScheduleLegOf） | c2 面：13 村民四段日程表；夜间进镇直接在家（零首拍跳变） |
| R10-FR-025 | 铁傀儡全天沿广场-主路慢速巡逻（每腿 26s、到站停驻 3s），停驻望广场、轻微点头；不做挥臂攻击/冲锋/怒吼 | Core | `town-villagers-design.md §5.3`；GLOSSARY「镇民行为层核心」（TOWN_NPC_PATROL） | 值 PO 后验可调 |
| R10-FR-026 | 村民对玩家有低频友好反应：转头注视靠近的玩家、挥手/点头、待机微动画（呼吸浮动/摆动/头转限步，全 sin 驱动确定性相位错峰） | Important | `town-villagers-design.md §7.4`；GLOSSARY「镇民适配器」（idle 六纯面） | 反馈节奏 ≥1s、优先级 注视>挥手>回工作 |
| R10-FR-027 | 点击任意村民/铁傀儡进入会话：九态状态机（idle→bubble→greet→guide/seek/help→respond→praise→complete），近距靠近时头顶轻量身份/情绪气泡邀请而非打断 | Core | `docs/design/town-ui-dialog-spec.md §5.1/§5.2`；GLOSSARY「会话状态机纯核心」 | 会话五值 greet/tour/seek/help/care |
| R10-FR-028 | 会话零压力：每步 ≤3 个图标主导选项、无错误选项惩罚；「稍后」常驻关闭（result=deferred 零负面）；「再听一次」重播 TTS；无二次确认弹窗 | Core | `town-ui-dialog-spec.md §6.1-§6.3` | 未点中目标只温和重述提示 |
| R10-FR-029 | 会话反馈过程性表扬：动作被接收 300ms 内可感知反馈；徽章 1–3 枚累积表示小步完成，不倒扣不清零；夸努力不夸天赋（"你找到了！""你愿意帮忙真好！"） | Core | `town-ui-dialog-spec.md §7`；`town-ui-entry-hud-spec.md §4.4` | |
| R10-FR-030 | 铁傀儡裂纹是"需要关心"的四档提示（完好/轻裂/中裂/重裂），叠加层不改轮廓；修复=高光渐隐+回退一档；献花是温柔守护意象（面向孩童气质角色触发） | Nice | `town-villagers-design.md §7.2/§7.3` | 首版至少"完好+中裂"两档（V6）；不展示恐怖损伤 |
| R10-FR-031 | TTS 有五级仲裁（ambient 0/aTask 2/step 4/praise 4/replay 5），会话播报优先于氛围、不抢话；会话打开时 HUD 主提示收敛、关闭后按原状恢复 | Important | GLOSSARY「会话状态机纯核心」（TTS_PRIORITIES/hudConvergenceFor）；「城镇 HUD 适配层」 | |

### 1.4 夜间氛围（灯火归家 / 钟塔灯）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R10-FR-032 | 镇随全局世界钟昼夜推进（一日=20 分钟实时、夜段≈7.2 分钟）：白日=暖亮天穹端点，夜=月光蓝天穹（深夜蓝 #0a1430 非纯黑）+环境光残量可辨物 | Core | ADR-0017 决策 1（PO 亲裁③推翻恒白天）；GLOSSARY「小镇维度」 | 行色经 setSkyBase 落白日端点；黄昏橙不做（既定差异） |
| R10-FR-033 | 夜镇观感=案②「灯火归家」：民居窗光 2–4 扇（"屋里有人"）＋钟塔灯 1（"塔还醒着"）＋既有 11 根灯柱连成进镇归家珠串（门廊 2→广场环 5→北路 1→断头驿 3）；新增光源点 3–5，全镇暖点 ≤18 | Core | `docs/design/town-night-ambiance-design.md §0/§2.1`（PO 2026-11-16 选型） | 与 home 侧剪影灯点「小镇亮着灯等你来」互文 |
| R10-FR-034 | 灯柱有暖金灯罩造型（#E3B23C 立柱框+悬挑环冠形），罩形不包顶（灯块出光面保留）；白天=造型不发光、夜里=引路珠串 | Important | `docs/design/town-lamp-shade-styling-spec.md §0/§2` | 回退=摘罩即现状零耦合 |
| R10-FR-035 | 亮灯随天色渐变：dusk 段随天暗渐亮、dawn 段随天亮渐熄（各 ≈82 秒、50 tick 量化无感阶进），禁瞬亮瞬灭、禁快闪频闪 | Important | `town-night-ambiance-design.md §3.b` | 烘焙灯块类零门控需求；自发光面片类才需渐变窗 |
| R10-FR-036 | 夜灯全部走零逐帧成本类（烘焙方块光/自发光材质面），不新增逐帧动态光源；低核档同观感、无需新增分档参数 | Core | `town-night-ambiance-design.md §3.c` | 性能保护 |
| R10-FR-037 | 夜镇安全叙事底线：恒无怪、恒 calm 曲不换曲、HUD 安静档不加时段行、无火把烟雾/熔岩流光/红色警示灯/闪烁惊吓 | Core | `town-night-ambiance-design.md §3.d`；ADR-0017 P3/P4/P5 | 夜灯补的是生活感/归家感，不是安全感 |

### 1.5 东带边界风景（去围栏化）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R10-FR-038 | home 东带（x128~159）是三幕引导叙事：田野（草原→土斑→花田，"远处有座镇"）→引道（主径延长+花带+灯柱 3 对，"灯柱和花把你引到门前"）→门庭（镇门楼+前街，"穿门即入画"）；边界是"值得记住的镇门"而非围栏 | Core | `docs/design/town-east-boundary-landscape-spec-v2.md §0/§1`（PO 翻案 v1 围栏形态） | v2 野心版取代 v1「围栏+牌子」读法 |
| R10-FR-039 | 尽头是石砌城楼式镇门楼（门洞 3 格高净空全天敞开、无门扇无锁、门额悬镇徽牌、白檐陶瓦双坡、壁灯双嵌）；主径轴线 z74~75 全程贯通——上见塔尖、中见镇徽、下见塔脚 | Core | `town-east-boundary-landscape-spec-v2.md §3` | |
| R10-FR-040 | 中段镇界矮墙 2 格高（垫 1 块可翻越小挑战，PO 裁保留翻越仪式感）+ 墙头花；远段木栅栏维持"田边旧篱笆"读法；门口开间（z74/75）视线全天无遮挡 | Important | `town-east-boundary-landscape-spec-v2.md §4.1`（U1 已裁 2026-11-15） | 翻越彩蛋与入口互不串扰（开间外翻越落隔离带不触发） |
| R10-FR-041 | 门后前街是"穿过门看到的第一条街"：真房子（木墙+白窗+陶瓦顶、4 窗灯全亮）+ 加宽钟塔（有门龛灯/白石钟面/塔檐灯）+ 门前石板 + 迎宾灯柱 ×2 | Important | `town-east-boundary-landscape-spec-v2.md §4.2` | 翻墙进院彩蛋的奖励变厚 |
| R10-FR-042 | 告示牌读法=「这就是去小镇的路」的期待指向（图标为体：钟塔+小径向东图案；辅案文案「小镇在这边！」）；旧「小镇还在建造中」话术退役 | Important | `town-entry-transition-visual-spec.md §B.3/§B.4`；ADR-0011 决策 3 | 零文字依赖优先；保护拒绝话术改稿为「从小路走过去就是小镇啦！」 |
| R10-FR-043 | 回程引导=南主路铺装渐稀镜像（浅石→碎石→草）+ 路口轻提示 + 尽头开阔无墙；禁可见墙、禁否定语 | Important | `town-entry-transition-visual-spec.md §B.5`；`town-map-design.md §6.3.5 镇口件` | 镇口门楼为可选蓝图增量，首版机制不依赖 |
| R10-FR-044 | 镇侧南门楼与 home 东门楼同款语言（双门呼应：石砌城楼+门额牌同图复用+壁灯），门楼自带基座桥补实回程必经段虚空 | Important | `town-side-gate-and-edge-fence-spec.md §0②/§2` | |
| R10-FR-045 | 镇维度地图四边缘有防坠墙圈（2 格石砖墙+垫层+接头柱/柱帽/裙板翼墙）——防坠落功能优先，"墙挡野路、门迎回家路"，顺带把回程误触面收窄为门楼开口一点 | Core | `town-side-gate-and-edge-fence-spec.md §0③`（PO 原话「防坠落功能优先」） | |

### 1.6 镇域保护（纯函数判据）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R10-FR-046 | 镇墙圈与镇侧门楼本体不可被孩子挖/放置/TNT 破坏（门洞净空穿行契约除外）；挖掘时给镇话术（不含 home 方位特征词），零惩罚语义 | Core | ADR-0018 决策 1-4；`town-map-design.md`（U4） | 判据 townProtectedAt(x,y,z) 纯坐标函数、几何单源 TOWN_MAP |
| R10-FR-047 | 保护白名单是"枚举允许"：墙身/垫层/接头柱/门楼全盒在保；柱帽/墙头花/翼墙/端头墩/门洞净空不在保；新件默认不在保，扩白名单须过票 | Important | ADR-0018 决策 2 | G3 四格案：桥段域随基座桥延伸扩 z132..135 |
| R10-FR-048 | 越界布局走显式白名单：镇外合法越界件（门楼+桥/墙圈四段/裙板）每段有声明域，加段须过判据票——"beyond 不是通行证" | Core | ADR-0013 决策 1-4 | 防第二份几何（N5） |

### 1.7 HUD 与交互（任务提示 / 方位指引 / 交互高亮）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R10-FR-049 | 镇内 HUD 四层：L1 主提示卡（一次只给一个目标，图标+1-6 字短词+TTS 重播钮）/ L2 方位指引 / L3 过程性表扬浮现（同屏 ≤1 条、1.2–2.0s 淡出）/ L4 系统轻入口；中央视野与前进路径保持干净 | Core | `town-ui-entry-hud-spec.md §4.1/§4.2` | |
| R10-FR-050 | 方位指引=简化地标方位指引（Landmark Pointer）：中心目标图标+柔和扇形指针指示前/左/右/后大致方位；距离三档定性（远/近/就在附近）不用数字；目标在视野内时弱化为"已在附近"鼓励看世界 | Core | `town-ui-entry-hud-spec.md §5.2`（推荐默认） | 不提供详细小地图（信息密度/读图负担否决）；钟塔=全局回望锚 |
| R10-FR-051 | 可交互对象有四态高亮（默认低存在感光点→悬停描边放大→按下缩暗回弹→选中天蓝会话环；完成=草绿正向图标），不闪烁；色弱友好=状态配形状/图标变化非只靠颜色 | Important | `town-ui-entry-hud-spec.md §6.2/§6.3` | 高亮色暖金 #E3B23C/天蓝 #7EC8E3，避开樱粉/浅石环境色 |
| R10-FR-052 | HUD 无失败语义硬约束：永不出现倒计时/沙漏/分数惩罚/红叉/血条/危险警告/催促语；任务提示可关闭且无负面后果；高饱和警示红不作常态 UI 色 | Core | `town-ui-entry-hud-spec.md §4.5`；`town-ui-dialog-spec.md §6.3` | |
| R10-FR-053 | HUD 决策有冻结参数表（U4-U8+P 前缀布局/收敛/阈值+IDLE 待机动画键），PO 一处改参数不改结构；状态机任意事件序列无失败态 | Important | GLOSSARY「城镇 HUD 决策核心」；`town-ui-polish-prebuild.md §1`（U/B/N/P 参数总表） | |
| R10-FR-054 | 纯鼠标点选可发现性：悬停光标切换可点语义、按下 100–160ms 即时反馈确认"系统听到了"；热区 ≥44×44 等效、相邻热点留间距 | Core | `town-ui-entry-hud-spec.md §4.6/§6.4`；`town-architecture-design.md §7.2` | |
| R10-FR-055 | 会话期间 HUD 避让：会话打开收敛 L1/L2（L4 恒正常）、抑制全局表扬/TTS 意图，关闭按 prev 恢复 | Important | GLOSSARY「城镇 HUD 适配层」；`town-ui-entry-hud-spec.md §4.3 末段` | |

## 2. 规则与数值（需要保留的设计口径）

- 核心区 ~96×96（实际 32..127 闭域、groundY=24）、广场 28×28（66..93）、主路宽 4-5、支路 2-3、高差 ≤12（`town-map-design.md §3.1`；`js/town-map-core.js:39-42`）。
- 镇维度行：id 'town' / mood 'calm'（恒 calm，P4）/ dayCycle:true / spawn {79,25,112} 面北 / hud banner 镇名牌+showMobs:false / assets:null（`town-map-design.md §6.3.3` + ADR-0017 决策 1 修订表）。
- 进镇触发线 x≥157 且 z∈[74,75]（轴向带式）；回程 z≥132（缓冲 5 格防误触参数可微调、判据形状不变）；east 恒开放无任何条件开放分支（`town-map-design.md §6.3.1/§6.3.5`；§8 M9）。
- 白闪：0.4s×2 双段共 0.8s（调参=满格停留窗延长 0~0.6s、硬顶 2s）；0.8s 冷却防连触（`town-entry-transition-visual-spec.md §A.2`；GLOSSARY「边缘传送」）。
- 昼夜：一日 24000 tick=20 分钟实时；夜段〔13670,22330)≈7.2 分钟；dusk/dawn 亮灯窗各 ≈82 秒；50 tick 量化调光（ADR-0017 §2-8；`town-night-ambiance-design.md §3.b`）。
- 灯火：新增光源点 3–5（窗光 2-4+塔灯 1）、全镇光源 ≤18、灯柱 11 零新增、灯罩造型件 +11；色 #FFD89A 灯火/#E3B23C 暖金（`town-night-ambiance-design.md §2.1`）。
- 村民日程参数：LEG_T=26s/腿、DWELL_T=3s、TURN_T=1.2s、SWING_HZ=0.9、SPEED_GPT=1 秒/格，DUSK/NIGHT/DAWN_T=Daylight.DIM_KEYS 字面（`js/town-npc-behavior-core.js` 头注释；PO 后验可调）。
- 镇民身高：村民 2.0 格、铁傀儡 2.7 格；风车 4–6 秒/圈（period 下限钳 ≥1s）（GLOSSARY「镇民适配器」「旋转核心」）。
- 回望原则/任务节奏：单次小任务 30–90 秒、核心区 3–10 分钟；town 触发线与回程线几何见 §2 上文（`town-map-design.md §6.2/§6.3`）。
- 保护域：墙身 y25..26/垫层 y24/接头柱全高/门楼全盒在保；门洞净空 3 格高禁填（ADR-0018 决策 2；east-boundary-v2 §3）。
- 花境固定盐：home 东带花丛合计恒 23（花田 10+花带 8+墙头花 5，盐 8404 维持不疏化）（`town-east-boundary-landscape-spec-v2.md §4.1 附录批注`）。

## 3. 反馈与观感需求

- 零惩罚三禁贯穿全部镇内 UI 与话术：无倒计时、无失败/红语义、无催促；重试语义用"再玩一次/再找找"中性表达（`town-ui-entry-hud-spec.md §4.5`；MISSION）。
- 图标+中文 TTS 双通道，零文字依赖倾向：短句、鼓励式、拟人称谓（"我们"）；新主提示自动朗读一次（可静音）；重播钮随处可得（hud-spec §4.3/§4.4；entry-transition §A.4）。
- 过场/亮灯/交互全程禁焦虑清单：禁进度条、禁纯黑纯白刺眼、禁惊吓闪、禁紫调遮罩、禁二次确认弹窗（`town-entry-transition-visual-spec.md §A.6`）。
- 动效克制：气泡 150–200ms 轻缩放淡入、panel 上滑 180–220ms、按压 100–160ms、表扬徽章 180ms 弹入停留 ≥800ms；prefers-reduced-motion 降级纯淡入淡出（`town-ui-dialog-spec.md §5.4`；`css/town.css` 头注释）。
- 触屏前瞻：热区 ≥44×44 CSS px 等效、安全区内边距基线 16px 随视口 clamp、HUD 不遮挡钟塔回望视线（hud-spec §4.2/§6.4）。
- 色彩权威=城镇总色盘（暖亮低威胁 16 色：暖木/浅石/陶橙/奶油/樱粉/天蓝/暖金/铁灰等），镇民另有 15 色角色盘；禁止纯黑硬边（用 Outline Brown #5A4636）（`town-buildings-visual-spec.md §4.1`；`town-villagers-design.md §3.1`）。
- 版权红线：不搬运受版权保护的官方像素/纹理/模型资产；电影元素只作气质锚点与命名致敬，自建体素资产；不直接复刻电影真人角色形象（research §版权口径；villagers §8 V1；map §8 M5）。
- 镇名牌/告示牌/过场文案的语气统一"期待+友好"：方向肯定语非许可否定语（entry-transition §B.3/§B.4）。

## 4. 持久化与进度

- 镇内无独立存档账本：进镇改走探险维度相位后，儿童时限随探险模式共享；镇维度期间 pos 不进档、关页重进回主世界；town 桶恒空不播种（ADV_SCENE_KEYS 派生自动纳入 town）（`town-map-design.md §6.3.0/§6.3.3`）。
- 城镇轻状态（已完成轻互动/导览记忆）如需保留，用独立轻量槽或会话态，**不得侵入冒险存档格式**（ADR-0009 决策 3 的存档边界条款在 ADR-0011 取代后仍为存活语义）。
- visit_town 到达记账可选（发现型惯例），任务链不挂 town、引导链不动（`town-architecture-design.md §13.4 残留#2`）。
- dayTime 全局单钟随世界档持久化，镇内时间照推世界钟（ADR-0017 §2-7）。
- 家长可见性/隐私：城镇不新增任何账本或计时面（同 §2 时限条款）；无城镇内购买/收集压力系统。

## 5. 非功能需求

- 性能预算（iPad5 档）：夜灯零逐帧动态光源（烘焙方块光+自发光面片两条零成本路）；建场复用渐进收尾（先脚下后远景）、批次可控写序避免单帧峰值；HUD/事件驱动更新+签名/脏标 DOM 刷新，不逐帧重建；美术密度与 NPC 数量可配置降级（`town-night-ambiance-design.md §3.c`；`town-architecture-design.md §8`）。
- 确定性：建场步骤表同参同输出（townBuildSteps 两调 deepEqual）；散布掷点走世界坐标散列盐；NPC 巡逻/日程同 dt/dayTime 序列可重放；镇域保护判据同参同布尔（`test/town-map-core.test.js ⑫`；GLOSSARY「镇民行为层核心」）。
- 可测试性：六纯核心（map/assembly/interact/ui-core/dialog-core/npc 三 core）零 THREE 零 DOM 零墙钟零随机、同名单测承载可执行规格（测试头注释逐组断言即规格）；判据/几何"单源+差分比对锁"模式（townProtectedAt ↔ footOf 差分比对；白名单 ⊇ 实际几何互证）。
- 可维护性红线：注册表唯一权威（TOWN_MAP 十段=布局唯一权威、TOWN_NPCS=模型清单唯一权威、TOWN_NPC_ANCHORS=站位唯一权威、town-prefab-specs+PrefabKit=素材件入库登记 sole authority）；"防第二份几何"（N5）；引擎层不知道玩法（城镇剧情/NPC/任务判定不下沉引擎）（ADR-0010/0013/0018；GLOSSARY 各词条 _Avoid_）。
- 儿童安全边界：§1 全部零惩罚/零威胁/禁焦虑条款；镇=安全的地方儿童叙事优先（GLOSSARY，ADR-0017 决策 3 引）；翻越彩蛋保持"看完可翻回来"的自洽低风险形态。

## 6. 「需求」vs「实现偶然」判别

| 真需求（应随迁到新底座） | 旧底座带来的实现偶然（不应束缚新底座） |
|---|---|
| 进镇=主路尽头白闪过场、恒开放、双向对称回程（PO 拍板语义） | 触发线的具体 file:line 判据写法（advEdgeTransitDirAt 的 x≥157 检序插入） |
| 白闪"大地让开"语言 + 紫/白色语义二分 + ≤2s 硬顶、无站桩零弹窗 | 白闪用 `#portalVeil` DOM 元素换 class、css/style.css:1115 渐变参数字面 |
| 镇内恒无怪、夜=灯火归家而非威胁、恒 calm 曲 | "维度门禁"以 `advDim==='overworld'` 字符串比较实现；mood 经 AudioRegistry 键查曲 |
| 一日 20 分钟、夜段 7.2 分钟、dusk/dawn 渐变亮灯窗、50 tick 量化 | Daylight.DIM_KEYS 五点折线的具体 tick 值与 GLSL uDim/uSkyFloor uniform 链 |
| 布局唯一权威 + 件库 sole authority + 材质注入不焊死（架构纪律） | PrefabKit 的行表 JSON 形态：place/footOf/spinnerOf 三门 API、v 白名单 throw、PF_ENUMS 十轴——**蓝图 JSON 的具体 schema 是偶然**，"按形命名/几何单源/材质可注入"才是需求 |
| 14 实体图鉴 + 四段日程 + 九态会话状态机 + L0-L3 会话分层 | 状态机以 mkDialogMachine({emit}) 闭包工厂、CJS 导出面双栖、route 分路映射表实现 |
| 镇域保护"挖/放/炸三缝同口径" + 越界白名单准入 | townProtectedAt 纯坐标函数签名与 part 派生式实现；beyond 五段闭域矩形常量段 |
| 确定性重放（同输入序同终态） | 经典 `<script>` 共享词法环境、调用期全局名解析、vm 装载测试法 |
| HUD 四层信息架构、Landmark Pointer 三档定性距离、44px 热区 | #townHud 四槽 DOM id、`--town-hud-*` CSS 变量名、town.css 文件拆分 |
| 灯火密度上限（光源 ≤18）与罩形不包顶约束 | 灯罩用 75 笔 SceneKit.fill 表达、灯块 id 19 light:15 的烘焙实现 |
| 零文字依赖图标+TTS、色板暖亮低威胁、版权自绘红线 | 「1 体素像素=0.0625 格」的模型像素换算（Godot 下单位制可另定，比例关系保留） |
| east 恒开放=近百格主路走到门口不该被锁（PO 理由） | `advEdgeOpenDir` 短路函数、ADV_EDGE_DIR_MAP/ADV_HOME_EDGE_GATES 键名 |

## 7. 开放问题 / 模糊点（给 PO）

| # | 问题 | 现状证据 | 建议 PO 决定的事 |
|---|---|---|---|
| Q1 | **2026-11-13 PO 变更（撤独立入口→维度过场）后仍标"已废弃/待重定义"的文档**：①`town-ui-entry-tokens.md` 整体进入"受损盘点态"——「本文件不再有任何可施工 token」，降级为历史对照+命名体例先例；②`town-ui-entry-hud-spec.md` §3 入口卡章废弃（3.1/3.2/3.4 撤除），§8 U1-U3 语境迁至过场；③`town-east-boundary-landscape-spec.md`（v1）观感面被 v2 取代、留档；④ADR-0009 停用被 ADR-0011 取代；⑤world-edge-design/east-spec.md 旧「建造中」主话术退役随撤除入口卡节拍收口（architecture §13.2 登记"文档侧改稿归 ui-designer 随撤除入口卡"）；⑥GLOSSARY「边缘传送」词条「east 恒无传送语义」表述登记待改写（§6.3.6 #1）。 | 各文件头废弃注记（entry-tokens §0′、hud-spec §3、east-v1 头部、ADR-0009 头注记、architecture §13.2/§6.3.6） | 新底座直接按新缝（维度过场）重建即可；确认以上旧缝文档不再随迁、只保留镇内 HUD/对话等正交章节 |
| Q2 | board-pool（高跳板水池 P2 彩蛋件）状态反复：蓝图 spec 保留、PO 2026-11-13 裁决推迟未实现，GLOSSARY 又记"经 PO 裁决升格"（十六行登记在案） | `town-prefab-specs.md §2.3 注` vs GLOSSARY「蓝图件库」行表清单 | 首版是否要这件彩蛋；两处记录冲突以哪个为准 |
| Q3 | 10 位村民中文命名/TTS 读法、铁傀儡裂纹首版档位（V6）、氛围动物数量（V5）、镇名牌副语均为【待 PO 确认】默认值 | `town-villagers-design.md §8`；entry-transition §A.7 备选副语 | 逐项确认或接受默认值随迁 |
| Q4 | 会话 UI token 已按"方向乙"修订（Soft White 白纸档主底、pill 豆三档语义分色），A 侧 HUD 表面仍是暖纸档——两盘并存且测试锁死基色 | `town-ui-dialog-prebuild.md` 头部 2026-11-16 案⑤同步；`css/town.css:19-30` 双蓝澄清 | 新底座是否沿用"A 暖纸/B 白纸"双表面语言 |
| Q5 | 行为面升级候选未 bake：U4 之外「镇内物件细粒度保护」（钟塔/摊位等 core 域件）已登记"若立项按 ADR-0018 模式复用"；东带 v2 §7 行为面升级候选单列待 PO 裁 | ADR-0018 待办；east-boundary-v2 §7 | 是否纳入重建范围 |
| Q6 | 简化版环境音（区域一次性 one-shot）已批，完整版定点距离衰减循环音**未批**；mood:'calm' 曲目若现库无键需音频资产线补曲 | ADR-0011 增补②；`town-architecture-design.md §13.4 残留#1` | 音频完整机制是否立项 |
| Q7 | G2 花境节奏案 PO 复裁作废（2026-11-16 走查），但 v2 文档正文与票面残留"换盐 8406/疏化"候选描述，靠附录批注作废 | east-boundary-v2 §4.1 批注；side-gate §1 G2 处置声明 | 确认花境维持现状为最终口径 |
| Q8 | 镇维度坐标系与 home 完全独立（同为 160×160 是巧合、无格位映射）——文档明言"任何跨图换算设计都是伪问题"，但新底座若做连续世界需 PO 重议 | `town-map-design.md §6.3.3 坐标系换算语义` | 新底座世界结构是否维持"维度=整场景重建" |

## 8. 覆盖清单（诚实标注）

| 来源 | 读取程度 | 说明 |
|---|---|---|
| `docs/town-map-design.md` | 全文（430 行） | 进镇机制权威 §6.3 逐节 |
| `docs/town-architecture-design.md` | 结构+关键节（§1-§9、§13） | §10-§12（票据拆解/PO 摘要）跳过 |
| `docs/town-villagers-design.md` | 全文（§6 三视图逐角色细节速读） | 三视图 px 级规格未逐行 |
| `docs/town-assets-requirements.md` | 结构+关键节（§7/§9） | §4-§6 逐件素材清单只读章节标题 |
| `docs/minecraft-movie-town-research.md` | 结构+结论（§【电影原样】vs【建议调整】清单+设计输入） | 信源清单/逐地标拆解节跳过 |
| `docs/design/town-buildings-visual-spec.md` | 头部+§3/§4.1（结构另 grep） | §7 逐建筑三视图未读 |
| `docs/design/town-villagers-visual-spec.md` | 跳过（内容经 town-villagers-design.md 全文收录整合，canonical 冲突以 visual spec 为准已登记） | |
| `docs/design/town-night-ambiance-design.md` | 结构+§0-§4（§5 工程票要点未读） | |
| `docs/design/town-entry-transition-visual-spec.md` | 结构+§0-§B.5 全读 | |
| `docs/design/town-ui-entry-hud-spec.md` | 结构+§3-§6 全读（§0/§1/§7-§9 标题级） | |
| `docs/design/town-ui-dialog-spec.md` | 结构+§5-§7 全读（§1-§4/§8-§11 标题级+prebuild 转述） | |
| `docs/design/town-ui-entry-tokens.md` | 头部+受损盘点章全读（正文=历史对照） | |
| `docs/design/town-ui-hud-prebuild.md` | 头部+§0/§1.1-1.2 | §2-§8 细化未读（规格权威在 hud-spec） |
| `docs/design/town-ui-dialog-prebuild.md` | 头部+§0/§1.1 | §2-§8 状态机×接口矩阵未读（权威在 dialog-spec/GLOSSARY） |
| `docs/design/town-ui-polish-prebuild.md` | 头部+§0/§1.1-1.2 | §2 走查清单未读 |
| `docs/design/town-east-boundary-landscape-spec-v2.md` | 结构+§0/§1/§3/§4/§12/§13 | §5/§6/§8-§11 局部（保护改稿细节未逐行） |
| `docs/design/town-east-boundary-landscape-spec.md`（v1） | 仅头部（已被 v2 取代注记+一页速览） | |
| `docs/design/town-prefab-specs.md` | 结构+§1-§3 全读 | §4 逐件规格/§5 只读标题与 §5.1 摘要 |
| `docs/design/town-lamp-shade-styling-spec.md` | 头部+§0-§2.1 | |
| `docs/design/town-side-gate-and-edge-fence-spec.md` | 头部+§0/§1/§2.1 | §3 墙圈块级规格/§5-§6 未逐行 |
| `docs/design/town-visual-revamp-spec.md` | 跳过（非分配来源；仅经转述引用其 §2/§3 字库契约） | |
| ADR 0009/0010/0011/0013-town/0017-town/0018-town | 全文 | |
| GLOSSARY 13 词条 | 逐词条定位精读（城镇地图核心/城镇交互核心/镇民注册表/镇民锚点表/镇民行为层核心/镇民适配器/城镇 HUD 决策核心/会话状态机纯核心/城镇 HUD 适配层/蓝图件库/SceneKit/旋转核心/小镇维度） | 其余 218 词条未读 |
| `js/town-map-core.js` / `town-assembly-core.js` / `town-interact-core.js` / `town-npc-registry.js` / `town-npc.js` / `town-ui.js` / `town-ui-core.js` / `town-npc-anchor-core.js` / `town-npc-behavior-core.js` / `town-dialog-core.js` | 头注释（==== 五要素） | 函数体未进；接口细节以头注释+GLOSSARY 互证 |
| `js/prefab-kit.js` / `scene-kit.js` | 头注释 | 行表实现未进 |
| `js/mob-look/town_v01.js` | 头注释+声明体开头 | V02-V10/G01/动物 look 文件未读（经注册表与 villager 设计覆盖） |
| `css/town.css` | 头注释+token 段 | 组件样式段未读 |
| `test/town*.test.js`（13 文件） | 头注释断言组清单（town-map-core 全读头）+ 夹具结构 | describe/it 标题不存在——本仓用 node --test `test()` 夹具，行为清单改以测试文件头注释的断言组编号（①-⑬ 等）为证；各文件测试体未读 |

## 9. 给基线的摘要（≤15 行）

- **Core 需求清单**：`R10-FR-001` 主路尽头白闪进镇（恒开放零弹窗）·`002` 暖白过场≤2s 无加载感·`004` 落地面朝钟塔走廊·`006` 南缘白闪回 home 面西·`009` 时限随探险共享·`010` 镇内状态不进档·`011` 96×96 三分钟可读路网·`012` P0+P1 地标全入·`014/015/016` 祥和无威胁+镇内恒无怪+威胁意象和平化·`019` 蓝图 sole authority 材质注入·`020/021` 四类点选交互+30-90s 可跳过轻任务·`022/023` 14 实体图鉴可读造型·`024/025` 村民日程+傀儡巡逻·`027/028/029` 九态零压力会话+过程性表扬·`032/033` 随世界钟昼夜+灯火归家·`036` 夜灯零逐帧·`038/039` 去围栏化镇门·`045` 防坠墙圈·`046` 镇域保护三缝同口径·`048` 越界白名单·`049/050/052` 四层 HUD+Landmark Pointer+零失败硬约束·`054` 纯鼠标点选。
- **最关键的 3 个数值口径**：①核心区 96×96/广场 28×28/主路 4-5；②一日 24000 tick=20 分钟、夜段≈7.2 分钟、亮灯渐变窗 ≈82s；③白闪 0.4s×2=0.8s 硬顶 2s、回程线 z≥132（5 格缓冲）、进镇带 z74~75。
- **本领域最大的 1 个开放问题**：Q1——2026-11-13 撤独立入口改维度过场后，入口卡族文档（entry-tokens 全文/hud-spec §3/U1-U3 语境）与 v1 东带稿、ADR-0009 仍处"废弃/待重定义"态，新底座应整体按新缝重建并确认这些旧缝工件不随迁。
