'use strict';
/* ============================================================
   建造模式:自由建造 · 精选初始场景(巨大地下室 / 二层小楼房)
   - 全物品栏 28 项(母方块 + 第 3 格 TNT=左键点燃聚叠爆, 多块同放威力与
     半径叠加 8 块封顶 + 细件五物品
     T-W6b §7.6; 第 1 格铁锹=挖掘入口, 手持感知主动作) · F 飞行 · R 重置
     场景(菜单页「重置」钮同款, 二次点击确认) · 改动自动云同步存档
     (账本/脏标/5s 节流/关页兜底/双通道重放收编 js/world-journal-core.js 的
      mkWorldJournal; 本文件只剩档形政策——分桶 edits+当前场景+200KB 守卫)
   - 家具全部由现有方块拼搭(床/沙发/桌椅/电视/书架/厨台…)
   - 怪物栏(创造模式增强): 底部页签 🧱方块 / 👾怪物 — 全怪物库 49 种
     (45 战斗怪 + 4 农场动物, 12 族)像方块一样选出来摆进场景: 落点附近
     小范围散步、无战斗 AI(不追不打不炸, 天然"看不见主角")、按场景持久化
     存档; 收回工具 + 全部收回(两点确认); 只在建造模式生效
     (核心逻辑 js/build-mob-core.js; Mobs 引擎只调 spawn/update/render)
============================================================ */

/* ---------- 物品栏:28 项 = 母方块 + 第 3 格 TNT(放置后点击引爆, 2026-12
    用户票)+ 细件五物品(T-W6b §7.6, 排在与母方块
    相邻的位置: 木板族随 6、圆石族随 4)+ 第 1 格铁锹(挖掘入口, 2026-10-24 用户拍板:
    智能主动作手持感知全模式统一 — 选中方块/细件→⛏️放置, 选中铲子→⛏️连挖;
    桌面左键恒挖不受影响, 右键拿铲子=无操作(MC 拿工具右键同构)) ---------- */
const BUILD_PALETTE = ['shovel', 6, B_TNT, 'slab_planks', 'stairs_planks', 'fence_planks',
  5, 17, 3, 4, 'slab_cobble', 'stairs_cobble', 13, 9, 18, 19, 15, 16, 12, 11,
  8, 2, 1, 7, 14, 10, 24, 25];
// ↑ 末两格 = 水/岩浆源(liquid 共识 Q17): 创造场直摆源方块, 放下即流(桶与物品链列后续票)
const BUILD_SAVE_KEY = 'build_world_save';

let buildSceneId = null; // 当前场景 id
const buildEdits = {}; // 各场景玩家改动 { sceneId: Map("x,y,z"→id) } — 分桶形状是建造私有, journal 只认当前桶
const buildMobs = {}; // 各场景怪物行 { sceneId: [{type, x, y, z, yaw}] } — 分桶同 edits, 随建造档持久化
/* hotbar (kit 实例): 建造调色板, cls:'build' 换皮肤; 槽映射: 数字=方块槽 ·
   'shovel' 哨兵=挖掘入口(渲染铁锹物品图标) · 其余字符串=放置型物品槽
   (T-W6b 细件五键 {item: id}, 不得并入哨兵映射) */
const buildHb = mkHotbar({cls: 'build',
  items: BUILD_PALETTE.map((id)=> (typeof id === 'number' ? {block: id} :
    (id === 'shovel' ? {item: 'shovel_iron'} : {item: id}))),
  onPick: () => buildHeld.sync()});
/* 手持感知五件套收编 ModeKit.mkHeldSync(评审候选 6): 哨兵槽语义/数字方块判定/
   Avatar.setItem/主动作键图标切换藏 kit 实现, 本模式与竞技场同款 */
const buildHeld = mkHeldSync(BUILD_PALETTE, buildHb);

/* ---------- 垫片帧(world-tuning T-W1c, 蓝本 §4.11): 换原语名不换字面量 ----------
   场景函数与 prop 助手的坐标字面量是内容坐标, 建场窗口内经 bFill/bPut 加帧
   偏移平移到世界(320² = 80 = o; 160² 恒 0 逐字节同旧; 恒等式
   PHASE1_CENTER − 64 === ADV_O 由 I1 钉测守)。重放与玩家编辑吃的是存档
   世界坐标, 必须拿零偏移——帧的出界复位保证这一点(复位先于同回调 replay)。 */
let bfX = 0; let bfZ = 0; /* 建场帧偏移(内容→世界); 帧外恒 0 */
function bFill(x1, y1, z1, x2, y2, z2, id) {
  SceneKit.fill(x1 + bfX, y1, z1 + bfZ, x2 + bfX, y2, z2 + bfZ, id);
}
function bPut(x, y, z, id) {
  setBlockRaw(x + bfX, y, z + bfZ, id);
}
/* 建场帧包裹(BUILD_SCENES 行 build 闭包): 进帧设偏移、出帧复位。装载
   (loadScene 回调)/重置/测试装具三条调用路径都走行 build, 单点生效;
   复位发生在同回调 replay 之前——重放存档世界坐标不得二次平移 */
function buildSceneFramed(fn) {
  return function() {
    bfX = PHASE1_CENTER.x - 64; bfZ = PHASE1_CENTER.z - 64;
    try {
      fn();
    } finally {
      bfX = 0; bfZ = 0;
    }
  };
}

/* ============================================================
   家具搭建辅助 (y 为家具底部所在层)
============================================================ */
/* 床: 石英枕头 + 羊毛垫 ×2, 沿 'x' 或 'z' 方向摆放 */
function propBed(x, y, z, dir, wool) {
  if (dir==='x') {
    bPut(x, y, z, 17); bPut(x+1, y, z, wool); bPut(x+2, y, z, wool);
  } else {
    bPut(x, y, z, 17); bPut(x, y, z+1, wool); bPut(x, y, z+2, wool);
  }
}
/* 沙发: len 个座位 + 墙侧靠背, face 为面朝方向 */
function propSofa(x, y, z, len, face, wool) {
  wool = wool || 15;
  for (let i=0; i<len; i++) {
    let sx=x; let sz=z; let bx=x; let bz=z;
    if (face==='n') {
      sx=x+i; bx=x+i; bz=z+1;
    }
    if (face==='s') {
      sx=x+i; bx=x+i; bz=z-1;
    }
    if (face==='e') {
      sz=z+i; bx=x-1; bz=z+i;
    }
    if (face==='w') {
      sz=z+i; bx=x+1; bz=z+i;
    }
    bPut(sx, y, sz, wool);
    bPut(bx, y+1, bz, wool);
  }
}
/* 桌子: w×d 桌面 + 四角木腿 */
function propTable(x, y, z, w, d, top) {
  for (let i=0; i<w; i++) {
    for (let j=0; j<d; j++) bPut(x+i, y+1, z+j, top||17);
  }
  bPut(x, y, z, 5); bPut(x+w-1, y, z, 5);
  bPut(x, y, z+d-1, 5); bPut(x+w-1, y, z+d-1, 5);
}
/* 椅子: 木板座 + 靠背, face 为面朝方向 */
function propChair(x, y, z, face) {
  bPut(x, y, z, 6);
  if (face==='n') bPut(x, y+1, z+1, 6);
  if (face==='s') bPut(x, y+1, z-1, 6);
  if (face==='e') bPut(x-1, y+1, z, 6);
  if (face==='w') bPut(x+1, y+1, z, 6);
}
/* 电视: 落地支架 + 履带屏幕 2 高, alongX 屏幕沿 x 还是 z 展开 */
function propTV(x, y, z, w, alongX) {
  for (let i=0; i<w; i++) {
    const sx = alongX ? x+i : x; const sz = alongX ? z : z+i;
    bPut(sx, y-1, sz, 6); // 落地支架
    bPut(sx, y, sz, 11); // 屏幕
    bPut(sx, y+1, sz, 11);
  }
}
/* 书架: w 宽 h 高, 彩色羊毛当"书", 木板收顶 */
function propShelf(x, y, z, w, h, alongX) {
  for (let i=0; i<w; i++) {
    for (let j=0; j<h; j++) {
      const sx = alongX ? x+i : x; const sz = alongX ? z : z+i;
      if (j===h-1) bPut(sx, y+j, sz, 6);
      else bPut(sx, y+j, sz, i%3===0 ? 16 : (i%3===1 ? 15 : 6));
    }
  }
}
/* 衣柜: 石英柜身 2 高 + 木头顶柜 */
function propWardrobe(x, y, z, w, alongX) {
  for (let i=0; i<w; i++) {
    const sx = alongX ? x+i : x; const sz = alongX ? z : z+i;
    bPut(sx, y, sz, 17); bPut(sx, y+1, sz, 17); bPut(sx, y+2, sz, 6);
  }
}
/* 床头柜 + 台灯 */
function propNightstand(x, y, z) {
  bPut(x, y, z, 5); bPut(x, y+1, z, 19);
}
/* 路灯柱: 木杆 ×2 + 灯块 */
function propLampPost(x, y, z) {
  bPut(x, y, z, 5); bPut(x, y+1, z, 5); bPut(x, y+2, z, 19);
}
/* 平地毯: 把地面顶层方块替换成羊毛(与地面齐平, 可自由踩踏) */
function propCarpet(x1, z1, x2, z2, y, id) {
  bFill(x1, y, z1, x2, y, z2, id);
}
/* 石景堆: 圆石/苔石小丘, rad 为半径 */
function propBoulder(cx, cz, rad) {
  for (let dx=-rad; dx<=rad; dx++) {
    for (let dz=-rad; dz<=rad; dz++) {
      if (Math.abs(dx)+Math.abs(dz) > rad+ (rad>1?1:0)) continue; // 菱形轮廓更自然
      const h = 1 + Math.floor(SceneKit.rand(cx+dx, cz+dz, 21)*2); // 1~2 高
      for (let y=0; y<h; y++) bPut(cx+dx, 25+y, cz+dz, SceneKit.rand(cx+dx, cz+dz, 33)>0.5?4:14);
    }
  }
}

