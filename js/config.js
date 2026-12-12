'use strict';
/* ============================================================
   配置与方块注册表
   (怪物四表 MOB_TYPES/FAMILIES/PROTOS/MOB_DROPS 已拆往 js/mob-registry.js,
   2026-10 架构治理候选 8 — 怪物种类清单唯一权威, -registry 契约)
============================================================ */
const CHUNK = 16;
/* ---------- 尺寸档开发开关 (T-W1c W1c-01, spec docs/world-tuning-spec.md §5.7) ----------
   T-W4 W4-00 起: 产线取值唯一权威 = WT_PROD_SIZE。
   WT_SIZES 白名单(240 备选档进测试矩阵; demo 三档 160/320/480 = 锚名 WT-M-DEMO) ·
   WT_SIZE = 开发专属入口 ?wtSize= 选档(白名单取值, 缺省/非法回产线默认档)。
   开发专属: 无 UI 无模式卡, 孩子的 URL 不带参数 → 零可见; 重载生效(四体素平面
   js/voxel.js 装载期一次分配, 本常量亦装载期求值)。W4-01 已翻值: 无参数路径落
   产线默认档 480, 160 降为显式钉档的开发/回归档(?wtSize=160 下 NCX=NCZ=10,
   与旧字面量逐字节一致)。解析用正则不用 URLSearchParams
   (vm 上下文无该全局, 静默回产线默认档会让测试装具失真); typeof location 守卫 +
   try/catch 同 IS_TOUCH/DEV 先例(boot 冒烟的 vm 上下文没有 location)。
   WT_SIZES/WT_SIZE 只喂下方 NCX/NCZ 与 PHASE1_CENTER; 别处要尺寸一律读
   WORLD_W/WORLD_D(T-W1c 蓝本 §4.3)。 */
const WT_SIZES = [160, 240, 320, 480];
const WT_PROD_SIZE = 480; /* 产线默认档(边长格): 值引 spec docs/world-tuning-spec.md §5.1
   (W4-01 已翻值: 产线默认档 480, D2 拍板; 翻值前现值 160); 全设备同一张地图, 不读任何设备信号 */
const WT_SIZE = (()=>{
  try {
    const q = (typeof location !== 'undefined' && location.search) || '';
    const m = /(?:^|[?&])wtSize=(\d+)/.exec(q);
    const v = m ? parseInt(m[1], 10) : WT_PROD_SIZE;
    return WT_SIZES.indexOf(v) >= 0 ? v : WT_PROD_SIZE;
  } catch (e) {
    return WT_PROD_SIZE;
  }
})();
const NCX = WT_SIZE / CHUNK; const NCZ = WT_SIZE / CHUNK; /* 2026-10-27 探险地图扩容
    8→10(160×160): 走本旋钮即设计预留的扩容通道(世界尺寸可变, 远征图/竞技场/
    建造全图自动受益)——边缘几何不写死坐标: 回归基线档(160)逐字节不变, 非基线档
    由边缘几何权威 (js/adventure-core.js ADV_EDGE_BASE→advEdgeGeom→ADV_EDGE_GEOM)
    与内容偏移 (js/adventure-core.js advContentOffset)派生。
    T-W1c(W1c-01)改派生: NCX/NCZ = WT_SIZE/CHUNK, 随开发开关选档(见上 WT_SIZE) */
const WORLD_W = NCX * CHUNK;
const WORLD_D = NCZ * CHUNK;
const WORLD_H = 48;

/* 一期 128 区中心的落位 (T-W1c W1c-01, 蓝本 §4.7): 固定坐标模式(坦克/数学岛/
   指挥官/体验馆)建场锚。160² 为 (64, 64) = 图心 − 16——四个固定坐标场地在 160²
   都以 (64, 64) 为心, 只有竞技场在真图心; 随内容平移 o 恒等于 64 + o, 恒等式
   是「PHASE1_CENTER − 64 === ADV_O」(恒等钉测守, test/size-tiers.test.js),
   右边是「图心 − 16」不是图心(蓝本 §4.7 勘误)。本卡只加不接: 消费者在
   W1c-07(建造)/W1c-08a(数学岛+跳一跳+指挥官)/W1c-08b(坦克)接线——这些文件
   装载序排在 adventure-core.js 之前, 读不到 ADV_O, 只需要这一个数。 */
const PHASE1_CENTER = {x: Math.round(WORLD_W / 2) - 16, z: Math.round(WORLD_D / 2) - 16};

/* 触屏环境检测(全游戏唯一口径): 输入路由 / 音效配平 / 渲染降载共用
   — 以前 isTouch/sfxTouch/_coarse 三处各测一次且口径不一, 统一于此
   ?touch=1 是桌面浏览器的强制预览口(调触屏布局用): 摇杆/按钮/手势
   全套照常渲染, 且鼠标可当手指驱动(input.js 手势路由不滤鼠标) */
const IS_TOUCH = (()=>{
  try {
    const forced = (location.search || '').includes('touch=1');
    return forced || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  } catch (e) {
    return false;
  }
})();

/* 低核触屏分档(全游戏唯一口径): ≤2 逻辑核的触屏设备(A9 级, 如 iPad 5)单列一档,
   初始 DPR 上限 LOWCORE_DPR_MAX(docs/ipad5-performance-research.md §4①: dpr2 全屏
   ≈3.15M 像素是该代 GPU 第一瓶颈, 1.5 省 44% 像素成本)。判据只认硬件信号不读
   UA(iPad 桌面形态 UA 呈 Mac); hardwareConcurrency 缺失 → 不分档保持现状
   (Safari iOS 15.4+ 已支持该 API, 目标机 16.7 必有)。桌面端被 IS_TOUCH 滤除;
   ?touch=1 强制预览下同样生效(顺带成为低核档的桌面预览口)。
   设计权威 docs/ipad5-performance-design.md 票①。 */
const IS_LOWCORE_TOUCH = (()=>{
  if (!IS_TOUCH) return false;
  try {
    const n = navigator.hardwareConcurrency;
    return typeof n === 'number' && n > 0 && n <= 2;
  } catch (e) {
    return false;
  }
})();
const LOWCORE_DPR_MAX = 1.5; /* 低核档初始 DPR 上限(world.js 渲染 adapter 读; mk 语义=初始即本场封顶, 档内仍可自适应回落) */

/* dev 调试旗标(全游戏唯一口径, ?touch=1 同款防御式读取): ?dev=1 开发模式 —
   消费面(docs/dev-mode-design.md): ① dev 向模式卡可见(main.js body.dev-on,
   体验馆) ② 每日预算全开(daily-budget 的 dev 选项: 儿童时限+训练营限额恒不锁,
   warn/exhausted 不触发) ③ 训练关卡全开(数学岛 120 关全亮可点; 专注训练营
   今日页加跳关控件) ④ 每日体检/魔鬼特训可重复进。红线: 无参数路径行为
   零变化 — dev 只旁路"读侧判定", 存档照常写(dev 设备档即测试档, 拍板见
   dev-mode-design.md D1) */
const DEV = (()=>{
  try {
    return (location.search || '').includes('dev=1');
  } catch (e) {
    return false;
  }
})();

/* ---------- demo 宿主入口 (T-W2, 开发专属; 票面 T-W2 要求 2) ----------
   ?wtDemo=1 才进原型 demo 宿主; 无参数 = false, 路径零变化。读法同 DEV / WT_SIZE。
   WT_DEMO_SRC 非空时 main.js 按清单序异步装载宿主脚本再启动(装载期求值,
   逗号分隔; 末项 = 宿主入口, onload/onerror 挂它, 前两项是主体依赖的
   纯核心与记录表清单, 必须先于入口求值: 经典脚本共享词法环境, 装载序即
   依赖序; demo 专属文件不在 index.html)。WT_DEMO 同时是 js/sync.js 隔离
   判定 (WT_DEV_SYNC) 的一个析取项——必须先于它求值。 */
