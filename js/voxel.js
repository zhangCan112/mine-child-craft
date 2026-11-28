'use strict';
/* ============================================================
   体素模型 (VoxelModel, 术语见 GLOSSARY.md) — 引擎层的纯核心
   ------------------------------------------------------------
   方块世界的数据与规则: 存取 / 光场存储 / 碰撞 / 物理 / 射线。
   interface: getBlock/setBlockRaw/editBlock · collidesAtPlayer(bx,by,bz,
   id?)(不埋玩家: 带 id 按碰撞盒逐盒, 无 id 整格) · raycastVoxel ·
   physics 等引擎件。
   零 THREE · 零 DOM · 加载零副作用 → Node 可直接加载单测。
   渲染(场景/网格/贴图)是它之上的 adapter, 见 world.js。
   依赖(均经全局名, 调用期解析): config.js 的 BLOCKS·PLAYER·WORLD_*·FLUID(流体物理参数)·
   GLIDE(滑翔参数)·CAMPFIRE(篝火烫伤节拍), input.js 的 keys/touchMove/touchSprint(仅 physics 读取),
   shape-core.js 的 ShapeCore(装载期 mkPolicy(BLOCKS) 装配碰撞盒策略, 装载序须在其后)。
   ============================================================ */

/* ---------- 哈希 ---------- */
function hashRand(x, z) {
  let n = (x*374761393 + z*668265263) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  n = (n * 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

/* ---------- 世界数据 ----------
   平面 Uint8Array: getBlock 是全游戏最热的路径(物理/射线/网格重建/怪物
   落地扫描), 演进史: 字符串键 Map(GC 掉帧) → 整数键 Map → 平面数组
   (下标直读, 零分配零哈希; pad 真机爆炸重建实测是最大尖峰来源)。
   160×160×48 ≈ 1.2MB 一次分配(2026-10-27 探险扩容 8→10 区块); 方块 id ≤ 255,
   Uint8 足够。
   blockKey(字符串) 保留为存档/转辙器等外部格式专用, 与内部布局无关。 */
const topCache = new Map(); // 按列高度缓存 (x,z)→顶层 y
const worldCells = new Uint8Array(WORLD_W * WORLD_D * WORLD_H);
/* 双通道光场(D2, docs/mc-daylight-torch-design.md §3.3): sky=天空光(列顶
   直灌 15 · 横向 BFS), block=方块光(光源 BFS 曼哈顿)。算法在
   js/light-core.js(纯核心), 这里只是存储面。与 worldCells 同址编号
   cellIdx, 装场 loadScene 全量算一次写入(编辑期增量属 D4)。越界 getter
   口径: sky 返 15(界外=天光全亮, 与 getBlock 越界空气口径一致), block
   返 0(界外无光) — 消费方(网格化取邻格/刷怪判定)免再判界 */
const lightSky = new Uint8Array(WORLD_W * WORLD_D * WORLD_H);
const lightBlock = new Uint8Array(WORLD_W * WORLD_D * WORLD_H);
function lightSkyAt(x, y, z) {
  if (x<0||y<0||z<0||x>=WORLD_W||y>=WORLD_H||z>=WORLD_D) return 15;
  return lightSky[(y*WORLD_D + z)*WORLD_W + x];
}
function lightBlockAt(x, y, z) {
  if (x<0||y<0||z<0||x>=WORLD_W||y>=WORLD_H||z>=WORLD_D) return 0;
  return lightBlock[(y*WORLD_D + z)*WORLD_W + x];
}
/* 并行水位面(ADR 0004, 设计稿 liquid D2): 与 worldCells 同布局同下标, 只在
   流体格上有意义——0=源 · 1~7 流动(8-lv=水量) · 8=下落柱; 非流体格恒 0
   (写纪律: setFluidLv 原样写, 编辑入口负责清; world-integrity 扫描守卫) */
const fluidLv = new Uint8Array(WORLD_W * WORLD_D * WORLD_H);
const world = { // 门面: 只留 clear(直清数据必须连带
  clear() {
    worldCells.fill(0); topCache.clear();
    lightSky.fill(0); lightBlock.fill(0); // 光场是方块场派生面, 清场一并归零
    fluidLv.fill(0); // 水位面同理(液体是方块场伴生面)
  }, // 失效高度缓存; world.js 清场 与 单测共用此入口)
};
const blockKey = (x, y, z)=> x + ',' + y + ',' + z;
const cellIdx = (x, y, z)=> (y*WORLD_D + z)*WORLD_W + x;
function getBlock(x, y, z) {
  if (y<0 || y>=WORLD_H) return 0;
  if (x<0||z<0||x>=WORLD_W||z>=WORLD_D) return 0;
  return worldCells[(y*WORLD_D + z)*WORLD_W + x];
}
function setBlockRaw(x, y, z, id) {
  worldCells[(y*WORLD_D + z)*WORLD_W + x] = id;
  topCache.delete(x*WORLD_D + z); // 本列高度缓存失效, 读时惰性重算
}
function getFluidLv(x, y, z) {
  if (y<0 || y>=WORLD_H) return 0;
  if (x<0||z<0||x>=WORLD_W||z>=WORLD_D) return 0;
  return fluidLv[(y*WORLD_D + z)*WORLD_W + x];
}
function setFluidLv(x, y, z, lv) {
  if (y<0 || y>=WORLD_H) return;
  if (x<0||z<0||x>=WORLD_W||z>=WORLD_D) return;
  fluidLv[(y*WORLD_D + z)*WORLD_W + x] = lv;
}
/* 液体身份查询(主循环雾色/D9 物理采样共用): 返回 'water'|'lava'|null */
function fluidAt(x, y, z) {
  const b = BLOCKS[getBlock(Math.floor(x), Math.floor(y), Math.floor(z))];
  return (b && b.fluid) || null;
}
function isSolid(id) {
  if (id===0) return false;
  const b = BLOCKS[id];
  return b ? b.solid !== false : true;
}
/* 不透明判定: 相机防穿墙用 — 实心且非玻璃(隔着玻璃透视不收拢相机);
   光挡光谓词在 solid∧thin 上与本题刻意分叉(ADR-0021) — 本判定照挡视线/拾取;
   细件(shape 行)在光场上透光不挡光(WAD-8/T-W6a C10 第二处分叉, 三处口径
   注记镜像: light-core mkPolicy · 本注记 · world-integrity 扫光判据) —
   本判定对细件照挡视线/拾取(格内盒细化的挡视线在 C7 射线盒求交面) */
function isOpaque(id) {
  if (id===0) return false;
  const b = BLOCKS[id];
  return b ? (b.solid !== false && !b.glass) : true;
}
/* 按列高度记忆化: 原自上而下全高扫描(至多 WORLD_H 次 getBlock), 千怪×
   每帧多次落地查询是热点; setBlockRaw 已失效所在列, 这里读时重算一次 */
function groundTop(x, z) {
  if (x<0||z<0||x>=WORLD_W||z>=WORLD_D) return 0;
  const ck = x*WORLD_D + z;
  if (topCache.has(ck)) return topCache.get(ck);
  let y = WORLD_H-1;
  for (; y>=0; y--) if (getBlock(x, y, z)!==0) break;
  const top = y >= 0 ? y : 0; // 空列按 0(与原语义一致)
  topCache.set(ck, top);
  return top;
}

/* ---------- 区块数据打包 (体素模型 → 网格化核心 的数据边界) ----------
   pack = { cells, sky, block, w, d, h, border, bx, bz, yMax }:
   cells 布局 (y*d+lz)*w+lx (y 行优先), border=1 时含邻块边界一圈供跨
   区块剔面(界外恒 0, 与 getBlock 越界语义一致)。sky/block 光照圈与
   cells 同形状同布局(界外圈 sky 15 / block 0, 与 lightSkyAt/lightBlockAt
   越界口径一致 — Worker 侧取光免判界)。bx/bz 是 pack 原点的
   世界坐标 — 网格化核心据此生成世界坐标顶点。yMax 只统计内部列
   (行走上界; 边界圈高于它的块只影响 y≤yMax 的剔面, 与原实现一致)。
   这是主线程兜底路径与 Worker 消息(transferable)共用的打包格式 —
   布局即跨线程契约。 */
function packChunkData(cx, cz, border) {
  const w = CHUNK + 2*border; const d = CHUNK + 2*border;
  const cells = new Uint8Array(w*d*WORLD_H);
  const sky = new Uint8Array(w*d*WORLD_H); sky.fill(15); // 缺省=界外天光全亮
  const block = new Uint8Array(w*d*WORLD_H); // 缺省 0(界外无方块光)
  const levels = new Uint8Array(w*d*WORLD_H); // 水位通道(液体渲染高度): 与 cells 同布局, 跨线程契约
  const bx = cx*CHUNK - border; const bz = cz*CHUNK - border;
  for (let lx=0; lx<w; lx++) {
    for (let lz=0; lz<d; lz++) {
      const x = bx+lx; const z = bz+lz;
      if (x<0||z<0||x>=WORLD_W||z>=WORLD_D) continue; // 界外列: cells/block 0 · sky 15
      const base = lz*w + lx; // 逐列竖扫, 列内步进 w
      for (let y=0; y<WORLD_H; y++) {
        const idx = (y*WORLD_D + z)*WORLD_W + x;
        const id = worldCells[idx];
        if (id !== 0) {
          cells[y*d*w + base] = id;
          if (fluidLv[idx] !== 0) levels[y*d*w + base] = fluidLv[idx];
        }
        sky[y*d*w + base] = lightSky[idx];
        block[y*d*w + base] = lightBlock[idx];
      }
    }
  }
  let yMax = 0;
  for (let x=cx*CHUNK; x<cx*CHUNK+CHUNK; x++) {
    for (let z=cz*CHUNK; z<cz*CHUNK+CHUNK; z++) {
      const t = groundTop(x, z);
      if (t > yMax) yMax = t;
    }
  }
  return {cells, sky, block, levels, w, d, h: WORLD_H, border, bx, bz, yMax};
}

/* ---------- 体素射线 (Amanatides-Woo × 格内形状感知, T-W6a C7) ----------
   filter: 可选命中判定 (id)=>bool, 默认任何非空气;
   相机防穿墙传 isSolid — 滤过水面/引线等非实心方块。
   命中判定格内细化(§4.3): 非细件整格照旧格界命中(快车道, 与旧码逐位
   同值); 细件格改对其碰撞盒列(SHAPE_POLICY.boxesOf——栅栏 [0,0,0,1,
   1.75,1] 等真实盒)做射线对盒求交(ShapeCore.rayBox)取最近交面, 盒内
   无交则继续步进(半砖空当可穿); 盒越出所在格向上时(唯栅栏 1.75,
   盒表上限即此——向下借一行全覆盖)在越格行也命中, 报告格=盒属主基格
   (射线实际进入的格)。返回值: x/y/z=命中格, nx/ny/nz=进入面法线,
   t=进入距离(0=origin 起步就在命中体之内), 另加命中点 px/py/pz——
   法向轴=盒面字面值不经 t 反算(§4.3), 其余两轴=origin+dir·t。整块格
   与旧整格 DDA 逐位一致: 盒面=格界 ⇒ t/法线/格同值, py=格顶同值(I-9)。 */
function raycastVoxel(origin, dir, maxDist, filter) {
  const hitFn = filter || ((id) => id !== 0);
  let x=Math.floor(origin.x); let y=Math.floor(origin.y); let z=Math.floor(origin.z);
  const stepX = dir.x>0?1:(dir.x<0?-1:0);
  const stepY = dir.y>0?1:(dir.y<0?-1:0);
  const stepZ = dir.z>0?1:(dir.z<0?-1:0);
  const tDeltaX = stepX!==0 ? Math.abs(1/dir.x) : Infinity;
  const tDeltaY = stepY!==0 ? Math.abs(1/dir.y) : Infinity;
  const tDeltaZ = stepZ!==0 ? Math.abs(1/dir.z) : Infinity;
  let tMaxX = stepX>0 ? (Math.floor(origin.x)+1-origin.x)/dir.x :
            stepX<0 ? (origin.x-Math.floor(origin.x))/(-dir.x) : Infinity;
  let tMaxY = stepY>0 ? (Math.floor(origin.y)+1-origin.y)/dir.y :
            stepY<0 ? (origin.y-Math.floor(origin.y))/(-dir.y) : Infinity;
  let tMaxZ = stepZ>0 ? (Math.floor(origin.z)+1-origin.z)/dir.z :
            stepZ<0 ? (origin.z-Math.floor(origin.z))/(-dir.z) : Infinity;
  let nx=0; let ny=0; let nz=0; // 命中面法线(标量, 免逐格分配数组 — 主循环热路径)
  let t = 0;
  while (t <= maxDist) {
    const id = getBlock(x, y, z);
    if (hitFn(id) && !SHAPE_POLICY.isDetail(id)) {
      /* 整格快车道(非细件, 含水/玻璃等): 与旧码逐位同值(t=进格距离,
         n=步进面法线); 命中点补齐——法向轴=格面字面值(整盒盒面=格界,
         I-9 同值), 起步格命中(法线全零)三轴=origin+dir·t=origin */
      let px = origin.x + dir.x*t;
      let py = origin.y + dir.y*t;
      let pz = origin.z + dir.z*t;
      if (nx !== 0) px = nx < 0 ? x : (x + 1);
      else if (ny !== 0) py = ny < 0 ? y : (y + 1);
      else if (nz !== 0) pz = nz < 0 ? z : (z + 1);
      return {x, y, z, nx, ny, nz, t, px, py, pz};
    }
    /* 细件格与空格: 本格块盒列(细件且 hitFn 过闸)求交 + 下格越格盒
       下借一行(盒顶越出本格顶才借——b[4]>1, 现行细件唯栅栏 1.75;
       空格照借——r9 射线走在栅栏上方的越格行); 最近交面胜出, 全落空
       则继续步进。越格盒属主 y 记基格, 命中报告格=基格(折回) */
    let bt = Infinity;
    let bface = null;
    let bx = 0; let by = 0; let bz = 0;
    let bbox = null;
    const own = (hitFn(id) && SHAPE_POLICY.isDetail(id)) ?
      SHAPE_POLICY.boxesOf(id) : null;
    const belowId = getBlock(x, y - 1, z);
    const over = (hitFn(belowId) && SHAPE_POLICY.isDetail(belowId)) ?
      SHAPE_POLICY.boxesOf(belowId) : null;
    for (let pass = 0; pass < 2; pass++) {
      const boxes = pass === 0 ? own : over;
      if (!boxes) continue;
      const oy = pass === 0 ? y : (y - 1); // 盒属主基格 y(越格盒折回)
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (pass === 1 && b[4] <= 1) continue; // 盒顶≤所在格顶: 未越格
        const r = ShapeCore.rayBox(origin, dir,
            {x: x + b[0], y: oy + b[1], z: z + b[2]},
            {x: x + b[3], y: oy + b[4], z: z + b[5]});
        if (r && r.t <= maxDist && r.t < bt) {
          bt = r.t; bface = r.face;
          bx = x; by = oy; bz = z; bbox = b;
        }
      }
    }
    if (bface) {
      const fnx = bface[0]; const fny = bface[1]; const fnz = bface[2];
      let px = origin.x + dir.x*bt;
      let py = origin.y + dir.y*bt;
      let pz = origin.z + dir.z*bt;
      if (fnx !== 0) px = fnx < 0 ? bx + bbox[0] : (bx + bbox[3]);
      else if (fny !== 0) py = fny < 0 ? by + bbox[1] : (by + bbox[4]);
      else if (fnz !== 0) pz = fnz < 0 ? bz + bbox[2] : (bz + bbox[5]);
      return {
        x: bx, y: by, z: bz, nx: fnx, ny: fny, nz: fnz, t: bt, px, py, pz,
      };
    }
    /* 细件盒全落空(半砖空当)或空格无越格盒: 落到下方步进续走 */
    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) {
        x+=stepX; t=tMaxX; tMaxX+=tDeltaX; nx=-stepX; ny=0; nz=0;
      } else {
        z+=stepZ; t=tMaxZ; tMaxZ+=tDeltaZ; nx=0; ny=0; nz=-stepZ;
      }
    } else {
      if (tMaxY < tMaxZ) {
        y+=stepY; t=tMaxY; tMaxY+=tDeltaY; nx=0; ny=-stepY; nz=0;
      } else {
        z+=stepZ; t=tMaxZ; tMaxZ+=tDeltaZ; nx=0; ny=0; nz=-stepZ;
      }
    }
  }
  return null;
}