/* 平坦草原: 顶 y=grassY 草地, 下 4 层泥土, 其下石头, 最底 y=0 整层绝对基岩; 保护区内不种树
   (垫片帧契约: 场景代码只说内容坐标——循环直接迭代内容 cx/cz, 覆盖全域
   世界窗 [−o, 尺寸−o); 判据与野树散列吃内容坐标, 野树集合随核平移逐棵
   不变; 保护矩形字面量是内容坐标原样不动; 树传 org=偏移原点——写入走
   世界坐标, 干高散列吃内容坐标, 160² org={0,0} 逐字节同旧) */
function buildGrassField(grassY, px1, pz1, px2, pz2) {
  for (let cx=-bfX; cx<WORLD_W-bfX; cx++) {
    for (let cz=-bfZ; cz<WORLD_D-bfZ; cz++) {
      bPut(cx, 0, cz, B_BEDROCK); /* y=0 绝对基岩底板: 不可挖、TNT 不可炸穿 */
      for (let y=1; y<=grassY-5; y++) bPut(cx, y, cz, 3);
      for (let y=grassY-4; y<grassY; y++) bPut(cx, y, cz, 2);
      bPut(cx, grassY, cz, 1);
      if ((cx<px1||cx>px2||cz<pz1||cz>pz2) &&
          SceneKit.rand(cx+53, cz+91, 65) > 0.988) { // T-W12①: hashRand 截断域恒假, 散布走 SceneKit.rand(盐 65 独立分配)
        SceneKit.tree(cx + bfX, grassY+1, cz + bfZ, undefined, {x: bfX, z: bfZ});
      }
    }
  }
}

/* ============================================================
   场景一: 二层小楼房 (地表 y20)
============================================================ */
function buildHouseScene() {
  const G = 20;
  buildGrassField(G, 52, 54, 74, 72);
  const x1=55; const x2=71; const z1=57; const z2=69; // 外墙范围

  /* 地基与地面 */
  bFill(x1, G, z1, x2, G, z2, 4); // 圆石基座
  bFill(x1+1, G, z1+1, x2-1, G, z2-1, 6); // 室内木地板(与草地齐平)

  /* 两层墙体: 木板 + 四角木柱 */
  for (const ya of [21, 26]) {
    bFill(x1, ya, z1, x2, ya, z1, 6); bFill(x1, ya, z2, x2, ya, z2, 6);
    bFill(x1, ya, z1, x1, ya, z2, 6); bFill(x2, ya, z1, x2, ya, z2, 6);
  }
  for (const c of [[x1, z1], [x2, z1], [x1, z2], [x2, z2]]) {
    bFill(c[0], 21, c[1], c[0], 29, c[1], 5);
  } // 角柱贯通两层

  /* 窗户 (玻璃 2 高) */
  const win = (x, y, z, alongX, w)=>{
    for (let i=0; i<w; i++) {
      const sx = alongX ? x+i : x; const sz = alongX ? z : z+i;
      bPut(sx, y, sz, 18); bPut(sx, y+1, sz, 18);
    }
  };
  for (const ya of [22, 27]) {
    win(57, ya, z1, true, 3); win(66, ya, z1, true, 3); // 北墙
    win(57, ya, z2, true, 2); win(67, ya, z2, true, 2); // 南墙(避开门)
    win(x1, ya, 61, false, 3); win(x2, ya, 61, false, 3); // 东西墙
  }
  bFill(62, 21, z2, 63, 22, z2, 0); // 南侧大门门洞

  /* 一层顶楼板 y25 + 楼梯口 (东侧 x67..69, z61..63) */
  bFill(x1, 25, z1, x2, 25, z2, 6);
  bFill(67, 25, 61, 69, 25, 63, 0);
  /* 室内楼梯: 4 级向北爬升到楼板 */
  for (let i=0; i<4; i++) bFill(67, 21+i, 64-i, 69, 21+i, 64-i, 6);
  for (let z=61; z<=65; z++) bPut(66, 26, z, 18); // 楼梯口玻璃护栏

  /* 人字坡屋顶 (红砖) + 山墙 + 烟囱 */
  for (let z=z1-1; z<=z2+1; z++) {
    const h = 30 + Math.min(z-(z1-1), (z2+1)-z);
    bFill(x1-1, h, z, x2+1, h, z, 9);
    for (let y=30; y<h; y++) {
      bPut(x1, y, z, 6); bPut(x2, y, z, 6);
    }
  }
  bFill(57, 30, 60, 57, 35, 60, 13); bPut(57, 36, 60, 19); // 烟囱

  /* ---- 一层: 客厅(西) + 厨房(东) ---- */
  propCarpet(57, 60, 62, 64, G, 16); // 红色客厅地毯(嵌入地面)
  propSofa(58, 21, 64, 4, 'n', 15); // 蓝沙发面朝电视
  propTable(59, 21, 61, 2, 2, 17); // 石英茶几
  propTV(58, 22, 58, 4, true); // 电视挂北墙
  propShelf(56, 21, 60, 3, 3, false); // 西墙书架
  bFill(70, 21, 58, 70, 21, 64, 12); // 厨台(金属)
  bPut(70, 21, 59, 11); bPut(70, 21, 62, 17); // 灶台/水槽
  bFill(70, 21, 66, 70, 22, 67, 17); // 冰箱(石英)
  propTable(65, 21, 63, 3, 2, 6); // 餐桌
  propChair(65, 21, 61, 'n'); propChair(67, 21, 61, 'n');
  propChair(65, 21, 66, 's'); propChair(67, 21, 66, 's');
  for (const l of [[59, 61], [66, 61], [59, 66], [66, 66]]) {
    bPut(l[0], 25, l[1], 19);
  } // 一层吸顶灯
  propCarpet(62, 70, 63, 73, G, 4); // 门外圆石小径
  propLampPost(60, 21, 71); // 门廊路灯
  /* 院子: 两棵树 + 门前花坛 */
  SceneKit.tree(52 + bfX, 21, 64 + bfZ, undefined, {x: bfX, z: bfZ});
  SceneKit.tree(74 + bfX, 21, 64 + bfZ, undefined, {x: bfX, z: bfZ});
  for (let i=0; i<4; i++) {
    bPut(57+i, 21, 72, i%2?16:15);
    bPut(66+i, 21, 72, i%2?16:15);
  }

  /* ---- 二层: 主卧(西) + 儿童房(东) ---- */
  bFill(65, 26, 58, 65, 27, 62, 6); // 隔断墙(南侧留门)
  propBed(57, 26, 61, 'z', 16); propBed(58, 26, 61, 'z', 16); // 双人床(红)
  propNightstand(56, 26, 61); propNightstand(59, 26, 61);
  propWardrobe(56, 26, 66, 3, true); // 衣柜
  propCarpet(57, 62, 63, 66, 25, 15); // 卧室地毯(嵌入楼板)
  propBed(67, 26, 58, 'z', 15); // 儿童床(蓝,避让楼梯口)
  propTable(68, 26, 63, 2, 1, 6); // 书桌
  propChair(68, 26, 64, 'n');
  propShelf(70, 26, 66, 3, false); // 玩具架
  for (const l of [[x1, 61], [x1, 65], [x2, 61], [x2, 65]]) {
    bPut(l[0], 28, l[1], 19);
  } // 二层壁灯
}

