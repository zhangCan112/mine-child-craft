'use strict';
/* ============================================================
   冒险地图纯核心 (AdventureMapsCore) — 应用层·纯核心
   ------------------------------------------------------------
   冒险模式的地图注册表与三张生态远征图(沙漠/雪原/沼泽)的建场核心
   (docs/adventure-maps-design.md, 票据 T4): 零 THREE 零 DOM——建场段
   直用全局 setBlockRaw/getBlock/SceneKit(adventure-core 建场族同款
   惯例, 确定性零 Math.random), 政策段(门解锁/站桩/落点/死亡回家)
   纯数据进出。壳装配(切图换桶/applyMapPalette/遮罩/门体/怪物 spawn)
   归 T6/T7, 本文件只出数据与判定。
   interface: 地图注册表 ADV_MAPS(四行, 每行 id/name/hud/palette 调色板
     四元组(地表/植被/水/天, RGB 0..1)/build 建场函数/nests 巢穴池/
     nightPool 夜怪池(替换语义: 整池换防不混刷)/gates 门位清单/
     livestock 畜牧分布键, swamp 行另带 witchHut 常驻标记; home 行经
     Object.assign 并入 ADV_HOME_ROW——巢穴池/夜怪池同一引用不复制) ·
     图常量 ADV_DESERT/ADV_SNOW/ADV_SWAMP(结构坐标/巢穴/门位唯一权威,
      建场与行数据都从这里派生; W1c-05 起坐标字段装载期派生: gate 读
      ADV_EDGE_GEOM.expeditionGates(expedition 节), POI 表经 advShift 系
      只平移点名字段) · 建场函数族 advDesertBuild/
      advSnowBuild/advSwampBuild(每图建场总装, 签名零参同 advBuildWorld) ·
      advMapRimH(W1c-05 新区斜坡形屏障纯函数: 到世界缘 e < ADV_NEWLAND.rimW
      内 round(rimH×(1−e/rimW)) 四向取 max, 门区压平圆内归零, ADV_O.x > 0
      守卫——160² 恒 0 快照零漂移) ·
     政策纯函数 advMapUnlocked(门解锁判定, 任务档 counts 键
     unlockedDesert/unlockedSnow/unlockedSwamp)/ADV_EDGE_DIR_MAP+
     advEdgeDirUnlocked(边缘传送方向→目的图映射与解锁派生, 复用
     advMapUnlocked 不绕过——AC advEdgeOpenDir 单一开放判据消费)/
     advGateHoldStep(门面站桩步进, 2s 可反悔, 状态进 {t,fire} 出)/
     ADV_GATE_FACE(门贴缘朝向→落点几何唯一权威: 门心偏移/内向单位向量/
     面朝图内 yaw 显式常量)/advMapArriveAt(指定门位到达落点, face 感知
     泛化: 门内侧 2.5 格、面朝图内, face 缺省→north 口径与旧公式逐字节
     等价; 落点贴地找合法位——W1c-10 补卡; advMapArrive(row)=gates[0] 便捷版)/
     advMapDeathPlan(死亡回家: 远征图死=满血+home 门口, 地图行化) ·
     advTempleTrapOn/advTempleTrapCells(神殿可疑地板踩塌判定与塌落格清单,
     审查修复 P1——运行时踩塌机制在壳层 advTempleTrapTick)
   依赖(均经全局名, 调用期解析): adventure-core.js 的 ADV_GROUND/
     ADV_SPAWN/ADV_PORTAL/ADV_HOME_ROW/advBuildWorld/advDeathPlan;
     voxel.js 的 getBlock/collides+config.js 的 PLAYER(hx/hz/height)/
     WORLD_H(回家落点贴地盒判据, W1c-10 补卡, typeof 调用期解析——
     缺件夹具域恒等返回)
     (index.html 加载序: adventure-core → 本文件 → modes/adventure;
     门几何常量复用 ADV_PORTAL 不另定义; 本文件 advEdgeDirUnlocked/
     ADV_EDGE_DIR_MAP 被 AC 政策段 advEdgeOpenDir 调用期解析反向消费
      ——共享 defer 词法环境双向成立); 装载期解析(W1c-05 起两处, 装载序
      adventure-core 先于本文件, 常量已就绪):
       ADV_HOME_EDGE_GATES 读 ADV_EDGE_GEOM(门表=边缘几何
       权威装载期派生, world-tuning W1-02/架构 §2.5)+ 三图 gate 读
       ADV_EDGE_GEOM.expeditionGates 与 POI 表 advShift/advShiftAll 派生
       (W1c-05; advContentRand/ADV_O/ADV_NEWLAND 同源引用, 建场期解析) ·
      config.js
     的 B_* 生态方块常量(54~62)与 WORLD_W/WORLD_D/WORLD_H ·
     scene-kit.js 的 SceneKit(fill/tree/rand/heightAt 高度场) ·
     voxel.js 的 setBlockRaw/getBlock · prefab-kit.js 的 PrefabKit
     (under-room/mound 行, 2026-11-12 P1 收编: 神殿室/雪屋室/巢穴丘几何)
   可测性: 零 THREE·零 DOM·有单测(test/adventure-maps-core.test.js,
     vm 装真引擎件直测, 建场确定性对着真散布函数逐字节断言)
   ============================================================ */

/* ============================================================
   图常量 — 每图结构坐标/巢穴池/门位/散布盐的唯一权威
   (ADV_MAPS 行的 nests/gates/witchHut 从这里派生同引用, 坐标不在
   两处写; 布局口径: 〔世界边界·T8〕回程门挪到面向 home 的那条图缘
   (沙漠北缘/雪原南缘/沼泽东缘, 拍板 8——罗盘核对: home 北缘通雪原
   ⇒ 雪原门开南缘, home 南缘通沙漠 ⇒ 沙漠门开北缘, home 西缘通沼泽
   ⇒ 沼泽门开东缘); gate.face=门贴缘朝向唯一权威(落点内向向量与门体
   平面朝向都从它派生, 见 ADV_GATE_FACE/advMapArriveAt), 落点=回程门
   内侧 2.5 格面朝图内; 远征图无床无熔炉, 死了回家 §2.2
   〔world-tuning·W1c-05〕坐标字段装载期派生(蓝本 §4.9): 三图 gate 改读
   ADV_EDGE_GEOM.expeditionGates(边缘几何权威 expedition 节, 与 home 门
   同一条重锚规则: 离边距离不变、沿边 + o——160² 派生=旧字面量逐值,
   T8 门位与快照锁零漂移); POI 坐标表经 advShift/advShiftAll 只平移点名
   坐标字段(r/trapY/kinds/salt 等非坐标不动, 逐字段显式硬要求), 本文件
   排在 adventure-core.js 之后, 装载期常量已就绪)
   ============================================================ */