const WT_DEMO = (()=>{
  try {
    return /(?:^|[?&])wtDemo=1(?:[&#]|$)/.test((typeof location !== 'undefined' && location.search) || '');
  } catch (e) {
    return false;
  }
})();
const WT_DEMO_SRC = WT_DEMO ? 'js/demo-host-core.js,js/demo-record-registry.js,js/demo-host.js' : '';

const PLAYER = {
  /* hx/hz 碰撞半宽 0.3(整体 0.6): 碰撞宽 0.6 对齐《我的世界》一手
     (minecraft.wiki Player 页 hitbox; .scratch/world-tuning/mc-alignment-research.md §1.1;
     锚名 WT-PLAYER-WIDTH, spec docs/world-tuning-spec.md §5.5.1/§5.7)。
     门洞(常见 1~2 格宽, 格粒度碰撞=实心块整格挡人)对位余量 0.6→0.4;
     家长斜进 1 格宽门洞两条遗留反馈由 PO 复验条款承接(spec §2.4.3), 非本值来由 */
  hx: 0.3, hz: 0.3, height: 1.8, eye: 1.62,
  /* modelScale 第三人称人物模型整体缩放(avatar.js 施加): 对齐 MC 官方缩放 0.9375
     (Java/Bedrock 双版一手, mc-alignment-research.md §2; 锚名 WT-PLAYER-MODELSCALE);
     人物偏大门洞挡视线遗留反馈由 PO 复验条款承接(spec §2.4.3) */
  modelScale: 0.9375,
  speed: 4.317, sprint: 5.612, jump: 8.6, gravity: 26.0,
  flyVert: 7.0, // 飞行模式垂直速度(格/秒)
  fallCap: -30, // 坠落限速(格/秒, 防高坠穿薄板)
  substep: 0.25, // 移动/驾驶的轴向子步长(格, 防高速跨过碰撞判定)
  voidY: -12, // 坠出世界判定线(引擎只报事件, 处理归应用层)
  reach: 6, // 玩家触达/瞄准距离(格)
  heldItem: 'hoe', // 默认手持物(HeldItems.defs 的键; main.js 组合根装配)
  autoJump: IS_TOUCH, // 自动跳(MC 基岩版触屏默认开): 贴地行走撞 1 格台阶自动起跳, 免去跳跃键依赖
  /* stepHeight 步高 0.6(MC 一步登高, T-W6a 新增): 贴地水平受阻时一帧抬上的最大高度
     (voxel.js stepMove 步高试探消费, 步高先于自动跳)。下半砖/楼梯低级半幅 0.5 < 0.6
     步得上; 楼梯高级半幅/上半砖/整块台阶 1.0 与栅栏 1.75 > 0.6 在窗外, 照旧挡人
     (触屏交自动跳分工)。登记行: docs/world-tuning-spec.md §5.5; 决策依据 ADR 0028 D3 */
  stepHeight: 0.6,
};

/* 滑翔 (T-G02/T-G05, spec §3.9 初值): 展翼离地阈值整格比较 >2 才展
   (平地跳高 ≈1.42 恒不误展的自洽锚) · 缓降速率=滑翔中 vel.y 恒值
   (高度只减不增) · 水平操控=yaw 同源速度(不享受疾跑) —— 前三键 voxel.js
   physics 消费; 摔落伤害两参数(T-G05)与 FOV 微扩两参数(T-G04)由
   js/modes/adventure.js 结算/相机消费, 规则形状 ADR 0014 钉死 */
const GLIDE = {
  deployHeight: 2, // 展翼离地阈值(格, 整格比较 >2)
  sink: -0.7, // 缓降速率(格/秒, 滑翔中垂直速度恒值) — PO 实飞调参 2026-11-16: −3.0→−1.5→−1.2→−0.7(T-G07/T-G08; spec §3.9 实现期可调不判需求变更)
  speed: 5.0, // 滑翔水平操控(格/秒)
  safeFall: 3, // 摔落无伤阈值(格): 落差≤此值零伤害(R1-08/ADR 0014)
  fallHp: 1, // 摔落每格扣血(血/格): 伤害=max(0, floor(落差)−safeFall)×本值(向下取整=儿童友好档)
  fovKick: 7, // 展翼 FOV 微扩幅度(度, spec §3.6 相机路径 B·U-01): +6°~8° 窗内取 7(速度感的最小表达)
  fovTime: 0.3, // FOV 过渡时长(秒): 展翼渐扩/收翼渐复的匀速插值周期
};

/* ---------- 人物动作轻润饰参数 (T-W11/D5-c AN-1, js/avatar.js 消费) ----------
   表 SLOT 出样值(docs/design/world-tuning-player-detail-visual-spec.md §9.1,
   设计线默认非实测; 实机走查 PD-A1~A3 后由需求线/PO 回填, 回填不判需求变更):
   ①走路起伏 · ②疾跑前倾 · ③疾跑步幅 · ④落地缓冲 · ⑤待机张望+镜片反光。
   PD_LAND_ARM/PD_LAND_LEG/PD_LOOK_GAP 是 §4.3④⑤ 的实现文明值而非 SLOT 槽名
   (SLOT 只记幅度对, 拆键便于单项回填), 消费语义见 avatar.js 各施加点。 */
const PD_ANIM = {
  PD_BOB_WALK: 0.03125, PD_BOB_SPRINT: 0.05, // ① 根节点起伏幅度(格): 走/跑, 双腿并拢时最高只升不探
  PD_LEAN_WALK: 0.025, PD_LEAN_SPRINT: 0.10, // ② 前倾角(rad): 走/跑, 负角=向面前倒(人物面向 −Z)
  PD_SPRINT_STRIDE: {leg: 1.15, arm: 1.30, spread: 0.10}, // ③ 疾跑腿/臂摆幅倍率·双臂外张(rad)
  PD_LAND_DIP: 0.0625, PD_LAND_TIME: 0.26, // ④ 下沉峰值(格, ×min(1,落速÷PLAYER.jump))·时长(秒, 二次缓出)
  PD_LAND_ARM: 0.30, PD_LAND_LEG: 0.25, // ④ 落地双臂微张/两腿错开(rad, 随缓冲曲线端点归零)
  PD_IDLE_DELAY: 2.5, // ⑤ 张望起等(秒, 静止满此值后通道才走)
  PD_LOOK_YAW: 0.17, PD_LOOK_PITCH: 0.07, // ⑤ 张望头转偏航/俯仰幅度(rad, 随机小角钳于此)
  PD_LOOK_GAP: {min: 2.5, max: 5}, // ⑤ 张望换向间隔(秒)
  PD_BLINK: {gapMin: 2.5, gapMax: 6, dur: 0.13}, // ⑤ 镜片反光间隔(秒)·每次时长(秒, 槽名沿用眨眼通道)
};

/* 第三人称相机 (CameraRig 用, 见 js/camera-rig.js) */
const CAM = {
  dist: 3.2, // 轨道距离(格): 相机离眼睛多远
  shoulder: 0.55, // 越肩横移: 相机向人物右肩偏移, 人物落画面左侧, 准心不被挡
  lift: 0.18, // 越肩抬升: 相机沿视线上方轻微抬高
  minDist: 0.35, // 防穿墙收拢下限(贴墙时最近)
  margin: 0.28, // 相机与命中面的留白
  hideDist: 0.9, // 收拢近于此 → 隐藏玩家形象(头不再挡画面)
};

/* 单消费者常量已归位: ARENA/HOTBAR(竞技场) · TANK_VS_MOBS
   (坦克演习场) — 政策常量属应用层, 不在引擎共享命名空间里放着( ambient 可见
   会诱惑跨层乱读); 引擎真正的共享注册表只剩: 世界尺寸/PLAYER/CAM/VIEW/BLOCKS/
   TANK/TANK_MODELS/IS_TOUCH/faceColor — 怪物四表(MOB_TYPES/FAMILIES/PROTOS/
   MOB_DROPS)已迁往 js/mob-registry.js(-registry 契约, 2026-10 候选 8) */

/* ---------- 远景 (world.js 渲染 adapter 用) ----------
   雾即渲染边界(Minecraft 官方同款语义: render distance 别名 fog):
   far 只需略过雾终点即可。区块网格全图全细节常驻 — 距离环 LOD 层
   (fullChunks/lodChunks/lodStep 三参数与 IS_LOWCORE_TOUCH 环半径分档)
   2026-11-07 用户拍板退役(docs/world-edge-tickets.md T14: 10×10 小图上
   环收益趋零, 批量形态翻转正是「斑驳块走动疯狂闪动」根因), 死参数不留。 */
const VIEW = {
  fogNear: 90, fogFar: 230, far: 240,
  dispatch: 8, // Worker 每帧派发上限(派发只含打包+postMessage, 帧成本极低; 同步兜底预算由 pumpRemesh 入参)
};

/* TNT 贴图图集竖排格数(含 0 号 mipmap 缓冲垫): 画布高/tileV 编号/UV
   除数三处共用(world.js 画布与 MeshCore UV 各读一次, 单一来源) */
const TNT_TILES = 4;

/* ---------- 液体参数表 (docs/liquid-design.md D3, 调研 docs/mc-liquid-research.md §3.1) ----------
   每种流体一行, MC 参数表直抄: ticks 计划刻延迟(游戏刻) · dropOff 每格水量
   衰减 · maxEmpty 停流水位(到 7/6 不再外铺) · slopeSteps 坡向找洞搜索步数 ·
   regen 源再生(水可=MC 默认口径, 岩浆不可)。岩浆全球一套主世界参数,
   下界加速不移植(设计稿附录 B #33)。 */
const FLUIDS = {
  water: {ticks: 5, dropOff: 1, maxEmpty: 7, slopeSteps: 4, regen: true},
  lava: {ticks: 30, dropOff: 2, maxEmpty: 6, slopeSteps: 2, regen: false},
};
/* 液体全局段: 模拟预算与玩家物理数值(D9/D10)——budgetCells 每帧流体步进
   格数上限 · settleCap 装场激活结算上限 · tickHz 游戏刻频率(排程序时间基,
   与墙钟解耦=确定性) · pushSpeed 水流推力(MC 1.39 格/秒) · swim/sink/lava
   物理乘数 · airMaxS 气泡秒数(MC 15s) · drown/lava 伤害口径(MC 2/秒 · 4/0.5s) */
const FLUID = {
  budgetCells: 128, settleCap: 200000, tickHz: 20,
  pushSpeed: 1.39, swimMult: 0.55, sinkSpeed: 1.6, swimUp: 3.2, gravMul: 0.4,
  lavaMult: 0.5, lavaVert: 0.8, lavaSink: 1.2, lavaRise: 1.6,
  airMaxS: 15, drownDps: 2, lavaDps: 4, lavaTickS: 0.5, renderDiv: 9,
};

/* ---------- 篝火参数表 (篝火 T-C1, campfire-spec §3.9 初值) ----------
   ticks=燃尽时长(刻, 20tps 计划刻游戏钟 spec §4 拍板案) · columnH/columnR/lift=
   气柱三参(T-C2 updraft-core 消费) · burnTick/burnHp=烫伤节拍与伤害(T-C4 消费)。
   本票仅 ticks 有消费者(放置即燃满时长建条), 其余五键先行落位防漂移; 数值
   实现期可调不判需求变更(spec §3.9 口径)。 */
const CAMPFIRE = {
  ticks: 6000, // 燃尽时长 6000 刻=300s(灯笼 dur=300s 同档量级, ADR 0018)
  columnH: 20, // 气柱高度 20 格(⭐PO 拍板, 原 12 被否)
  columnR: 1, // 气柱截面 Chebyshev 半径 1(3×3 整数格列判定)
  lift: 3.0, // 乘流升速(格/秒)
  burnTick: 20, // 烫伤节拍(刻)=1 秒
  burnHp: 1, // 烫伤每拍扣血
};

/* ---------- 饥饿参数表 (饥饿系统 T-H01, hunger-core 消费, spec §4.1) ----------
   三值模型: hunger 0–20 / sat 饱和(恒 ≤ hunger) / exh 耗竭(≥ exhMax 结算,
   减 4 保溢出 D1)。三节拍: regen* 自然回血(hunger ≥ regenMin 每 regenBeatS
   +regenHp, 耗竭 regenExh/research §2) · fast* 快速回血(hunger 满 + sat>0,
   每 fastBeatS 耗 fastSatCost 饱和、零耗竭, D3) · starve* 饿伤(简单难度,
   hp ≤ starveFloorHp 停, research §4/P3)。sprintMin=疾跑门槛(hunger >6 即
   ≥7, research §5) · eatS=进食长按秒(research §6) · sickExh=腐肉恶心折算
   耗竭(D6) · *Exh 七键=动作耗竭速率(research §2 表, D7 受击过甲口径/
   D8 玩家直接破坏口径)。数值权威 docs/mc-hunger-research.md; 本票无消费方,
   先行落位防漂移(T-H03 接线消费); 数值实现期可调不判需求变更(spec §4.1)。 */
const HUNGER = {
  max: 20, // 饥饿值上限(research §1)
  initHunger: 20, // 初始/重生饥饿(research §1)
  initSat: 5, // 初始/重生饱和(research §1)
  initExh: 0, // 初始/重生耗竭(research §1)
  exhMax: 4.0, // 耗竭结算阈值(减 4 保溢出, research §1/D1)
  regenMin: 18, // 自然回血饥饿门槛(单判据, research §3/D2)
  regenBeatS: 4, // 自然回血节拍秒(80 ticks, research §3)
  regenHp: 1, // 自然回血每拍 HP(research §3)
  regenExh: 6.0, // 自然回血每 HP 耗竭(research §2 表)
  fastBeatS: 0.5, // 快速回血节拍秒(Saturation boost, research §3/D3)
  fastSatCost: 1.5, // 快速回血每 HP 饱和消耗(research §3/D3)
  starveBeatS: 4, // 饿伤节拍秒(80 ticks, research §4)
  starveHp: 1, // 饿伤每拍 HP(research §4)
  starveFloorHp: 10, // 饿伤停止下限(简单难度, research §4/P3)
  sprintMin: 7, // 疾跑门槛(hunger ≥ 此值即 >6, research §5)
  eatS: 1.6, // 进食长按时长秒(research §6)
  sickExh: 3.0, // 腐肉恶心折算耗竭总量(research §2 表/D6)
  runExh: 0.1, // 疾跑耗竭每米(research §2 表)
  swimExh: 0.01, // 游泳耗竭每米(research §2 表)
  jumpExh: 0.05, // 跳跃耗竭每次(research §2 表)
  sprintJumpExh: 0.2, // 疾跑跳耗竭每次(research §2 表)
  attackExh: 0.1, // 近战命中耗竭每次(research §2 表)
  hurtExh: 0.1, // 受击(过甲)耗竭每次(research §2 表/D7)
  breakExh: 0.005, // 破坏方块耗竭每格(research §2 表/D8)
};

/* 坦克载具参数 (tank-core/tank.js 用, 见 js/tank-core.js) */
const TANK = {
  hw: 0.95, height: 1.4, // 碰撞半宽/高(格): 可进 2 格高空间, 过不了 2 格宽窄门
  speed: 7.0, reverse: 3.5, // 前进/倒车极速(格/秒)
  accel: 6.0, friction: 4.0, // 加速/滑行摩擦(指数逼近速率)
  turnRate: 1.9, // 车体转向速率上限(弧度/秒), 亦为 A/D 集成速率(pad 试玩反馈: 1.6 偏慢 → 提速)
  promptR: 2.5, enterR: 3.0, // 上车提示/上车判定半径(格): 走近才提示, 稍远一点仍可上
  shellSpeed: 40.0, // 炮弹初速(格/秒)
  shellG: 4.0, // 炮弹重力(远轻于实体, 弹道近乎平直)
  shellLife: 5.0, // 炮弹超程自毁(秒) → 理论射程 200 格(全图对角线以内)
  shellR: 2.2, // 爆炸破坏半径(格)
  reload: 1.25, // 装填冷却(秒)
};
/* 载具相机 (CameraRig.mount 用, 见 js/camera-rig.js) */
const CAM_TANK = {dist: 6.5, lift: 1.6, eye: 1.8};

/* ---------- 坦克型号注册表 (TANK_MODELS, tank.js 建模 / tank-range 选车页用) ----------
   每款: name 选车页名 · desc 一句话卖点 · perf 性能(键同 TANK, 缺键回落 TANK 基线,
   由 TankCore 逐键解析) · muzzle 出膛点(f 车体系前伸 / y 离地高) ·
   shell 炮弹观感(color 弹体 / glow 自发光 / size 缩放 / stretch 纵向拉伸 /
   trail 曳光 / boom 爆风色)。可选: salvo 一次点射弹数(横向错位+散布),
   homing 追踪转向速率(弧度/秒, "谁是敌人"由模式层经 Tank.targeter 注入)。
   伤害统一走 TANK_VS_MOBS(对每款都公平, 差异只在开起来/看起来)。 */
const TANK_MODELS = {
  classic: {
    key: 'classic', order: 1, // order: 选车页排列序(老兵 → 快枪 → 重炮 → 猛将 → 科技 → 旗舰压轴)
    name: '迷彩战车', desc: '均衡可靠的绿林老兵<br>样样都在行',
    perf: {speed: 7.0, reverse: 3.5, accel: 6.0, turnRate: 1.9, reload: 1.25,
      shellSpeed: 40, shellG: 4.0, shellLife: 5.0, shellR: 2.2},
    muzzle: {f: 1.9, y: 1.32},
    shell: {color: 0x23262b, glow: 0x000000, size: 1.0, trail: 0xffc36b, boom: 0xffd9a0},
  },
  desert: {
    key: 'desert', order: 2, name: '沙漠之鹰', desc: '跑得最快 · 装填最快的<br>黄沙速射猎手',
    perf: {speed: 8.6, reverse: 4.2, accel: 7.5, turnRate: 2.2, reload: 0.9,
      shellSpeed: 44, shellG: 4.0, shellLife: 5.0, shellR: 1.9},
    muzzle: {f: 2.3, y: 1.28},
    shell: {color: 0xd9b23c, glow: 0x6b5210, size: 0.9, trail: 0xffe9a0, boom: 0xffe2a8},
  },
  frost: {
    key: 'frost', order: 3, name: '极地冰狼', desc: '冰原重装巨兽 · 炮弹<br>威力圈特别大',
    perf: {speed: 6.0, reverse: 3.0, accel: 5.0, turnRate: 1.6, reload: 1.6,
      shellSpeed: 36, shellG: 4.5, shellLife: 5.0, shellR: 2.9},
    muzzle: {f: 1.9, y: 1.66},
    shell: {color: 0xbfe8ff, glow: 0x2e7fa8, size: 1.35, trail: 0xd8f4ff, boom: 0xcfeeff},
  },
  magma: {
    key: 'magma', order: 4, name: '熔岩勇士', desc: '火山里开出来的黑甲猛将<br>会喷熔岩火球',
    perf: {speed: 6.6, reverse: 3.2, accel: 5.5, turnRate: 1.8, reload: 1.45,
      shellSpeed: 38, shellG: 4.0, shellLife: 5.0, shellR: 2.7},
    muzzle: {f: 2.05, y: 1.56},
    shell: {color: 0xff7a2a, glow: 0xbb3d00, size: 1.25, trail: 0xff9a4d, boom: 0xff8a3d},
  },
  thunder: {
    key: 'thunder', order: 5, name: '雷霆战神', desc: '未来科技电光战神<br>闪电环炮 · 命中处天降落雷',
    perf: {speed: 7.6, reverse: 3.8, accel: 7.0, turnRate: 2.4, reload: 0.8,
      shellSpeed: 48, shellG: 2.6, shellLife: 5.0, shellR: 2.0},
    muzzle: {f: 2.25, y: 1.36},
    shell: {color: 0x66ecff, glow: 0x0e7f96, size: 1.1, trail: 0x9fe8ff, boom: 0x7deaff,
      fx: 'lightning'}, // 闪电弹: 环形弹体 + 电弧曳光 + 命中落雷(tank.js/Fx 解读)
  },
  tingyu: {
    key: 'tingyu', order: 6, name: '张廷彧号', desc: 'TNT 迷彩涂装 · 苦力怕车长<br>四联追踪导弹 · 爆炸小巧精准',
    perf: {speed: 7.2, reverse: 3.6, accel: 6.5, turnRate: 2.1, reload: 1.9,
      shellSpeed: 34, shellG: 1.2, shellLife: 6.0, shellR: 1.1},
    muzzle: {f: 1.35, y: 1.62},
    shell: {color: 0xe04838, glow: 0x7a1c10, size: 0.8, stretch: 1.7, trail: 0xffb040, boom: 0xffd9a0},
    salvo: 4, // 一次点射 4 枚(横向队列弹出, 各自散布)
    homing: 3.4, // 追踪转向速率(弧度/秒): 引擎只管转向, "谁是敌人"归模式层
  },
};

/* ---------- 怪物数值表/谱系两维表/掉落表(MOB_TYPES/FAMILIES/PROTOS/MOB_DROPS) ----------
   已整段迁往 js/mob-registry.js(-registry 契约, 2026-10 候选 8): 怪物种类清单
   唯一权威纯数据表; 消费方(mobs.js/modes/arena.js/drops.js)经共享词法环境照旧
   读全局名 — index.html 里本文件之后紧邻加载, 加载序安全。 */


/* ============================================================
   方块定义
============================================================ */
/* 光源字段(昼夜设计稿 mc-daylight-torch §5.1, D4): light = 方块光发射级
   1..15 —— 火把 14(照亮半径 13 菱形) · 灯块/发光岩/岩浆 15(MC 口径,
   research TL;DR #7); 无 light = 不发光。装场全量(loadScene 的 computeAll)
   与编辑增量(world.js setBlockLit 的 updateEdit)共用本表 —— LightCore.
   mkPolicy.lightOf 读此字段, 光源清单数据驱动零硬编码。 */
const BLOCKS = {
  1: {name: '草地', top: [0.43, 0.74, 0.34], side: [0.56, 0.43, 0.30], bottom: [0.55, 0.40, 0.27]},
  2: {name: '泥土', all: [0.55, 0.40, 0.27]},
  3: {name: '石头', all: [0.50, 0.50, 0.53]},
  4: {name: '圆石', all: [0.42, 0.42, 0.45]},
  5: {name: '木头', top: [0.62, 0.50, 0.33], side: [0.40, 0.30, 0.20], bottom: [0.62, 0.50, 0.33]},
  6: {name: '木板', all: [0.66, 0.52, 0.33]},
  7: {name: '树叶', all: [0.20, 0.50, 0.22]},
  8: {name: '沙子', all: [0.86, 0.80, 0.55]},
  9: {name: '红砖', all: [0.60, 0.25, 0.20]},
  10: {name: '装甲', all: [0.38, 0.46, 0.24]},
  11: {name: '履带', all: [0.15, 0.15, 0.16]},
  12: {name: '金属', all: [0.47, 0.49, 0.53]},
  13: {name: '石砖', all: [0.55, 0.57, 0.60]},
  14: {name: '苔石', all: [0.45, 0.52, 0.38]},
  15: {name: '蓝羊毛', all: [0.30, 0.42, 0.80]},
  16: {name: '红羊毛', all: [0.80, 0.32, 0.32]},
  17: {name: '石英', all: [0.90, 0.88, 0.82]},
  18: {name: '玻璃', all: [0.75, 0.90, 0.95], glass: true},
  19: {name: '灯块', all: [1.00, 0.92, 0.55], light: 15},
};

/* TNT 密室方块 (id 20~29) — 模式已下线, 保留者均为创意资产:
   B_TNT 仍被物品/合成的 tnt 条目引用, B_WATER/B_LAVA 为建造/下界地形件;
   七死键已清偿(B_CRACK/B_SWITCH/B_PLATE/B_DOOR/B_SUPPORT/B_WEIGHT +
   下界段 B_SOUL_SAND — 全仓 js+html+test 零消费, 2026-10 候选 8 逐键 grep 佐证;
   soft 死旗标同批删除 — forEach 全仓零读者)。
   solid:false 不可碰撞 · thin:N 贴地薄块高度 */
const B_TNT=20; const B_FUSE=21; const B_WATER=24;
const B_LAVA=25;
BLOCKS[B_TNT] = {name: 'TNT', all: [0.82, 0.28, 0.22], tnt: true,
  hard: 0, tool: null, tier: 0, drop: [['tnt', 1, 0]]}; // 可回收(挖掘硬度修正 D3, MC 硬度 0): 短按点燃/按住挖走
BLOCKS[B_FUSE] = {name: '引线', all: [0.92, 0.75, 0.30], fuse: true, thin: 0.14, solid: false};
// B_FUSE 运行时死键(全仓 js 零读), 但 test/voxel.test.js / test/mesh-core.test.js 当
// thin 块 fixture — 创意资产保留; 若复活须先找回消费方(候选 8 清偿口径)
/* fluid 旗标 = 液体身份(设计稿 liquid D2): id 恒为 B_WATER/B_LAVA, 水位在
   voxel.js 的并行水位面 fluidLv(ADR 0004)——水 glass 走透渲通道, 岩浆不透明实心通道;
   light:15 = 岩浆自发光(昼夜光照系统, docs/mc-daylight-torch-design.md) */
BLOCKS[B_WATER] = {name: '水', all: [0.25, 0.45, 0.85], glass: true, water: true, fluid: 'water', solid: false};
BLOCKS[B_LAVA] = {name: '岩浆', all: [1.00, 0.42, 0.08], lava: true, fluid: 'lava', solid: false, light: 15};

/* 下界模式新方块 (id 30~35) — 下界荒原主题: 下界岩/黑曜石/下界砖/发光岩/传送门面
   (B_SOUL_SAND 死键已清偿, docs/mining-gap-analysis.md:89 先行记账) */
/* 无 hard = 声明式不可破坏(craft-core breakTime 挖掘侧返 time Infinity + drops
   false, 含 TNT 免疫判据): 本段方块均未登记 hard——门框/门面永不可破坏(下界
   并入探险 D5), 下界岩系挖不动(D7 接受), 配套话术在模式层 */
const B_NETHERRACK=30; const B_OBSIDIAN=31;
const B_NETHER_BRICK=33; const B_GLOWSTONE=34; const B_PORTAL=35; const B_PORTAL_DIM=63;
BLOCKS[B_NETHERRACK]= {name: '下界岩', all: [0.52, 0.28, 0.16]};
BLOCKS[B_OBSIDIAN] = {name: '黑曜石', all: [0.10, 0.08, 0.16]};
BLOCKS[B_NETHER_BRICK]= {name: '下界砖', all: [0.48, 0.20, 0.16]};
BLOCKS[B_GLOWSTONE] = {name: '发光岩', all: [1.00, 0.85, 0.45], light: 15};
/* 传送门面: 门内口的紫色半透明门面。glass 走透明渲染通道(勿用 thin 的
   历史顾虑=LOD 降采样会跳过 thin 块致远处消失——LOD 已 2026-11-07 退役
   (T14), 该顾虑不再成立, glass 通道仍是不变的观感选择); solid:false 可
   直接走入(传送判定只看坐标区间, 不看点位); portal 旗标 = 门面唯一身份 */
BLOCKS[B_PORTAL] = {name: '传送门面', all: [0.50, 0.20, 0.80], glass: true, solid: false, portal: true};
/* 熄灭门面(冒险地图 T7 收口, 2026-10-27 用户拍板): 未解锁地图门的暗紫微光门面——
   读得出「这是传送门, 只是还没开」, 不再是空洞黑框。同走 glass 透渲通道/
   solid:false 可穿入, 但**无 portal 旗标且 id 不同**(advInPortal 认 B_PORTAL
   id)——熄门天然不可触发; 点亮仪式以 B_PORTAL 原位覆写换装。无 hard 字段 =
   声明式不可破坏(门框同款) */
BLOCKS[B_PORTAL_DIM] = {name: '熄灭门面', all: [0.24, 0.10, 0.38], glass: true, solid: false};

/* 物品与合成一期新方块 (id 36~50, 附录 A) — 探险地形与站点件
   四矿: 石头底色+矿斑的纯色近似(嵌斑贴图归 T9 图集) · 硬度 3 = MC 矿石原值
   tier 门槛照 MC 标签口径平移(手0/木1/石2/铁3/钻4): 煤1(木镐) 铁2(石镐) 金3/钻3(铁镐) — 设计稿 D5
   掉落: 铁/金掉矿石物品(粗矿口径, 需熔炼), 煤/钻直接掉成品
   薄块(thin)一律 solid:false 不挡人(B_FUSE 同款); 「勿用 thin 做远观物」的告诫随 LOD 层退役失效(T14, 2026-11-07)
   B_SAPLING 附录 A 的 id 栏未编号(「—」), 36~49 已被 14 方块占满 → 顺延 50(号段不冲突);
   B_CHEST 是引导链 v2 新增件(51, docs/story-quest-research.md)——不在附录 A, 号段顺延同款 */
const B_COAL_ORE=36; const B_IRON_ORE=37; const B_GOLD_ORE=38; const B_DIAMOND_ORE=39;
const B_GRASS_TUFT=40; const B_FARMLAND=41;
const B_WHEAT_0=42; const B_WHEAT_1=43; const B_WHEAT_2=44; const B_WHEAT_3=45;
const B_CRAFT=46; const B_FURNACE=47; const B_TORCH=48; const B_CLAY=49; const B_SAPLING=50;
const B_CHEST=51;
const B_WOOL=52; /* F4 羊毛(二期设计稿 §4.7): 号段顺延同款(B_SAPLING/B_CHEST 先例) */
const B_BED=53; /* 床头(昼夜 D6, mc-daylight-torch §7.1): 号段顺延同款 */
BLOCKS[B_COAL_ORE] = {name: '煤矿', all: [0.36, 0.36, 0.38], hard: 3.0, tool: 'pick', tier: 1, drop: [['coal', 1, 0]]};
BLOCKS[B_IRON_ORE] = {name: '铁矿', all: [0.55, 0.44, 0.36], hard: 3.0, tool: 'pick', tier: 2, drop: [['iron_ore', 1, 0]]};
BLOCKS[B_GOLD_ORE] = {name: '金矿', all: [0.62, 0.52, 0.28], hard: 3.0, tool: 'pick', tier: 3, drop: [['gold_ore', 1, 0]]};
BLOCKS[B_DIAMOND_ORE] = {name: '钻石矿', all: [0.42, 0.56, 0.58], hard: 3.0, tool: 'pick', tier: 3, drop: [['diamond', 1, 0]]};
/* replaceable 放置覆盖旗标(用户拍板 2026-10-28, advPlaceCheck/editHit 消费):
   命中此块放置 → 新块落本格盖掉它——透明镂空薄块占整格却几乎看不见,
   新块「架在半空」很出戏。白名单=装饰花草+火把七件; 麦四阶段不带(庄稼
   防误盖)·床/引线不带(家具/电路); MC 对花/火把并不替换——本项目放宽 */
BLOCKS[B_GRASS_TUFT] = {name: '草丛', all: [0.38, 0.66, 0.28], thin: 0.35, solid: false,
  replaceable: true, hard: 0, tool: null, tier: 0, drop: [['wheat_seeds', 0, 0.5]]}; // 无保底, 50% 掉种子(MC 12.5% → 儿童加倍)
BLOCKS[B_FARMLAND] = {name: '耕地', top: [0.32, 0.22, 0.13], side: [0.42, 0.30, 0.18], bottom: [0.42, 0.30, 0.18],
  hard: 0.6, tool: 'shovel', tier: 0, drop: [['dirt', 1, 0]]}; // 锄头点草地/泥土转来(二期农田链)
/* crop 旗标 = 生长作物身份(farm-and-recipe 设计稿 D3): 破坏/级联脱落/TNT 掀掉
   三通道撤生长计时(sink.crop); 麦四阶段专用, 树苗走既有 sink.sapling */
BLOCKS[B_WHEAT_0] = {name: '麦苗', all: [0.45, 0.70, 0.30], thin: 0.3, solid: false, crop: true,
  hard: 0, tool: null, tier: 0, drop: [['wheat_seeds', 1, 0]]};
BLOCKS[B_WHEAT_1] = {name: '麦苗', all: [0.50, 0.72, 0.25], thin: 0.45, solid: false, crop: true,
  hard: 0, tool: null, tier: 0, drop: [['wheat_seeds', 1, 0]]};
BLOCKS[B_WHEAT_2] = {name: '麦苗', all: [0.60, 0.70, 0.22], thin: 0.55, solid: false, crop: true,
  hard: 0, tool: null, tier: 0, drop: [['wheat_seeds', 1, 0]]};
BLOCKS[B_WHEAT_3] = {name: '小麦', all: [0.85, 0.72, 0.20], thin: 0.7, solid: false, crop: true,
  hard: 0, tool: null, tier: 0, drop: [['wheat', 1, 0], ['wheat_seeds', 1, 0.5]]}; // 熟麦: 小麦×1 + 种子 1-2
BLOCKS[B_CRAFT] = {name: '工作台', top: [0.55, 0.42, 0.26], side: [0.66, 0.52, 0.33], bottom: [0.60, 0.47, 0.30],
  hard: 2.5, tool: 'axe', tier: 0, drop: [['craft_table', 1, 0]]}; // 站点: table 级配方
BLOCKS[B_FURNACE] = {name: '熔炉', top: [1.00, 0.45, 0.10], side: [0.35, 0.35, 0.38], bottom: [0.35, 0.35, 0.38],
  hard: 3.5, tool: 'pick', tier: 1, drop: [['furnace', 1, 0]]}; // 站点: 烧炼
BLOCKS[B_TORCH] = {name: '火把', all: [1.00, 0.70, 0.25], thin: 0.5, solid: false, light: 14,
  wall: true, replaceable: true, hard: 0, tool: null, tier: 0, drop: [['torch', 1, 0]]}; // 光源 14 照亮半径 13(§5.1);
// 不烧完/不能当燃料(vanilla 维持项); wall:true 唯一贴墙薄块——放置认实心侧面
// (advPlaceCheck)·依附认四水平实心邻(cascade)·渲染专用小盒满贴墙直立·不外倾(pushTorch)
// ——取向不存档, 级联/渲染从邻块现况派生(确定性重放红线)
BLOCKS[B_CLAY] = {name: '黏土', all: [0.58, 0.60, 0.68],
  hard: 0.6, tool: 'shovel', tier: 0, drop: [['clay_ball', 4, 0]]}; // 掉 4 黏土球(红砖链源头, §3.5); 湖底生成
BLOCKS[B_SAPLING] = {name: '树苗', all: [0.30, 0.60, 0.25], thin: 0.4, solid: false,
  replaceable: true, hard: 0, tool: null, tier: 0, drop: [['sapling', 1, 0]]}; // 20s 长成树(T12 计时); 盖掉撤计时(place-kit)
BLOCKS[B_CHEST] = {name: '箱子', top: [0.72, 0.55, 0.30], side: [0.62, 0.44, 0.22], bottom: [0.55, 0.38, 0.20],
  hard: 2.5, tool: 'axe', tier: 0, drop: [['chest', 1, 0]]}; // 引导链 v2: 点击开大宝箱面板(走近 4 格, 熔炉同款); 全局共享账户, 挖掉不丢内容
/* F4 羊毛(二期设计稿 §4.7): 羊掉毛转入采集 — 徒手可挖掉自身(零惩罚);
   蓝/红羊毛(15/16)维持创造专属, 只开白羊毛(染料 Out of Scope) */
BLOCKS[B_WOOL] = {name: '羊毛', all: [0.92, 0.92, 0.92], hard: 0.8, tool: null, tier: 0,
  drop: [['wool', 1, 0]]};
/* 床(昼夜 D6 §7.1; 2026-10-29 两格床改版——差异 #1 撤销, 床占 2 格=MC 正典形状):
   床头 53 + 床尾 69 成对(门四态「结构即 id」同款, 取向不存档——确定性重放红线,
   配对用「床头恒在轴向较小坐标端」的正典形重建, advBedBreakPlan(配对方块
   行注册表 js/paired-block-core.js)邻接推断)。
   thin 旗标白送: 失撑脱落(cascade); hard 0 徒手秒碎回收。
   bed 身份旗标: mesh-core 图集通道按旗标走「薄块扁盒+床贴图」路径(床头四邻
   扫床尾定朝向旋转枕头贴图) · held-item 按旗标装配床形手持件。
   床尾无 drop(床头上半无 drop 门同款防双掉): 挖任一半经 advBedBreakPlan
   (js/paired-block-core.js, 触发格身份门读 bed 旗标)
   整床回收 1 张。老档单格床= lone 床头(枕头朝北缺省), 可睡可挖不迁移。 */
BLOCKS[B_BED] = {name: '床头', top: [0.90, 0.30, 0.30], all: [0.75, 0.22, 0.22], thin: 0.55,
  solid: false, bed: true, bedHead: true, hard: 0, tool: null, tier: 0, drop: [['bed', 1, 0]]};
const B_BED_FOOT=69; /* 床尾(两格床改版): 号段顺延同款(B_DOOR_TOP 先例, 63~68 已占) */
BLOCKS[B_BED_FOOT] = {name: '床尾', all: [0.75, 0.22, 0.22], thin: 0.55,
  solid: false, bed: true, hard: 0, tool: null, tier: 0}; // 无 drop: 防双掉(见上)

/* 生态地图新方块 (id 54~62, 冒险模式生态地图设计稿 §6) — 雪原/沙漠/沼泽三图资源,
   号段顺延同款(B_SAPLING/B_CHEST/B_WOOL/B_BED 先例)。B_ICE 2026-11-07 G3 走查
   拍板入集画冰裂纹(原 glass 纯色半透在雪原上读作「脏渍」; 73/74 先例第二次用户
   授权突破「零新贴图」)。B_CACTUS 儿童版无触碰伤害(设计稿幼儿红线)。
   雪块挖掉得 4 雪球(雪仗弹药, 黏土 4 球同款; 合成反向归 T9)。 */
const B_SNOW=54; const B_SNOWY_GRASS=55; const B_ICE=56; const B_CACTUS=57;
const B_SANDSTONE=58; const B_DEAD_BUSH=59;
const B_ORCHID=60; const B_FLOWER_Y=61; const B_FLOWER_W=62;
BLOCKS[B_SNOW] = {name: '雪块', all: [0.93, 0.95, 0.98],
  hard: 0.2, tool: 'shovel', tier: 0, drop: [['snowball', 4, 0]]}; // MC 硬度 0.2; 雪原地表/雪堆
BLOCKS[B_SNOWY_GRASS] = {name: '雪覆草', top: [0.93, 0.95, 0.98], side: [0.68, 0.58, 0.51], bottom: [0.55, 0.40, 0.27],
  hard: 0.6, tool: 'shovel', tier: 0, drop: [['dirt', 1, 0]]}; // 掉泥土(草地同款); top 白 side 雪泥带 bottom 泥
BLOCKS[B_ICE] = {name: '冰', all: [0.63, 0.78, 0.94],
  hard: 0.5, tool: null, tier: 0, drop: [['ice', 1, 0]]}; // MC 掉无 → 零惩罚哲学掉自身(玻璃同款); 冰面/冻湖(贴图入集 T8, 半滑物理二期)
BLOCKS[B_CACTUS] = {name: '仙人掌', all: [0.29, 0.53, 0.22],
  hard: 0.4, tool: null, tier: 0, drop: [['cactus', 1, 0]]}; // 沙漠绿柱; 无触碰伤害(儿童版)
BLOCKS[B_SANDSTONE] = {name: '砂岩', all: [0.85, 0.78, 0.57],
  hard: 0.8, tool: 'pick', tier: 1, drop: [['sandstone', 1, 0]]}; // 沙漠地下层/神殿墙体
BLOCKS[B_DEAD_BUSH] = {name: '枯灌木', all: [0.50, 0.35, 0.18], thin: 0.6, solid: false,
  replaceable: true, hard: 0, tool: null, tier: 0, drop: [['stick', 1, 0.5]]}; // thin 十字片; 掉木棍 1~2(MC 0~2 → 儿童保底 1)
BLOCKS[B_ORCHID] = {name: '兰花', all: [0.42, 0.66, 0.78], thin: 0.65, solid: false,
  replaceable: true, hard: 0, tool: null, tier: 0, drop: [['orchid', 1, 0]]}; // 沼泽唯一产地收藏(设计稿 §6)
BLOCKS[B_FLOWER_Y] = {name: '蒲公英', all: [0.91, 0.79, 0.19], thin: 0.65, solid: false,
  replaceable: true, hard: 0, tool: null, tier: 0, drop: [['flower_y', 1, 0]]}; // 家园花丛草场(T5 散布)
BLOCKS[B_FLOWER_W] = {name: '雏菊', all: [0.93, 0.93, 0.91], thin: 0.65, solid: false,
  replaceable: true, hard: 0, tool: null, tier: 0, drop: [['flower_w', 1, 0]]};

/* ---------- 门与玻璃板 (id 64~68, docs/door-window-design.md §2) ----------
   合成家具两件(配方与样子照 MC 正典, 调研 docs/door-window-research.md)。
   号段顺延: 63 已被熄门 B_PORTAL_DIM 先占(熄门观感票), 本段整体 +1。
   门 = 4 id 表达「上/下半 × 关/开」(麦四阶段同款「状态即 id」口径): 开关 =
   成对换 id(64↔66 / 65↔67); 关门实心挡人挡光挡怪, 开门 solid:false 可穿行
   即透光(LightCore: opaque=实心且非玻璃)。玻璃板 glass:true 走透光(窗户采光),
   solid 缺省 = 整格挡人(格粒度口径, 附录 B)。
   pane 旗标 = 竖直薄板渲染身份(mesh-core pushPane 路由, B_PORTAL 的 portal
   旗标先例); door/doorLower 旗标 = 门族身份判据唯一权威(advIsDoor/
   advIsDoorLower 读旗标; 配对方块行注册表 js/paired-block-core.js 同源,
   bed/lchest 旗标同哲学); 一律**不挂级联旗标**——级联 isSupport=实心判定, 门上半的支撑
   (下半)开门态非实心会误判失撑, thin 又同时驱动贴地板/十字片渲染; 门成对
   自洽走探险模式政策(设计稿 §3), 玻璃板无旗标=失撑浮空, 恰与 MC 一致。 */
const B_DOOR=64; const B_DOOR_TOP=65; const B_DOOR_OPEN=66; const B_DOOR_TOP_OPEN=67;
const B_GLASS_PANE=68;

/* ---------- 怪物巢穴之心 (id 70, docs/den-nest-design.md) ----------
   黑巢巢厅与副本祭坛的机制件(MC 刷怪笼地牢的语义转译, 差异表 #2/#3):
   无 hard = 声明式不可破坏(下界门框 D5 同口径——入口机制件拆不得, 配套话术在
   模式层); light 5 微红光 = 黑暗巢厅里「看得见心脏在跳」, 不影响副本刷怪
   (副本光照门认方块光 0, 巢之心自发光恰好圈出自己周围的不刷怪区)。 */
const B_SPAWNER=70;
BLOCKS[B_SPAWNER] = {name: '怪物巢穴之心', all: [0.22, 0.06, 0.07], light: 5};

/* ---------- 战利品宝箱 (id 71, docs/den-nest-design.md §7.5/D16) ----------
   副本深处祭坛房的通关奖励箱(5 轮全清后系统刷出, 非玩家放置——无物品条目,
   永不进背包/调色板): 占 2 格(同 id 双格贴墙横排, 配对破坏=挖任一半整箱消失
   且掉落恰一次, 配对计划 advLootChestPlan 在 adventure-dims-core)。hard 1.33
   = 徒手 1.995s ≈ 2 秒(用户拍板「敲 2 秒」; tool null 全工具同速, tier 0 恒掉
   落)。无 drop 字段: 战利品走 ADV_DEN_LOOT 专属表(TNT 掀不掷普通表, 掉落由
   配对计划的掷骰兜底——炸了也给, 儿童零惩罚)。lchest 旗标 = 配对破坏身份
   (bed 旗标同哲学: 身份判据只读 config 旗标)。与玩家箱 B_CHEST 不是同一物品:
   不是储物箱、不进大宝箱账户/面板、点击链不命中 chest 分支 → 点击即蓄力敲击。 */
const B_LOOT_CHEST=71;
BLOCKS[B_LOOT_CHEST] = {name: '战利品宝箱', top: [0.72, 0.22, 0.18], side: [0.66, 0.20, 0.16], bottom: [0.55, 0.16, 0.14],
  hard: 1.33, tool: null, tier: 0, lchest: true};

/* ---------- 低档奖励箱 (id 72, docs/den-nest-design.md §7.5/D18) ----------
   战利品宝箱家族低档款(2026-10-30 用户拍板「新 id+复用红金纹理」): 单格整箱
   **无配对**——与大箱四邻认亲相反, 身份判据读破坏块的 id(advLootChestSmallPlan
   按 id 认主; place-kit 先认小箱再回退配对扫描, 72 挨着 71 也不误吃大箱)。
   敲 2 秒口径与 71 同款(hard 1.33=徒手 1.995s; tool null 全工具同速, tier 0
   恒掉落)。无 drop 字段: 战利品走 ADV_DEN_LOOT_SMALL 专属表(TNT 掷普通表掷
   不到东西, 掉落由破坏计划兜底——炸了也给, 儿童零惩罚, 71 同款)。无 lchest
   旗标: 那是配对破坏身份(71 专用), 单格款没有配对可认。纹理复用 71 的红金
   图集格(texture-atlas layout 加一行映射, 零新增画师格位)——单格 vs 双格
   一眼分大小。与玩家箱 B_CHEST 不同物: 不是储物箱、不进大宝箱账户/面板、
   点击链不命中 chest 分支 → 点击即蓄力敲击。刷出场景=体验馆试玩工位
   (showroom.js), 副本零接线。 */
const B_LOOT_CHEST_SMALL=72;
BLOCKS[B_LOOT_CHEST_SMALL] = {name: '低档奖励箱', top: [0.72, 0.22, 0.18], side: [0.66, 0.20, 0.16],
  bottom: [0.55, 0.16, 0.14], hard: 1.33, tool: null, tier: 0};

/* ---------- 远古残骸 (id 73, 装备系统 T7, docs/equipment-design.md §2.3) ----------
   下界合金链的矿源(物品 ancient_debris 装备 T2 已有, 熔炉烧碎片 SMELTS 同批):
   号段顺延 73 首用(红线外推 74+, blocks-fields 号段测试同步); hard/工具对齐
   矿石档(四矿全 3.0 pick), tier 4 = 钻石镐门槛(正典一致; 下界镐 tier 5 亦过
   ——craft-core 采集门禁 tool.tier >= blockDef.tier); 掉落 1 残骸。贴图见
   texture-atlas(T_DEBRIS 正典螺旋纹格, §4.4), 散布见 adventure-dims-core
   (advNetherBuild 地下层种子化点缀, 确定性重放红线)。 */
const B_ANCIENT_DEBRIS=73;
BLOCKS[B_ANCIENT_DEBRIS] = {name: '远古残骸', all: [0.33, 0.24, 0.21], hard: 3.0, tool: 'pick', tier: 4, drop: [['ancient_debris', 1, 0]]};

/* ---------- 覆雪树叶 (id 74, 世界边界 T12, docs/world-edge-design/north-spec.md §11) ----------
   北带落雪杉冠盖专用(2026-11-06 G2 实机走查用户拍板): 冠盖原盖 B_SNOW 雪块没有
   「树叶」的级联性质, 树被砍倒(级联整树清零)后冠上雪块悬空残留——新增一种白色
   树叶性质的方块, 落雪杉冠盖改用它, 树倒即随冠一起消散。字段逐项对齐树叶 id 7
   (T7「零新贴图」口径由本票用户实机走查后覆盖, 仅此一个新格位): 只差观感(白)
   ——all 换雪白系; hard/tool/tier/drop/shearDrop 同表(剪覆雪叶得绿树叶, 儿童口径
   一致); need {id:5, dist:4} 是本票核心字段——级联规则③(失依即落)读它, 与树叶
   同口径进级联收集(cascade-core mkPolicy 派生, 非 id 白名单)。雪根座/地上积雪等
   B_SNOW 用途不动(不属树冠, 无级联问题)。老档兼容: 树是建场件重进重建, 无需迁移。 */
const B_SNOWY_LEAVES=74;
BLOCKS[B_SNOWY_LEAVES] = {name: '覆雪树叶', all: [0.88, 0.91, 0.95],
  hard: 0.2, tool: 'shears', tier: 0,
  drop: [['sapling', 0, 0.12], ['apple', 0, 0.04], ['stick', 0, 0.08]],
  shearDrop: [['leaves', 1, 0]], need: {id: 5, dist: 4}};
BLOCKS[B_DOOR] = {name: '门', all: [0.66, 0.52, 0.33], pane: true, door: true, doorLower: true,
  hard: 3.0, tool: 'axe', tier: 0, drop: [['door', 1, 0]]}; // MC 硬度 3 斧头加速; 关=实心挡人挡光
BLOCKS[B_DOOR_TOP] = {name: '门(上)', all: [0.66, 0.52, 0.33], pane: true, door: true,
  hard: 3.0, tool: 'axe', tier: 0}; // 无 drop: 挖任一半整扇回收 1 扇(配对政策), 防双掉
BLOCKS[B_DOOR_OPEN] = {name: '门(开)', all: [0.66, 0.52, 0.33], pane: true, door: true, doorLower: true, solid: false,
  hard: 3.0, tool: 'axe', tier: 0, drop: [['door', 1, 0]]}; // 开=可穿行, 非 solid 即透光(开门放光进屋)
BLOCKS[B_DOOR_TOP_OPEN] = {name: '门(上·开)', all: [0.66, 0.52, 0.33], pane: true, door: true, solid: false,
  hard: 3.0, tool: 'axe', tier: 0};
BLOCKS[B_GLASS_PANE] = {name: '玻璃板', all: [0.75, 0.90, 0.95], pane: true, glass: true,
  hard: 0.3, tool: null, tier: 0, drop: [['glass_pane', 1, 0]]}; // MC 无精准采集不掉 → 零惩罚掉自身(玻璃同款)

/* ---------- 怪物合成材料件 (id 75~77, docs/mob-crafting-design.md D1) ----------
   铁块/南瓜/雕刻南瓜(2026-11-08): 友方铁傀儡 T 形召唤的材料链(正典取证
   docs/iron-golem-research.md §1——4 铁块 T 形+雕刻南瓜最后放)。三件均普通
   实心块, 无级联旗标(正典不参与重力/失撑, 设计稿附录 B18「结构不绑命」)。
   hard 照 MC 原值: 铁块 5.0(石镐门槛 tier 2, 铁矿石同档) · 南瓜 1.0(斧加速,
   雕刻同)。掉落自指=挖啥得啥(冰/玻璃板零惩罚同款); 雕刻南瓜来路=剪刀对
   南瓜使用原地变换(D3, 差异 B16)或挖已雕刻块。贴图入集 texture-atlas
   (南瓜分面: 顶茎图/侧棱瓣, 雕刻换刻脸格)。 */
const B_IRON_BLOCK=75; const B_PUMPKIN=76; const B_CARVED_PUMPKIN=77;
BLOCKS[B_IRON_BLOCK] = {name: '铁块', all: [0.85, 0.87, 0.89],
  hard: 5.0, tool: 'pick', tier: 2, drop: [['iron_block', 1, 0]]};
BLOCKS[B_PUMPKIN] = {name: '南瓜', top: [0.60, 0.44, 0.13], side: [0.80, 0.49, 0.12], bottom: [0.60, 0.44, 0.13],
  hard: 1.0, tool: 'axe', tier: 0, drop: [['pumpkin', 1, 0]]};
BLOCKS[B_CARVED_PUMPKIN] = {name: '雕刻南瓜', top: [0.60, 0.44, 0.13], side: [0.80, 0.49, 0.12], bottom: [0.60, 0.44, 0.13],
  hard: 1.0, tool: 'axe', tier: 0, drop: [['carved_pumpkin', 1, 0]]};

/* ---------- 城镇重制公共件 (id 78, docs/design/town-visual-revamp-spec.md §2) ----------
   粉羊毛(2026-11-14): 樱花树冠/布幔/旗阵的规格色「樱花-粉 #F7C6D9」此前无对应方块,
   现状以 16 红羊毛充当造成「大红方块树」观感(走查实证 .scratch/town-design/
   walkthrough-notes.md 差距 #1)。色值 0.95,0.76,0.85 锚定规格樱粉; 与 15 蓝/16 红
   羊毛同构(无 hard/drop, 建场写入件), 贴图入集 texture-atlas(羊毛画法同款换粉底)。 */
const B_PINK_WOOL=78;
BLOCKS[B_PINK_WOOL] = {name: '粉羊毛', all: [0.95, 0.76, 0.85]};

/* ---------- 镇门楼新件 (id 79~80, docs/design/town-east-boundary-landscape-spec-v2.md §2 S1/S2) ----------
   陶橙瓦/门额牌(2026-11-15, 东带 v2 野心版): 陶橙瓦=镇色板「屋顶-陶橙
   #D97A4A」纯色行(钟塔瓦顶/房平瓦顶/门楼屋面屋脊——与粉羊毛同构建场写入件,
   不入图集零贴图成本); 门额牌=门额面竖版薄板(thin 0.15 贴门额面西缘,
   solid:true 实心薄板入在保判据常规体), all 锚定 S2 牌木 #C89858 纯色兜底,
   gateSign 旗标驱动 mesh 竖板专用小盒路径(西面镇徽图案/其余五面木底,
   贴图入集 texture-atlas)。两件均无 hard(声明式不可破坏, U2 已裁主案)
   零 drop(无物品注册面, 粉羊毛同款)。 */
const B_ROOF_TILE=79;
BLOCKS[B_ROOF_TILE] = {name: '陶橙瓦', all: [0.851, 0.478, 0.290]};
const B_GATE_SIGN=80;
BLOCKS[B_GATE_SIGN] = {name: '门额牌', all: [0.784, 0.596, 0.345], thin: 0.15, solid: true, gateSign: true};

/* ---------- 篝火两态 (篝火 T-C1, campfire-spec §3.4/ADR 0018) ----------
   两态=两个方块 id + campfire 身份旗标(spec §6-6 只读旗标哲学, 机制跟着「它是
   什么」走): 浇熄/重燃=id 互换(T-C3), 熄灭态零侧账(edits 账本天然重放)。
   半格实体(thin 0.4375+solid true): 可碰撞可站立——
   「踩上烫」「踩火起飞」的前提; light 15/0 数据驱动字段(mkPolicy.lightOf 消费,
   火把 14/灯块 15 先例族); hard 0 徒手可移除; drop=[['campfire',1,0]] 两态同
   行(T-C3 回收: 挖走即还篝火×1 保底零加成, 烧剩价值保留非木炭; rollBlockDrop
   既有链消费, 零专码)。
   thin 0.4375 当不了放置支承——两态篝火顶防叠放机械达成(spec §3.3);
   thin=7/16 正典矮半格(UI 定稿 §4.1 v1.9, T-C13 核实落值), thin 不参与
   物理仅渲染形态(spec §3.4 裁定, solid:true 可站立照旧)。
   贴图分面双 tile 入图集(燃灶 64/燃侧 65/熄灶 66/熄侧 67, T-C13;
   layout 接线见 texture-atlas.js §4.1 分面表)。
   号段 81/82=定稿建议值(config 现用至 80=B_GATE_SIGN 已核实, 两态连号)。 */
const B_CAMPFIRE=81; const B_CAMPFIRE_OUT=82;
BLOCKS[B_CAMPFIRE] = {name: '篝火', all: [0.80, 0.42, 0.14], campfire: 'lit', light: 15, thin: 0.4375, solid: true, hard: 0, drop: [['campfire', 1, 0]]};
BLOCKS[B_CAMPFIRE_OUT] = {name: '熄灭的篝火', all: [0.28, 0.24, 0.22], campfire: 'out', light: 0, thin: 0.4375, solid: true, hard: 0, drop: [['campfire', 1, 0]]};

/* ---------- 格内细件 15 行 (id 83~97, T-W6a C1, ADR 0028 D1「结构即 id」) ----------
   半砖下/上/叠 × 木板/圆石两材质(83~88) + 楼梯四向 × 两材质(89~96) +
   木板栅栏(97)。结构即 id(先例: 门四 id/麦四阶段「状态即 id」一以贯之):
   朝向 id 化+叠整块独立 id——存档/账本/pack/Worker 零改动, 旧档零迁移;
   号段红线自此 ≤97(blocks-fields 号段测试同批转)。
   细件行带 shape('slab'/'slabTop'/'stairs'/'fence', 形状身份唯一判据,
   归 js/shape-core.js 消费)+楼梯 facing(高台阶所在侧: 0北1东2南3西,
   北=−Z, 与 id 后缀同序)+家族键 parent(母方块 id, 供同材质补半与图集
   映射)。hard/tool/tier/颜色照抄母方块行(木板 6 / 圆石 4, 逐值相等由
   blocks-fields 测试锁, 消费方零改动); drop 各掉对应物品 1、叠整块掉
   半砖×2(雪块×4 先例写法)。叠整块(85/88)不带 shape=普通整块行, 渲染/
   碰撞/挡光/剔面全零特判——「带旗标就算细件」会把它误判(§17 第 9 项)。
   几何(px 盒/碰撞盒)的唯一权威在 js/shape-core.js(ADR 0028 D2), 本表
   只存身份字段; 图集映射走母方块既有格(texture-atlas, 零新图集格)。 */
const B_SLAB_PLANKS=83; const B_SLAB_PLANKS_TOP=84; const B_SLAB_PLANKS_FULL=85;
const B_SLAB_COBBLE=86; const B_SLAB_COBBLE_TOP=87; const B_SLAB_COBBLE_FULL=88;
const B_STAIRS_PLANKS_N=89; const B_STAIRS_PLANKS_E=90;
const B_STAIRS_PLANKS_S=91; const B_STAIRS_PLANKS_W=92;
const B_STAIRS_COBBLE_N=93; const B_STAIRS_COBBLE_E=94;
const B_STAIRS_COBBLE_S=95; const B_STAIRS_COBBLE_W=96;
const B_FENCE_PLANKS=97;
/* 木板族(parent 6): hard/tool/tier/颜色照抄木板行(hard 2.0/axe/tier 0) */
BLOCKS[B_SLAB_PLANKS] = {name: '木板半砖', all: [0.66, 0.52, 0.33], shape: 'slab', parent: 6,
  hard: 2.0, tool: 'axe', tier: 0, drop: [['slab_planks', 1, 0]]};
BLOCKS[B_SLAB_PLANKS_TOP] = {name: '木板上半砖', all: [0.66, 0.52, 0.33], shape: 'slabTop', parent: 6,
  hard: 2.0, tool: 'axe', tier: 0, drop: [['slab_planks', 1, 0]]};
BLOCKS[B_SLAB_PLANKS_FULL] = {name: '木板半砖叠块', all: [0.66, 0.52, 0.33], parent: 6,
  hard: 2.0, tool: 'axe', tier: 0, drop: [['slab_planks', 2, 0]]}; // 不带 shape: 普通整块行
BLOCKS[B_STAIRS_PLANKS_N] = {name: '木板楼梯(北)', all: [0.66, 0.52, 0.33], shape: 'stairs', facing: 0, parent: 6,
  hard: 2.0, tool: 'axe', tier: 0, drop: [['stairs_planks', 1, 0]]};
BLOCKS[B_STAIRS_PLANKS_E] = {name: '木板楼梯(东)', all: [0.66, 0.52, 0.33], shape: 'stairs', facing: 1, parent: 6,
  hard: 2.0, tool: 'axe', tier: 0, drop: [['stairs_planks', 1, 0]]};
BLOCKS[B_STAIRS_PLANKS_S] = {name: '木板楼梯(南)', all: [0.66, 0.52, 0.33], shape: 'stairs', facing: 2, parent: 6,
  hard: 2.0, tool: 'axe', tier: 0, drop: [['stairs_planks', 1, 0]]};
BLOCKS[B_STAIRS_PLANKS_W] = {name: '木板楼梯(西)', all: [0.66, 0.52, 0.33], shape: 'stairs', facing: 3, parent: 6,
  hard: 2.0, tool: 'axe', tier: 0, drop: [['stairs_planks', 1, 0]]};
BLOCKS[B_FENCE_PLANKS] = {name: '木板栅栏', all: [0.66, 0.52, 0.33], shape: 'fence', parent: 6,
  hard: 2.0, tool: 'axe', tier: 0, drop: [['fence_planks', 1, 0]]};
/* 圆石族(parent 4): hard/tool/tier/颜色照抄圆石行(hard 2.0/pick/tier 1) */
BLOCKS[B_SLAB_COBBLE] = {name: '圆石半砖', all: [0.42, 0.42, 0.45], shape: 'slab', parent: 4,
  hard: 2.0, tool: 'pick', tier: 1, drop: [['slab_cobble', 1, 0]]};
BLOCKS[B_SLAB_COBBLE_TOP] = {name: '圆石上半砖', all: [0.42, 0.42, 0.45], shape: 'slabTop', parent: 4,
  hard: 2.0, tool: 'pick', tier: 1, drop: [['slab_cobble', 1, 0]]};
BLOCKS[B_SLAB_COBBLE_FULL] = {name: '圆石半砖叠块', all: [0.42, 0.42, 0.45], parent: 4,
  hard: 2.0, tool: 'pick', tier: 1, drop: [['slab_cobble', 2, 0]]}; // 不带 shape: 普通整块行
BLOCKS[B_STAIRS_COBBLE_N] = {name: '圆石楼梯(北)', all: [0.42, 0.42, 0.45], shape: 'stairs', facing: 0, parent: 4,
  hard: 2.0, tool: 'pick', tier: 1, drop: [['stairs_cobble', 1, 0]]};
BLOCKS[B_STAIRS_COBBLE_E] = {name: '圆石楼梯(东)', all: [0.42, 0.42, 0.45], shape: 'stairs', facing: 1, parent: 4,
  hard: 2.0, tool: 'pick', tier: 1, drop: [['stairs_cobble', 1, 0]]};
BLOCKS[B_STAIRS_COBBLE_S] = {name: '圆石楼梯(南)', all: [0.42, 0.42, 0.45], shape: 'stairs', facing: 2, parent: 4,
  hard: 2.0, tool: 'pick', tier: 1, drop: [['stairs_cobble', 1, 0]]};
BLOCKS[B_STAIRS_COBBLE_W] = {name: '圆石楼梯(西)', all: [0.42, 0.42, 0.45], shape: 'stairs', facing: 3, parent: 4,
  hard: 2.0, tool: 'pick', tier: 1, drop: [['stairs_cobble', 1, 0]]};
/* 常量挂表(非枚举): BLOCKS 兼作细件段命名 id 的读取面——
   形状核心测试装配经 BLOCKS.B_* 取 id(registry 惯例, 名字与数值单一权威)。
   enumerable:false 是硬约束: 号段红线与光源/覆盖反白名单都按 Object.keys/
   entries 全表扫描并断言 Number(id)<=97(字符串键的 Number 是 NaN 即红),
   非枚举属性不进遍历, 两条口径同时成立。 */
for (const [k, v] of Object.entries({
  B_SLAB_PLANKS, B_SLAB_PLANKS_TOP, B_SLAB_PLANKS_FULL,
  B_SLAB_COBBLE, B_SLAB_COBBLE_TOP, B_SLAB_COBBLE_FULL,
  B_STAIRS_PLANKS_N, B_STAIRS_PLANKS_E, B_STAIRS_PLANKS_S, B_STAIRS_PLANKS_W,
  B_STAIRS_COBBLE_N, B_STAIRS_COBBLE_E, B_STAIRS_COBBLE_S, B_STAIRS_COBBLE_W,
  B_FENCE_PLANKS,
})) {
  Object.defineProperty(BLOCKS, k, {value: v, enumerable: false});
}

/* ---------- 白桦两件 (id 98~99, 世界森林重制 N-M03/F.2, T-FOR-16) ----------
   成簇野林 G-N1 白桦林与巨桦专用(N 稿 F.2 B-N01/B-N02, 号段 97 后顺延)。
   白桦木逐字段同木头 5 口径(hard 2.0/axe/tier 0/drop log, fell 身份随级联段
   同批挂), 只差观感: top/bottom 浅黄白(桦木顶格内里 #E8DEBD), side 走贴图
   底色锚定(皮底 #D9D5C9; 三位小数先例: 陶橙瓦 79/门额牌 80 两行)。
   白桦叶逐字段对齐树叶 7(hard 0.2/shears/tier 0, drop/shearDrop 同表), 只差
   观感(亮黄绿): all 锚定桦叶格底色 #6AA33A(贴图底色锚定 faceColor, 树叶 7
   同款); need {id: B_BIRCH_LOG, dist: 4} 是本票核心字段——树倒随冠消散
   (级联规则③读它), 与覆雪树叶 74 同款核区建场件专用 need 行。
   贴图三格(T-N01~T-N03)已随 T-FOR-A1 入集(texture-atlas 格 77~79), 本票
   layout 接线; 号段红线(blocks-fields ≤97)按 config 注释「号段测试同批转」
   协议随本批转 99。 */
const B_BIRCH_LOG=98; const B_BIRCH_LEAVES=99;
BLOCKS[B_BIRCH_LOG] = {name: '白桦木', top: [0.91, 0.87, 0.74], side: [0.851, 0.835, 0.788], bottom: [0.91, 0.87, 0.74],
  hard: 2.0, tool: 'axe', tier: 0, drop: [['log', 1, 0]]};
BLOCKS[B_BIRCH_LEAVES] = {name: '白桦叶', all: [0.416, 0.639, 0.227],
  hard: 0.2, tool: 'shears', tier: 0,
  drop: [['sapling', 0, 0.12], ['apple', 0, 0.04], ['stick', 0, 0.08]],
  shearDrop: [['leaves', 1, 0]], need: {id: B_BIRCH_LOG, dist: 4}};

/* ---------- 松叶 (id 101, 改造 D1 勘误 ⑪ / §6.1 #9, D1-impl-2) ----------
    黑松锥冠专用皮: SceneKit.pine 缺省与橡同皮(干 5 / 叶 7), 实拍松橡一眼分不开
    (D1 §4.1「黑松出现」指不出)——本件只换叶观感(深绿 T_PINE_LEAVES=84, A3
    供格), 干仍是原木 5。逐字段对齐白桦叶 99(hard 0.2/shears/tier 0, drop/
    shearDrop 同表); need {id: 5, dist: 4} = 叶族身份(级联 needRules / LOD 冠层
    判定读它, 数据驱动不写死 id)——松干是原木 5, 故同树叶 7。id 101: 100 已被
    锈蚀轨道(非枚举注册)占, 取 ≥101 下一空号; 号段红线(blocks-fields)按 config
    注释「号段测试同批转」协议随本批转 101。消费: adventure-core 基质 / 簇 /
    巨松三处 pine 调用注入; 覆雪松(pineSnowy → B_SNOWY_LEAVES)与核心区老松林
    advBuildPineGrove 不动(规格 #9 未列)。 */
const B_PINE_LEAVES=101;
BLOCKS[B_PINE_LEAVES] = {name: '松叶', all: [0.149, 0.376, 0.212],
  hard: 0.2, tool: 'shears', tier: 0,
  drop: [['sapling', 0, 0.12], ['apple', 0, 0.04], ['stick', 0, 0.08]],
  shearDrop: [['leaves', 1, 0]], need: {id: 5, dist: 4}};

/* ---------- 基岩 (id 102, 建造模式底层绝对基岩票) ----------
   建造模式两场景 y=0 世界底板: 无 hard = 声明式不可破坏(TNT 免疫判据 +
   craft-core breakTime 返 Infinity), 不带 fall/fell/need/thin/replaceable
   (全实心不透明, 不被级联/流体/覆盖放置破坏), 零 drop、不入建造调色板。
   贴图见 texture-atlas(T_BEDROCK=85 暗灰斑驳整格同图); 号段红线(blocks-fields)
   按「号段测试同批转」协议随本批转 102。 */
const B_BEDROCK=102;
BLOCKS[B_BEDROCK] = {name: '基岩', all: [0.24, 0.24, 0.26]};

/* ---------- 锈蚀轨道 (id 100, T-FOR-12 R-11, U 稿 F.3; 二轮合并改号) ----------
   矿场道具段贴地轨道件: thin 0.08 贴地薄块 + solid:false 不挡人不挡光
   (B_FUSE 同款薄块纪律) + rail:true 旗标 = 平躺面片渲染身份(网格化走
   mesh-core rail 专属平铺路径 R-U12, 不入图集薄块的十字面片通道)。
   取向不存档: 沿 x / 沿 z 由网格化时从前后邻轨现况派生(火把 wall 旗标
   「取向从邻块派生」同款口径, 确定性重放红线), 故行上无 facing 字段。
   hard 0.6 = 任意工具同速快拆(F.3), tool null / tier 0 / 无 drop(结构件
   非采集物, 挖掉即消失不掉道具)。号段沿革: 一轮票面顺延 98, 二轮合并与
   T-FOR-16 白桦两件(98/99)撞号, 已并集成票优先, 本件按 F.3「98+ 顺延」
   让位改 100(现网最大 id 99 之后); 行与常量都走 enumerable:false 注册
   ——blocks-fields 号段红线按 Object.keys 全表扫描, 非枚举键不进遍历,
   红线界(16 已转 99)不必随本件再转, 直接下标访问照常可用。 */
const B_RAIL_OLD = 100;
Object.defineProperty(BLOCKS, B_RAIL_OLD, {enumerable: false, value: {
  name: '锈蚀轨道', all: [0.55, 0.34, 0.22], thin: 0.08, solid: false,
  rail: true, hard: 0.6, tool: null, tier: 0}});
Object.defineProperty(BLOCKS, 'B_RAIL_OLD', {enumerable: false, value: B_RAIL_OLD});

/* ---------- 存量方块采集字段 (物品与合成一期, 设计稿 §3.4/§3.5) ----------
   只增不改: 名字/颜色/既有旗标原样, 集中在此补 hard/tool/tier/drop 四字段
   (Object.assign 赋值式, 原 soft 旗标先例已随死旗标清偿删除)。hard = MC 硬度原值(徒手石头 7.5s 口径的来源) ·
   tool = 加速工具(null = 徒手同速, 如树叶/玻璃) ·
   tier = 掉落所需镐等级(手0/木1/石2/铁3/钻4; 不足可挖但慢且不掉落) ·
   drop 条目 [itemId, 保底, 概率]: 保底=破坏必得数量, 概率=额外再得 1 个的几率。
   创造专属 10/11/12/15/16/17/19 不加(探险不可得, 建造即点即碎政策不变)。 */
Object.assign(BLOCKS[1], {hard: 0.6, tool: 'shovel', tier: 0, drop: [['dirt', 1, 0]]}); // 草地: MC 掉泥土
Object.assign(BLOCKS[2], {hard: 0.5, tool: 'shovel', tier: 0, drop: [['dirt', 1, 0]]});
Object.assign(BLOCKS[3], {hard: 1.5, tool: 'pick', tier: 1, drop: [['cobble', 1, 0]]}); // 石头掉圆石; 徒手挖不动→教做镐
Object.assign(BLOCKS[4], {hard: 2.0, tool: 'pick', tier: 1, drop: [['cobble', 1, 0]]});
Object.assign(BLOCKS[5], {hard: 2.0, tool: 'axe', tier: 0, drop: [['log', 1, 0]]});
Object.assign(BLOCKS[6], {hard: 2.0, tool: 'axe', tier: 0, drop: [['planks', 1, 0]]});
Object.assign(BLOCKS[7], {hard: 0.2, tool: 'shears', tier: 0, // 剪刀品类(挖掘硬度修正 D2): 剪刀加速+掉树叶本身; 其它工具/徒手无加成 0.3s
  drop: [['sapling', 0, 0.12], ['apple', 0, 0.04], ['stick', 0, 0.08]], // 默认表: 概率掉落 MC 5%/0.5%/2% → 儿童加倍(附录 B·D7)
  shearDrop: [['leaves', 1, 0]]}); // 剪刀专属表: 直接得树叶方块(MC 口径, rollBlockDrop 第三参)
Object.assign(BLOCKS[8], {hard: 0.5, tool: 'shovel', tier: 0, drop: [['sand', 1, 0]]});
Object.assign(BLOCKS[9], {hard: 2.0, tool: 'pick', tier: 1, drop: [['bricks', 1, 0]]}); // 红砖块: 黏土链合成来路(§3.5)
Object.assign(BLOCKS[13], {hard: 1.5, tool: 'pick', tier: 1, drop: [['stone_bricks', 1, 0]]}); // 石砖: 4 石合成(§3.5)
Object.assign(BLOCKS[14], {hard: 2.0, tool: 'pick', tier: 1, drop: [['mossy_cobble', 1, 0]]}); // 苔石: 矿洞/遗迹直接采集(§3.5)
Object.assign(BLOCKS[18], {hard: 0.3, tool: null, tier: 0, drop: [['glass', 1, 0]]}); // MC 玻璃无掉落 → 零惩罚哲学掉自身

/* ---------- 方块级联身份旗标 (docs/block-lifecycle-design.md D1) ----------
   编辑后世界自洽的级联判据(block-lifecycle): 身份即白名单——机制跟着
   「它是什么」走, 不跟「它在哪」走(石头无旗标, 在哪挖都不塌; 是树就倒,
   孩子搭的原木柱与自然树同一规则)。
   fell  结构身份: 连成一体共享接地, 失撑整组件倒(砍一节=整树倒/柱脚被挖=柱倒);
   need  伴生身份: {id, dist} 依赖某方块在 taxicab 距离内, 失依即落
         (树叶 4 格内须有原木——MC BE 口径, JE 6 会让贴脸双树互保);
   fall  重力身份: 失撑整段下沉(移动语义, 二期 D7——落沙砸碎沿途 thin、穿水,
         放置半空即落地 P9);
   thin  依附身份: 旗标既有(草丛/麦/火把/树苗), 破坏侧随底座脱落——复用不新增。 */
Object.assign(BLOCKS[5], {fell: true}); // 原木: 结构成员(木板 6 不参与——原木房子承重墙不受牵连)
Object.assign(BLOCKS[7], {need: {id: 5, dist: 4}}); // 树叶: 4 格内有原木才存活
Object.assign(BLOCKS[B_BIRCH_LOG], {fell: true}); // 白桦木: 同木头 5 结构成员口径(N 稿 F.2 逐字段同口径, T-FOR-16)
Object.assign(BLOCKS[8], {fall: true}); // 沙子: 重力方块(MC 口径, 二期 D7)
// TNT: 重力方块(MC 口径, 2026-12 用户票——支撑被炸/挖即整体下沉, 与沙同款;
// 点燃引信坐标随级联移动, 随迁缝在模式层 build/adventure 各一份)
Object.assign(BLOCKS[B_TNT], {fall: true});

function faceColor(id, dir) {
  const b = BLOCKS[id];
  /* 顶面显式 top 优先于 all(昼夜 D3: 床=红毯顶/深红架, mc-daylight-torch
     §7.1 — D6 的 top 字段由此生效; 存量方块 top 与 all 不同存, 零变化) */
  if (dir[1] === 1 && b.top) return b.top;
  if (b.all) return b.all;
  if (dir[1] === 1) return b.top;
  if (dir[1] === -1) return b.bottom;
  return b.side;
}