/* ---------- 玩家 & 物理 ----------
   pos/vel 为带 set() 的普通对象(仅 .set 被调用), 保持零 THREE;
   raycastVoxel 只读 .x/.y/.z, 与 THREE.Vector3 鸭子类型兼容
   玩家六绑定(pos/vel/onGround/yaw/pitch/flyMode)可写白名单(对齐 mobs.js
   判例: 逐类给理由, 白名单之外零裸写):
   · physics           本模块自身 — 每帧物理结算的唯一写者
   · input.js          鼠标/触屏热路径直写 yaw/pitch — 视角唯一属主 +
     事件频率高于帧率, 性能口径例外(登记不改)
   · math-world.js     自持 rAF 直写 pos/vel/pitch/onGround — 根因: 主循环
     以指针锁为门跑 physics, 不锁指针宿主只能自持驱动(该文件头已自白;
     治理归引擎「非锁定宿主驱动入口」的未来票)
   · robot-world.js    直写 pitch(固定俯角看棋盘, tick 每帧复归) — 怪物指挥官
     世界宿主, 相机是看盘装置同 math-world 口径(该文件头已自白)
   · tank.js           引擎同侪直写(驾驶锁舱姿态/上下车视角对齐, 引擎层内部)
   滑翔绑定(gliding/glideLatch/fallPeakY/gliderEquipped/prevSpace)写面=physics
   自身 + setGliderEquipped 意图入口(T-G02); 模式层零裸写, 滑翔态读走 isGliding
   (gliding 已入 conventions.test.js 玩家绑定守门正则, 与 flyMode 同待遇;
   闩锁/落差累计/装备位/边沿快照为纯内部态不入口)
   其余写者一律走意图入口: 传送/出生 → ModeKit.spawn(mode-kit.js),
   飞行态 → setFly、滑翔翼装备位 → setGliderEquipped(下方);
   疾跑政策缝与动作米表(T-H02, spec §5.3 引擎注入缝): sprintPolicy 与米表
   四计数(sprintM/swimM/jumps/sprintJumps)写面=physics 自身(每帧判定/进账)
   + setSprintPolicy/takePlayerMeters 意图入口(下方), 模式层零裸写,
   与滑翔绑定同纪律。模式文件与组合根(main.js)零裸写。 */