const ADV_DESERT = {/* 黄沙沙漠: 沙丘地形 + 砂岩神殿 + 绿洲 + 尸壳替换僵尸 */
  gate: ADV_EDGE_GEOM.expeditionGates.desert, /* 回程门框位(〔世界边界·T8〕挪北缘,
      home 在沙漠图北方; z 平面门, 门体壳经 advPortalFrame 建, 此处只登记;
      W1c-05 改边缘几何权威派生: 160²=(58,3) north 同旧字面量) */
  temple: advShift({cx: 64, cz: 40, r: 7, trapY: 24}, ['cx'], ['cz']), /* 沙漠神殿: 砂岩空心金字塔(塔内可入) +
      地下宝箱室; trapY=可疑地板层(室内地表 y24 中央 2×2 砂岩显眼底板, 踩塌入口
      ——审查修复 P1: 埋两层沙下孩子踩不到, 改室内可见可踩; 运行时机制在壳层;
      r/trapY 非坐标不平移) */
  oasis: advShiftAll([ /* 小绿洲水泊: 水面齐 y24, 沙岸环绕 */
    {cx: 28, cz: 92, r: 5},
    {cx: 98, cz: 96, r: 4},
  ], ['cx'], ['cz']), /* r 非坐标不平移 */
  nests: advShiftAll([ /* 巢穴池(替换语义: zombie 位→husk, 票据 T4 红线) */
    {x: 24, z: 28, kinds: ['husk', 'skeleton', 'creeper']},
    {x: 100, z: 56, kinds: ['husk', 'creeper', 'skeleton']},
    {x: 44, z: 108, kinds: ['husk', 'skeleton', 'creeper']},
  ], ['x'], ['z']), /* kinds 非坐标不平移 */
  salt: 6201, /* 本图散布盐(与别图/别类散布分层, 互不踩) */
};

const ADV_SNOW = {/* 白雪雪原: 雪堆地形 + 冰面湖 + 雪屋 + 流浪者替换骷髅 */
  gate: ADV_EDGE_GEOM.expeditionGates.snow, /* 回程门框位(〔世界边界·T8〕挪南缘:
      home 在雪原图南方; z 平面门; W1c-05 改边缘几何权威派生: 160²=(58,155) south 同旧字面量) */
  hut: advShift({cx: 40, cz: 40, r: 4}, ['cx'], ['cz']), /* 雪屋: 雪块圆顶(球半径 4) + 地下宝箱室(r 不平移) */
  lakes: advShiftAll([ /* 冰封小湖: 冰面 + 冰下水体 */
    {cx: 92, cz: 28, r: 8},
    {cx: 26, cz: 100, r: 6},
  ], ['cx'], ['cz']), /* r 不平移 */
  nests: advShiftAll([ /* 巢穴池(替换语义: skeleton 位→stray) */
    {x: 28, z: 60, kinds: ['stray', 'zombie', 'creeper']},
    {x: 96, z: 86, kinds: ['stray', 'creeper', 'zombie']},
    {x: 62, z: 16, kinds: ['stray', 'zombie', 'creeper']},
  ], ['x'], ['z']), /* kinds 不平移 */
  salt: 6301,
};

const ADV_SWAMP = {/* 青苔沼泽: 平地浅水洼 + 垂藤橡树 + 沼骸替换骷髅 + 女巫小屋 */
  gate: ADV_EDGE_GEOM.expeditionGates.swamp, /* 回程门框位(〔世界边界·T8〕挪东缘:
      home 在沼泽图东方; x 平面门(门面法线 ±x, 内口 4×5 在 x=px 单平面)——
      「内侧 2.5 格面朝图内」字面成立的唯一几何, 门体壳经 advPortalFrameX 建,
      world-edge-t8-plan §2 T8-C; W1c-05 改边缘几何权威派生: 160²=(154,70) east 同旧字面量) */
  hut: advShift({x: 90, z: 42}, ['x'], ['z']), /* 女巫小屋: 高脚木屋(原木柱脚+木板屋体), witch 常驻位 */
  pools: advShiftAll([ /* 浅水洼: 水面齐 y24 可趟, 泥岸环绕 */
    {cx: 22, cz: 26, r: 4},
    {cx: 68, cz: 34, r: 5},
    {cx: 30, cz: 92, r: 4},
    {cx: 102, cz: 96, r: 5},
    {cx: 48, cz: 58, r: 3},
  ], ['cx'], ['cz']), /* r 不平移 */
  nests: advShiftAll([ /* 巢穴池(替换语义: skeleton 位→bogged; slime 不入巢池——设计 §3 口径
      「史莱姆=夜间水边专属」, 白天巢穴不刷, 审查修复 P3) */
    {x: 22, z: 58, kinds: ['bogged', 'zombie', 'zombie']},
    {x: 98, z: 68, kinds: ['bogged', 'zombie', 'bogged']},
  ], ['x'], ['z']), /* kinds 不平移 */
  salt: 6401,
};

/* ============================================================
   建场函数族 — 确定性(散布散列, 零 Math.random; W1c-05 起 POI 锚定掷点
   走 advContentRand 内容坐标、heightAt 噪声传 org=ADV_O, 160² 逐值恒等),
   两次建场 worldCells 逐字节一致(单测红线); 门体不在建场内
   (T7 壳经 advPortalFrame 建, 建场只保证门位区压平净空)
   ============================================================ */

/* 参数化巢穴丘(advBuildNest 同形状, 方块随图换): top=丘体方块,
   rock=点缀方块——desert 沙+砂岩 / snow 雪块+石头 / swamp 泥+苔石
   (与 home 巢同观感)。kinds 池在图常量 nests 里, 刷怪归壳(T6)。
   2026-11-12 P1 薄壳化: 形与掷点判据归 PrefabKit 'mound' 行(签名/调用点
   不动, 缺省盐 5102=三图口径); 〔W1c-05〕掷点喂 v.org=ADV_O(蓝本 §4.5(b)):
   丘体点缀掷点吃内容坐标, 160²(o=0)逐值恒等旧口径 */
function advMapNest(n, top, rock) {
  PrefabKit.place('mound', n.x, ADV_GROUND, n.z, {top, rock, org: ADV_O});
}

/* 〔world-tuning·W1c-05〕远征三图新区斜坡形屏障(纯函数, 蓝本 §4.9): 三图没有
   边缘带, 新区 = 内容核之外到世界缘——不分带为定稿(U3+U4 合稿 §2.7),
   斜坡屏障只跟 rimW / rimH 两个槽(W4-03 屏障完整形态三新槽不进三图),
   地形只加一项斜坡形屏障: 到世界缘的距离 e < ADV_NEWLAND.rimW
   的格抬升 round(ADV_NEWLAND.rimH × (1 − e / rimW))——贴缘 = rimH, 向内线性
   落 0(斜坡可爬不造断崖; rimW ≥ 2·rimH 的坡度红线在斜坡形下仍成立)。
   四向各自计算取 max(角侧交叠不因双侧降高, advNewlandRim 同款纪律)。
   门区归零: 回程门压平圆(gateFlat, 各图 flats 首项同形——gate 派生后自动
   协变)内归零, 门口走廊不砌墙。160² 守卫: 仅 ADV_O.x > 0 生效——160² 全域
   恒 0(七场景快照锁零漂移是硬线); gateFlat 缺省不判(调用方三图都传) */