/* ============================================================
   场景二: 巨大地下室 (地表 y24 · 大厅立足层 y18)
============================================================ */
function buildBasementScene() {
  const G = 24;
  buildGrassField(G, 40, 26, 108, 92); // 保护大厅/入口/花园/池塘区域

  /* ---- 地下大厅: 42×34 石砖壳, 内部 40×32 × 高5 ---- */
  const x1=43; const x2=84; const z1=43; const z2=76;
  bFill(x1, 17, z1, x2, 23, z2, 13); // 石砖整块
  bFill(x1+1, 18, z1+1, x2-1, 22, z2-1, 0); // 掏空内部 (y18..22)
  bFill(56, 17, 50, 73, 17, 63, 6); // 客厅区木地板(嵌入)

  /* 立柱 + 吊灯 + 壁灯 */
  for (const p of [[52, 46], [52, 64], [52, 72], [60, 46], [60, 72], [76, 46], [76, 64], [76, 72]]) {
    bFill(p[0], 18, p[1], p[0], 22, p[1], 4);
  }
  for (const lx of [48, 56, 64, 72, 80]) {
    for (const lz of [48, 58, 68]) bPut(lx, 23, lz, 19);
  }
  for (const w of [[43, 50], [43, 62], [84, 50], [84, 62], [50, 43], [58, 43], [75, 43]]) {
    bPut(w[0], 20, w[1], 19);
  }

  /* ---- 地表入口小屋 (红砖) ---- */
  bFill(62, 25, 80, 66, 27, 84, 9);
  bFill(63, 25, 81, 65, 27, 83, 0);
  bFill(62, 28, 80, 66, 28, 84, 6); // 木板顶
  bPut(64, 28, 82, 19);
  bFill(63, 25, 84, 64, 26, 84, 0); // 南门洞

  /* ---- 下行阶梯隧道: 7 级台阶 y24→y18 直通大厅 ---- */
  for (let i=0; i<=6; i++) {
    const z=80-i; const sY=23-i; const cT=sY+4;
    bFill(63, 12, z, 64, sY, z, 13); // 台阶及基座
    bFill(63, sY+1, z, 64, cT, z, 0); // 头顶净空
    const wallTop = Math.min(cT, 24); // 近地表处与草地齐平
    bFill(62, 12, z, 62, wallTop, z, 13); // 侧墙
    bFill(65, 12, z, 65, wallTop, z, 13);
    if (i%3===1) {
      bPut(62, sY+2, z, 19); bPut(65, sY+2, z, 19);
    } // 阶梯壁灯
  }

  /* ---- 客厅区 (西) ---- */
  propCarpet(45, 53, 52, 61, 17, 16); // 红地毯
  propTV(44, 19, 54, 4, false); // 大电视靠西墙
  propSofa(48, 18, 54, 4, 'w', 15); // 主沙发
  propSofa(46, 18, 60, 3, 'n', 15); // L 型副沙发
  propSofa(48, 18, 58, 1, 'w', 15);
  propTable(46, 18, 55, 2, 2, 17); // 茶几

  /* ---- 卧室区 (东北角) ---- */
  propCarpet(77, 45, 82, 50, 17, 15);
  propBed(78, 18, 46, 'z', 16); propBed(80, 18, 46, 'z', 15);
  propNightstand(77, 18, 46); propNightstand(81, 18, 46);
  propWardrobe(78, 18, 44, 3, true);

  /* ---- 厨房 + 餐厅 (东南) ---- */
  bFill(50, 18, 74, 62, 18, 74, 12); // 厨台
  bPut(54, 18, 74, 11); bPut(58, 18, 74, 17);
  bFill(63, 18, 74, 63, 19, 74, 17); // 冰箱
  propTable(53, 18, 67, 3, 3, 6); // 大餐桌
  propChair(52, 18, 67, 'e'); propChair(56, 18, 67, 'w');
  propChair(52, 18, 69, 'e'); propChair(56, 18, 69, 'w');
  propChair(53, 18, 70, 'n'); propChair(55, 18, 70, 'n');

  /* ---- 书房区 (西北) ---- */
  propShelf(45, 18, 44, 3, 3, true); propShelf(49, 18, 44, 3, 3, true);
  propTable(45, 18, 47, 2, 1, 17); propChair(45, 18, 48, 'n');
  propTable(49, 18, 47, 2, 1, 17); propChair(49, 18, 48, 'n');
  bPut(46, 20, 47, 19); // 桌上台灯

  /* ---- 中央游戏区: 8×8 棋盘 + 观棋座 ---- */
  for (let i=0; i<8; i++) {
    for (let j=0; j<8; j++) {
      bPut(62+i, 17, 66+j, (i+j)%2 ? 15 : 16);
    }
  }
  for (const s of [[61, 67], [70, 67], [61, 72], [70, 72]]) bPut(s[0], 18, s[1], 5);
  propLampPost(45, 18, 72); propLampPost(82, 18, 44);

  /* ---- 北侧大阶梯: 大厅直上地面 (3宽 x63..65, 7 级) ---- */
  for (let i=0; i<=6; i++) {
    const z=43-i; const top=19+i; const sY=top-1;
    bFill(63, sY, z, 65, sY, z, 13); // 台阶
    bFill(63, top, z, 65, top+3, z, 0); // 头顶净空
    const wTop=Math.min(top+3, 24);
    bFill(62, sY, z, 62, wTop, z, 13); // 侧墙
    bFill(66, sY, z, 66, wTop, z, 13);
    if (i%3===1) {
      bPut(62, top+1, z, 19); bPut(66, top+1, z, 19);
    } // 壁灯
  }
  /* 地面出口凉亭 + 圆石广场小径 */
  for (const p of [[61, 36], [67, 36], [61, 41], [67, 41]]) {
    bFill(p[0], 25, p[1], p[0], 27, p[1], 5); bPut(p[0], 28, p[1], 19); // 木柱+柱灯
  }
  bFill(60, 28, 35, 68, 28, 41, 6); // 凉亭木板顶
  propCarpet(61, 34, 67, 36, 24, 4); // 圆石广场(嵌地面)
  propCarpet(63, 26, 64, 33, 24, 4); // 北向小径
  propCarpet(63, 85, 64, 88, 24, 4); // 小屋南向小径
  propLampPost(61, 25, 29); propLampPost(66, 25, 29);
  /* 花坛 + 绿篱 */
  for (let i=0; i<8; i++) bPut(71+(i%4)*2, 25, 33+Math.floor(i/4)*3, i%2?16:15);
  bPut(70, 25, 35, 7); bPut(70, 25, 38, 7); bPut(79, 25, 36, 7);
  /* 小树林: 大厅草坪上空 + 东侧野外 */
  for (let x=45; x<=82; x++) {
    for (let z=45; z<=74; z++) {
      if (x>=62&&x<=65&&z>=70) continue; // 南口阶梯区留空
      if (SceneKit.rand(x, z, 7) > 0.982) SceneKit.tree(x + bfX, 25, z + bfZ, undefined, {x: bfX, z: bfZ});
    }
  }
  for (let x=88; x<=100; x++) {
    for (let z=45; z<=74; z++) {
      if (SceneKit.rand(x, z, 13) > 0.987) SceneKit.tree(x + bfX, 25, z + bfZ, undefined, {x: bfX, z: bfZ});
    }
  }
  /* 池塘: 沙岸 + 清水(可趟水) */
  for (let x=93; x<=104; x++) {
    for (let z=28; z<=38; z++) {
      const r=Math.hypot(x-98.5, z-33);
      if (r<4.4) {
        bPut(x, 24, z, r<3.5?B_WATER:8); bPut(x, 23, z, 8);
      }
    }
  }
  propLampPost(92, 25, 33);
  /* 石景堆 */
  propBoulder(48, 88, 2); propBoulder(100, 84, 2); propBoulder(91, 28, 1);
}

/* ============================================================
   场景注册 / 存档
============================================================ */
const BUILD_SCENES = [
  {id: 'basement', name: '巨大地下室', icon: 'basement', /* 按钮像素图标键(button-icons.js) */
    desc: '40×32 超大地下大厅<br>客厅·卧室·书房·棋盘室<br>北侧阶梯直达地面花园',
    spawn: {x: 65.5, y: 18, z: 69.5, yaw: 0},
    build: buildSceneFramed(buildBasementScene)},
  {id: 'house', name: '二层小楼房', icon: 'house',
    desc: '带院子的小家<br>一层客厅厨房 · 二层两间卧室',
    spawn: {x: 63.5, y: 21, z: 66.5, yaw: 0},
    build: buildSceneFramed(buildHouseScene)},
];
/* kit 出生原语·装载期捕获: 模式层传送/出生唯一意图入口是 ModeKit.spawn
   (conventions 守门禁模式层直写玩家六绑定, pos.set 只在 kit 内)。kit 的
   spawn 是静态函数, 装载期捕获与调用期经属性取用是同一函数(产线语义
   零变化; 本文件装载序在 mode-kit.js 之后、于任何再赋值之前) */
const buildKitSpawn = ModeKit.spawn;

function buildSpawnAt(sc) {
  /* 出生偏移独立于建场帧(出生在帧外调用, 帧已复位归零): 同式
     PHASE1_CENTER − 64 派生(恒等式 ≡ ADV_O, I1 钉测守) */
  const ox = PHASE1_CENTER.x - 64; const oz = PHASE1_CENTER.z - 64;
  buildKitSpawn(sc.spawn.x + ox, sc.spawn.y, sc.spawn.z + oz, {yaw: sc.spawn.yaw}); // 经 kit 记住出生点
  setFly(false); // 出生步行(飞行态走意图入口, 白名单见 voxel.js 玩家段)
}

/* 存档: 当前场景 + 各场景改动表 + 布局记录(ADR 0026) (跨设备云同步); Map↔entries 编解码收进槽 */
const buildSlot = SyncDB.slot(BUILD_SAVE_KEY, {
  version: 2, /* 布局记录代标(存档迁移 A, ADR 0026): v2 = 带布局记录的档, 幂等由记录保证 */
  /* layout 不进 defaults: 记录是动态字段, 史前档经 defaults 补缺后仍是 undefined——正好读作史前 */
  defaults: {scene: null, edits: {}, mobs: {}},
  encode: (st) => ({scene: st.scene,
    edits: Object.fromEntries(Object.keys(st.edits).map((id) => [id, [...st.edits[id].entries()]])),
    mobs: st.mobs || {}, /* 怪物栏: {sceneId: [{type,x,y,z,yaw}]} 已是纯数据数组, 直存 */
    layout: SaveMigration.stamp({w: WORLD_W, d: WORLD_D})}), /* 布局记录: encode 侧写档唯一出口 */
  decode: (sv) => {
    /* 读档先对账(布局记录驱动, ADR 0026); 对账住槽 schema 不上提 */
    const s = SaveMigration.build(sv, {w: WORLD_W, d: WORLD_D});
    return {scene: s.scene,
      edits: Object.fromEntries(Object.keys(s.edits || {}).map((id) => [id, new Map(s.edits[id])])),
      mobs: BuildMobCore.rowsByScene(s.mobs, MOB_TYPES, {w: WORLD_W, d: WORLD_D, h: WORLD_H})}; /* 坏行/未知怪静默丢弃 */
  },
});
/* 世界改动日志(WorldJournal, js/world-journal-core.js): 账本/脏标/5s 节流/
   关页兜底/双通道重放收编深模块; 建造适配器只出档形政策——payload 带当前
   场景与全部分桶。超限口径(2026-12 存档回退修复): 旧 overSize 守卫量的是
   未编码 payload(Map 在 JSON.stringify 里是 {}, 从未真正拦过); 且「拦下不
   落盘」连 localStorage 一起不写=存档回退的帮凶。现摘除——本地永远照存,
   单键超限由 SyncDB.set 只落本地不进镜像(服务器 200KB 整份上限, 拦截上移
   到同步层, 不再连累本地档)。 */