const pos = {x: 0, y: 0, z: 0, set(x, y, z) {
  this.x=x; this.y=y; this.z=z; return this;
}};
const vel = {x: 0, y: 0, z: 0, set(x, y, z) {
  this.x=x; this.y=y; this.z=z; return this;
}};
let onGround = false;
let yaw = 0; let pitch = 0;
let flyMode = false; // 建造模式:飞行(空格升 · Shift 降, 无重力)
/* 滑翔绑定(T-G02, spec §3.4 五态 + ADR 0016): 写面=physics 自身 +
   setGliderEquipped 意图入口(下方), 模式层零裸写 — 滑翔态读走 isGliding() */
let gliding = false; // 滑翔态(展翼持有至收翼: 落地/触流体/主动取消/卸翼)
let glideLatch = false; // 取消闩锁(ADR 0016): 主动取消后展翼暂停, 空中再点 Space 解除, 落地/入水清除
let fallPeakY = 0; // 落差累计峰值(spec §3.5): 贴地/滑翔/身处流体=当前高度, 无翼腾空取最高
let gliderEquipped = false; // 滑翔翼装备位(语义=玩家背着滑翔翼; 唯一写面=意图入口)
let prevSpace = false; // Space 上一帧快照(physics 内部边沿检测: 按住只算一次, 防取消/再展振荡)
/* 流体玩家态(liquid 设计稿 D9): 溺力气泡余秒(头出水即刻回满, HUD 气泡条读它)
   与接触计息器——模式层只读 playerAirS/消费 worldEvents 事件, 不直写 */
let playerAirS = 15; // 满值在 physics 首帧经 FLUID.airMaxS 校准(config 加载序在前)
let drownAcc = 0; let lavaAcc = 0; let prevBodyFluid = null;
let fireAcc = 0; /* 篝火烫伤计息器(篝火 T-C4, campfire-spec §3.6): 引擎内累积器,
   离火即刻清零——结算面在帧尾支撑格采样段(下方), HP 归模式层 */
/* 飞行态意图入口: 模式/组合根切换飞行一律经此, 禁止裸写 flyMode(白名单
   见本段头注释)。语义: 切换时清垂直速度 — 关飞行瞬间不被残留升/坠速
   拖着走(照 build.js F 键开关的既有语义), 复位场景 vel.y 本就近 0,
   清之无害。只原地改 vel.y 字段: vel 是共享对象(combat-kit 的 mkFighter
   把 pos/vel 可变引用别名进战斗实体), 不得替换绑定 */
function setFly(v) {
  flyMode = v;
  vel.y = 0;
}

/* 滑翔翼装备位意图入口(模式层唯一写面, 先例 setFly): 语义=「玩家背着滑翔翼」,
   装备判断归模式层, 引擎只收结果。不替 vel — 滑翔中卸翼=立即收翼按无翼坠落,
   落差自收翼点重计(physics 帧级判定, spec §3.4 A6 有意设计)。
   滑翔态对外只读: isGliding()(模式层展/收翼驱动消费, T-G04 接线) */
function setGliderEquipped(on) {
  gliderEquipped = on;
}

function isGliding() {
  return gliding;
}

/* 疾跑政策缝(T-H02, spec §5.3 引擎注入缝): 「能否疾跑」布尔政策由模式层经
   setSprintPolicy(fn|null) 注入(唯一写面, setFly 同款意图入口); null=缺省恒许
   (现行行为逐字等价, 其余模式零波及)。physics 每帧在疾跑企图点询问, 拒绝或
   抛异常一律按不许计(fail-closed)。引擎只问政策不知玩法, 政策语义归装配层 */
let sprintPolicy = null;
/* 动作米表(T-H02, spec §5.3 引擎中性计量): physics 每帧按实际位移/起跳次数
   进账(采样点见 physics 帧末进账段), takePlayerMeters() 清零式读数供装配层
   每帧消费。写面=physics 自身, 与 sprintPolicy 同登记(玩家段头注释) */
let sprintM = 0; let swimM = 0;
let jumps = 0; let sprintJumps = 0;

/* 意图入口: 模式层注入/复位疾跑政策 — 传政策函数启用门控, 传 null 复位缺省
   恒许(模式 cleanup 收口)。政策无参、返回布尔; 抛异常由 physics 捕获按不许计 */
function setSprintPolicy(fn) {
  sprintPolicy = fn;
}

/* 米表清零式读数: 返回 {sprintM, swimM, jumps, sprintJumps} 四计数并将累计器
   归零(读即清, 装配层每帧恰消费一次; 引擎只给原始计量, 不做玩法换算) */
function takePlayerMeters() {
  const out = {sprintM, swimM, jumps, sprintJumps};
  sprintM = 0; swimM = 0; jumps = 0; sprintJumps = 0;
  return out;
}

let collideExtra = null; /* 额外整格实心的查询钩子(应用层可选): (x0,y0,z0,x1,y1,z1)=>boolean,
   入参是 collides 圈出的格范围(含端点); 缺省 null = 行为与从前逐字相同 */

/* 盒级碰撞策略(装载期一次, ADR 0028 D2): id→格内碰撞盒的唯一权威在
   ShapeCore, 这里只装配不复制几何。全整块世界判定多一次查表判别,
   细件格才走盒级; 越格行(minY−1 层)只认盒顶高出本格的细件 */