function advMapRimH(x, z, gateFlat) {
  if (ADV_O.x <= 0) return 0; /* 160² 守卫: 零偏移档全域恒 0(快照锁零漂移) */
  const w = ADV_NEWLAND.rimW; const h = ADV_NEWLAND.rimH;
  /* 门区压平圆内归零(先判): 圆心/半径吃派生 gate, 世界坐标自动协变 */
  if (gateFlat && Math.hypot(x - gateFlat.cx, z - gateFlat.cz) <= gateFlat.r) return 0;
  const eW = x; const eE = (WORLD_W - 1) - x; /* 到世界缘距离: 西/东向 */
  const eN = z; const eS = (WORLD_D - 1) - z; /* 北/南向 */
  let r = 0;
  if (eW < w) r = Math.max(r, Math.round(h * (1 - eW / w)));
  if (eE < w) r = Math.max(r, Math.round(h * (1 - eE / w)));
  if (eN < w) r = Math.max(r, Math.round(h * (1 - eN / w)));
  if (eS < w) r = Math.max(r, Math.round(h * (1 - eS / w)));
  return r;
}

/* ---------- 黄沙沙漠 ---------- */

function advDesertFlats() {/* 压平区清单: 回程门/神殿/绿洲/巢穴(Snow/swamp 同款手法)。
    注: 三图 Flats/Blocked 族同构**有意保留**(审查修复 S3 备案)——各自禁区构成不同
    (神殿+绿洲 vs 雪屋+冰湖 vs 小屋+水洼), 逐图显式列举比抽象成配置表更可读,
    与 adventure-core 建场族的显式先例同法; 公共子句已抽 advGateZoneBlocked */
  const f = [
    {cx: ADV_DESERT.gate.px + 2, cz: ADV_DESERT.gate.pz, r: 12}, /* 门区+落点开阔带 */
    {cx: ADV_DESERT.temple.cx, cz: ADV_DESERT.temple.cz, r: 18},
  ];
  for (const o of ADV_DESERT.oasis) f.push({cx: o.cx, cz: o.cz, r: o.r + 3});
  for (const n of ADV_DESERT.nests) f.push({cx: n.x, cz: n.z, r: 6});
  return f;
}

function advDesertTerrain() {/* 沙丘地层: heightAt 幅度 2 起伏 + 九成沙面/零星砂岩露头
    (~6%, 审查修复 P5: 露头 11% 挤占沙面至 87.5% 低于 spec 九成红线)
    + 砂岩垫层 3 格 + 绿洲水泊(压平区内水面齐 y24, home 湖同款)。
    门区+落点走廊强制沙面(砂岩露头散布不进门位——门体的落位前提)。
    〔W1c-05〕heightAt 传 org=ADV_O(噪声吃内容坐标, 压平圆仍世界坐标) +
    露头掷点改 advContentRand(内容坐标化, 160² 恒等) + 新区斜坡形屏障项
    (advMapRimH, 门区压平圆内归零) */
  const gt = ADV_DESERT.gate;
  const inGateZone = (x, z) => x >= gt.px - 2 && x <= gt.px + 7 && z >= gt.pz - 2 && z <= gt.pz + 9;
  const flats = advDesertFlats(); /* 压平圆世界坐标表(跟平移后的表自动协变), 首项=门区圆 */
  const opts = {salt: ADV_DESERT.salt, amp: 2, base: 0, flats, org: ADV_O};
  for (let x = 0; x < WORLD_W; x++) {
    for (let z = 0; z < WORLD_D; z++) {
      const top = ADV_GROUND + SceneKit.heightAt(x, z, opts) + advMapRimH(x, z, flats[0]);
      for (let y = 0; y <= top - 4; y++) setBlockRaw(x, y, z, 3);
      for (let y = top - 3; y < top; y++) setBlockRaw(x, y, z, B_SANDSTONE);
      const bare = !inGateZone(x, z) && advContentRand(x, z, ADV_DESERT.salt + 1) > 0.94;
      setBlockRaw(x, top, z, bare ? B_SANDSTONE : 8);
    }
  }
  for (const o of ADV_DESERT.oasis) {/* 绿洲: 湖心水+沙底, 沙岸环绕 */
    for (let dx = -o.r; dx <= o.r; dx++) {
      for (let dz = -o.r; dz <= o.r; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > o.r) continue;
        const x = o.cx + dx; const z = o.cz + dz;
        if (d < o.r - 1.2) {
          setBlockRaw(x, ADV_GROUND, z, B_WATER);
          setBlockRaw(x, ADV_GROUND - 1, z, 8);
        } else {
          setBlockRaw(x, ADV_GROUND, z, 8);
          setBlockRaw(x, ADV_GROUND - 1, z, 8);
        }
      }
    }
  }
}

function advDesertTemple() {/* 沙漠神殿: 砂岩**空心**金字塔(MC 原版口径——塔内可入,
    北面 2×2 门洞)+南面外楼梯 + 地下宝箱室(B_CHEST 接大宝箱阶梯) + 可疑地板
    (室内地面中央 2×2 砂岩显眼底板, 踩塌滑落入口——MC TNT 陷阱的儿童版,
    附录 B #5: 无爆炸无致死; 运行时踩塌机制在壳层, 审查修复 P1) + 东侧出路
    楼梯(矿坑 1 格级教训, 不困人) */
  const t = ADV_DESERT.temple;
  /* 地下宝箱室 7×7×4(先掏, 金字塔再压顶)——几何收编 PrefabKit 'under-room'
     神殿款(2026-11-12 P1, 零行为变更): 锚=室心地表格(t.cx, ADV_GROUND, t.cz),
     floorDy=−7; 可疑地板 y 行内从室顶+地表关系派生(=t.trapY 24), 图常量
     trapY 仍是壳层踩塌判据(advTempleTrap*)的权威, 零触碰 */
  PrefabKit.place('under-room', t.cx, ADV_GROUND, t.cz, {
    half: 3, cavH: 4, floorDy: -7, shaft: 2, trap: true, torches: 'pair',
    exit: {steps: 7, width: 3, capSwap: true, landing: true},
    mat: B_SANDSTONE,
  });
  /* 金字塔 8 级(底 15×15 → 顶尖 1×1), 塔底 y25 起于地表 y24 之上——**每级只砌
      外圈 1 格厚**(空心, 塔内可站人); 北面塔脚留 2×2 门洞(lv0~1 跳过——南面有
      外楼梯、东侧有出路楼梯, 门开北面互不打架) */
  for (let lv = 0; lv <= 7; lv++) {
    const r = t.r - lv;
    const y = ADV_GROUND + 1 + lv;
    for (let x = t.cx - r; x <= t.cx + r; x++) {
      for (let z = t.cz - r; z <= t.cz + r; z++) {
        const onRing = x === t.cx - r || x === t.cx + r || z === t.cz - r || z === t.cz + r;
        if (!onRing) continue; /* 空心: 只砌外圈 */
        const isDoor = lv <= 1 && z === t.cz - t.r && x >= t.cx - 1 && x <= t.cx;
        if (isDoor) continue; /* 北门 2 宽 × 2 高 */
        setBlockRaw(x, y, z, B_SANDSTONE);
      }
    }
  }
  /* 南面外楼梯: 2 宽台阶嵌塔身(y26→y32, 顶与塔尖 y32 平步相接, 相邻高差 1) */
  for (let i = 0; i <= 6; i++) {
    SceneKit.fill(t.cx - 1, ADV_GROUND + 2 + i, t.cz + t.r - i, t.cx, ADV_GROUND + 2 + i, t.cz + t.r - i, B_SANDSTONE);
  }
}