const buildJournal = mkWorldJournal(buildSlot, {
  /* R5 界谓词: 合法旧档平移后不可能越界(越界只来自异常档)——拒绝并留痕
     即「失败不丢档」的写面防线 */
  inBounds: (x, y, z) => x >= 0 && x < WORLD_W && y >= 0 && y < WORLD_H && z >= 0 && z < WORLD_D,
  payload: () => ({scene: buildSceneId, edits: buildEdits, mobs: buildMobs}),
});
function buildLoadSave() {
  const s = buildJournal.load(); /* edits 是分桶对象 → journal 不收养, 这里合并各桶 */
  if (s && s.edits) {
    for (const id of Object.keys(s.edits)) buildEdits[id] = s.edits[id];
    if (s.mobs) for (const id of Object.keys(s.mobs)) buildMobs[id] = s.mobs[id]; /* 老档无 mobs 字段 → 空 */
    return s.scene || null;
  }
  return null;
}

/* 旧档底板自愈(底层绝对基岩票): 历史存档若曾被 TNT 在 y=0 炸出坑洞(或落水),
   删掉账本里的 y<=0 条目, 并在重放写入侧再兜一层 y>0 门禁——确保重进自动封好
   最底层基岩, 不留虚空洞, 也不再白占云存档额度与已建造计数。 */
function buildHealBedrockEdits(edits) {
  for (const k of [...edits.keys()]) {
    const i1 = k.indexOf(',');
    const i2 = k.indexOf(',', i1 + 1);
    if (i1 >= 0 && i2 > i1 && +k.slice(i1 + 1, i2) <= 0) edits.delete(k);
  }
}

/* 加载场景: 生成 → 应用玩家改动 → 重建 → 出生 */
function buildLoadScene(id) {
  const sc = BUILD_SCENES.find((s)=>s.id===id) || BUILD_SCENES[0];
  buildTntReset(); /* 引信不跨场(换图/重进即清, TNT 链段) */
  buildMobClearDisarm(); /* 全部收回武装态不跨场 */
  buildSceneId = sc.id;
  if (!buildEdits[sc.id]) buildEdits[sc.id] = new Map();
  buildHealBedrockEdits(buildEdits[sc.id]); /* 旧档自愈: 清掉曾被炸穿的 y=0 残留账 */
  buildJournal.edits = buildEdits[sc.id]; /* 当前桶换装进 journal(记账/重放/尺寸全走它) */
  loadScene(()=>{
    sc.build();
    buildJournal.replay({
      block: (x, y, z, bid) => {
        if (y > 0) setBlockRaw(x, y, z, bid);
      },
      fluid: (x, y, z, lv) => {
        if (y > 0) setFluidLv(x, y, z, lv);
      },
    }); /* 双通道重放(liquid D8): 流体格→方块+水位; y=0 绝对基岩永不被覆写 */
  });
  buildSpawnAt(sc);
  buildMobRebuild(); /* 清旧场景怪 → 按本场景存档行重建(落点附近小范围散步) */
  buildJournal.touch(); // 记住当前场景(scene 随档走, 脏标驱动 5s 节流)
}
function buildResetScene() {
  buildTntReset(); /* 引信不跨场(TNT 链段) */
  buildJournal.edits.clear();
  const sc = BUILD_SCENES.find((s)=>s.id===buildSceneId);
  loadScene(()=> sc.build()); buildSpawnAt(sc);
  buildMobs[sc.id] = []; /* 重置连怪一起清(怪物栏随场景重置归零) */
  buildMobRebuild();
  buildJournal.touch();
  buildJournal.flush();
  showToast('已重置「' + sc.name + '」', 2000);
}

/* ---------- 物品栏: hotbar 由 mode-kit 的 buildHb 接管 ---------- */

/* ---------- 场景选择页 ---------- */
function buildSceneMenu() {
  const grid = document.getElementById('buildScenes');
  grid.innerHTML = '';
  BUILD_SCENES.forEach((sc)=>{
    const div = document.createElement('div');
    div.className = 'scene-card' + (sc.id===buildSceneId ? ' active' : '');
    div.innerHTML = `<div class="big">${btnImg(sc.icon)}</div><h2>${sc.name}</h2><small>${sc.desc}</small>`;
    div.onclick = ()=>{
      if (buildSceneId !== sc.id) {
        buildLoadScene(sc.id); buildJournal.flush();
      }
      requestLock();
    };
    grid.appendChild(div);
  });
  const enter = document.getElementById('buildEnterBtn');
  if (enter) enter.onclick = ()=> requestLock();
  /* 重置钮(菜单页): pad 没有键盘, 这里是触屏端唯一的重置入口(R 键仅桌面)。
     二次点击确认走 ModeKit.confirmBtn——首点武装(文案改为点名将清空的场景),
     3s 内再点才执行 buildResetScene(与 R 键同一条路径: 清当前场景账本+重建+落盘)。
     目标=当前场景。文案走取值器, 在**写上钮面的那一刻**求值(confirmBtn 恰在
     接线/武装/复位时读 o.label·o.confirm)——清场不可撤销, 确认提醒不允许与实际
     目标脱节, 哪怕这份接线已经过期(开菜单的两条路径都会重接线, 见 onMenu)。
     确认后的反馈写在钮面——菜单遮罩(#overlay z20)盖住 toast(z12), 钮面是菜单页
     看得见的反馈位; 每次开菜单重接线, 武装态与反馈文案随之复位。
     元素缺席守卫(同 enter 钮): 平板曾出现新旧文件混跑(server.js 头注), 旧
     index.html 没有这颗钮时静默跳过, 不拖垮模式 init */
  const resetBtn = document.getElementById('buildResetBtn');
  if (resetBtn) {
    const sceneName = () => (BUILD_SCENES.find((s) => s.id === buildSceneId) || BUILD_SCENES[0]).name;
    ModeKit.confirmBtn(resetBtn, {
      get label() {
        return '↺ 重置「' + sceneName() + '」';
      },
      get confirm() {
        return '⚠ 再点一次：清空「' + sceneName() + '」';
      },
      onConfirm() {
        buildResetScene();
        resetBtn.textContent = '✓ 已重置「' + sceneName() + '」';
      },
    });
  }
}

/* 飞行开关 (键盘 F 与触屏 ✈️ 按钮共用, 不再自引用 BuildMode) */
function buildToggleFly() {
  setFly(!flyMode); // 读旧值定新态(读不是写), 清坠速语义收在意图入口
  showToast(flyMode ? '✈️ 飞行开启：空格上升 · Shift 下降' : '🚶 飞行关闭', 2200);
  if (typeof Input !== 'undefined' && Input && typeof Input.refreshUI === 'function') {
    Input.refreshUI(); /* 触屏下降键随飞行亮出(MC: 下箭头飞行中变下降) */
  }
}

/* ---------- 触屏长按连挖(每 250ms 一块; 与桌面单击同路) ----------
    驱动收编 mode-kit 的 mkHoldMine(2026-10-26 建造/竞技场镜像收编):
    计时/准星跟随指尖/底层静默守卫在 kit, 本模式只注入 fire=onMouse(0)
    的挖路径(防误触门槛论证见 docs/touch-controls-design.md §6)。 */
const buildHoldMine = mkHoldMine((hit) => BuildMode.onMouse(0, hit));

/* ---------- TNT 链: 第 3 格 TNT 放置后左键点燃 → 引信 → 聚叠爆 ----------
    口径随探险 TNT 链(modes/adventure.js advIgnite/advFuseTick/advExplode):
    引信 1.5s(儿童留足走开时间) · 空气/水/创造专属免疫(hard 缺失判据) ·
    不伤玩家(儿童挖矿神器口径)。建造私有差异: 零掉落零任务零怪物(创造场),
    破坏记账走 buildJournal——爆炸也是玩家改动, 重进保留弹坑。
    **聚叠爆**(2026-12 用户票): 爆源**基础半径(BUILD_TNT_R)内**的 TNT 并入
    同一次爆炸——半径随簇内块数增长(每块 +BUILD_TNT_STACK_STEP),
    BUILD_TNT_MAX 封顶(致密堆叠的威力护栏); 吸收半径**不随簇增长**——
    长条不会被一口吞成巨爆, 圈内更远的 TNT 走链式依次引爆(各自引信+
    各自爆炸, 一节节炸过去, 2026-12 用户票改口)。
    点燃走左键(挖路径, 手持任意): 「指着 TNT 左键=引爆, 右键/
    触屏轻点=照常摆放」(2026-12 用户票改口: 摆放键不触发 TNT); 触屏点燃=挖
    动作路径(铲子 ⛏️ 瞄 TNT 短按/长按连挖扫过), TNT 面上贴放不再被点燃吞掉。
    **重力**(2026-12 用户票): TNT=fall 旗标方块(config 级联白名单)——支撑被
    炸/挖掉的 TNT 按级联规则④整体下沉(放置半空即落地 P9 同沙), 点燃中的
    TNT 随级联移动时引信坐标随迁(buildFusesFollow, 漏迁=引信在旧坐标空烧,
    到点「块不在就熄灭」永不爆)。 */