const SHAPE_POLICY = ShapeCore.mkPolicy(BLOCKS);

function collides(px, py, pz) {
  /* ε 收缩: 视"恰好贴面"为不重叠, 消除浮点擦边导致的穿墙/假落地 */
  const EPS = 1e-4;
  const pMinX=px-PLAYER.hx+EPS; const pMaxX=px+PLAYER.hx-EPS;
  const pMinY=py+EPS; const pMaxY=py+PLAYER.height-EPS;
  const pMinZ=pz-PLAYER.hz+EPS; const pMaxZ=pz+PLAYER.hz-EPS;
  const minX=Math.floor(pMinX); const maxX=Math.floor(pMaxX);
  const minY=Math.floor(pMinY); const maxY=Math.floor(pMaxY);
  const minZ=Math.floor(pMinZ); const maxZ=Math.floor(pMaxZ);
  /* 格内碰撞盒判交(闭区间重叠, 恰贴面=端点相等不算): b=[x0,y0,z0,x1,y1,z1]
     全为二进制精确值(0.5/1/1.75), 收缩 ε 后严格不等号稳定 */
  const hit = (gx, gy, gz, b) =>
    gx+b[0] < pMaxX && pMinX < gx+b[3] &&
    gy+b[1] < pMaxY && pMinY < gy+b[4] &&
    gz+b[2] < pMaxZ && pMinZ < gz+b[5];
  for (let x=minX; x<=maxX; x++) {
    for (let y=minY; y<=maxY; y++) {
      for (let z=minZ; z<=maxZ; z++) {
        const id = getBlock(x, y, z);
        if (SHAPE_POLICY.isDetail(id)) {
          const boxes = SHAPE_POLICY.boxesOf(id);
          for (let i=0; i<boxes.length; i++) {
            if (hit(x, y, z, boxes[i])) return true;
          }
        } else if (isSolid(id)) {
          return true;
        }
      }
    }
  }
  /* 越格行(minY−1 层, §3.1): 只查「登记了碰撞盒且盒顶高出本格(box[4]>1)」
     的细件(栅栏 1.75 是现役唯一)——整块盒不出格, 本层绝不能按「格在
     范围内就算撞」处理, 否则脚下地面误判相撞; 楼梯/半砖盒顶 ≤1 不越格 */
  const yb = minY - 1;
  for (let x=minX; x<=maxX; x++) {
    for (let z=minZ; z<=maxZ; z++) {
      const id = getBlock(x, yb, z);
      if (!SHAPE_POLICY.isDetail(id)) continue;
      const boxes = SHAPE_POLICY.boxesOf(id);
      for (let i=0; i<boxes.length; i++) {
        if (boxes[i][4] > 1 && hit(x, yb, z, boxes[i])) return true;
      }
    }
  }
  return collideExtra !== null && collideExtra(minX, minY, minZ, maxX, maxY, maxZ); /* 原: return false; */
}

/* ---------- 细件盒面四查(T-W6a C6 三查 + C5 步高取盒顶) ----------
   落地/顶头/水平贴齐三处结算从「整格面」细化到「盒面」。落地候选只来自
   isDetail 细件格(整块世界零候选回落原式, I-1 金样保险丝); 顶头/贴齐候选
   含整块(整格盒面=格界, 取值与原式逐位一致, 混布景下取真实约束面)。
   圈格与 EPS 口径与 collides 同一(1e-4 收缩, 恰贴面=端点相等不算交)。
   · 落地: 脚印格 ∪ 下一行越格件(越格行只认盒顶高出本格 box[4]>1, 栅栏 1.75
     现役唯一), 候选顶=gy+box[4], 窗口 (受阻子步 ny, 起步脚高], 取最大;
     找不到回落 floor(ny+ε)+1。
   · 顶头: 头顶行 [floor(移前头), floor(受阻头)] ∪ 向下一行越格件(同 box[4]>1),
     候选底=gy+box[1], 窗口 [移前头−ε, 受阻头+ε], 取最小; 找不到回落原式。
   · XZ 贴齐: 受阻子步前缘列(前缘=收缩后的 ±hx/±hz 所在格)× 正交足迹列 ×
     行区间 [floor(脚)−1, floor(头顶)], 合格盒=盒面越入前缘之内且与人物盒
     y/正交轴相交; 迎向取面值极值(东/南取最小, 西/北取最大), 贴齐=盒面∓半宽
     字面值直用不经 nx 反算; 找不到回落 floor(nx±hx)−式。
   · 步高取盒顶(C5 §3.2): 候选脚印格 ∪ 向下一行越格件(只认 box[4]>1 细件),
     主行整块以整盒参与(半砖+整块连步场景需要), 候选顶=gy+box[4], 窗口
     (脚高, 脚高+步高+ε], 取最高; 找不到返回 null(不步上, 照旧受阻)。
   落差公式(land/landFall)与 collides/自动跳/挤压/篝火零改动。 */
const UNIT_CUBE = [0, 0, 0, 1, 1, 1]; /* 非细件实心格的缺省整盒(整块候选共用, 零分配) */

function detailBoxTopInWindow(ny, yStart) {
  const EPS = 1e-4;
  const pMinX = pos.x-PLAYER.hx+EPS; const pMaxX = pos.x+PLAYER.hx-EPS;
  const pMinZ = pos.z-PLAYER.hz+EPS; const pMaxZ = pos.z+PLAYER.hz-EPS;
  const minX = Math.floor(pMinX); const maxX = Math.floor(pMaxX);
  const minZ = Math.floor(pMinZ); const maxZ = Math.floor(pMaxZ);
  const minY = Math.floor(ny+EPS); const maxY = Math.floor(ny+PLAYER.height-EPS);
  let best = null;
  const scanRow = (y, overOnly) => {
    for (let x=minX; x<=maxX; x++) {
      for (let z=minZ; z<=maxZ; z++) {
        const id = getBlock(x, y, z);
        if (!SHAPE_POLICY.isDetail(id)) continue;
        const boxes = SHAPE_POLICY.boxesOf(id);
        for (let i=0; i<boxes.length; i++) {
          const b = boxes[i];
          if (overOnly && b[4] <= 1) continue; // 越格行只认高出本格的盒
          if (x+b[0] < pMaxX && pMinX < x+b[3] &&
              z+b[2] < pMaxZ && pMinZ < z+b[5]) {
            const top = y+b[4];
            if (top > ny && top <= yStart && (best === null || top > best)) best = top;
          }
        }
      }
    }
  };
  for (let y=minY; y<=maxY; y++) scanRow(y, false);
  scanRow(minY-1, true); // 下一行越格件
  return best;
}

function detailBoxBottomInWindow(h0, h1) {
  const EPS = 1e-4;
  const pMinX = pos.x-PLAYER.hx+EPS; const pMaxX = pos.x+PLAYER.hx-EPS;
  const pMinZ = pos.z-PLAYER.hz+EPS; const pMaxZ = pos.z+PLAYER.hz-EPS;
  const minX = Math.floor(pMinX); const maxX = Math.floor(pMaxX);
  const minZ = Math.floor(pMinZ); const maxZ = Math.floor(pMaxZ);
  let best = null;
  const scanRow = (y, overOnly) => {
    for (let x=minX; x<=maxX; x++) {
      for (let z=minZ; z<=maxZ; z++) {
        const id = getBlock(x, y, z);
        const det = SHAPE_POLICY.isDetail(id);
        if (!det && (overOnly || !isSolid(id))) {
          continue; // 越格行只认细件; 主行实心整块以整盒参与
        }
        const boxes = det ? SHAPE_POLICY.boxesOf(id) : [UNIT_CUBE];
        for (let i=0; i<boxes.length; i++) {
          const b = boxes[i];
          if (overOnly && b[4] <= 1) continue; // 越格行只认高出本格的盒
          if (x+b[0] < pMaxX && pMinX < x+b[3] &&
              z+b[2] < pMaxZ && pMinZ < z+b[5]) {
            const bottom = y+b[1];
            if (bottom >= h0-EPS && bottom <= h1+EPS &&
                (best === null || bottom < best)) best = bottom;
          }
        }
      }
    }
  };
  const r0 = Math.floor(h0); const r1 = Math.floor(h1);
  for (let y=r0; y<=r1; y++) scanRow(y, false);
  scanRow(r0-1, true); // 向下一行越格件
  return best;
}