function advGateZoneBlocked(gate, x, z) {/* 门区植被禁区子句(审查修复 S3 抽取: 三图 Blocked
    逐字重复的公共判定——门体包围盒外扩 10, 与建场门位压平净空同宽) */
  return Math.abs(x - gate.px - 2) <= 10 && Math.abs(z - gate.pz) <= 10;
}

function advDesertBlocked(x, z) {/* 植被禁区: 门区/神殿(含楼梯出口)/绿洲/巢穴 */
  const d = ADV_DESERT;
  if (advGateZoneBlocked(d.gate, x, z)) return true;
  if (Math.abs(x - d.temple.cx) <= d.temple.r + 2 && Math.abs(z - d.temple.cz) <= d.temple.r + 2) return true;
  for (const o of d.oasis) if (Math.hypot(x - o.cx, z - o.cz) <= o.r + 2) return true;
  for (const n of d.nests) if (Math.hypot(x - n.x, z - n.z) < 6) return true;
  return false;
}

function advDesertPlants() {/* 仙人掌 2-3 高柱 + 枯灌木散布(确定性, 只长
    沙面——列顶 getBlock 判定, 砂岩露头/水泊/结构天然排除) */
  const d = ADV_DESERT;
  for (let x = 2; x < WORLD_W - 2; x++) {
    for (let z = 2; z < WORLD_D - 2; z++) {
      if (advDesertBlocked(x, z)) continue;
      const r = advContentRand(x, z, d.salt + 2); /* W1c-05 掷点吃内容坐标 */
      if (r <= 0.988) continue;
      const y = groundTop(x, z);
      if (getBlock(x, y, z) !== 8) continue; /* 只长沙面 */
      if (r > 0.995) {/* 仙人掌柱(~0.5% 列) */
        const h = 2 + (advContentRand(x, z, d.salt + 3) > 0.5 ? 1 : 0); /* W1c-05 内容坐标化 */
        for (let i = 1; i <= h; i++) setBlockRaw(x, y + i, z, B_CACTUS);
      } else {/* 枯灌木(~0.7% 列) */
        setBlockRaw(x, y + 1, z, B_DEAD_BUSH);
      }
    }
  }
}

function advDesertBuild() {/* 沙漠建场总装 */
  advDesertTerrain();
  advDesertTemple();
  for (const n of ADV_DESERT.nests) advMapNest(n, 8, B_SANDSTONE);
  advDesertPlants();
}

/* ---------- 白雪雪原 ---------- */

function advSnowFlats() {/* 压平区: 回程门/雪屋/冰湖/巢穴 */
  const f = [
    {cx: ADV_SNOW.gate.px + 2, cz: ADV_SNOW.gate.pz, r: 12},
    {cx: ADV_SNOW.hut.cx, cz: ADV_SNOW.hut.cz, r: 12},
  ];
  for (const l of ADV_SNOW.lakes) f.push({cx: l.cx, cz: l.cz, r: l.r + 3});
  for (const n of ADV_SNOW.nests) f.push({cx: n.x, cz: n.z, r: 6});
  return f;
}

function advSnowTerrain() {/* 雪堆地层: heightAt 幅度 2 起伏 + 全铺雪覆草 +
    冰封小湖(冰面 y24 + 冰下 2 格水 + 泥底; 湖岸雪覆草——雪原一切雪白)。
    〔W1c-05〕heightAt 传 org=ADV_O(噪声吃内容坐标) + 新区斜坡形屏障项
    (advMapRimH, 门区压平圆内归零) */
  const flats = advSnowFlats(); /* 压平圆世界坐标表(自动协变), 首项=门区圆 */
  const opts = {salt: ADV_SNOW.salt, amp: 2, base: 0, flats, org: ADV_O};
  for (let x = 0; x < WORLD_W; x++) {
    for (let z = 0; z < WORLD_D; z++) {
      const top = ADV_GROUND + SceneKit.heightAt(x, z, opts) + advMapRimH(x, z, flats[0]);
      for (let y = 0; y <= top - 5; y++) setBlockRaw(x, y, z, 3);
      for (let y = top - 4; y < top; y++) setBlockRaw(x, y, z, 2);
      setBlockRaw(x, top, z, B_SNOWY_GRASS);
    }
  }
  for (const l of ADV_SNOW.lakes) {
    for (let dx = -l.r; dx <= l.r; dx++) {
      for (let dz = -l.r; dz <= l.r; dz++) {
        if (Math.hypot(dx, dz) > l.r - 1.2) continue; /* 冰面内圈 */
        const x = l.cx + dx; const z = l.cz + dz;
        setBlockRaw(x, ADV_GROUND, z, B_ICE);
        setBlockRaw(x, ADV_GROUND - 1, z, B_WATER);
        setBlockRaw(x, ADV_GROUND - 2, z, B_WATER);
        setBlockRaw(x, ADV_GROUND - 3, z, 2); /* 泥底 */
      }
    }
  }
}

function advSnowHut() {/* 雪屋: 雪块圆顶(球壳 r4, 室内掏空) + 南门洞 + 地下宝箱室
    (屋内雪面挖开即入——雪块硬度 0.2, 儿童三四下; 宝箱+火把+东侧出路楼梯) */
  const h = ADV_SNOW.hut;
  for (let dx = -4; dx <= 4; dx++) {
    for (let dy = 0; dy <= 4; dy++) {
      for (let dz = -4; dz <= 4; dz++) {
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const x = h.cx + dx; const y = ADV_GROUND + dy; const z = h.cz + dz;
        if (d >= 3 && d <= 4) setBlockRaw(x, y, z, B_SNOW);
        else if (d < 3 && dy > 0) setBlockRaw(x, y, z, 0); /* 室内净空 */
      }
    }
  }
  SceneKit.fill(h.cx - 1, ADV_GROUND + 1, h.cz + h.r, h.cx, ADV_GROUND + 2, h.cz + h.r, 0); /* 门洞朝南 2×2 */
  /* 地下宝箱室 5×5×3(y19~21)——几何收编 PrefabKit 'under-room' 雪屋款
     (2026-11-12 P1, 零行为变更): 缺省形即雪屋安全款(室 5×5/腔 3/单火把/
     出路 6 步 1 宽), 锚=室心地表格(h.cx, ADV_GROUND, h.cz), floorDy=−6 */
  PrefabKit.place('under-room', h.cx, ADV_GROUND, h.cz, {mat: B_SNOW});
}