const BUILD_TNT_FUSE = 1.5; /* 引信秒数(探险 ADV_TNT_FUSE 同款) */
const BUILD_TNT_R = 3.5; /* 单块爆炸半径(探险 ADV_TNT_R 同款) */
const BUILD_TNT_STACK_STEP = 1.25; /* 聚叠步长: 簇内每多一块 TNT 的半径增幅 */
const BUILD_TNT_MAX = 8; /* 聚叠封顶块数(致密堆叠的威力护栏; 8 块=半径 12.25 上限), 封顶溢出的圈内 TNT 链式接力 */
const buildFuses = []; /* 已点燃引信 {x, y, z, t, sparkT} */
/* 引信不跨场引爆(会在新图坐标起爆=串档事故, 探险同款) */
function buildTntReset() {
  buildFuses.length = 0;
}
/* 点击点燃(手持任意); 同格重复点击不叠加 */
function buildIgnite(x, y, z) {
  if (y <= 0) return; /* y=0 绝对基岩层不参与 TNT 点燃 */
  for (const f of buildFuses) {
    if (f.x === x && f.y === y && f.z === z) return;
  }
  buildFuses.push({x, y, z, t: BUILD_TNT_FUSE, sparkT: 0});
  sfx('click');
  SpeechKit.speak('点燃啦，快退后！');
  showToast('🧨 点燃啦，快退后！', 2200);
}
/* 引信倒计时: 顶上火花弧观感 + 到点起爆。按点燃顺序处理(先点的先爆,
   同帧到点从队首起——长条从点击处一节节炸过去); 爆炸会在队尾追加链式
   引信(新引信 t=满值, 本帧不会连爆) */
function buildFuseTick(dt) {
  for (let i = 0; i < buildFuses.length; i++) {
    const f = buildFuses[i];
    f.t -= dt;
    f.sparkT -= dt;
    if (f.sparkT <= 0) {
      f.sparkT = 0.3;
      Fx.arc(f.x + 0.5, f.y + 1.2, f.z + 0.5, {color: 0xffd23f, dur: 0.22}); /* 引信火花 */
    }
    if (f.t <= 0) {
      buildFuses.splice(i, 1);
      i--; /* 补位: 后续元素前移, 本下标不跳过 */
      /* 块还在才爆: 被同伴聚叠爆吞并的 TNT, 其残留引信就地熄灭(否则空爆二次结算) */
      if (getBlock(f.x, f.y, f.z) === B_TNT) {
        buildExplode(f.x, f.y, f.z);
      }
    }
  }
}
/* 引信随迁(重力 TNT 接线, 2026-12 用户票): TNT 带 fall 旗标后, 被级联移动的
    点燃 TNT(支撑被炸/挖掉而下沉)引信坐标跟到落点——否则引信在旧坐标空烧,
    到点「块还在才爆」守卫就地熄灭, 点着的 TNT 永远不爆。只认移动条目
    ({x,y,z,id,to}): TNT 是 fall 块, 级联对它只移不拆, 移除条目不会出现。
    爆炸与挖/放两条编辑路径都吃级联清单, 各调一次(清单是逐格即时结算的
    增量, 顺序消费天然正确——先爆的先迁, 后爆的接着迁)。 */
function buildFusesFollow(removed) {
  for (const r of removed) {
    if (r.id !== B_TNT || !r.to) continue;
    for (const f of buildFuses) {
      if (f.x === r.x && f.y === r.y && f.z === r.z) {
        f.x = r.to.x; f.y = r.to.y; f.z = r.to.z;
        break;
      }
    }
  }
}
/* 核心簇吸收(聚叠爆的「叠」字本体): 爆源**固定半径(BUILD_TNT_R)**内的
    TNT 一次全吞并簇——吸收半径不随簇增长(长条不会被一口吞成巨爆),
    BUILD_TNT_MAX 仍封顶(致密堆叠的威力护栏)。簇外圈内 TNT 不在这里,
    由 buildExplode 的破坏循环链式依次点燃。 */
function buildTntCluster(x, y, z) {
  const cx = x + 0.5; const cy = y + 0.5; const cz = z + 0.5;
  const cells = [[x, y, z]];
  let n = 1;
  const r = Math.ceil(BUILD_TNT_R);
  for (let dx = -r; dx <= r; dx++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        const bx = x + dx; const by = y + dy; const bz = z + dz;
        if (by <= 0) continue; /* y=0 绝对基岩层不参与 TNT 簇吸收 */
        if (bx === x && by === y && bz === z) continue; /* 源格已在簇内 */
        if (Math.hypot(bx + 0.5 - cx, by + 0.5 - cy, bz + 0.5 - cz) > BUILD_TNT_R) continue;
        if (getBlock(bx, by, bz) !== B_TNT || n >= BUILD_TNT_MAX) continue;
        cells.push([bx, by, bz]);
        n++;
      }
    }
  }
  return {cells, n};
}
/* 聚叠爆结算: 核心簇(基础半径内)吸收定威力 → Fx.boom 观感(音效震屏内含,
    随簇放大) → 簇内 TNT 一次批量吞并(editBlockBulk: 光场合带一次重算 +
    单次收口, 取代逐格区域重算——满簇数千格逐格重算是大爆卡顿根因) →
    最终半径遍历破坏, 圈内其余 TNT **链式依次点燃**(各自引信各自爆,
    一节节炸过去)。碎屑观感为破坏格采样撒粉(≤24 点, 取代逐格 6 颗 ×
    数千格的 Mesh 分配), 聚簇补地面尘环(径向低速掀尘)。 */
function buildExplode(x, y, z) {
  const cl = buildTntCluster(x, y, z);
  const R = BUILD_TNT_R + (cl.n - 1) * BUILD_TNT_STACK_STEP;
  Fx.boom(x + 0.5, y + 0.5, z + 0.5,
      {r1: R + 1.5, n: 14 + cl.n * 4, kick: Math.min(1, 0.6 + cl.n * 0.08)});
  const cx = x + 0.5; const cy = y + 0.5; const cz = z + 0.5;
  const r = Math.ceil(R);
  const cells = [];
  const seen = new Set(); /* 簇内格先入列(能量并入本爆), 球遍历按 key 去重 */
  for (const c of cl.cells) {
    const k = blockKey(c[0], c[1], c[2]);
    seen.add(k);
    cells.push({x: c[0], y: c[1], z: c[2]});
  }
  for (let dx = -r; dx <= r; dx++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        const bx = x + dx; const by = y + dy; const bz = z + dz;
        if (by <= 0) continue; /* y=0 绝对基岩硬底线: TNT 永不炸穿世界最底层 */
        if (Math.hypot(bx + 0.5 - cx, by + 0.5 - cy, bz + 0.5 - cz) > R) continue;
        const k = blockKey(bx, by, bz);
        if (seen.has(k)) continue;
        const id = getBlock(bx, by, bz);
        const def = id ? BLOCKS[id] : null;
        if (id === 0 || id === B_BEDROCK || !def || def.hard == null) continue; /* 空气/基岩/水/创造专属免疫 */
        if (id === B_TNT) { // 圈内 TNT 链式依次点燃(不吞并不破坏, 接力棒)
          buildIgnite(bx, by, bz);
          continue;
        }
        seen.add(k);
        cells.push({x: bx, y: by, z: bz});
      }
    }
  }
  /* 账本: 破坏格先记 0, 级联两格账结算后补(空气/水/免疫格不入账——旧逐格
     路径连它们都记 0, 大爆会把存档账本灌到超限) */
  for (const c of cells) buildJournal.mark(blockKey(c.x, c.y, c.z), 0);
  const results = editBlockBulk(cells);
  for (const res of results) {
    buildFusesFollow(res.removed); /* 重力 TNT 引信随迁(移动条目, 先于起爆消费) */
    for (const c of res.removed) {
      buildJournal.mark(blockKey(c.x, c.y, c.z), 0);
      if (c.to) buildJournal.mark(blockKey(c.to.x, c.to.y, c.to.z), c.id);
    }
  }
  /* 碎屑观感: 破坏格等距采样撒粉(真实方块位置, ≤24 点 ×4 颗), 聚簇加尘环 */
  const stride = Math.max(1, Math.ceil(results.length / 24));
  for (let i = 0; i < results.length; i += stride) {
    Fx.debrisBurst(results[i].x + 0.5, results[i].y + 0.8, results[i].z + 0.5, 4, {life: 0.8});
  }
  if (cl.n > 1) {
    Fx.debrisBurst(x + 0.5, y + 0.5, z + 0.5, Math.min(40, 8 + cl.n * 4), {ring: true, life: 1});
  }
}

/* ============================================================
   怪物栏 (建造模式专属, 2026-12 用户确认方案): 全怪物库 49 种按族选怪 →
   像方块一样摆进场景; 只在建造模式生效, 其他模式不存在(切模式 main.js
   Mobs.clear 兜底 + cleanup 同清)
   ------------------------------------------------------------
   · 页签: 🧱 方块(现有) / 👾 怪物 — 默认方块页零变化; 桌面 M 键切换
   · 怪物栏: 12 族页签(代表怪头像 = 族内第一只) + 怪物行 [🧹 收回 |
     本族怪物槽(宽度随名字, 数字键 1~7/滚轮选) | 🧺 全部收回(两点确认)]
   · 摆法=放方块: 桌面右键 / 触屏轻点画面 / 触屏 ⛏️ 主动作键; 怪物页里
     方块挖/放/TNT 点燃全部挂起(不会误挖误炸)
   · 和平: 只调 Mobs.update/render(引擎游荡本能 wander), 不写任何战斗 AI
     — 不索敌不攻击不爆炸不互殴; 主角不掉血; 影子不挡路(与现网各模式同)
   · 持久化: buildMobs 按场景存 {type,x,y,z,yaw} 进建造档; 重置场景连怪清;
     旧档无 mobs 字段读作空
   ============================================================ */