function detailFaceAtLead(nx, axis, dir) {
  const EPS = 1e-4;
  const pMinX = pos.x-PLAYER.hx+EPS; const pMaxX = pos.x+PLAYER.hx-EPS;
  const pMinY = pos.y+EPS; const pMaxY = pos.y+PLAYER.height-EPS;
  const pMinZ = pos.z-PLAYER.hz+EPS; const pMaxZ = pos.z+PLAYER.hz-EPS;
  const leadHalf = axis===0 ? PLAYER.hx : PLAYER.hz;
  const lead = dir > 0 ? nx+leadHalf-EPS : nx-leadHalf+EPS; // 收缩前缘
  const leadCell = Math.floor(lead); // 前缘所在格
  const footMinY = Math.floor(pMinY)-1; // 行区间: [floor(脚)-1, floor(头顶)]
  const footMaxY = Math.floor(pMaxY);
  const oMin = axis===0 ? Math.floor(pMinZ) : Math.floor(pMinX); // 正交足迹列
  const oMax = axis===0 ? Math.floor(pMaxZ) : Math.floor(pMaxX);
  let best = null;
  for (let y=footMinY; y<=footMaxY; y++) {
    for (let o=oMin; o<=oMax; o++) {
      const x = axis===0 ? leadCell : o;
      const z = axis===0 ? o : leadCell;
      const id = getBlock(x, y, z);
      const det = SHAPE_POLICY.isDetail(id);
      if (!det && !isSolid(id)) continue; // 空气/非实心格不参与贴齐
      const boxes = det ? SHAPE_POLICY.boxesOf(id) : [UNIT_CUBE];
      for (let i=0; i<boxes.length; i++) {
        const b = boxes[i];
        const face = axis===0 ?
          (dir > 0 ? x+b[0] : x+b[3]) :
          (dir > 0 ? z+b[2] : z+b[5]);
        const crossed = dir > 0 ? face < lead : face > lead; // 越入前缘之内
        const yHit = y+b[1] < pMaxY && pMinY < y+b[4];
        const oHit = axis===0 ?
          (z+b[2] < pMaxZ && pMinZ < z+b[5]) :
          (x+b[0] < pMaxX && pMinX < x+b[3]);
        if (crossed && yHit && oHit) {
          if (best === null || (dir > 0 ? face < best : face > best)) best = face;
        }
      }
    }
  }
  return best;
}

/* 步高试探取盒顶(T-W6a C5, §3.2): 候选位置(px,pz)脚印范围内落在窗口
   (yLo, yHi+ε] 的最高盒顶, 无 → null。主行整块以整盒参与(UNIT_CUBE, 与
   detailBoxBottomInWindow 同款), 向下一行越格件只认盒顶高出本格(box[4]>1)
   的细件——同 C4/C6 越格层纪律, 整块盒不出格, 该层不走「格在范围内就算有」 */
function stepTopInWindow(px, pz, yHi, yLo) {
  const EPS = 1e-4;
  const pMinX = px-PLAYER.hx+EPS; const pMaxX = px+PLAYER.hx-EPS;
  const pMinZ = pz-PLAYER.hz+EPS; const pMaxZ = pz+PLAYER.hz-EPS;
  const rMain = Math.floor(yLo);
  let best = null;
  const scanRow = (y, overOnly) => {
    for (let x=Math.floor(pMinX); x<=Math.floor(pMaxX); x++) {
      for (let z=Math.floor(pMinZ); z<=Math.floor(pMaxZ); z++) {
        const id = getBlock(x, y, z);
        const det = SHAPE_POLICY.isDetail(id);
        if (!det && (overOnly || !isSolid(id))) {
          continue; // 越格行只认细件; 主行实心整块以整盒参与
        }
        const boxes = det ? SHAPE_POLICY.boxesOf(id) : [UNIT_CUBE];
        for (let i=0; i<boxes.length; i++) {
          const b = boxes[i];
          const top = y+b[4];
          if (top <= yHi+EPS && top > yLo &&
              x+b[0] < pMaxX && pMinX < x+b[3] &&
              z+b[2] < pMaxZ && pMinZ < z+b[5] &&
              (best === null || top > best)) best = top;
        }
      }
    }
  };
  for (let y=Math.floor(yHi+EPS); y>=rMain; y--) scanRow(y, false);
  scanRow(rMain-1, true); // 向下一行越格件
  return best;
}