function advSnowBlocked(x, z) {/* 植被禁区: 门区/雪屋(含出路外延)/冰湖/巢穴 */
  const d = ADV_SNOW;
  if (advGateZoneBlocked(d.gate, x, z)) return true;
  if (Math.abs(x - d.hut.cx) <= d.hut.r + 9 && Math.abs(z - d.hut.cz) <= d.hut.r + 3) return true;
  for (const l of d.lakes) if (Math.hypot(x - l.cx, z - l.cz) <= l.r + 2) return true;
  for (const n of d.nests) if (Math.hypot(x - n.x, z - n.z) < 6) return true;
  return false;
}

function advSnowScatter() {/* 云杉 ~22(候选按散列值排序取前 N, advTreeSpots 同法
    ——空间无偏) + 雪堆点缀(单块雪, 挖掉得雪球=雪仗弹药)。
    注: 「cands→sort→slice(0,N)」三处同构**有意保留**(审查修复 S3 备案)——散布
    门类(树/兰花/枯灌木)各自 blocker 与密度不同, 抽公共 helper 反而藏起差异,
    与 adventure-core advTreeSpots 先例同法 */
  const d = ADV_SNOW;
  const cands = [];
  for (let x = 2; x < WORLD_W - 2; x++) {
    for (let z = 2; z < WORLD_D - 2; z++) {
      if (advSnowBlocked(x, z)) continue;
      const r = advContentRand(x, z, d.salt + 4); /* W1c-05 掷点吃内容坐标 */
      if (r > 0.996) cands.push({x, z, r});
      /* 雪堆点缀 ~1.5% 列: 只长雪覆草上 */
      if (r > 0.985 && r <= 0.996) {
        const y = groundTop(x, z);
        if (getBlock(x, y, z) === B_SNOWY_GRASS) setBlockRaw(x, y + 1, z, B_SNOW);
      }
    }
  }
  cands.sort((a, b) => (a.r - b.r) || (a.x - b.x) || (a.z - b.z));
  for (const cd of cands.slice(0, 22)) {
    const y = groundTop(cd.x, cd.z);
    /* 云杉=锥冠家族换盐(2026-11-12 收编, 盐 ADV_SNOW.salt+5 同形零变更) */
    if (getBlock(cd.x, y, cd.z) === B_SNOWY_GRASS) SceneKit.pine(cd.x, y + 1, cd.z, ADV_SNOW.salt + 5);
  }
}

function advSnowBuild() {/* 雪原建场总装 */
  advSnowTerrain();
  advSnowHut();
  for (const n of ADV_SNOW.nests) advMapNest(n, B_SNOW, 3);
  advSnowScatter();
}

/* ---------- 青苔沼泽 ---------- */

function advSwampTerrain() {/* 沼泽地层: 平地草/泥/石(home 口径, 无丘——票据
    只给沙丘/雪堆轻用高度场) + 浅水洼(水面齐 y24 可趟+泥底) + 泥岸环绕。
    〔W1c-05〕新区斜坡形屏障项: 地表 top 改 ADV_GROUND + advMapRimH(无高度场,
    唯屏障一项; 门区压平圆同 gate.px+2 禁区判据口径, gate 派生自动协变)——
    160² 守卫恒 0, 逐字节不变 */
  const gateFlat = {cx: ADV_SWAMP.gate.px + 2, cz: ADV_SWAMP.gate.pz, r: 12};
  for (let x = 0; x < WORLD_W; x++) {
    for (let z = 0; z < WORLD_D; z++) {
      const top = ADV_GROUND + advMapRimH(x, z, gateFlat);
      for (let y = 0; y <= top - 5; y++) setBlockRaw(x, y, z, 3);
      for (let y = top - 4; y < top; y++) setBlockRaw(x, y, z, 2);
      setBlockRaw(x, top, z, 1);
    }
  }
  for (const p of ADV_SWAMP.pools) {
    for (let dx = -p.r - 1; dx <= p.r + 1; dx++) {
      for (let dz = -p.r - 1; dz <= p.r + 1; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > p.r + 1.2) continue;
        const x = p.cx + dx; const z = p.cz + dz;
        if (d < p.r - 0.5) {/* 洼心: 水 + 泥底 */
          setBlockRaw(x, ADV_GROUND, z, B_WATER);
          setBlockRaw(x, ADV_GROUND - 1, z, 2);
        } else {/* 泥岸 */
          setBlockRaw(x, ADV_GROUND, z, 2);
        }
      }
    }
  }
}

function advSwampHut() {/* 女巫小屋(MC 沼泽小屋同款位): 高脚木屋——几何已收编
    PrefabKit(蓝图件库 P0: stilt-hut 缺省 v=沼泽款现值, 等价迁移零行为变更);
    witch 常驻位在图常量(ADV_SWAMP.hut), spawn 归壳 T6; 植被禁区(advSwampBlocked
    含小屋+台阶盒)与台阶走向是落位政策, 留壳不进 kit */
  const h = ADV_SWAMP.hut;
  PrefabKit.place('stilt-hut', h.x, ADV_GROUND, h.z);
}

function advSwampBlocked(x, z) {/* 植被禁区: 门区/小屋(含台阶)/水洼(+泥岸)/巢穴 */
  const d = ADV_SWAMP;
  if (advGateZoneBlocked(d.gate, x, z)) return true;
  if (Math.abs(x - d.hut.x) <= 6 && Math.abs(z - d.hut.z) <= 8) return true;
  for (const p of d.pools) if (Math.hypot(x - p.cx, z - p.cz) <= p.r + 2) return true;
  for (const n of d.nests) if (Math.hypot(x - n.x, z - n.z) < 6) return true;
  return false;
}

function advSwampScatter() {/* 垂藤橡树 ~18(SceneKit.tree 橡树形; 垂藤从简——
    暗绿观感由 T6 调色板氛围补) + 兰花散布(沼泽唯一产地, 只长草上)。
    〔W1c-05〕候选掷点改 advContentRand(内容坐标化, 160² 恒等) + 橡树树家族
    调用传 org=ADV_O(干高散列吃内容坐标, 盐缺省口径不变) */
  const d = ADV_SWAMP;
  const cands = [];
  for (let x = 2; x < WORLD_W - 2; x++) {
    for (let z = 2; z < WORLD_D - 2; z++) {
      if (advSwampBlocked(x, z)) continue;
      const r = advContentRand(x, z, d.salt + 4); /* W1c-05 掷点吃内容坐标 */
      if (r > 0.997) cands.push({x, z, r});
      if (r > 0.99 && r <= 0.997) {/* 兰花 ~0.7% 列 */
        const y = groundTop(x, z);
        if (getBlock(x, y, z) === 1) setBlockRaw(x, y + 1, z, B_ORCHID);
      }
    }
  }
  cands.sort((a, b) => (a.r - b.r) || (a.x - b.x) || (a.z - b.z));
  for (const cd of cands.slice(0, 18)) {
    const y = groundTop(cd.x, cd.z);
    /* org=ADV_O(W1c-05): 干高 hashRand 吃内容坐标; 第 4 参盐仍缺省(undefined=旧口径) */
    if (getBlock(cd.x, y, cd.z) === 1) SceneKit.tree(cd.x, y + 1, cd.z, undefined, ADV_O);
  }
}