const BUILD_MOB_GROUPS = BuildMobCore.groups(MOB_TYPES, FAMILIES);
const BUILD_MOB_FACE = {}; /* 头像 dataURL 缓存(一型一次; 引擎同源 Mobs.face) */
const buildMobUi = {
  tab: 'blocks', /* 'blocks' | 'mobs' */
  familyKey: BUILD_MOB_GROUPS[0].key,
  held: {kind: 'mob', type: BUILD_MOB_GROUPS[0].members[0]}, /* 或 {kind:'remove'} */
  lastPick: {}, /* 族 key → 上次选中的怪 */
  clearArmed: false,
  clearT: 0,
  mounted: false,
};

function buildMobFace(type) {
  if (!BUILD_MOB_FACE[type]) BUILD_MOB_FACE[type] = Mobs.face(type);
  return BUILD_MOB_FACE[type];
}
function buildMobName(type) {
  return (MOB_TYPES[type] && MOB_TYPES[type].name) || type;
}
function buildMobGroupNow() {
  return BUILD_MOB_GROUPS.find((g) => g.key === buildMobUi.familyKey) || BUILD_MOB_GROUPS[0];
}
function buildMobGroupOf(type) {
  return BUILD_MOB_GROUPS.find((g) => g.members.indexOf(type) >= 0) || null;
}
function buildMobHint(name, tts, desc) {
  if (typeof kitHint === 'function') kitHint({name, tts, desc}, document);
}

/* ---------- HUD 渲染(页签 / 族页签行 / 怪物行; 停靠栏把 #hotbar 一起管) ---------- */
function buildMobFamChipVisible() {
  const row = document.getElementById('buildFamRow');
  if (!row || !row.querySelector) return;
  const active = row.querySelector('.bfam.active');
  if (!active || row.scrollWidth <= row.clientWidth + 1) return;
  const rr = row.getBoundingClientRect();
  const ar = active.getBoundingClientRect();
  row.scrollLeft += (ar.left + ar.width / 2) - (rr.left + rr.width / 2);
}
function buildMobFamRowRender() {
  const row = document.getElementById('buildFamRow');
  if (!row) return;
  row.innerHTML = '';
  for (const g of BUILD_MOB_GROUPS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bfam' + (g.key === buildMobUi.familyKey ? ' active' : '');
    b.dataset.family = g.key;
    b.title = g.name + '（' + g.members.length + ' 种）';
    b.setAttribute('aria-label', g.name);
    b.innerHTML = '<img alt="" draggable="false" src="' + buildMobFace(g.members[0]) + '">' +
      '<span>' + g.name + '</span>';
    b.addEventListener('click', () => buildMobPickFamily(g.key));
    row.appendChild(b);
  }
  buildMobFamChipVisible();
}
function buildMobBarRender() {
  const bar = document.getElementById('buildMobBar');
  if (!bar) return;
  const g = buildMobGroupNow();
  bar.innerHTML = '';
  const rm = document.createElement('button');
  rm.type = 'button';
  rm.className = 'bslot btool';
  rm.id = 'buildRemoveTool';
  rm.title = '收回';
  rm.setAttribute('aria-label', '收回');
  rm.innerHTML = '<span class="bemoji">🧹</span><span class="blbl">收回</span>';
  rm.addEventListener('click', () => buildMobPickRemove());
  bar.appendChild(rm);
  const d1 = document.createElement('span');
  d1.className = 'bdiv';
  bar.appendChild(d1);
  g.members.forEach((type, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bslot bmob';
    b.dataset.type = type;
    b.title = buildMobName(type);
    b.setAttribute('aria-label', buildMobName(type));
    b.innerHTML = '<span class="bnum">' + (i + 1) + '</span>' +
      '<img class="bface" alt="" draggable="false" src="' + buildMobFace(type) + '">' +
      '<span class="blbl">' + buildMobName(type) + '</span>';
    b.addEventListener('click', () => buildMobPickMonster(type));
    bar.appendChild(b);
  });
  const d2 = document.createElement('span');
  d2.className = 'bdiv';
  bar.appendChild(d2);
  const cl = document.createElement('button');
  cl.type = 'button';
  cl.className = 'bslot btool';
  cl.id = 'buildClearMobs';
  cl.title = '全部收回';
  cl.setAttribute('aria-label', '全部收回');
  cl.innerHTML = '<span class="bemoji">🧺</span><span class="blbl">全部收回</span>';
  cl.addEventListener('click', () => buildMobClearClick());
  bar.appendChild(cl);
  buildMobActiveSync();
}
function buildMobActiveSync() {
  const inMob = buildMobUi.tab === 'mobs';
  const tb = document.getElementById('buildTabBlocks');
  const tm = document.getElementById('buildTabMobs');
  if (tb) tb.classList.toggle('active', !inMob);
  if (tm) tm.classList.toggle('active', inMob);
  const row = document.getElementById('buildFamRow');
  if (row) {
    [...row.children].forEach((c) => c.classList.toggle('active', c.dataset.family === buildMobUi.familyKey));
  }
  const rm = document.getElementById('buildRemoveTool');
  if (rm) rm.classList.toggle('active', inMob && buildMobUi.held.kind === 'remove');
  const bar = document.getElementById('buildMobBar');
  if (bar) {
    [...bar.children].forEach((s) => {
      if (s.dataset && s.dataset.type) {
        s.classList.toggle('active', inMob && buildMobUi.held.kind === 'mob' &&
          s.dataset.type === buildMobUi.held.type);
      }
    });
  }
}
function buildDocClassSync() {
  if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
  document.body.classList.toggle('build-dock-on', buildMobUi.mounted);
  document.body.classList.toggle('build-dock-mobs', buildMobUi.mounted && buildMobUi.tab === 'mobs');
}
function buildMobHudSync() {
  if (typeof document === 'undefined') return;
  const dock = document.getElementById('buildDock');
  if (!dock) return;
  const inMob = buildMobUi.tab === 'mobs';
  const hotbar = document.getElementById('hotbar');
  if (hotbar) hotbar.style.display = inMob ? 'none' : 'flex';
  const area = document.getElementById('buildMobArea');
  if (area) area.hidden = !inMob;
  buildMobActiveSync();
  if (inMob) {
    /* 触屏主动作键: 怪物页显示当前所选怪的头像(收回工具沿用怪物图标) + 放怪/收回 */
    if (typeof Input !== 'undefined' && Input && typeof Input.refreshMain === 'function') {
      Input.refreshMain('creeper', buildMobUi.held.kind === 'remove' ? '收回' : '放怪');
      if (buildMobUi.held.kind === 'mob' && buildMobUi.held.type) {
        const img = document.querySelector && document.querySelector('#touchActs .main img');
        if (img) img.src = buildMobFace(buildMobUi.held.type);
      }
    }
  } else if (buildHb) {
    buildHeld.sync(); /* 回方块页恢复手持方块/铁锹观感与主动作键图标 */
  }
  buildDocClassSync();
}
function buildMobUiMount() {
  if (typeof document === 'undefined') return;
  const dock = document.getElementById('buildDock');
  if (!dock) return;
  const hotbar = document.getElementById('hotbar');
  if (hotbar) dock.appendChild(hotbar); /* 页签在上、快捷栏/怪物栏在下: 停靠栏统一居中 */
  buildMobUi.tab = 'blocks'; /* 每次进建造模式从方块页开始(行为与旧版一致) */
  buildMobUi.mounted = true;
  dock.hidden = false;
  buildMobFamRowRender();
  buildMobBarRender();
  const tb = document.getElementById('buildTabBlocks');
  const tm = document.getElementById('buildTabMobs');
  if (tb) tb.onclick = () => buildMobTabTo('blocks');
  if (tm) tm.onclick = () => buildMobTabTo('mobs');
  buildMobHudSync();
}
function buildMobUiUnmount() {
  buildMobClearDisarm();
  buildMobUi.mounted = false;
  if (typeof document === 'undefined') return;
  const dock = document.getElementById('buildDock');
  const hotbar = document.getElementById('hotbar');
  const hud = document.getElementById('hud');
  if (dock) dock.hidden = true;
  if (hotbar && dock && hotbar.parentNode === dock && hud && hud.parentNode) {
    hud.parentNode.insertBefore(hotbar, hud); /* 快捷栏搬回原位(#hud 之前, 与 index.html 原序同) */
  }
  if (hotbar) hotbar.style.display = '';
  buildDocClassSync();
}