function physics(dt) {
  let mf=0; let ms=0;
  if (keys['KeyW']) mf+=1;
  if (keys['KeyS']) mf-=1;
  if (keys['KeyD']) ms+=1;
  if (keys['KeyA']) ms-=1;
  mf += -touchMove.y; ms += touchMove.x; // 虚拟摇杆
  mf = Math.max(-1, Math.min(1, mf));
  ms = Math.max(-1, Math.min(1, ms));
  const wasGround = onGround; // 帧首贴地快照: 自动跳/land 跃迁沿的判定基准(下方 Y 结算会改写 onGround)
  const vyStart = vel.y; // 帧首垂直速度快照: splash 判据用(入水速度须取游泳钳制前的值)
  let bodyFluidThisFrame = null; // 本帧身处流体(land 事件触底零参与判定; 飞行分支不采样恒 null)
  let glidedIntoFluid = false; // 滑翔触流体帧标记(软着陆溅水: 缓降过不了高速 splash 门, 显式置位)
  let wantSprint = false; // 本帧疾跑生效(政策缝判定, 仅非飞行分支求值; 起跳分桶/米表进账读它)
  let swimFrame = false; // 本帧 swim 态(米表 swim 桶判据; wade 蹚水不入该桶)
  const meterX0 = pos.x; const meterZ0 = pos.z; // 米表帧首水平快照(帧末按实际位移进账)
  const sinY=Math.sin(yaw); const cosY=Math.cos(yaw);
  let dx = (-sinY)*mf + (cosY)*ms;
  let dz = (-cosY)*mf + (-sinY)*ms;
  const len=Math.hypot(dx, dz);
  if (len>0) {
    dx/=len; dz/=len;
  }
  if (flyMode) { // 飞行: 恒速平移 + 垂直控制(流体不生效——MC 创造飞行同口径)
    vel.x = dx*PLAYER.sprint; vel.z = dz*PLAYER.sprint;
    vel.y = 0;
    if (keys['Space']) vel.y = PLAYER.flyVert;
    if (keys['ShiftLeft']||keys['ShiftRight']) vel.y = -PLAYER.flyVert;
    onGround = false;
    prevBodyFluid = null; // 出入水状态不跨飞行态
  } else {
    /* 流体采样(liquid D9): 身体=脚上 0.5 格 · 头=眼点; 浅水豁免=脚在水 ·
       上一格净空(水深 ≤1) · 贴地 → 按蹚水走(近常速可正常跳), 不进游泳物理 */
    const bodyF = fluidAt(pos.x, pos.y + 0.5, pos.z);
    const headF = fluidAt(pos.x, pos.y + PLAYER.eye, pos.z);
    const feetF = fluidAt(pos.x, pos.y + 0.05, pos.z);
    const wade = feetF && onGround && !fluidAt(pos.x, pos.y + 1.2, pos.z);
    const swim = bodyF && !wade;
    swimFrame = !!swim; // 米表 swim 桶判据存档(蹚水 wade 不入桶, spec §4.2)
    bodyFluidThisFrame = bodyF; // 本帧流体采样存档(land 事件「身处流体触底零参与」判定用)
    if (keys['ShiftLeft']||keys['ShiftRight']||touchSprint) {
      /* 疾跑政策缝判定式(spec §5.3): 企图(键/摇杆)须经政策许可; 缺省 null=恒许
         (现行行为逐字等价)。政策抛异常按不许计(fail-closed: 装配层政策故障
         不停物理帧、也不误放疾跑 — 门语义的保守侧) */
      try {
        wantSprint = sprintPolicy ? sprintPolicy() : true;
      } catch {
        wantSprint = false;
      }
    }
    const spd0 = wantSprint ? PLAYER.sprint : PLAYER.speed;
    const spd = swim ? spd0 * (bodyF === 'lava' ? FLUID.lavaMult : FLUID.swimMult) :
      (feetF ? spd0 * 0.75 : spd0);
    vel.x = dx*spd; vel.z = dz*spd;
    /* 滑翔状态机(T-G02, spec §3.4 五态 + ADR 0016): 展翼=装备位 on + 未闩锁 +
       离地>2(整格比较), 规则一元不分起因(跳跃/走落/被击飞一律); 离地列探引擎内
       自实现(向下列探脚下地面取 pos.y−地表顶面, 探测落空=脚下全空按可展翼),
       严禁引 mobs.js groundUnderAt(引擎→应用反向依赖违分层红线)。
       收翼四路: 落地(下方 hitY 落地分支)/触流体/滑翔中卸翼/主动取消。
       Space 按下边沿(spaceEdge)每帧至多消费一次 — 按帧首滑翔态单次分派:
       滑翔中=主动取消, 闩锁中=解闩再展, 二者 XOR(防同一帧边沿自相抵消/振荡) */
    const spaceEdge = !!keys['Space'] && !prevSpace;
    /* 乘流查询(篝火 T-C2, spec §3.5/ADR 0017): 处活跃气流柱内→{lift,top}|null。
       UPDRAFT_SIM=world.js 装配的引擎实例(fluid sim 同装配位), 经共享词法
       调用期解析(world.js 加载序在后); 本文件会被无 world.js 的域装载
       (voxel 单测/worker 语境), 调用期 typeof 守卫——缺席=恒 null, 既有
       滑翔语义零变化(glider 回归金丝雀) */
    let updraftHit = null;
    if (typeof UPDRAFT_SIM !== 'undefined' && UPDRAFT_SIM) {
      updraftHit = UPDRAFT_SIM.query(pos.x, pos.y, pos.z);
    }
    if (gliding) {
      if (bodyF) { // 触流体帧: 收翼+清闩锁+落差清零, 本帧起交游泳物理(spec §3.4 水面软着陆)
        gliding = false; glideLatch = false; fallPeakY = 0;
        glidedIntoFluid = true;
      } else if (!gliderEquipped) { // 滑翔中卸翼: 立即收翼按无翼坠落(峰值已随滑翔帧锚定=收翼点)
        gliding = false;
        /* 柱内乘流卸翼(T-C2, spec §3.4「立刻…坠落」): 滑翔升力残留的正向
           速度不延续——卸翼瞬间钳 0 交还重力(负速缓降残留照旧自然衰减,
           既有缓降卸翼零变化); 不钳则升速惯性还托 7 帧才转坠 */
        if (vel.y > 0) vel.y = 0;
      } else if (spaceEdge) { // 主动取消: 收翼+闩锁, 转无翼重力坠落; 闩锁期间高度条件不重展
        gliding = false; glideLatch = true;
        if (vel.y > 0) vel.y = 0; // 乘流正速同理不延续(滑翔态速度不带入闩锁坠落, 与卸翼钳制同口径)
      }
    } else if (gliderEquipped) {
      if (glideLatch && spaceEdge) glideLatch = false; // 闩锁中空中再点 Space=解闩(既有语义), 顺势走正常展翼判定
      if (!glideLatch && !bodyF) {
        const gHit = raycastVoxel({x: pos.x, y: pos.y, z: pos.z}, {x: 0, y: -1, z: 0}, WORLD_H, isSolid);
        /* 离地高读命中点 py(C7 形状感知): 细件读盒面字面值(§4.3)——
           檐板顶静立 py=11.5 读零不误展(C7-5 守), 走过格界中心列打在
           檐板盒上 py 同值而 gHeight>0 离地即展(C7-4, ADR 0017); 整块
           py=格顶字面与旧 gHit.y+1 同值零漂(I-9) */
        const gHeight = gHit ? pos.y - gHit.py : Infinity;
        /* 柱内展翼豁免(篝火 T-C2, ADR 0017 门槛豁免): 处活跃气流柱内且
           (跳跃沿 或 离地腾空 gHeight>0)→无视 >2 阈值直接展翼——站火边一跳
           即升空, 踩火起跳同此, 柱内走落矮坎离地即展; 贴地静立/步行(离地 0
           且无跳跃沿)不触发——路过篝火不上天(ADR 0017 D 案否决面); 无翼玩家
           不入本分支(零参与) */
        const exempt = !!updraftHit && (spaceEdge || gHeight > 0);
        if (gHeight > GLIDE.deployHeight || exempt) {
          gliding = true;
          fallPeakY = pos.y; // 展翼瞬间落差累计重置: 峰值=当前高度(spec §3.5, 滑翔段不计账)
        }
      }
    }
    if (gliding) { // 滑翔: 垂直=缓降恒值(不吃重力不积累), 水平=yaw 同源操控(不享受疾跑);
      // 乘流(ADR 0017 例外一, 例外边界=「处于活跃气流柱内」单一判据): 柱内
      // query 命中→升力替换缓降(vel.y=+lift, 出柱即回落); 闩锁态不给升力
      // (闩锁优先, spec §3.5——lift 只作用于非闩锁滑翔); 解闩即回完整未闩
      // 滑翔态, 升力由本单一门自然给出(零特判, 柱内空中再点跳=解闩+展翼
      // +持续升力直至柱顶, 「再获升力」自然咬合)
      vel.y = (updraftHit && !glideLatch) ? updraftHit.lift : GLIDE.sink;
      vel.x = dx*GLIDE.speed; vel.z = dz*GLIDE.speed;
      onGround = false;
    } else if (swim && bodyF === 'water') {
      vel.y -= PLAYER.gravity * FLUID.gravMul * dt;
      if (vel.y < -FLUID.sinkSpeed) vel.y = -FLUID.sinkSpeed; // 缓沉; 坠落截断=入水免摔伤
      if (keys['Space']) vel.y = headF === 'water' ? FLUID.swimUp : PLAYER.jump * 0.62; // 上浮/水面跃出
    } else if (swim && bodyF === 'lava') {
      vel.y -= PLAYER.gravity * 0.35 * dt;
      vel.y *= FLUID.lavaVert; // 垂直阻尼(MC 每刻 -20% 口径的帧化)
      if (vel.y < -FLUID.lavaSink) vel.y = -FLUID.lavaSink;
      if (keys['Space']) vel.y = FLUID.lavaRise; // 岩浆中弱上浮(稠)
    } else {
      vel.y -= PLAYER.gravity*dt;
      if (vel.y < PLAYER.fallCap) vel.y = PLAYER.fallCap; // 坠落限速: 防止高坠穿透薄楼板
      if ((keys['Space']) && onGround) {
        vel.y = PLAYER.jump; onGround=false;
        // 起跳计一次(米表分桶): 起跳时刻疾跑生效→sprintJumps, 否则 jumps(两桶互斥, spec §4.2)
        if (wantSprint) sprintJumps += 1; else jumps += 1;
      }
    }
    /* 水流推力(liquid D9): 身处流动水(1-7 级, 源/下落柱无横向流)按水位梯度
       被推向下游——向量合成四邻水位差, pushSpeed 封顶(MC 1.39 格/秒) */
    if (bodyF === 'water') {
      const bx = Math.floor(pos.x); const by = Math.floor(pos.y + 0.5); const bz = Math.floor(pos.z);
      const lv = getFluidLv(bx, by, bz);
      if (lv >= 1 && lv <= 7) {
        const myAmt = 8 - lv;
        let px = 0; let pz = 0;
        const dirs4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const d of dirs4) {
          const nb = BLOCKS[getBlock(bx + d[0], by, bz + d[1])];
          if (nb && nb.fluid === 'water') {
            const g = myAmt - (8 - getFluidLv(bx + d[0], by, bz + d[1]));
            px += g * d[0]; pz += g * d[1];
          }
        }
        const pl = Math.hypot(px, pz);
        if (pl > 0.01) {
          vel.x += px / pl * FLUID.pushSpeed; vel.z += pz / pl * FLUID.pushSpeed;
        }
      }
    }
    onGround = false;
    /* 溺气(head 口径, 15s 耗尽后每秒发 drownTick——HP 结算在模式层) ·
       岩浆接触(每 0.5s 发 lavaTick) · 高速入水水花事件(sfx 在主循环分发) */
    if (headF === 'water') {
      playerAirS = Math.max(0, playerAirS - dt);
      if (playerAirS <= 0) {
        drownAcc += dt;
        if (drownAcc >= 1) {
          drownAcc -= 1; worldEvents.drownTick = true;
        }
      }
    } else {
      playerAirS = FLUID.airMaxS; drownAcc = 0; // 头出水即刻回满(MC 口径)
    }
    if (bodyF === 'lava') {
      lavaAcc += dt;
      if (lavaAcc >= FLUID.lavaTickS) {
        lavaAcc -= FLUID.lavaTickS; worldEvents.lavaTick = true;
      }
    } else lavaAcc = 0;
    /* splash 判据用帧首速度 vyStart(入水瞬间速度): 游泳物理本帧已把 vel.y 钳到
       缓沉值, 事后读恒过不了 −4 门(高速入水永不触发的既有缺陷, T-G02 修正);
       滑翔触水缓降(−1.2, T-G08 二次调参后; 初值 −3.0 同理)同样过不了高速门, 按 spec §3.4「收翼+溅水+入水转游泳」
       经 glidedIntoFluid 显式置位 */
    if (bodyF && bodyF !== prevBodyFluid && (vyStart < -4 || glidedIntoFluid)) worldEvents.splash = true;
    prevBodyFluid = bodyF;
  }
  const glidedFrame = !flyMode && gliding; // 本帧滑翔治理旗标快照(米表零进账判据; 落地收翼会改写 gliding, 须在移动结算前取证)
  /* 轴向子步进移动(每步≤PLAYER.substep 格): 防止斜向贴角/高速一步跨过碰撞判定穿墙
     返回 null=畅通走完; 否则返回受阻的子步目标坐标(供贴齐吸附) */
  const stepMove = (axis, d)=>{
    if (d === 0) return null;
    const n = Math.max(1, Math.ceil(Math.abs(d)/PLAYER.substep));
    const s = d/n;
    for (let i=0; i<n; i++) {
      const nx = axis===0 ? pos.x+s : pos.x;
      const ny = axis===1 ? pos.y+s : pos.y;
      const nz = axis===2 ? pos.z+s : pos.z;
      if (collides(nx, ny, nz)) {
        /* 步高试探(T-W6a C5, §3.2 本方案唯一新机制; 步高先于自动跳): 仅水平轴,
           贴地(Y 轴结算后的 onGround)、非飞行、vel.y≤0.01 时——
           ① 净空: 人物整体抬一个步高后畅通;
           ② 候选脚印内 (pos.y, pos.y+步高] 有最高盒顶 rise(向下多查一行越格件)。
           两条都成立 ⇒ 一帧抬到 rise、接受本子步(水平速度不减、无起跳动作);
           否则照旧受阻交自动跳。步高成功 ⇒ 本帧无 hitX/hitZ ⇒ 自动跳条件自然
           不成立。窗口只到步高为止: 楼梯低级 0.5 在窗内、高级半幅 1.0/上半砖
           1.0/整块台阶 1.0/栅栏 1.75 在窗外照旧挡人。走下不做任何辅助 */
        if (axis !== 1 && !flyMode && onGround && vel.y <= 0.01) {
          if (!collides(nx, pos.y+PLAYER.stepHeight, nz)) {
            const rise = stepTopInWindow(nx, nz, pos.y+PLAYER.stepHeight, pos.y);
            if (rise !== null) {
              pos.x = nx; pos.z = nz; pos.y = rise;
              onGround = true;
              continue; // 接受本子步, 余下子步在抬高后的脚高继续走
            }
          }
        }
        return {nx, ny, nz}; // 本步受阻
      }
      pos.x = nx; pos.y = ny; pos.z = nz;
    }
    return null;
  };
  const yStart = pos.y; // 帧首脚高快照: 落地窗口上界(C6 候选顶 ≤ 起步脚高, 含等号)
  const hitY = stepMove(1, vel.y*dt);
  if (hitY) {
    if (vel.y < 0) {
      /* 落地取盒顶(C6): 细件盒顶在窗口 (受阻子步, 帧首脚高] 内取最高, 使
         半砖/楼梯低级/栅栏顶贴面落定; 全整块世界零候选回落整格原式 */
      const boxTop = detailBoxTopInWindow(hitY.ny, yStart);
      pos.y = boxTop !== null ? boxTop : Math.floor(hitY.ny+1e-4)+1;
      onGround = true;
      /* land 事件缝(T-G02, spec §3.5): 只在触地跃迁沿(帧首离地)置位 — 平地行走
         不刷事件; 身处流体的触底零参与(水面/水下不报 land)。携带本次落差
         (本段无翼下落峰值−贴齐后落点)与触地时滑翔态(landGliding=T-G05 零伤害
         旗标); 引擎只报事实, 结算归模式层。置位与数据同帧写入, 消费方自清 */
      if (!wasGround && !bodyFluidThisFrame) {
        worldEvents.land = true;
        worldEvents.landFall = fallPeakY - pos.y;
        worldEvents.landGliding = gliding;
      }
      gliding = false; // 落地触地即收翼, 回地面移动(spec §3.4 R1-04)
      glideLatch = false; // 落地闩锁无条件清除(ADR 0016), 恢复自动展翼
    } else {
      /* 顶头取盒底(C6): 细件盒底在窗口 [移前头−ε, 受阻头+ε] 内取最低
         (上半砖顶头在半格); 零候选回落整格原式。移前头=本帧最后畅通
         子步的头高(stepMove 受阻不落位, pos.y 即最后畅通脚高) */
      const boxBottom = detailBoxBottomInWindow(
          pos.y+PLAYER.height, hitY.ny+PLAYER.height);
      pos.y = boxBottom !== null ?
        boxBottom-PLAYER.height :
        Math.floor(hitY.ny+PLAYER.height-1e-4)-PLAYER.height;
    }
    vel.y = 0;
  }
  let dxStep = vel.x*dt;
  if (pos.x+dxStep < PLAYER.hx) dxStep = PLAYER.hx-pos.x; // 世界边缘隐形墙
  if (pos.x+dxStep > WORLD_W-PLAYER.hx) dxStep = WORLD_W-PLAYER.hx-pos.x;
  const hitX = stepMove(0, dxStep);
  if (hitX) {
    /* 贴齐取盒面(C6): 细件盒面越入前缘之内时按面值∓半宽字面值贴齐
       (半砖/楼梯半幅面); 零候选回落整格原式 */
    const faceX = detailFaceAtLead(hitX.nx, 0, vel.x > 0 ? 1 : -1);
    if (faceX !== null) {
      pos.x = vel.x > 0 ? faceX-PLAYER.hx : faceX+PLAYER.hx;
    } else if (vel.x > 0) pos.x = Math.floor(hitX.nx+PLAYER.hx-1e-4)-PLAYER.hx;
    else pos.x = Math.floor(hitX.nx-PLAYER.hx+1e-4)+1+PLAYER.hx;
    vel.x = 0;
  }
  let dzStep = vel.z*dt;
  if (pos.z+dzStep < PLAYER.hz) dzStep = PLAYER.hz-pos.z;
  if (pos.z+dzStep > WORLD_D-PLAYER.hz) dzStep = WORLD_D-PLAYER.hz-pos.z;
  const hitZ = stepMove(2, dzStep);
  if (hitZ) {
    const faceZ = detailFaceAtLead(hitZ.nz, 2, vel.z > 0 ? 1 : -1);
    if (faceZ !== null) {
      pos.z = vel.z > 0 ? faceZ-PLAYER.hz : faceZ+PLAYER.hz;
    } else if (vel.z > 0) pos.z = Math.floor(hitZ.nz+PLAYER.hz-1e-4)-PLAYER.hz;
    else pos.z = Math.floor(hitZ.nz-PLAYER.hz+1e-4)+1+PLAYER.hz;
    vel.z = 0;
  }
  /* 自动跳(MC 基岩版触屏默认): 贴地行走被水平面挡住 + 台阶上方有净空
     (目标确是 1 格台阶而非高墙/屋檐) → 自动起跳攀上去; 跳跃键仍可用,
     越沟/躲怪的手动跳不受影响。仅走路物理(飞行分支无重力, 不参与)。
     受阻复核(T-W8 修 X26 出门顿跳): X 轴先于 Z 轴结算, 本帧被 Z 步带离
     障碍时 hitX 可能是残影——以帧末位置沿输入方向再挪一小步仍撞才算真被挡。
     净空探测: 只朝受阻轴探 0.45 格(hitX 探输入方向的 x 分量, hitZ 探 z
     分量)。dx/dz 已归一为单位向量, 不得再除 len——双重归一使实际探测距离
     变成 0.45/推幅, 轻推摇杆时探测盒越过 1 格薄墙误判净空; 贴门框横滑时
     探测盒仍压在门框上, 不再沿输入方向伸出门墙层误报净空 */
  // 受阻复核步距: 须大于 collides 的贴齐 ε(1e-4)——再小探不出真接触;
  // 须小于最窄的可站立间隙——复核一步跨不进本可容身的空隙, 不把容身处误判成被挡
  const STUCK_RECHECK_STEP = 0.05;
  if (PLAYER.autoJump && !flyMode && wasGround && (hitX || hitZ) && len>0 && vel.y<=0.01 &&
      collides(pos.x + dx*STUCK_RECHECK_STEP, pos.y, pos.z + dz*STUCK_RECHECK_STEP) &&
      !collides(pos.x + (hitX ? Math.sign(dx) : 0)*0.45, pos.y+1.05,
          pos.z + (hitZ ? Math.sign(dz) : 0)*0.45)) {
    vel.y = PLAYER.jump;
    // autoJump 起跳同门计一次(米表分桶与手动跳一致, spec §4.2)
    if (wantSprint) sprintJumps += 1; else jumps += 1;
  }
  /* 动作米表帧末进账(T-H02, spec §5.3): 采样点=碰撞结算后的本帧实际水平位移
     (pos 增量 — 顶墙帧进账 0, 非速度×时间的意图账)。飞行分支与滑翔帧零进账
     (D11); 四桶互斥: swim 态帧→swimM, 其余帧疾跑生效→sprintM, 起跳两处已在
     上方分桶计次。放挤压兜底之前: 弹出位移非玩家移动, 不进账 */
  if (!flyMode && !glidedFrame) {
    const mDx = pos.x - meterX0; const mDz = pos.z - meterZ0;
    if (swimFrame) swimM += Math.hypot(mDx, mDz);
    else if (wantSprint) sprintM += Math.hypot(mDx, mDz);
  }
  /* 兜底: 极端挤压下若仍嵌入方块, 先向上再向四侧弹出 */
  if (collides(pos.x, pos.y, pos.z)) {
    let free = false;
    for (let up=1; up<=8 && !free; up++) {
      if (!collides(pos.x, pos.y+0.25*up, pos.z)) {
        pos.y += 0.25*up; vel.y = 0; free = true;
      }
    }
    if (!free) {
      const nudge = [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]];
      for (const q of nudge) {
        if (!collides(pos.x+q[0], pos.y, pos.z+q[1])) {
          pos.x += q[0]; pos.z += q[1]; free = true; break;
        }
      }
    }
  }
  /* 篝火烫伤计息(篝火 T-C4, campfire-spec §3.6/§6-2, ADR 0019): 引擎只报事件
     不知 HP。判据=onGround 且支撑格(脚下整格——可站立前提=T-C1 solid:true,
     thin 不参与物理, 站立面=整格贴齐)方块带 config campfire:'lit' 旗标(§6-6
     只读旗标, 与模式层判据同一单源)。进账满 CAMPFIRE.burnTick(20tps 计划刻,
     秒换算 burnTick/20, campfire-kit CF_STEP_S 同款口径)置位 worldEvents.fireTick,
     余量回累积器; 任何非接触帧即刻清零(浇熄/燃尽/挖走/跳离同门)——滞空在火
     上方也算离火, 踩火起跳接触不满节拍天然豁免, 不设起飞特判/无敌帧(ADR 0019
     有意设计, 不得当 bug 修掉)。放帧尾: onGround 由本帧移动结算写出, 计息读
     最终接触事实(走离火格的当帧即清, 不欠一帧账) */
  let onFire = false;
  if (onGround) {
    const supB = BLOCKS[getBlock(Math.floor(pos.x), Math.floor(pos.y - 1e-4), Math.floor(pos.z))];
    onFire = !!(supB && supB.campfire === 'lit');
  }
  if (onFire) {
    fireAcc += dt;
    if (fireAcc >= CAMPFIRE.burnTick / 20) {
      fireAcc -= CAMPFIRE.burnTick / 20;
      worldEvents.fireTick = true;
    }
  } else {
    fireAcc = 0;
  }
  /* 落差累计器(spec §3.5 钉定义): 贴地/滑翔中/身处流体 → 峰值锚定当前高度;
     无翼腾空 → 取最高(下落段峰值)。展翼重置在展翼分支、入水清零在触流体分支、
     land 事件读数在其置位点 — 均先于本行, 读到的是重置前的正确峰值 */
  if (onGround || gliding || bodyFluidThisFrame) fallPeakY = pos.y;
  else fallPeakY = Math.max(fallPeakY, pos.y);
  if (pos.y < PLAYER.voidY) worldEvents.voidFall = true; // 掉出世界: 引擎只报事件, 处理由应用层分发(main loop)
  prevSpace = !!keys['Space']; // Space 帧尾快照: 下帧滑翔取消/解闩边沿检测的基准
}
const worldEvents = {voidFall: false, drownTick: false, lavaTick: false, splash: false,
  land: false, landFall: 0, landGliding: false, fireTick: false};