function advSwampBuild() {/* 沼泽建场总装 */
  advSwampTerrain();
  advSwampHut();
  for (const n of ADV_SWAMP.nests) advMapNest(n, 2, 14); /* 泥丘+苔石(home 巢同款) */
  advSwampScatter();
}

/* ============================================================
   地图注册表 — 每图一行, 五件套(调色板/专属怪/唯一结构/专属资源/
   门位)齐活才算一张图(设计稿 §2.1); 壳 T6 按行换池/换天/换名。
   调色板四元组是每图美术基准: T6 applyMapPalette 消费水/天, 地表/
   植被色由方块自带(登记为辨识度基准, 与设计稿 §2.1 表一一对应)。
   ============================================================ */
const ADV_MAPS = [
  Object.assign({/* home: 并入 ADV_HOME_ROW 的 id/nests/nightPool(同一引用不复制,
     巢穴池/夜怪池缺省即本图, T2 通道; 建场仍 advBuildWorld, 布局重排归 T5) */
    name: '家园草原', hud: '🏡 家园草原',
    palette: {/* 草绿/橡树/常规蓝/常规天(§2.1) */
      ground: [0.43, 0.74, 0.34], flora: [0.20, 0.50, 0.22],
      water: [0.25, 0.45, 0.85], sky: [0.56, 0.78, 1.00],
    },
    build: advBuildWorld,
    gates: [ /* 〔世界边界·T9〕home 三扇门阵退役(拍板 7: 边缘传送是去远征图的
       唯一入口)——数据源摘除后本行恒空数组: 壳 advGatesBuild/advGateAt 对空表
       天然零命中(查表机制保留, 远征图回程门仍走同一份); 回家落点权威改由
       ADV_HOME_EDGE_GATES/advHomeArriveGate 承担(见 advMapArriveAt 下方)。
       屋东 T5 广场(圆石铺装)是家园地标不是门阵附属——保留, q16 visit_plaza
       触发矩形与建场避让照旧消费 */
    ],
    livestock: 'herds', /* 四畜全套留 home(设计稿 §10 拍板⑤) */
  }, ADV_HOME_ROW),
  {
    id: 'desert', name: '黄沙沙漠', hud: '🏜️ 黄沙沙漠',
    palette: {/* 沙色/仙人掌绿/绿洲青/暖黄天(§2.1: 沙 #86,0.80,0.55) */
      ground: [0.86, 0.80, 0.55], flora: [0.29, 0.53, 0.22],
      water: [0.30, 0.60, 0.65], sky: [0.90, 0.82, 0.62],
    },
    build: advDesertBuild,
    nests: ADV_DESERT.nests,
    nightPool: [['husk', 2], ['creeper', 1], ['spider', 1]], /* home 夜池 zombie 位→husk */
    gates: [{to: 'home', px: ADV_DESERT.gate.px, pz: ADV_DESERT.gate.pz,
      face: ADV_DESERT.gate.face}], /* face 随图常量派生(〔世界边界·T8〕单一权威不复制) */
    livestock: 'none',
  },
  {
    id: 'snow', name: '白雪雪原', hud: '🌨️ 白雪雪原',
    palette: {/* 雪白/云杉深绿/冰面淡蓝/冷白天(§2.1) */
      ground: [0.93, 0.95, 0.98], flora: [0.14, 0.34, 0.20],
      water: [0.63, 0.78, 0.94], sky: [0.80, 0.87, 0.96],
    },
    build: advSnowBuild,
    nests: ADV_SNOW.nests,
    nightPool: [['stray', 2], ['zombie', 1], ['creeper', 1]], /* 主角换流浪者 */
    gates: [{to: 'home', px: ADV_SNOW.gate.px, pz: ADV_SNOW.gate.pz,
      face: ADV_SNOW.gate.face}], /* face 随图常量派生(〔世界边界·T8〕单一权威不复制) */
    livestock: 'none',
  },
  {
    id: 'swamp', name: '青苔沼泽', hud: '🌿 青苔沼泽',
    palette: {/* 沼泽草绿/垂藤暗绿/灰绿水/灰蒙天(§2.1, 草色 MC #4c763c 口径) */
      ground: [0.30, 0.46, 0.24], flora: [0.16, 0.36, 0.16],
      water: [0.35, 0.48, 0.42], sky: [0.62, 0.66, 0.64],
    },
    build: advSwampBuild,
    nests: ADV_SWAMP.nests,
    nightPool: [['bogged', 2], ['zombie', 1], ['slime', 1]], /* 沼骸主角+史莱姆夜池 */
    gates: [{to: 'home', px: ADV_SWAMP.gate.px, pz: ADV_SWAMP.gate.pz,
      face: ADV_SWAMP.gate.face}], /* face 随图常量派生(〔世界边界·T8〕单一权威不复制) */
    livestock: 'none',
    witchHut: {x: ADV_SWAMP.hut.x, z: ADV_SWAMP.hut.z}, /* 女巫小屋常驻标记(T6 壳 spawn 消费) */
  },
];

/* ============================================================
   政策纯函数段 — 切图时序的判定核心(设计稿 §4), 依赖全注入
   ============================================================ */

/* 门解锁的任务档 counts 键(§10 拍板③: 解锁账进任务档, 与任务成就同源;
   点亮仪式/解锁链 home→desert→snow→swamp 归 T8) */
const ADV_UNLOCK_KEYS = {desert: 'unlockedDesert', snow: 'unlockedSnow', swamp: 'unlockedSwamp'};

/* 门解锁判定: home 恒开(出生图); 远征图看任务档 counts 键真值
   (T8 点亮仪式置 1; 缺键/0/undefined = 门面熄灭+锁定话术) */
function advMapUnlocked(mapId, counts) {
  if (mapId === 'home') return true;
  const k = ADV_UNLOCK_KEYS[mapId];
  return !!(k && counts && counts[k]);
}

/* 边缘传送方向映射(〔世界边界·T8〕拍板 5 唯一权威): home 触发线方向 →
    目的图/维度(北=雪原/南=沙漠/西=沼泽, 罗盘核对见图常量段头注;
    east=town=T-SEAM-02 必需件——门口缝进 town 维度, ADR-0011 决策 2) */
const ADV_EDGE_DIR_MAP = {north: 'snow', south: 'desert', west: 'swamp', east: 'town'};

/* 边缘传送解锁派生(复用不绕过): 触发线方向 → 目的图 → advMapUnlocked——
    home 恒开/缺键全锁语义自动继承; east 查表得 'town' 但 town 无解锁键
    (ADV_UNLOCK_KEYS 不收 town)→派生恒 false——恒开放在 AC advEdgeOpenDir
    east 短路, 不经本派生(T-SEAM-02, ADR-0011 决策 3)。AC 侧 advEdgeOpenDir
    (单一开放判据)消费本函数; 分向解锁: 北随 snow/南随 desert/西随 swamp——
    解锁链逐图(q16 广场→desert/q19 神殿→snow/q22 雪屋→swamp), T9 后边缘
    传送是唯一入口, 三向一体会锁死任务链 */