/* ---------- 选怪状态与语音/气泡 ---------- */
function buildMobAnnounceHeld() {
  if (buildMobUi.held.kind === 'remove') {
    buildMobHint('🧹 收回', '收回', '点一下画面里的怪物，把它收回来');
    return;
  }
  const type = buildMobUi.held.type;
  const g = buildMobGroupOf(type);
  buildMobHint(buildMobName(type), buildMobName(type), (g ? g.name + ' · ' : '') + '点一下画面就能放下它');
}
function buildMobTabTo(tab) {
  if (tab !== 'blocks' && tab !== 'mobs') return;
  if (buildMobUi.tab === tab) return;
  buildMobUi.tab = tab;
  buildMobClearDisarm();
  if (tab === 'mobs') buildHoldMine.hold(false);
  buildMobHudSync();
  if (tab === 'mobs') buildMobAnnounceHeld();
  else buildMobHint('🧱 方块', '方块栏', '挖方块 / 放方块，和以前一样');
}
function buildMobToggleTab() {
  buildMobTabTo(buildMobUi.tab === 'mobs' ? 'blocks' : 'mobs');
}
function buildMobPickFamily(key) {
  const g = BUILD_MOB_GROUPS.find((x) => x.key === key);
  if (!g) return;
  buildMobUi.familyKey = key;
  buildMobBarRender();
  buildMobFamChipVisible();
  buildMobPickMonster(buildMobUi.lastPick[key] || g.members[0]);
}
function buildMobPickMonster(type, silent) {
  if (!MOB_TYPES[type] || type === 'mix') return;
  const g = buildMobGroupOf(type);
  const famChanged = !!(g && g.key !== buildMobUi.familyKey);
  if (g) {
    buildMobUi.familyKey = g.key;
    buildMobUi.lastPick[g.key] = type;
  }
  buildMobUi.held = {kind: 'mob', type};
  buildMobClearDisarm();
  if (famChanged) {
    buildMobBarRender();
    buildMobFamChipVisible();
  }
  buildMobHudSync();
  if (!silent) buildMobAnnounceHeld();
}
function buildMobPickRemove() {
  buildMobUi.held = {kind: 'remove'};
  buildMobClearDisarm();
  buildMobHudSync();
  buildMobHint('🧹 收回', '收回', '点一下画面里的怪物，把它收回来');
}
function buildMobSelectByDigit(n) {
  if (buildMobUi.tab !== 'mobs') return false;
  const type = buildMobGroupNow().members[n - 1];
  if (type) buildMobPickMonster(type);
  return true;
}
function buildMobCycle(d) {
  if (buildMobUi.tab !== 'mobs') return false;
  const g = buildMobGroupNow();
  const cur = buildMobUi.held.kind === 'mob' ? g.members.indexOf(buildMobUi.held.type) : -1;
  const base = cur < 0 ? (d > 0 ? -1 : 0) : cur;
  const next = g.members[(base + d + g.members.length) % g.members.length];
  if (next) buildMobPickMonster(next);
  return true;
}
/* 桌面指针锁: [ / ] 换族(触屏点族页签同路) */
function buildMobCycleFamily(d) {
  if (buildMobUi.tab !== 'mobs') return false;
  const n = BUILD_MOB_GROUPS.length;
  const i = BUILD_MOB_GROUPS.findIndex((g) => g.key === buildMobUi.familyKey);
  const next = BUILD_MOB_GROUPS[((i < 0 ? 0 : i) + d + n) % n];
  if (next) buildMobPickFamily(next.key);
  return true;
}
/* 桌面指针锁: Q = 收回工具 / 再按切回上一只怪 */
function buildMobToggleRemove() {
  if (buildMobUi.tab !== 'mobs') return false;
  if (buildMobUi.held.kind === 'remove') {
    const g = buildMobGroupNow();
    buildMobPickMonster(buildMobUi.lastPick[g.key] || g.members[0]);
  } else {
    buildMobPickRemove();
  }
  return true;
}

/* ---------- 全部收回: 两点确认(3s 未点第二下自动复位; update 计时, 暂停即冻结) ---------- */
function buildMobClearDisarm() {
  if (!buildMobUi.clearArmed) return;
  buildMobUi.clearArmed = false;
  buildMobUi.clearT = 0;
  if (typeof document === 'undefined') return;
  const b = document.getElementById('buildClearMobs');
  if (b) {
    b.classList.remove('armed');
    const l = b.querySelector('.blbl');
    if (l) l.textContent = '全部收回';
  }
}
function buildMobClearAll() {
  const rows = buildMobs[buildSceneId] || [];
  const n = rows.length;
  if (!n) {
    showToast('场景里还没有怪物哦');
    return false;
  }
  buildMobs[buildSceneId] = [];
  Mobs.clear();
  buildJournal.touch();
  showToast('🧺 全部收回来啦！共 ' + n + ' 只');
  if (typeof SpeechKit !== 'undefined' && SpeechKit) SpeechKit.speak('全部收回来啦，共' + n + '只');
  return true;
}
function buildMobClearClick() {
  if (!buildMobUi.clearArmed) {
    buildMobUi.clearArmed = true;
    buildMobUi.clearT = 3;
    const b = document.getElementById('buildClearMobs');
    if (b) {
      b.classList.add('armed');
      const l = b.querySelector('.blbl');
      if (l) l.textContent = '再点一次';
    }
    showToast('⚠️ 再点一次「全部收回」：把场景里的怪物全收走');
    return;
  }
  buildMobClearDisarm();
  buildMobClearAll();
}
function buildMobUiTick(dt) {
  if (!buildMobUi.clearArmed) return;
  buildMobUi.clearT -= dt;
  if (buildMobUi.clearT <= 0) buildMobClearDisarm();
}

/* ---------- 摆怪 / 收回 / 重建(实体层; 只跑引擎本能, 无战斗 AI) ---------- */
function buildMobSpawn(type, x, z, y, yaw) {
  const cfg = MOB_TYPES[type];
  if (!cfg || type === 'mix') return null;
  const box = BuildMobCore.wander(x, z, BuildMobCore.WANDER_R, WORLD_W, WORLD_D);
  const flyY = cfg.fly ? y + BuildMobCore.FLY_LIFT : undefined;
  /* label:false — 装饰怪不画名牌/血条(无血量概念); wander — 落点附近小范围散步 */
  const m = Mobs.spawn(type, x, z, {yaw: yaw || 0, label: false, wander: box, flyY});
  if (!m) return null;
  if (!cfg.fly) {
    m.pos.y = y; /* pos.y 垂直落位白名单(mobs.js 头注): 楼上/桌面/屋顶按显式 y 落位 */
    Mobs.settle(m);
  }
  return m;
}
function buildMobRebuild() {
  Mobs.clear(); /* 清旧场景怪 + 冲刷批次 */
  const rows = buildMobs[buildSceneId] || [];
  for (const row of rows) {
    const m = buildMobSpawn(row.type, row.x, row.z, row.y, row.yaw);
    if (m) m.__buildRow = row; /* 模式私有挂件: 收回时反查存档行 */
  }
  Mobs.render();
}
function buildMobPlace(hit) {
  if (buildMobUi.held.kind !== 'mob') return false;
  const type = buildMobUi.held.type;
  const cfg = MOB_TYPES[type];
  if (!cfg) return false;
  const spot = BuildMobCore.target(hit, getBlock, BLOCKS, {w: WORLD_W, d: WORLD_D, h: WORLD_H});
  if (!spot) {
    showToast('这里放不下怪物哦，换个地面或方块面试试');
    return false;
  }
  if (BuildMobCore.blockedByPlayer(spot, cfg, pos, PLAYER)) {
    showToast('先让开一点，别把怪物压在主角身上啦');
    return false;
  }
  const faceYaw = Math.atan2(pos.x - spot.x, pos.z - spot.z); /* 放下时面向主角 */
  const m = buildMobSpawn(type, spot.x, spot.z, spot.y, faceYaw);
  if (!m) return false;
  const row = {type, x: spot.x, y: spot.y, z: spot.z, yaw: faceYaw};
  (buildMobs[buildSceneId] = buildMobs[buildSceneId] || []).push(row);
  m.__buildRow = row;
  buildJournal.touch(); /* 怪物清单随世界档 5s 节流落盘 */
  if (typeof Fx !== 'undefined' && Fx && Fx.debrisBurst) {
    Fx.debrisBurst(spot.x, spot.y + 0.5, spot.z, 8,
        {color: cfg.fly ? 0xffe27a : 0xfff2c8, life: 0.5, ring: true});
  }
  const name = buildMobName(type);
  showToast('👾 一只' + name + '来啦！');
  if (typeof SpeechKit !== 'undefined' && SpeechKit) SpeechKit.speak('一只' + name + '来啦！');
  return true;
}
function buildMobPickTarget() {
  if (typeof CameraRig === 'undefined' || typeof camera === 'undefined') return null;
  const aim = CameraRig.aim(camera);
  const reach = (PLAYER.reach || 6) + 1;
  let blockT;
  if (typeof raycastVoxel === 'function') {
    const bh = raycastVoxel(aim.origin, aim.dir, reach);
    if (bh && Number.isFinite(bh.t)) blockT = bh.t; /* 墙/方块挡在怪前面时收不到墙后的怪 */
  }
  const targets = [];
  for (const m of Mobs.list()) {
    if (m.dead || m.gone) continue;
    const cfg = m.cfg || {};
    targets.push({m, x: m.pos.x, y: m.pos.y, z: m.pos.z, h: cfg.h || 1.8,
      r: Math.max(0.3, (cfg.hitR || 0.55) + 0.15)});
  }
  const hit = BuildMobCore.pickRay(aim.origin, aim.dir, targets, reach, blockT);
  return hit ? hit.m : null;
}
function buildMobRemoveRef(m) {
  if (!m) return false;
  const arr = buildMobs[buildSceneId] || [];
  const row = m.__buildRow;
  let i = row ? arr.indexOf(row) : -1;
  if (i < 0) i = arr.findIndex((r) => r.type === m.type && r.x === m.pos.x && r.z === m.pos.z);
  if (i >= 0) arr.splice(i, 1);
  Mobs.remove(m); /* 引擎回收管线: 下帧 update dispose */
  buildJournal.touch();
  return true;
}
function buildMobTryRemove() {
  const m = buildMobPickTarget();
  if (!m) {
    showToast('点一只怪物，把它收回来');
    return false;
  }
  const name = buildMobName(m.type);
  const x = m.pos.x;
  const y = m.pos.y;
  const z = m.pos.z;
  buildMobRemoveRef(m);
  if (typeof Fx !== 'undefined' && Fx && Fx.debrisBurst) {
    Fx.debrisBurst(x, y + 0.5, z, 6, {color: 0xfff2c8, life: 0.45, ring: true});
  }
  showToast('🧹 收回了一只「' + name + '」');
  if (typeof SpeechKit !== 'undefined' && SpeechKit) SpeechKit.speak('收回了一只' + name);
  return true;
}
function buildMobMouse(button, hit) {
  if (buildMobUi.held.kind === 'remove') {
    if (button === 0 || button === 2) buildMobTryRemove(); /* 左键/右键/触屏轻点都=收走瞄准的怪 */
    return;
  }
  if (button === 2) {
    buildMobPlace(hit); /* 右键/触屏轻点/⛏️主动作键 = 摆放 */
    return;
  }
  if (button === 0) showToast('👾 怪物页：右键摆放 · 数字/滚轮选怪 · Q 收回 · X 全部收回');
}
/* 触屏 ⛏️ 主动作键: 方块页=原智能分派(挖/放); 怪物页=放一只/收回一只(不连发) */
const buildBlockMainAct = mkMainAct(buildHeld.isBlock);
function buildMainAct() {
  if (buildMobUi.tab === 'mobs') {
    aimClick(2);
    return false;
  }
  return buildBlockMainAct();
}