// 引擎→应用 的单向事件通道(分层规则见 GLOSSARY.md): voidFall 坠出世界 ·
// drownTick/lavaTick 溺水与岩浆接触的计息到点(HP 结算在模式层, liquid D9) ·
// fireTick 篝火烫伤计息到点(篝火 T-C4, 每满 1s 一拍, HP 结算在模式层) ·
// splash 高速入水/滑翔触水软着陆(音效分发在主循环) · land 触地跃迁沿(T-G02):
// landFall=本次落差格数, landGliding=触地时滑翔态; 消费方读完置回 false

function collidesAtPlayer(bx, by, bz, id) {
  const minX=pos.x-PLAYER.hx; const maxX=pos.x+PLAYER.hx;
  const minY=pos.y; const maxY=pos.y+PLAYER.height;
  const minZ=pos.z-PLAYER.hz; const maxZ=pos.z+PLAYER.hz;
  /* 无 id=既有整格口径(physics 等内部消费点零波动) */
  if (id == null) {
    return (bx+1>minX && bx<maxX && by+1>minY && by<maxY && bz+1>minZ && bz<maxZ);
  }
  /* C9 不埋玩家带 id: 细件按碰撞盒逐盒(格单位, boxesOf 出格单位直用)
     与人盒求交, 任一相交即埋; 贴面不算相交(与整格同款严格不等式) */
  const boxes = SHAPE_POLICY.boxesOf(id);
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const x0=bx+b[0]; const y0=by+b[1]; const z0=bz+b[2];
    const x1=bx+b[3]; const y1=by+b[4]; const z1=bz+b[5];
    if (x1>minX && x0<maxX && y1>minY && y0<maxY && z1>minZ && z0<maxZ) return true;
  }
  return false;
}