function advEdgeDirUnlocked(dir, counts) {
  return advMapUnlocked(ADV_EDGE_DIR_MAP[dir], counts);
}

/* 结构宝箱坐标 → 探宝型任务计数键(T8): 三座结构的建场宝箱各记一键
   (chest_temple/chest_igloo/chest_witch), 图+坐标双重判定(坐标与建场函数
   同源常量)——他图同坐标/玩家自放的箱子/结构邻格返 null(防「带箱远征」
   与「挖坑埋箱冒名」的 cheese, 探宝要探真结构)。den 行=巢穴副本宝箱室
   (den-nest-design D11/D12, 坐标与 advDenBuild 同源 ADV_DEN.chest;
   mapId 实参是场景键 advSceneKey()——副本期间 advMap 保持主世界图)。
   D19 起 den 键的计数在打碎侧(小宝箱可敲不可开, 壳层 onLootChestBreak
   消费); 其余三结构仍是 B_CHEST 开箱计数, 双判定防冒名语义不变) */
function advMapChestKey(mapId, x, y, z) {
  if (mapId === 'desert' && x === ADV_DESERT.temple.cx && y === 20 && z === ADV_DESERT.temple.cz) {
    return 'chest_temple';
  }
  if (mapId === 'snow' && x === ADV_SNOW.hut.cx && y === 20 && z === ADV_SNOW.hut.cz) {
    return 'chest_igloo';
  }
  if (mapId === 'swamp' && x === ADV_SWAMP.hut.x && y === ADV_GROUND + 4 && z === ADV_SWAMP.hut.z) {
    return 'chest_witch';
  }
  if (mapId === 'den' && x === ADV_DEN.chest.x && y === ADV_DEN.chest.y && z === ADV_DEN.chest.z) {
    return 'chest_den';
  }
  return null;
}

const ADV_GATE_HOLD_T = 2; /* 门面站桩秒数(§4.1: MC 4s 减半防幼儿失耐心, 全程可反悔) */

/* 站桩步进(advNestStep/advNightStep 同构: 状态进 → {t, fire} 出):
   s 为秒累计, inGate 为本帧是否在门面内(advInPortal 判定, 壳喂),
   dt 为帧间隔。走出门面即刻归零(可反悔, MC 下界门口径); 站满 2s 发
   传送令并归零(遮罩与冷却归壳层, 冷却复用 ADV_PORTAL.cd) */
function advGateHoldStep(s, inGate, dt) {
  if (!inGate) return {t: 0, fire: false};
  const nt = s + dt;
  if (nt < ADV_GATE_HOLD_T) return {t: nt, fire: false};
  return {t: 0, fire: true};
}

/* 门贴缘朝向 → 落点几何口径(〔世界边界·T8〕唯一权威, advMapArriveAt 消费):
    cx/cz=门心相对 gate.px/pz 的偏移(z 平面门(face north/south)内口 x 跨
    ADV_PORTAL.w 取中 → px+2.5, 门面单 z 平面取中 → pz+0.5; x 平面门(face
    east/west)经 advPortalFrameX 转置镜像, 内口 z 跨取中 → pz+2.5, 门面单
    x 平面 → px+0.5); inx/inz=内向单位向量(指向图内, 落点=门心+内向×2.5);
    yawIn=面朝图内朝向(forward=(sin yaw, cos yaw) 约定)——**显式常量不经
    atan2 派生**(±0 的符号会把 −π 混进来, 破坏与旧公式的逐字节等价), east
    取 3π/2 写 π/2+π(归一域 [0,2π); 出口另有 %2π 防御)。west 行当前三图
    未用(沼泽门开东缘), x 平面对称完备留档(未来西缘门直接用) */
const ADV_GATE_FACE = {
  north: {cx: 2.5, cz: 0.5, inx: 0, inz: 1, yawIn: 0},
  south: {cx: 2.5, cz: 0.5, inx: 0, inz: -1, yawIn: Math.PI},
  east: {cx: 0.5, cz: 2.5, inx: -1, inz: 0, yawIn: Math.PI / 2 + Math.PI},
  west: {cx: 0.5, cz: 2.5, inx: 1, inz: 0, yawIn: Math.PI / 2},
};

/* 指定门位的到达落点(face 感知泛化, 〔世界边界·T8〕): 站进绑定 g.to 图的
    门后, 落在 g 这扇门自身内侧 2.5 格、面朝图内——地图多门时回程落点跟着
    来时的门走(沙漠门进沙漠门出, §2.3「落地就在门跟前, 门在身后」)。
    门心/内向向量/朝向全从 gate.face 查 ADV_GATE_FACE 单一权威; face 缺省
    (=undefined, 纯防御口径——T9 后现网全部门位均带 face: 远征回程门随图常量
    派生, home 侧回家锚见 ADV_HOME_EDGE_GATES)→ north 口径, 与旧公式
    advPortalExit(px+2.5, G+1, pz+0.5, π) 逐字节等价——旧公式恰是「北缘门」
    的特例(sin(π)·2.5 ≈ 3e-16, 在 px+2.5 的半 ulp 内舍回精确值; 测试组 3
    回归钉)。y 恒基准地表上方(门位压平区, 建场保证 y24 顶面) */
function advMapArriveAt(g) {
  const f = ADV_GATE_FACE[g.face || 'north'];
  const p = {x: g.px + f.cx + f.inx * 2.5, y: ADV_GROUND + 1,
    z: g.pz + f.cz + f.inz * 2.5, yaw: f.yawIn};
  p.yaw = p.yaw % (Math.PI * 2); /* 归一域 [0,2π): yawIn 显式常量本已归一,
    此行防御新 face 笔误(旧公式 π+π=2π→0 同款口径, 免壳层拿到裸 6.28) */
  /* 落点贴地(W1c-10 补卡, 需求线 2026-11-26): 水平分量(x/z/yaw)逐字节
     不变, 仅对 y 找最近合法位。合法位判据 = 权威盒口径(design-lead
     §7.2/LANDING): 落点盒(0.6 宽, hx/hz 从 PLAYER 读)所盖各格逐格脚/
     头格空气, 任一盖格非 0(埋/水)即不可站(较差一格); collides 只作
     实心快速预判, 终判以盖格逐格为准。落点已合法原样返回(320² 真落点
     全在门位压平区, 恒等条款天然成立——回归红线); 不可站立(480² 北/南
     真落点 (220.5,25,26)/(216.5,25,446) 脚头四格实心 id2/1)则向上逐格
     试 y+1.., 首个「全盖格脚头空气」位即落点; 搜满上限仍无合法位原样
     返回, 交 voxel.js 既有兜底弹出段解(全局安全网, 不在本函数复刻)。
     判据经 typeof 调用期解析: 纯核心在无引擎全局的夹具域(本模块 Node
     直调单测)恒等返回, 全链域直引 voxel 同名件。 */
  if (typeof collides !== 'function' || typeof getBlock !== 'function') return p;
  const legal = (py) => {
    if (collides(p.x, py, p.z)) return false; /* 实心预判, 终判在盖格 */
    const fy = Math.floor(py);
    const gx0 = Math.floor(p.x - PLAYER.hx);
    const gx1 = Math.floor(p.x + PLAYER.hx);
    const gz0 = Math.floor(p.z - PLAYER.hz);
    const gz1 = Math.floor(p.z + PLAYER.hz);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        if (getBlock(gx, fy, gz) !== 0 || getBlock(gx, fy + 1, gz) !== 0) {
          return false; /* 任一盖格埋/水(非 0)即不可站(较差一格) */
        }
      }
    }
    return true;
  };
  if (legal(p.y)) return p;
  /* 上限给足: 现几何 +2 命中, +16 防新雷 */
  for (let k = 1; k <= 16; k++) {
    const cy = p.y + k;
    if (cy + PLAYER.height >= WORLD_H) break; /* 头格须在世界内, 顶到天窗即停 */
    if (legal(cy)) {
      p.y = cy;
      break;
    }
  }
  return p;
}