/* ---------- 模式对象 ---------- */
const BuildMode = mkMode({
  id: 'build',
  chrome: {score: 'none', hotbar: 'flex'},
  hotbar: buildHb,
  touch: [ /* ⛏️ 智能主动作键(手持感知, 用户拍板 2026-10-24): 选中方块→放置一次
     (mkMainAct 返 false 不连发 — 儿童向刻意偏离: MC 按住实为连放, 见
     docs/mc-held-item-action-research.md Q3), 铲子槽→挖起步+按住连挖
     (250ms/块); 画布轻点仍是放置; ✈️ 飞行开关 */
    {icon: 'shovel', label: '挖/放', holdAct: buildMainAct}, /* 怪物页=放怪/收回一次, 方块页=原智能分派 */
    {icon: 'fly', label: '飞行', act: ()=>buildToggleFly()},
  ],
  init() {
    if (!buildSceneId) buildSceneId = buildLoadSave() || BUILD_SCENES[0].id;
    /* 流体账本缝(liquid D8): 流体写格(流动/消退/混合/冲毁)即时入当前场景 edits
       账本——逐格最后写赢, 重进精确恢复水位; 流体格带 {id,lv}, 其余保持数字 */
    setFluidEditSink((x, y, z, id, lv) => {
      if (y <= 0) return; /* y=0 绝对基岩不入流体账本 */
      buildJournal.mark(blockKey(x, y, z), fluidCell(id, lv, BLOCKS));
      /* 流体写格入节流窗: 漏置位 → 只动水时永不触发 5s 落盘, 关页即丢水位(mark 自带置脏) */
    });
    buildMobUiMount(); /* 页签胶囊 + 怪物栏 DOM 就位(默认方块页); #hotbar 搬进停靠栏 */
    buildLoadScene(buildSceneId); /* 场景重建 + 怪物按档重刷(buildMobRebuild) */
    buildSceneMenu();
    buildHb.select(1); /* 默认选中第 2 格方块: 第 1 格铁锹是显式挖掘入口, 拿方块进场即放置态 */
    buildHeld.sync(); /* 手持观感对齐选中槽(select 同格不触发 onPick, 显式兜底) */
  },
  onPageHide() {/* 关页兜底存档(main.js pagehide 收口, 2026-10 树苗丢档修复同款):
      世界档 5s 节流窗口内直接关页/刷新 → 窗口内的建造改动全丢; 这里同步落盘
      (localStorage 同步写, pagehide 内安全), 服务器 push 由 main.js 统一补发 */
    buildJournal.pageHide();
  },
  cleanup() {
    buildJournal.flush();
    setFluidEditSink(null); /* 流体账本缝解除(liquid D8: 不渗进其他模式) */
    setFly(false); /* 飞行态复位走意图入口 */
    buildTntReset(); /* TNT 引信清场(不跨模式引爆) */
    buildHoldMine.hold(false); /* 长按连挖场: 退出模式即收 */
    buildMobUiUnmount(); /* 页签/怪物栏收起, #hotbar 搬回原位 */
    Mobs.clear(); /* 装饰怪清场(不渗进其他模式; main.js 切模式兜底同清) */
    Avatar.setItem(PLAYER.heldItem); /* 手持物复位(Avatar 跨模式存活, 照下界先例) */
  },
  buildMenu() {
    buildSceneMenu();
  }, // 打开菜单页时刷新高亮(主菜单点模式卡的路径)
  onMenu() {/* 解锁回调(桌面 Esc/B · 触屏 ⏸ 暂停): onLockChanged 对定义了本钩子的
      模式不再代翻菜单页(先例 adventure onMenu), 翻页在这里自己做; 并刷新场景页——
      换场景走「点卡片=换场并进场」, 不重建则卡片高亮与重置钮文案停在旧场景,
      而重置清的是当前场景: 每次回菜单都必须跟上 */
    buildMobClearDisarm();
    buildSceneMenu();
    showPage('build');
  },
  update(dt) {
    buildHoldMine.step(dt); /* 触屏长按连挖(桌面不触发: hold 恒 false) */
    buildFuseTick(dt); /* TNT 引信倒计时: 火花观感 + 到点起爆 */
    buildJournal.tick(); /* 世界存档节流 5s(探险同款, 时序收编 journal) */
    buildMobUiTick(dt); /* 全部收回武装态 3s 倒计时(暂停即冻结) */
    Mobs.update(dt); /* 怪物本能: 游荡/贴地/步态(无战斗 AI — 和平装饰怪) */
    Mobs.render(); /* 实例批次合批渲染(须在 update 之后) */
  },
  /* 触屏长按起止(input.js 手势路由): 连挖计时器复位 */
  onHold(active) {
    buildHoldMine.hold(active);
  },
  /* 数字键/滚轮: 怪物页内选当前族怪物(拦截, 不动快捷栏); 方块页回落 mkMode 默认 */
  onDigit(n) {
    return buildMobSelectByDigit(n);
  },
  onWheel(d) {
    return buildMobCycle(d);
  },
  onKey(code) {
    if (code==='KeyF') buildToggleFly();
    if (code==='KeyR') buildResetScene();
    if (code==='KeyM') buildMobToggleTab(); /* 桌面指针锁下点不到 DOM: M 切方块/怪物页 */
    /* 怪物页键盘等价操作(桌面指针锁下鼠标点不到 DOM 页签/按钮): [ ] 换族 · Q 收回 · X 全部收回 */
    if (code==='BracketLeft') buildMobCycleFamily(-1);
    if (code==='BracketRight') buildMobCycleFamily(1);
    if (code==='KeyQ') buildMobToggleRemove();
    if (code==='KeyX' && buildMobUi.tab === 'mobs') buildMobClearClick();
  },
  /* 挖/放编辑原语走 mode-kit 的 editHit(2026-10-26 镜像收编): 底层守卫/
     手持感知/空置/玩家碰撞在 kit, 本模式只做建造私有政策——记账 */
  onMouse(button, hit) {
    if (buildMobUi.tab === 'mobs') {
      /* 怪物页: 方块挖/放/TNT 全挂起, 只放怪/收回 */
      buildMobMouse(button, hit);
      return;
    }
    if (button === 0 && hit && getBlock(hit.x, hit.y, hit.z) === B_TNT) { // TNT: 左键点燃(手持任意), 右键/触屏轻点不拦(照常摆放)
      buildIgnite(hit.x, hit.y, hit.z);
      return;
    }
    const e = editHit(button, hit, () => buildHeld.itemId());
    if (!e) return;
    /* 记账供存档(liquid D8): 流体格带 {id,lv}(放置=源 lv0), 其余保持数字
       (编码判据单份在 world-journal-core 的 fluidCell); mark 自带置脏 */
    buildJournal.mark(blockKey(e.x, e.y, e.z), fluidCell(e.id, 0, BLOCKS));
    buildFusesFollow(e.removed); /* 重力 TNT 引信随迁: 挖塌点燃 TNT 的支撑, 引信跟到落点 */
    for (const r of e.removed) {/* 级联同记(D5/D7): 移动两格(原格 0+落格 id), 移除一格 */
      buildJournal.mark(blockKey(r.x, r.y, r.z), 0);
      if (r.to) buildJournal.mark(blockKey(r.to.x, r.to.y, r.to.z), r.id);
    }
  },
  onVoidFall() { // 保留自定义: 回出生点时需同时关飞行
    const sc = BUILD_SCENES.find((s)=>s.id===buildSceneId);
    if (sc) buildSpawnAt(sc);
  },
  hud(hit) {
    const sc = BUILD_SCENES.find((s)=>s.id===buildSceneId);
    const lines = [
      `场景: ${sc?sc.name:'-'} · 已建造 ${buildEdits[buildSceneId].size} 块` +
        ` · 怪物 ${(buildMobs[buildSceneId] || []).length} 只`,
      `位置: ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)}`,
      `FPS: ${fps}${flyMode?' · <b>✈️ 飞行中</b>':''}`,
      `手持: ${buildHeld.isBlock() ? BLOCKS[buildHeld.itemId()].name : '铁锹'} · 注视: ${ModeKit.lookName(hit)}`,
      `F 飞行 · R 重置场景 · M 怪物栏 · B 菜单`,
    ];
    if (buildMobUi.tab === 'mobs') {
      lines.push('怪物页: [ ] 换族 · 1~7/滚轮选怪 · 右键摆放 · Q 收回 · X 全部收回');
    }
    return lines;
  },
});