/* 到达落点(行便捷版): 取 gates[0]——远征图单门=回程门, 与泛化版恒等;
    home 门阵退役后(T9)请用 advHomeArriveGate 的来向锚, 本函数不再喂 home 行
    (gates[0]=undefined 会炸——壳层 advMapSpawn 的 home 分支走 ADV.spawn 不经此) */
function advMapArrive(row) {
  return advMapArriveAt(row.gates[0]); /* 远征图单门=回程门 */
}

/* home 侧到达门位(〔世界边界·T9〕home 三门退役后的回家落点唯一权威):
   远征图回程门站桩回家 → 落在 home 对应边缘、贴腹地侧的虚拟门位锚上,
   复用 advMapArriveAt 单一权威(锚面内侧 2.5 格面朝图内)——从哪缘越线出去,
   回来仍在那缘跟前。锚行=各主题带贴 home 腹地的一线(北/南/西=各带内缘一行,
   与 T11 主题带矩形同源口径; east=东栅栏线, T-SEAM-03), 刻意**不落触发线
   口袋**(最外一行贴墙位——落脚即距「一步再传送」过近, 北缘还会落在山脊
   背侧出不来)。
   〔world-tuning·W1-02〕门表=边缘几何权威装载期派生(架构 §2.5):
   ADV_HOME_EDGE_GATES = ADV_EDGE_GEOM.homeGates, 不留 160 基准回退字面量表
   (第二份副本); {px,pz,face} 形状不变, advHomeArriveGate/advMapArriveAt/
   ADV_GATE_FACE 零改动。
   ——160² 回归锚——四门现值不在此抄第二份(单一权威=ADV_EDGE_BASE/advEdgeGeom):
   现值由 test/edge-geometry.test.js 的 W1-02 B3/B4 行与 160² 回归行钉死;
   下方为平草净空探针的 160² 分析留痕。
   平草净空探针结论(160²): 前三锚落点 (60.5,26)/(56.5,126)/(34,72.5)
   (y24 顶, 脚/头格空气), 带外或带入口缓冲带上; 南锚 px=54 使落点
   straddle x56/57——x58..68 在 z122..131 是 h-1 浅洼带, 探针实测 56/57
   双格平草 y24 顶无草丛, 全 home 图南缘唯一平草落点窗; 东锚虚拟门面
   px+0.5=157 恰贴东栅栏线(门口开间内容 z74~75), 内口 z 跨取中 pz+2.5=75,
   落点=门面内侧 2.5 格, 落点 floor x=154 天然避 east 去程带(不落触发线
   口袋), 所落格 (154,74)/(154,75) 由 home 建场垫墩保证 y24 实垫——带区
   高度场 −1 地表 y23, 三向现锚皆 heightAt 0 唯 east 缺
   (advEdgeEastArrivePad, js/adventure-core.js), y25/26 净空探针实测 */
const ADV_HOME_EDGE_GATES = ADV_EDGE_GEOM.homeGates; /* 派生别名(W1-02/架构 §2.5), 不抄第二份 */
/* 来向图 → home 对应缘虚拟门位(ADV_EDGE_DIR_MAP 反查, 单一权威不抄方向表);
    未知图兜底南缘(总数函数, 调用方无需判空——advMapArriveAt 直喂不炸) */
function advHomeArriveGate(fromMapId) {
  const dir = Object.keys(ADV_EDGE_DIR_MAP).find((d) => ADV_EDGE_DIR_MAP[d] === fromMapId);
  return (dir && ADV_HOME_EDGE_GATES[dir]) || ADV_HOME_EDGE_GATES.south;
}

/* 死亡回家计划(§10 拍板②, nether 合并 D11 回家口径的地图行化):
   无论死在哪张图, 满血+回 home 门口(ADV_SPAWN 出生账本)+背包保留;
   map 字段告诉壳切回 home(已在 home 则无操作)。零惩罚哲学与
   advDeathPlan 同源 */
function advMapDeathPlan(mapId, player) {
  return Object.assign(advDeathPlan(player, ADV_SPAWN), {map: 'home'});
}

/* ---------- 神殿可疑地板(审查修复 P1): 踩塌入口的判定与格清单 ----------
   建场只铺「中央 2×2 沙面 + 下层砂岩顶盖」(advDesertTemple), 运行时
   踩塌机制在壳层——本段提供纯判定, 壳消费(踩上→8 格清空+记账+音效)。
   幂等口径: 塌后脚下不再是沙, 判据天然不复发; edits 记账保证重进不复位。 */
function advTempleTrapOn(x, z) {/* 玩家所站格是否落进可疑地板 footprint(中央 2×2) */
  const t = ADV_DESERT.temple;
  return x >= t.cx - 1 && x <= t.cx && z >= t.cz - 1 && z <= t.cz;
}
function advTempleTrapCells() {/* 踩塌时清空的格清单: 中央 2×2 砂岩地板共 4 格
    (单层——正下方 y22~23 已是竖井空腔, 掏掉地板即坠入宝箱室, 落在室地板
    y17 上, 无摔落伤害=坠落限速口径) */
  const t = ADV_DESERT.temple;
  const cells = [];
  for (let x = t.cx - 1; x <= t.cx; x++) {
    for (let z = t.cz - 1; z <= t.cz; z++) cells.push({x, y: t.trapY, z});
  }
  return cells;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {ADV_MAPS, ADV_DESERT, ADV_SNOW, ADV_SWAMP,
    advDesertBuild, advDesertTerrain, advDesertTemple, advDesertPlants,
    advSnowBuild, advSnowTerrain, advSnowHut, advSnowScatter,
    advSwampBuild, advSwampTerrain, advSwampHut, advSwampScatter, advMapNest,
    advMapRimH, /* W1c-05 新区斜坡形屏障纯函数 */
    ADV_UNLOCK_KEYS, advMapUnlocked, ADV_EDGE_DIR_MAP, advEdgeDirUnlocked,
    ADV_GATE_FACE, ADV_GATE_HOLD_T, advGateHoldStep, advMapChestKey,
    ADV_HOME_EDGE_GATES, advHomeArriveGate,
    advMapArriveAt, advMapArrive, advMapDeathPlan, advTempleTrapOn, advTempleTrapCells};
}
