'use strict';
/* ============================================================
   渲染 adapter（World · 术语见 GLOSSARY.md 的"场景装填/全图常驻"）— 引擎层
   ------------------------------------------------------------
   体素模型的渲染端: 场景/灯光/贴图/区块网格(全图全细节常驻)/编辑管线/高亮。
   纯体素数据(存取/碰撞/物理/射线/光场存储/水位面)在 js/voxel.js — 本文件不定义游戏规则。
   interface: loadScene(建场 seam: 清场→批量建→流体激活→光场全量→渐进收尾入队) / markDirty /
     pumpRemesh(每帧按预算构建, 编辑优先于铺满填充) / rebuildAll(全图全细节
     常驻: 渐进铺满) / reorderFillQueue(铺满队列未派发段按当前位置重排,
     T-W13 脚下圈先行, 只动次序不碰在途与编辑面) / editBlock·editBlockDirty(破坏返回方块
      级联清单, 设计稿 block-lifecycle D3; 编辑经 setBlockLit 连带双通道光场
      增量, 昼夜 §3.3/D4) / applySweep(世界卫生清扫, P14/D9)
      / applyDaylight(昼夜场景驱动: 天色/平行光强/日月轨道/云层漂移 +
      顶点光材质 uniforms uDim/uSkyFloor 节拍, 设计稿 mc-daylight-torch §2.3/§4.2)
      / setPlayerGlow(玩家随身光机制缝: 方块光 uniform + 实体侧 PointLight,
      政策归 D7) / registerNightGlow(夜灯自发光面片注册缝: 注册快照基色 +
      applyDaylight 同款 50 tick 键广播夜灯因子, 夜间氛围定稿 §3.b/§5-E3) / setSkyBase(白日天色基准调制缝: 冒险地图 T6 换端点, 可选雾色
      基准槽, 昼夜插值仍在 applyDaylight) / dayTime·dayCycleOn(昼夜顶层绑定, 跨文件可写:
      main.js 推进·模式层换景) / ringMounted(脚下圈只读查询(W4-05 过渡页揭幕闸):
      (cx,cz) 为心切比雪夫 ≤r 的区块全部已服务才真, 空区块算已服务, 越界不计,
      不改任何状态; 玩家所在区块由装配层从 pos 算, 引擎函数不认玩家) / pumpFluids(流体计划刻泵, 设计稿 liquid D5)
      / activateFluids(装场全场激活) / setFluidEditSink(流体写格→模式账本
      的缝, Tank 钩子先例) / raycast / camera / renderer / scene。
   依赖(均经全局名, 调用期解析): voxel.js(体素数据+光场数组+水位面) ·
   cascade-core.js(方块级联) · fluid-core.js(流体核心) ·
   light-core.js(光照核心: 装场全量 computeAll + 编辑增量 updateEdit) ·
   mesh-core.js(网格化核心, 同一份代码在 Worker 里跑) · daylight-core.js
   (Daylight/DAYLIGHT 昼夜纯函数, DAYLIGHT 常数在加载期插值进 GLSL 模板,
   单源) · config.js(VIEW/CAM/BLOCKS/FLUIDS/FLUID + IS_LOWCORE_TOUCH/LOWCORE_DPR_MAX
   低核分档) · lib/three.min.js。
   THREE/DOM 惰性创建, Node 测试环境可安全加载(经 boot.test.js 冒烟)。
============================================================ */

/* ---------- 噪声哈希与世界数据已移至 js/voxel.js (体素模型) ---------- */

/* ---------- Three.js 场景 ---------- */
/* 抗锯齿策略: 体素世界的锯齿主源是远处方块轮廓与细线高亮框的高对比几何
   边缘, MSAA 恰好只平滑几何边缘、不糊像素观感, 对本画风收益最大 —
   全设备开启 (旧"触屏关 MSAA 省 1.5 填充率"假设对 2D 像素成立,
   对 3D 透视几何不成立, 已由触屏 DPR 帧率自适应取代, 见 main.js)。
   high-performance 提示移动 GPU 拉满时钟(默认不指定偏保守)。 */
const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
/* 初始拉满, 触屏按帧率证据自适应回落; 低核触屏(A9 级, config.IS_LOWCORE_TOUCH)初始即
   限 1.5 且为本场封顶(mk 语义) — 设计稿 docs/ipad5-performance-design.md 票① */
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_LOWCORE_TOUCH ? LOWCORE_DPR_MAX : 2));
renderer.setSize(innerWidth, innerHeight);
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = new THREE.Color(0x8fc7ff);
scene.background = sky;
scene.fog = new THREE.Fog(sky, VIEW.fogNear, VIEW.fogFar); // 雾即渲染边界(Minecraft 同款语义): 远景到雾终点融进天色

// far 只到雾终点+余量 — 雾外顶点不再参与变换与深度精度(原 1000 白交)
const camera = new THREE.PerspectiveCamera(72, innerWidth/innerHeight, 0.1, VIEW.far);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.65); /* 具名: applyDaylight 随昼夜调强度(实体暗化) */
scene.add(ambientLight);
const sun = new THREE.DirectionalLight(0xfff4e0, 0.75);
sun.position.set(60, 120, 40);
scene.add(sun);


/* ---------- 昼夜场景驱动(设计稿 mc-daylight-torch §2.2/§2.3, 消费 daylight-core) ----------
   时间本体 dayTime 与开关 dayCycleOn 是引擎级顶层绑定(跨文件可写 → let,
   conventions §2.1 先例): main.js 主循环推进与调用, modes/adventure.js
   从存档换装/复位。探险下界相位的 advApplySky(modes/adventure.js)是另一套
   静态换天(不置位 dayCycleOn, 两边互不干扰 — applyDaylight 只在 dayCycleOn
   时被主循环调用; 曾是独立 nether 模式的 applySky, 随下界并入迁壳)。 */
let dayTime = 0;
let dayCycleOn = false;
let daylightKey = null; /* 上次已写入的颜色比较键(dayTime 量化 50 tick); null=首帧必写 */
let skyBaseDay = null; /* 白日天色基准端点(冒险地图 T6 换装; null=缺省蓝, 消费 daylight-core skyColor) */
let skyFogBaseDay = null; /* 白日雾色基准端点(缺省 null=随天色; 〔边界转正·T7〕
   西向沼泽锚点用——雾色与天色分槽, 昼夜插值同走 skyColor) */
function setSkyBase(c, fogC) {/* 天基色调制缝(T6, 模式侧唯一入口): c=[r,g,b](0..1)换白日端点,
    null/非法复位缺省; fogC 为可选雾色基准(缺省/非法=雾色随天色, 既有调用零改动);
    昼夜插值仍走 applyDaylight(只换起点色, 设计 §2.1)。
    比较键作废让下一帧立即重刷天色/雾色(不等 50 tick 阶进) */
  skyBaseDay = (Array.isArray(c) && c.length === 3 && c.every((v) => typeof v === 'number')) ?
      [c[0], c[1], c[2]] : null;
  skyFogBaseDay = (Array.isArray(fogC) && fogC.length === 3 && fogC.every((v) => typeof v === 'number')) ?
      [fogC[0], fogC[1], fogC[2]] : null;
  daylightKey = null;
}

/* 日/月天体(§2.4): 像素方块贴图(太阳=暖黄方块, 月亮=灰白方块带缺口),
   与按钮像素图标工坊同色板(HUD 时段图标在那边, 图形单一权威归应用层);
   轨道恒以玩家为参照, 地平线下隐藏(装饰光斑已随真日上场而移除)。 */
function makeCelestialTexture(isSun) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  if (isSun) {
    g.fillStyle = '#f2b93b'; /* 暖黄底 */
    g.fillRect(2, 2, 12, 12);
    g.fillStyle = '#ffdf6b';
    g.fillRect(3, 3, 10, 10);
    g.fillStyle = '#fff3b0'; /* 亮芯 */
    g.fillRect(5, 5, 4, 4);
  } else {
    g.fillStyle = '#e6eaf2'; /* 灰白方块, 右上斜切缺口 */
    const rowW = [6, 8, 10, 12, 12, 12, 12, 12, 12, 12, 12, 12];
    for (let i = 0; i < 12; i++) g.fillRect(2, 2 + i, rowW[i], 1);
    g.fillStyle = '#b9c2d4'; /* 底缘暗一档 */
    g.fillRect(2, 13, 12, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; /* 近处保持像素颗粒 */
  return tex;
}
function makeCelestialSprite(isSun) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: makeCelestialTexture(isSun),
    fog: false, transparent: true, depthWrite: false}));
  s.scale.set(14, 14, 1);
  s.visible = false; /* dayCycleOn 关闭的模式不显示天体(其余模式观感恒白天) */
  scene.add(s);
  return s;
}
const sunSprite = makeCelestialSprite(true);
const moonSprite = makeCelestialSprite(false);

/* ---------- 云层(上界观感): 高空像素云片缓慢东漂 ----------
   MC 同款观感: 扁平云片挂世界顶上空, 形状是固定种子 LCG 撒出的块团
   (同 seed 同图, 贴图图集惯例; 零外部素材), 底层淡蓝灰错位露边一圈
   = 廉价立体感。位移由 dayTime 派生(暂停即停、同刻同位置, 与昼夜共用
   唯一时间源); 显隐随 dayCycleOn(日月天体同口径: 探险上界唯一显示,
   下界/副本/其余模式不显示); 以玩家为参照回绕(日月轨道同惯例), 走到
   世界边缘头顶仍有云。材质 fog: false(云不受雾影响, MC 同款), 不吃光
   ——夜暗由 applyDaylight 按同一 skyDim 折线手动调制。 */
function makeCloudTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  let s = seed;
  const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 12; i++) {
    const w = 8 + rnd() * 16; const h = 5 + rnd() * 8;
    const x = 12 + rnd() * (52 - w); const y = 8 + rnd() * (24 - h);
    g.fillStyle = '#dde6f2'; /* 底层淡蓝灰, +1px 露边 */
    g.fillRect(Math.round(x) + 1, Math.round(y) + 1, Math.round(w), Math.round(h));
    g.fillStyle = '#ffffff'; /* 上层纯白云面 */
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; /* 近处保持像素颗粒 */
  return tex;
}
const CLOUD_COUNT = 9; const CLOUD_Y = 96; const CLOUD_R = 150; const CLOUD_DRIFT = 360;
/* 世界顶 48 的两倍高空; 回绕半径(雾距 230 内); 每游戏日(20 分钟)漂 360 格 ≈ 0.3 格/秒 */
const cloudMats = [7, 23, 57].map((seed) => new THREE.MeshBasicMaterial({
  map: makeCloudTexture(seed), transparent: true, opacity: 0.92,
  depthWrite: false, fog: false, side: THREE.DoubleSide}));
const cloudGroup = new THREE.Group();
cloudGroup.visible = false; /* 缺省隐藏, applyDaylight 按 dayCycleOn 驱动 */
const cloudBases = (() => {
  /* 固定种子撒基座: 玩家参照回绕的相对锚点(确定性) */
  let s = 991;
  const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  return Array.from({length: CLOUD_COUNT},
      () => ({x: (rnd() * 2 - 1) * CLOUD_R, z: (rnd() * 2 - 1) * CLOUD_R}));
})();
for (let i = 0; i < CLOUD_COUNT; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cloudMats[i % 3]);
  m.rotation.x = -Math.PI / 2; /* 水平云片(俯仰都能看, DoubleSide 兜飞行穿云) */
  m.scale.set(40 + (i % 3) * 8, 20 + (i % 2) * 6, 1);
  cloudGroup.add(m);
}
scene.add(cloudGroup);
function wrapRange(v, min, max) {
  /* 回绕: 值域 [min,max) 循环(玩家移动不露怯) */
  const span = max - min;
  return ((v - min) % span + span) % span + min;
}

/* 夜灯自发光面片注册缝(夜间氛围 T-NPC-15a, 定稿 town-night-ambiance-design
   §3.b/§5-E3): 自发光面片类载体(载体 B, Basic 观感面不进光场)的门控机制 —
   机制不绑点位,「何时亮」政策与面片落位归消费方票(15b)。注册时快照 mat.color
   的 r/g/b 为基色(存 Map, 不依赖 userData 面), 广播段在 applyDaylight 的
   50 tick 比较键段内按 Daylight.nightGlow 因子缩放基色写回(云朵同款键写值
   先例); 零注册数组空守卫零成本; 零逐帧更新对象、零光源对象(烘焙灯块类
   零门控红线, 两者载体分野互不相扰)。dayCycleOn=false 复位口径天然归 0
   (applyDaylight 以 t=0 → 因子 0 熄灯, 幂等)。 */
const nightGlowMats = [];
const nightGlowBase = new Map(); /* 材质 → {r,g,b} 基色快照(注册时 color 原值) */
function registerNightGlow(mat) {
  if (nightGlowBase.has(mat)) return; /* 幂等: 同材质重复注册零副作用 */
  const c = mat.color;
  nightGlowBase.set(mat, {r: c.r, g: c.g, b: c.b});
  nightGlowMats.push(mat);
  daylightKey = null; /* 比较键作废让下一帧立即广播(不等 50 tick), setSkyBase 同款 */
}

/* 每帧昼夜驱动(§2.3 驱动表): 天色/雾/AmbientLight/sun 强度/光斑显隐按
   颜色比较键值变化才写(量化 50 tick ≈ 2.5s, 颜色阶进无感); 日月轨道逐帧
   连续跟随。dayCycleOn=false 时以 tick 0 口径复位白天观感(幂等, 探险
   cleanup/switchMode 兜底调用)。 */
function applyDaylight() {
  const t = dayCycleOn ? dayTime : 0;
  const key = dayCycleOn ? Math.floor(t / 50) : -1;
  if (key !== daylightKey) {
    daylightKey = key;
    const dim = Daylight.skyDim(t);
    const c = Daylight.skyColor(t, skyBaseDay); /* 白日端点可被 setSkyBase 换装(T6) */
    const fc = Daylight.skyColor(t, skyFogBaseDay || skyBaseDay); /* 雾色基准缺省随天色 */
    scene.background.setRGB(c[0], c[1], c[2]);
    scene.fog.color.setRGB(fc[0], fc[1], fc[2]);
    /* 实体变暗: 怪/Avatar/掉落物走 Lambert, 环境光随时间衰减自动生效(§4.3) */
    ambientLight.intensity = 0.65 * Daylight.renderBright(15 - dim);
    sun.intensity = 0.75 * (1 - dim / 11);
    /* 云随昼夜同调: 白天纯白 → 夜深灰(云不吃光也不受雾, 手动跟同一折线) */
    const cloudB = 1 - (dim / 11) * 0.75;
    for (const cm of cloudMats) cm.color.setScalar(cloudB);
    /* 夜灯广播(同款 50 tick 比较键节拍): 基色 × nightGlow 因子写回 —
       dusk/dawn 渐变窗读数单份在昼夜核心(GLOSSARY _Avoid_: 折线判据
       不散写消费方); 空数组守卫 = 15b 落位前零成本空跑 */
    if (nightGlowMats.length) {
      const g = Daylight.nightGlow(t);
      for (const gm of nightGlowMats) {
        const base = nightGlowBase.get(gm);
        gm.color.setRGB(base.r * g, base.g * g, base.b * g);
      }
    }
    /* 顶点光材质 uniforms(D3 §4.2/§4.4): 与天色同一比较键节拍(50 tick 量化,
       夜色阶进无感); uSkyFloor 两态 — 探险(dayCycleOn)真实洞穴/夜, 其余模式
       恒 15 ≈ 现状观感(向后兼容, 关循环复位幂等) */
    VOXEL_LIGHT.uDim.value = dim;
    VOXEL_LIGHT.uSkyFloor.value = dayCycleOn ? 0 : 15;
  }
  /* 日月轨道(§2.4): a = dayTime/24000 × 2π; tick 0 太阳在东方地平线,
     6000 当顶(MC 同相位); 月在太阳对侧; 地平线下(sin a < −0.15)隐藏 */
  const a = (t / DAYLIGHT.TICKS) * Math.PI * 2;
  sunSprite.position.set(pos.x + Math.cos(a) * 170, pos.y + Math.sin(a) * 170, pos.z + 40);
  moonSprite.position.set(pos.x - Math.cos(a) * 170, pos.y - Math.sin(a) * 170, pos.z + 40);
  sunSprite.visible = dayCycleOn && Math.sin(a) >= -0.15;
  moonSprite.visible = dayCycleOn && -Math.sin(a) >= -0.15;
  /* 云层漂移: 显隐随 dayCycleOn(cleanup/切模式经本函数复位隐藏, 幂等);
     位移 = dayTime 派生的 x 向东漂, 以玩家为中心回绕(日月轨道同惯例) */
  cloudGroup.visible = dayCycleOn;
  if (dayCycleOn) {
    const drift = (t / DAYLIGHT.TICKS) * CLOUD_DRIFT;
    for (let i = 0; i < CLOUD_COUNT; i++) {
      cloudGroup.children[i].position.set(
          wrapRange(pos.x + cloudBases[i].x + drift, pos.x - CLOUD_R, pos.x + CLOUD_R),
          CLOUD_Y,
          wrapRange(pos.z + cloudBases[i].z, pos.z - CLOUD_R, pos.z + CLOUD_R));
    }
  }
  /* 灯笼随身光逐帧跟随(§8.3 机制缝, setPlayerGlow 开启时): 挂点取玩家胸口
     高度 — 方块侧 uniform 顶点衰减 + 实体侧 PointLight 同位 */
  if (playerGlowOn) {
    VOXEL_LIGHT.uGlowPos.value.set(pos.x, pos.y + 1.2, pos.z);
    playerGlowLight.position.set(pos.x, pos.y + 1.2, pos.z);
  }
}

/* 材质侧面: 网格生成已剔除实心邻面且法线一律朝外, 实心/TNT 几何的
   背面永远不可见 → FrontSide 让 GPU 在光栅化前丢弃背面三角形(省约
   一半填充率)。玻璃/水需从透明体内侧观看, 保留 DoubleSide。 */
const blockMat = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.FrontSide});
const glassMat = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide,
  transparent: true, opacity: 0.32, depthWrite: false});

/* TNT 贴图图集: 缓冲垫/顶/底/侧 四格竖排, 像素风。
   高度取 2 的幂(256): WebGL1 下 NPOT 纹理不能生成 mipmap; 第 0 格画满
   侧格底色, 远处 mipmap 混采样时贴图边界不串色。
   图集格数 TNT_TILES 已移 config.js — 单一来源, 本画布与网格化核心的
   UV 除数共读(Worker 侧 importScripts 同源取值) */
function makeTntTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64*TNT_TILES;
  const g = c.getContext('2d');
  const red = '#c33a24'; const dark = '#8f2313';
  const speckle = (x0, y0)=>{ // 红底像素噪点
    for (let i=0; i<90; i++) {
      g.fillStyle = Math.random()<0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.08)';
      g.fillRect(x0+Math.floor(Math.random()*64), y0+Math.floor(Math.random()*64), 2, 2);
    }
  };
  // 第一格: 顶面 (红底 + 深红边框 + 中心引信孔)
  g.fillStyle = red; g.fillRect(0, 0, 64, 64);
  speckle(0, 0);
  g.fillStyle = dark;
  g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64);
  g.fillStyle = '#5b1508'; g.fillRect(24, 24, 16, 16);
  g.fillStyle = '#e8c07a'; g.fillRect(28, 28, 8, 8);
  // 第二格: 底面 (深红)
  g.fillStyle = dark; g.fillRect(0, 64, 64, 64);
  g.fillStyle = '#7a1d0f'; g.fillRect(6, 70, 52, 52);
  // 第三格: 侧面 (红底 + 白带 + 黑字 TNT)
  g.fillStyle = red; g.fillRect(0, 128, 64, 64);
  speckle(0, 128);
  g.fillStyle = dark;
  g.fillRect(0, 128, 64, 4); g.fillRect(0, 188, 64, 4);
  g.fillStyle = '#efe7dc'; g.fillRect(4, 148, 56, 24);
  g.fillStyle = '#111';
  g.font = 'bold 18px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('TNT', 32, 161);
  // 第 0 号格(末格): mipmap 缓冲垫, 画满侧格底色防远处混色
  g.fillStyle = red; g.fillRect(0, 64*(TNT_TILES-1), 64, 64); const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; // 近处保持像素颗粒
  tex.minFilter = THREE.NearestMipmapLinearFilter; // 远处走 mipmap, 消高频闪烁
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
const tntMat = new THREE.MeshLambertMaterial({map: makeTntTexture(), side: THREE.FrontSide});

/* 方块贴图图集 (js/texture-atlas.js): 像素在纯数据缓冲里确定性生成,
   此处只做画布壳 + CanvasTexture 包装(与 TNT 图集同款管线/滤波口径)。
   alphaTest 裁切让植物十字面片与树叶孔洞呈镂空观感(不透明像素照常
   渲染, 无透明排序负担); 256×256 正方形 2 的幂——图集通道现已禁 mip
   (透明边修复, 见 makeAtlasTexture), 尺寸口径对 TNT 图集仍成立。
   typeof 防御与下方 distCenter 的 Tank 同款: texture-atlas.js 的 script
   行由集成者加入 index.html, 并入前 boot 冒烟不炸(缺图集 → 纯色兜底)。 */
const ATLAS_LAYOUT = (typeof TextureAtlas !== 'undefined') ? TextureAtlas.layout : null;
function makeAtlasTexture() {
  const tex = new THREE.CanvasTexture(TextureAtlas.makeCanvas(document));
  tex.magFilter = THREE.NearestFilter; // 近处保持像素颗粒
  /* 远处禁 mipmap(2026-10-28 透明边修复): 图集 16px 格边贴边打包, mip 链逐级
     混采跨格像素——镂空薄块(花草/火把/门板)的透明底(α=0)与自身实体像素/
     邻格颜色均值后 α 会越过 alphaTest 阈值, 呈「幽灵透明边/串色」(texture-atlas
     相邻同色系排布只是缓解)。代价: 远处实心图集块(四矿/工作台)轻微像素闪烁
     ——像素风可接受; 若不可接受再拆双材质(实心留 mip/镂空禁用)。TNT 图集
     全不透明无此问题, 维持 mip 消闪烁口径不动。 */
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false; // anisotropy 随 mips 一并弃(无 mip 链即无意义)
  return tex;
}
const atlasMat = new THREE.MeshLambertMaterial({map: ATLAS_LAYOUT ? makeAtlasTexture() : null,
  alphaTest: 0.5, side: THREE.FrontSide});

/* ---------- 顶点光烘焙材质注入 (昼夜 D3, 设计稿 mc-daylight-torch §4.2) ----------
   四材质(blockMat/atlasMat/tntMat/glassMat)统一 onBeforeCompile 注入:
   顶点属性 aSky/aBlock(mesh-core 每顶点产出, 值=等级/15) + 共享 uniforms
   uDim(当前 skyDim)/uTorch(火把暖色)/uSkyFloor(天空下限)/uGlowPos·uGlowR(灯笼)。
   光照替换 r128 Lambert 的 #include <lights_lambert_vertex>: 块几何不再消费
   场景灯(实体/怪/Avatar/掉落物仍走 ambient/sun, §4.3), 改两通道叠加
     outgoing = albedo × ( skyTint·bright(max(aSky·15 − uDim, uSkyFloor))
                          + uTorch · bright(aBlock·15 + glowTerm) )
   skyTint 由 uDim 派生(幅度与 daylight-core TINT_DROP 单源), bright(x) =
   FLOOR+SPAN·pow(x/15,POW)(= renderBright, 常数经 DAYLIGHT.BRIGHT 单源); ×PI 抵消片元侧
   BRDF_Diffuse_Lambert 的 RECIPROCAL_PI。uniform 对象四材质共享同一份引用
   — 每帧只写 value, 已编译的全部程序同时生效。
   回退: 目标 three 版本 chunk 改名(r155+ Lambert 改逐片元)找不到替换点时
   保持 stock 着色器不注入(不炸优先)。全局夜暗由 applyDaylight 对 ambient/
   sun 的同曲线衰减兜底 — 不再叠"uDim 乘 vertexColor"(场景灯已按同一曲线
   变暗, 顶点色再乘会双重变暗过黑; 对规格回退条目的字面偏离, 见差异登记) */
const LIGHT_CHUNK = '#include <lights_lambert_vertex>';
/* 单源(昼夜评审修复): 注入 GLSL 的 voxBright 多项式与夜色染色常数不手抄 —
   由 daylight-core 的 DAYLIGHT 常数模板插值同一份, 重调曲线只改 daylight-core
   一处(模板在加载期求值 → 本文件加载须晚于 daylight-core, 与 index.html 序一致)。
   glF: 整值常数补成 float 字面量(GLSL ES 的 int/float 不混算, 防未来取整常数编译炸) */
const glF = (x)=>Number.isInteger(x) ? x + '.0' : String(x);
const VOXEL_GLSL_HEAD = `
/* === 顶点光烘焙注入(D3) === */
attribute float aSky;
attribute float aBlock;
uniform float uDim;
uniform vec3 uTorch;
uniform float uSkyFloor;
uniform vec3 uGlowPos;
uniform float uGlowR;
float voxBright( float x )
{ return ${glF(DAYLIGHT.BRIGHT.FLOOR)} + ${glF(DAYLIGHT.BRIGHT.SPAN)}
    * pow( max( x, 0.0 ) / 15.0, ${glF(DAYLIGHT.BRIGHT.POW)} ); }
`;
const VOXEL_GLSL_BODY = `
{ /* === 顶点光烘焙注入(D3): 两通道叠加, 替换 lights_lambert_vertex === */
  float glowTerm = ( uGlowR > 0.001 ) ?
      max( 0.0, 1.0 - distance( position, uGlowPos ) / uGlowR ) * 9.0 : 0.0; /* 灯笼(§8.3): 半径 6·等效 9 级 */
  float dimK = uDim / 11.0;
  vec3 skyTint = vec3( 1.0 - ${glF(DAYLIGHT.TINT_DROP[0])} * dimK,
      1.0 - ${glF(DAYLIGHT.TINT_DROP[1])} * dimK, 1.0 ); /* daylight-core skyTint 同源(月光偏蓝) */
  vLightFront = PI * ( skyTint * voxBright( max( aSky * 15.0 - uDim, uSkyFloor ) )
      + uTorch * voxBright( aBlock * 15.0 + glowTerm ) );
  vIndirectFront = vec3( 0.0 );
  #ifdef DOUBLE_SIDED
    vLightBack = vLightFront;
    vIndirectBack = vec3( 0.0 );
  #endif
}
`;
/* 四材质共享的一份 uniform(单一更新点; 初始=白天全亮口径, 非 dayCycle 模式零感受) */
const VOXEL_LIGHT = {
  uDim: {value: 0},
  uTorch: {value: new THREE.Vector3(1.0, 0.60, 0.37)}, /* 火把暖色 ≈ #f39a5e(§4.2) */
  uSkyFloor: {value: 15},
  uGlowPos: {value: new THREE.Vector3(0, -1024, 0)}, /* 停机位: 远离地面, uGlowR=0 时光项恒 0 */
  uGlowR: {value: 0},
};
function injectVoxelLight(mat) {
  mat.onBeforeCompile = (shader)=>{
    if (shader.vertexShader.indexOf(LIGHT_CHUNK) === -1) return; /* 回退: stock 着色器 */
    Object.assign(shader.uniforms, VOXEL_LIGHT);
    shader.vertexShader = VOXEL_GLSL_HEAD + shader.vertexShader.replace(LIGHT_CHUNK, VOXEL_GLSL_BODY);
  };
}
injectVoxelLight(blockMat);
injectVoxelLight(glassMat);
injectVoxelLight(tntMat);
injectVoxelLight(atlasMat);

/* 玩家随身光机制缝(§8.3, 政策"何时亮"归模式层 D7 灯笼): setPlayerGlow 只开关
   机制 — 方块侧=uGlowPos/uGlowR 顶点衰减项(上方注入), 实体侧=PointLight
   (#f39a5e·1.1·距离 7)同步照亮怪/Avatar。PointLight 惰性创建、常驻隐藏;
   每帧位置跟随收在 applyDaylight 的逐帧段(其唯一消费方探险必开 dayCycle) */
let playerGlowOn = false;
let playerGlowLight = null;
function setPlayerGlow(on) {
  playerGlowOn = on;
  VOXEL_LIGHT.uGlowR.value = on ? 6 : 0; /* 半径 6 · 等效 9 级(§8.3) */
  if (on) {
    if (!playerGlowLight) {
      playerGlowLight = new THREE.PointLight(0xf39a5e, 1.1, 7);
      scene.add(playerGlowLight);
    }
    playerGlowLight.visible = true;
    /* 即刻挂到玩家胸口(挂点口径与 applyDaylight 逐帧段同一处), 免首帧在原点 */
    VOXEL_LIGHT.uGlowPos.value.set(pos.x, pos.y + 1.2, pos.z);
    playerGlowLight.position.set(pos.x, pos.y + 1.2, pos.z);
  } else if (playerGlowLight) {
    playerGlowLight.visible = false;
  }
}

/* ---------- 区块网格装配 (纯几何在 MeshCore, 此处只做 THREE 装配与场景挂载) ----------
   四通道: solid(不透明)/glass(玻璃)/tnt(TNT贴图)/atlas(方块图集)。
   几何生成走 js/mesh-core.js 纯核心 — 同一份代码在主线程(同步兜底)与
   js/mesh-worker.js(http 服务主路径)里运行, 输出裸数组经 makeGeo 装配。 */
const chunkMeshes = new Map(); // 全细节: key → [Mesh...]
function chunkKey(cx, cz) {
  return cx+','+cz;
}

const makeGeo = (b)=>{
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.colors, 3));
  g.setAttribute('aSky', new THREE.Float32BufferAttribute(b.sky, 1)); /* 顶点光(D3): 每顶点等级/15 */
  g.setAttribute('aBlock', new THREE.Float32BufferAttribute(b.block, 1));
  // 显式包装: Worker 回传的 Uint32Array 不是 BufferAttribute, setIndex 直接塞会炸渲染
  g.setIndex(new THREE.Uint32BufferAttribute(b.indices, 1));
  return g;
};
const makeTexGeo = (b)=>{
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uvs, 2));
  g.setAttribute('aSky', new THREE.Float32BufferAttribute(b.sky, 1)); /* 顶点光(D3): 同步主线程/Worker 两路径 */
  g.setAttribute('aBlock', new THREE.Float32BufferAttribute(b.block, 1));
  g.setIndex(new THREE.Uint32BufferAttribute(b.indices, 1));
  return g;
};
const addSceneMesh = (geo, mat)=>{
  const m = new THREE.Mesh(geo, mat);
  scene.add(m);
  return m;
};

/* 全细节上挂: 替换该区块全部既有网格(先统一释放再重建)。
   空结果也记账(空数组) — "已服务但无网格"与"未服务"必须可区分
   (测试 test/world-rings.test.js 锁定此行为) */
function mountChunk(cx, cz, r) {
  const k = chunkKey(cx, cz);
  unloadChunk(k);
  const arr = [];
  if (r.solid) arr.push(addSceneMesh(makeGeo(r.solid), blockMat));
  if (r.glass) arr.push(addSceneMesh(makeGeo(r.glass), glassMat));
  if (r.tnt) arr.push(addSceneMesh(makeTexGeo(r.tnt), tntMat));
  if (r.atlas) arr.push(addSceneMesh(makeTexGeo(r.atlas), atlasMat)); // 方块图集通道
  chunkMeshes.set(k, arr); // 空区块记空数组: 铺满账面的"已服务"凭据
}

/* 区块网格的统一释放(重建替换与清场共用一条规则) */
function disposeChunkArr(arr) {
  arr.forEach((m)=>{
    scene.remove(m); m.geometry.dispose();
  });
}

/* 一个区块的完整卸载(含空记账条目) — 上挂替换与清场的唯一释放入口
   (残留条目会挡住重建账面)。距离环按距离卸载已退役(T14): 卸载只剩
   重建替换与清场两条路径 */
function unloadChunk(k) {
  const f = chunkMeshes.get(k);
  if (f) disposeChunkArr(f);
  chunkMeshes.delete(k);
}

/* ---------- 铺满顺序: 距玩家(驾驶中=坦克)近者优先 ----------
   全图全细节常驻 — 距离环形态机(full/lod/none 三档)已 2026-11-07 退役
   (T14 用户拍板「放弃这种技术」), 环心/距离只剩一处消费: rebuildAll
   按远近排序入队(进场先见脚下, 远景数帧内铺满)。 */
function distCenter() {
  if (typeof Tank === 'object' && Tank.driving && Tank.driving()) {
    const t = Tank.at(); // 驾驶中: 坦克是量距中心
    return {x: t.x, z: t.z};
  }
  return {x: pos.x, z: pos.z};
}
function chunkDist(cx, cz) { // 区块中心到量距中心的距离(区块单位)
  const c = distCenter();
  return Math.hypot(cx + 0.5 - c.x/CHUNK, cz + 0.5 - c.z/CHUNK);
}

/* ---------- 脚下圈读数(W4-05 过渡页揭幕闸): 只读查询, 不改队列/预算/任何状态 ----------
   以 (cx, cz) 为心、切比雪夫距离 ≤ r 的区块(越界的不计)全部已服务才真;
   空区块(记账空数组)算已服务 — 与铺满账面同一凭据(mountChunk 注)。
   玩家所在区块由装配层从 pos 算, 引擎函数不认玩家; world.js 不在的装具
   读数缺席(typeof 守卫, setSkyBase 同款先例)。 */
function ringMounted(cx, cz, r) {
  for (let x = cx - r; x <= cx + r; x++) {
    for (let z = cz - r; z <= cz + r; z++) {
      if (x < 0 || x >= NCX || z < 0 || z >= NCZ) continue; // 越界不计
      if (!chunkMeshes.has(chunkKey(x, z))) return false;
    }
  }
  return true;
}

/* ---------- 网格 Worker (http 服务主路径; file:// 直开自动降级同步构建) ----------
   同源 http 下 Worker 规范保证合法(MDN Worker: same-origin); file:// 下
   构造抛错 → try/catch 兜底走同步路径(同一队列, 只是消费者不同)。
   协议: 请求 {gen,cx,cz,token,cells(ArrayBuffer 转移),sky·block(光照圈 D3 同款转移),pack 元数据} →
   响应 {gen,cx,cz,token,res}。gen=清场次号(旧响应整体作废);
   token=同区块递增(在途期间再入队, 旧响应丢弃)。 */
let meshWorker = null;
let workerTried = false;
let meshGen = 0;
const inFlight = new Map(); // key → {token, gen}
const meshToken = new Map(); // key → 最新 token

function ensureWorker() {
  if (workerTried) return;
  workerTried = true;
  try {
    meshWorker = new Worker('js/mesh-worker.js');
    meshWorker.onmessage = (e)=>{
      const m = e.data;
      if (m.gen !== meshGen) return; // 清场后的旧响应: 整体作废
      const k = chunkKey(m.cx, m.cz);
      const fl = inFlight.get(k);
      if (!fl || fl.token !== m.token) return; // 已被更新的请求取代
      inFlight.delete(k);
      mountChunk(m.cx, m.cz, m.res);
    };
    meshWorker.onerror = ()=>{ // 加载失败等: 回落同步, 在途区块回队
      meshWorker = null;
      for (const k of inFlight.keys()) {
        if (!remeshQueued.has(k)) {
          remeshQueued.add(k); remeshQueue.push(k);
        }
      }
      inFlight.clear();
    };
  } catch (e) {
    meshWorker = null;
  } // file://: SecurityError / 测试桩: ReferenceError → 同步兜底
}

/* 消费一个区块 key: 全细节构建走 Worker 或同步兜底(两者同一份 MeshCore)。
   请求/响应协议与 js/mesh-worker.js 的 onmessage 各持一份(跨线程
   无法共享函数), 改协议须两边同步改 — test/mesh-worker.test.js 锁协议 */
/* 全细节 opts: hashRand 来自 voxel.js, 图集布局来自 texture-atlas.js — 均单一来源 */
const MESH_OPTS = {hashRand, tntTiles: TNT_TILES, atlas: ATLAS_LAYOUT};
function serveChunkKey(k) {
  const c = k.split(','); const cx = +c[0]; const cz = +c[1];
  if (cx<0||cz<0||cx>=NCX||cz>=NCZ) return false;
  ensureWorker();
  if (meshWorker) {
    const pack = packChunkData(cx, cz, 1); // border=1: 含邻块边界圈供跨区块剔面
    const token = (meshToken.get(k) || 0) + 1;
    meshToken.set(k, token);
    inFlight.set(k, {token, gen: meshGen});
    meshWorker.postMessage(
        {gen: meshGen, cx, cz, token, cells: pack.cells.buffer,
          sky: pack.sky.buffer, block: pack.block.buffer, /* 光照圈(D3, §3.4): 与 cells 同形, 布局即契约 */
          levels: pack.levels.buffer, /* 水位通道(liquid D7): 与 cells 同形 */
          w: pack.w, d: pack.d, h: pack.h, border: pack.border, bx: pack.bx, bz: pack.bz, yMax: pack.yMax},
        [pack.cells.buffer, pack.sky.buffer, pack.block.buffer, pack.levels.buffer]); // transferable: 所有权零拷贝转移
  } else {
    mountChunk(cx, cz, MeshCore.meshChunk(packChunkData(cx, cz, 1), MESH_OPTS));
  }
  return true;
}

/* 铺满队列(全图全细节常驻的渐进装载面): rebuildAll 全量入队(近处优先),
   pump 每帧按预算出队; 无补扫 — chunk 不卸载就不产生新缺口(距离环
   形态机 2026-11-07 退役, T14) */
const fillQueue = []; // 铺满队列(已按距离排序)
const fillQueued = new Set();

/* 收尾纪律的渐进版: 全部区块入铺满队列(近处优先), 由 pump 每帧按预算构建 —
   进场先见脚下, 远景数帧内铺满; 建场不再一次性顶爆帧预算 */
function rebuildAll() {
  const all = [];
  for (let cx=0; cx<NCX; cx++) {
    for (let cz=0; cz<NCZ; cz++) {
      all.push({k: chunkKey(cx, cz), d: chunkDist(cx, cz)});
    }
  }
  all.sort((a, b)=>a.d-b.d);
  for (const it of all) {
    if (!fillQueued.has(it.k)) {
      fillQueued.add(it.k); fillQueue.push(it);
    }
  }
}

/* T-W13 铺块排序修正(脚下圈先行): 出生/传送之后(pos 的唯一写面 = ModeKit.spawn,
   不变量 I12)未派发队列按「当前 pos」重算距离升序重排 —— 缺陷现场: rebuildAll
   在 loadScene 末尾按「当时 pos」入队, 越线/回程门先建场后 advTeleport,
   到达点区块名次落到队尾区(321-674/900), 脚下圈(±1 的 3x3)挂好拖到秒级。
   只动次序: 不碰 fillQueued/inFlight/meshToken/remeshQueue/dirtyChunks/
   每帧预算(在途已派发不回退, 编辑队列不染指); 项上 d 除本排序无人读
   (账面诚实, 泵只取键); 队列空即返; 稳定排序故幂等(同位两次重排次序不变)。 */
function reorderFillQueue() {
  if (!fillQueue.length) return; // 空队列: 无事可做
  for (const it of fillQueue) {
    const c = it.k.split(','); // 项不存坐标, 解析 key 重算账面距离
    it.d = chunkDist(+c[0], +c[1]);
  }
  fillQueue.sort((a, b)=>a.d-b.d); // ES2019 起稳定: 同距保持原相对次序
}

/* 场景装填 seam: 清场 → 批量建 → 流体激活 → 光场全量 → 收尾入队, 一步到位。
   "建完必须 rebuildAll 否则整场不可见"的收尾纪律收在此处, 调用方
   不可能忘(曾有模式建场漏调收尾, 进场一片天蓝 — ca3ac43)。
   流体激活在建场后、光场前(共识 Q4a): 重放账本恢复的水位先结算到不动点
   (混合产物/干涸会改方块), 光场全量再对终态一次算清 — 两层派生面的顺序
   即依存关系(光照是方块场的派生, 方块场又含流体的伴生写入)。
   光场全量计算(设计稿 §3.3): 装场必算 — 光照永远是方块场的纯派生
   (差异 #14 不落盘), buildFn 建完地形一次写满 sky/block 两通道
   (方块光源(火把/灯块/发光岩/岩浆, D4 光源表)与天空通道一并生成),
   buildFn 内的写入(地形/存档重放/装场清扫)不必管光 — 全量在最后兜底。
   clearWorld 幂等(switchMode 已清过再清无害)。 */
function loadScene(buildFn) {
  clearWorld();
  buildFn();
  activateFluids();
  LightCore.computeAll(getBlock, WORLD_W, WORLD_D, WORLD_H, LIGHT_POLICY, lightSky, lightBlock);
  rebuildAll();
}

/* 单块编辑: 挖除出同色碎屑是默认反馈; 调用方要静默挖除(如模式自己的
   定制反馈)传 opt {debris:false}。反馈政策可关, 缺省保持原行为。
   返回方块级联清单 [{x,y,z,id}... | {x,y,z,id,to:{x,y,z}}...]——破坏(id→0)
   全旗标触发; 放置仅 fall 旗标触发(P9 半空即落), 其余放置返回 []。
   带 to 的条目是移动(方块存活, 消费方记账两格), 引擎只报事件,
   掉落/记账/话术是模式政策(方块级联设计稿 D3/D4/D7)。
   既有调用方忽略返回值则行为不变(级联自动生效), 向后兼容 */
function editBlock(x, y, z, id, opt) {
  const old = getBlock(x, y, z);
  setBlockLit(x, y, z, id); /* 写格连带双通道光场增量(昼夜 §3.3, 级联结算前光先就绪) */
  setFluidLv(x, y, z, 0); // 编辑入口水位纪律(liquid D2: 放置流体=源 lv0, 其余写格清水位)
  let removed = [];
  if (id === 0 && old !== 0) {
    if (!(opt && opt.debris === false)) { // 挖除反馈: 同色碎屑(唯一入口经 Fx, 见 GLOSSARY)
      Fx.debrisBurst(x+0.5, y+0.5, z+0.5, 6, {color: packColor(old), life: 0.7});
    }
    removed = applyCascade(x, y, z, old);
    if (removed.length && !(opt && opt.debris === false)) {
      cascadeDebris(removed);
      cascadeVisuais(removed); /* 落沙/倒树原木 tumble(纯 overlay, D7/D8) */
    }
  } else if (id !== 0) {
    /* 放置触发仅 fall 旗标(P9); 原木/树叶/thin 放置零触发(建造装饰保护) */
    removed = CascadeCore.cascadePlace(getBlock, setBlockLit, x, y, z, id, CASCADE_POLICY);
    if (removed.length && !(opt && opt.debris === false)) cascadeVisuais(removed);
  }
  FLUID_SIM.notifyEdit(x, y, z); // 流体挂点: 邻接排程(与方块级联同一触发面, liquid D5)
  markDirty(x, z); // 单块编辑与批量同走队列(连续挖掘同样摊平)
  flushDirty();
  return removed;
}

/* ---------- 方块级联(编辑后世界自洽, docs/block-lifecycle-design.md) ----------
   机制在 cascade-core(纯核心), 身份旗标在 config BLOCKS(D1), 这里只做装配:
   破坏结算后按身份连锁(原木组件接地砍倒/树叶失依而落/依附块随底座脱落)。
   全模式破坏路径都收敛在 editBlock / editBlockDirty / editBlockBulk 三入口
   (设计稿 D3 已逐一核实: 探险挖掘·探险 TNT·建造单格·竞技场→editBlock,
   坦克炮击→editBlockDirty, 建造 TNT 聚叠爆→editBlockBulk);
   新的破坏路径必须走这三入口——绕过=世界不变量破洞(world-integrity 兜底)。 */
const CASCADE_POLICY = CascadeCore.mkPolicy(BLOCKS);
/* 光照政策(BLOCKS 派生, 装配一次 — LightCore.mkPolicy 与单测共用同一装配
   防两份漂移, CASCADE_POLICY 同款缝制): lightOf 读 light 字段(火把 14/
   灯块·发光岩·岩浆 15, config 光源表), opaque 镜像 isOpaque */
const LIGHT_POLICY = LightCore.mkPolicy(BLOCKS);
/* ---------- 编辑期光照增量(设计稿 §3.3, D4): 唯一编辑 choke point 的光场缝制 ----------
   setBlockLit = setBlockRaw + LightCore.updateEdit: 写格(setBlockRaw 之后、
   applyCascade 之前)即增量更新双通道光场, 返回脏格包围盒 → 覆盖区块与既有
   编辑同一 dirtyChunks 队列(pumpRemesh 同一消费, 编辑优先于铺满填充的既有
   纪律自然生效)。级联连带: cascadeRemove/cascadePlace/cascadeSweep 的级联
   条目不回环 editBlock, 而是经 write 回调直写 setBlockRaw —— 把本包装作为
   write 传入即全覆盖(移动条目落点的旧值在写入前读得, 逐条目事后补账拿
   不到); 火把失撑脱落撤光、落沙沉底遮光由此白送。装场期(buildFn 内, 全量
   computeAll 之前)同走本包装无害: 干净世界清扫零写入, 脏档多付的区域重算
   随全量覆盖 —— 光场恒为方块场的纯派生(差异 #14)。 */
function setBlockLit(x, y, z, id) {
  const old = getBlock(x, y, z);
  setBlockRaw(x, y, z, id);
  if (old === id) return; /* 方块场无变化 → 光场不动(省一次区域重算) */
  const box = LightCore.updateEdit(getBlock, WORLD_W, WORLD_D, WORLD_H, LIGHT_POLICY,
      x, y, z, old, lightSky, lightBlock);
  if (box) markLightDirty(box);
}
/* 光照脏格包围盒 → 覆盖区块记脏: 光传播半径至多 14(15 级逐格衰减), ±1
   边界圈对齐 markDirty 的跨区块剔面口径(packChunkData 含邻块边界圈) */
function markLightDirty(b) {
  const cx0 = Math.floor((b.x0 - 1) / CHUNK); const cx1 = Math.floor((b.x1 + 1) / CHUNK);
  const cz0 = Math.floor((b.z0 - 1) / CHUNK); const cz1 = Math.floor((b.z1 + 1) / CHUNK);
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cz = cz0; cz <= cz1; cz++) dirtyChunks.add(chunkKey(cx, cz));
  }
}
function applyCascade(x, y, z, oldId) {
  if (oldId === 0) return [];
  const removed = CascadeCore.cascadeRemove(getBlock, setBlockLit, x, y, z, oldId, CASCADE_POLICY);
  for (const r of removed) markDirty(r.x, r.z); // 级联块各自区块入脏(同区块多块由 Set 去重)
  return removed;
}
/* 世界卫生清扫(P14, 设计稿 D9): 全图不变量违例一次治愈——装场期迁移 seam
   (探险 init 在确定性重建 + edits 重放后调; 建造不调, 装饰保护口径不变)。
   结算在级联核心, 这里同 applyCascade 装配 + 脏记账(网格未建时记账无害,
   rebuildAll/pumpRemesh 兜底重建); 返回清单契约与 editBlock 相同(移动条目
   带 to)。本入口不是运行期破坏路径——玩家破坏仍必须走 editBlock/editBlockDirty
   两入口(D3 纪律不变)。 */
function applySweep() {
  const removed = CascadeCore.cascadeSweep(getBlock, setBlockLit, CASCADE_POLICY,
      WORLD_W, WORLD_H, WORLD_D);
  for (const r of removed) {
    markDirty(r.x, r.z);
    if (r.to) markDirty(r.to.x, r.to.z); // 移动条目两格可能跨区块
  }
  return removed;
}
/* 方块顶面色 → Fx 用 0xRRGGBB(碎屑/落块共用; 方块注册表单一来源) */
function packColor(id) {
  const c = faceColor(id, [0, 1, 0]);
  return (Math.round(c[0]*255)<<16) | (Math.round(c[1]*255)<<8) | Math.round(c[2]*255);
}
/* 级联碎屑: 同 id 聚一撮取质心, 一次加量(单棵树至多两三撮, 上限 24 粒/撮);
   移动条目(带 to)不碎——方块存活, 观感归 cascadeVisuais 的落块 */
function cascadeDebris(removed) {
  const groups = new Map();
  for (const r of removed) {
    if (r.to) continue;
    if (!groups.has(r.id)) groups.set(r.id, []);
    groups.get(r.id).push(r);
  }
  for (const [gid, rs] of groups) {
    let gx = 0; let gy = 0; let gz = 0;
    for (const r of rs) {
      gx += r.x + 0.5; gy += r.y + 0.5; gz += r.z + 0.5;
    }
    Fx.debrisBurst(gx / rs.length, gy / rs.length, gz / rs.length, Math.min(rs.length * 2, 24), {
      color: packColor(gid), life: 0.7});
  }
}
/* 级联落块观感(D7/D8, 纯 overlay——数据已即时结算, 动画不承载语义):
   移动条目(带 to)=色块自原位坠到落位; fell 条目=倒树原木逐节 tumble 到
   地形顶(groundTop 之后即树倒后的地表, 60ms/节阶梯)。上限 24 块超出静默 */
function cascadeVisuais(removed) {
  let n = 0; let log = 0;
  for (const r of removed) {
    if (r.to) {
      if (n++ < 24) Fx.fallBlock(r.x + 0.5, r.y + 0.5, r.to.y + 0.5, r.z + 0.5, {color: packColor(r.id)});
    } else if (BLOCKS[r.id] && BLOCKS[r.id].fell) {
      const gy = groundTop(r.x, r.z) + 1.5;
      if (r.y + 0.5 > gy && n++ < 24) {
        Fx.fallBlock(r.x + 0.5, r.y + 0.5, gy, r.z + 0.5, {color: packColor(r.id), delay: 0.06 * log++});
      }
    }
  }
}

/* ---------- 流体装配(docs/liquid-design.md D5, 机制在 fluid-core 纯核心) ----------
   与方块级联同一挂点哲学: 机制在核心, 身份旗标在 config BLOCKS(fluid 字段),
   这里只做装配——sim 实例 + 编辑挂点 + 每帧计划刻泵 + 装场全场激活 + 事件分发。
   流体写格统一走 fluidWrite(id+水位双写 + 脏区块记账 + 模式账本缝),
   掉落(冲毁 thin)与音效(混合嘶嘶)是引擎内消费, 任务计数/话术不经过这里。 */
const FLUID_POLICY = FluidCore.mkPolicy(BLOCKS);
let fluidEditSink = null; // 流体写格 → 模式 edits 账本(探险/建造 init 注册, Tank 钩子先例)
function setFluidEditSink(fn) {
  fluidEditSink = fn;
}
const fluidWrite = (x, y, z, id, lv) => {
  const lv2 = FLUID_POLICY.kindOf(id) ? lv : 0; // 非流体格水位纪律(ADR 0004)
  setBlockLit(x, y, z, id); /* 写格连带光场增量(昼夜 §3.3): 混合产物/干涸改透光性 */
  setFluidLv(x, y, z, lv2);
  markDirty(x, z);
  if (fluidEditSink) fluidEditSink(x, y, z, id, lv2);
};
const FLUID_SIM = FluidCore.mkSim({
  read: getBlock, write: fluidWrite, readLv: getFluidLv, policy: FLUID_POLICY, params: FLUIDS,
  ids: {water: B_WATER, lava: B_LAVA}, mixIds: {obsidian: B_OBSIDIAN, cobble: 4, stone: 3},
  w: WORLD_W, h: WORLD_H, d: WORLD_D,
});
/* 热气流装配(篝火 T-C2, campfire-spec §3.5): 机制在 updraft-core 纯核心
   (引擎不知玩法), 这里只做装配——sim 实例与 fluid sim 同装配位, env 注入
   同款 read/solidOf。注册/注销由模式层篝火账本经 campfire-kit 的 updraft 缝
   在状态迁移点调(燃烧态=add, 燃尽/挖走=remove); voxel.js 物理调用期读
   (共享词法调用期解析, 加载序在本文件之后)。 */
/* 装配守卫: 部分装具/域装载 world.js 不带 updraft-core(纯体素/光照域)——
   缺位=null 不炸装载; voxel.js 调用期已判 UPDRAFT_SIM 真值, null 恒零行为 */
const UPDRAFT_SIM = typeof UpdraftCore !== 'undefined' ?
  UpdraftCore.mkSim({read: getBlock, solidOf: isSolid}) : null;
/* 事件分发: mix=水岩混合(嘶嘶+产物碎屑) · wash=冲毁依附块(掉落物照发, 儿童拾取乐趣) */
function handleFluidEvents(evs) {
  for (const ev of evs) {
    if (ev.type === 'mix') {
      sfx('lava_hiss');
      Fx.debrisBurst(ev.x + 0.5, ev.y + 0.5, ev.z + 0.5, 4, {color: packColor(ev.to), life: 0.5});
    } else if (ev.type === 'wash') {
      const def = BLOCKS[ev.id];
      if (def) {
        const drops = rollBlockDrop(def);
        for (const d of drops) Drops.spawn(d.id, d.n, ev.x + 0.5, ev.y + 0.5, ev.z + 0.5);
      }
    }
  }
}
/* 每帧计划刻泵(主循环调用): dt 累积成 20tps 游戏刻, 每刻步进 FLUID.budgetCells 格,
   空队列零成本; 一帧至多追 8 刻(掉帧防螺旋)。传播速率=MC 口径(水 0.25s/格) */
let fluidAcc = 0;
let fluidTick = 0;
function pumpFluids(dt) {
  fluidAcc += dt;
  const stepLen = 1 / FLUID.tickHz;
  let guard = 8;
  while (fluidAcc >= stepLen && guard-- > 0) {
    fluidAcc -= stepLen;
    fluidTick++;
    if (FLUID_SIM.pending()) handleFluidEvents(FLUID_SIM.step(fluidTick, FLUID.budgetCells));
  }
}
/* 装场全场激活(共识 Q4a): 全部流体格入列并同步结算到不动点——进场即终态,
   零流动噪声; 既有场景是稳定源阵, 实测 no-op。迭代上限 2000 刻(等价 100s
   传播, 远超全图任何可达路径), 超限余量留给运行时泵继续(优雅降级不丢) */
function activateFluids() {
  FLUID_SIM.activate(WORLD_W, WORLD_H, WORLD_D);
  for (let t = 1; t <= 2000 && FLUID_SIM.pending(); t++) {
    handleFluidEvents(FLUID_SIM.step(t, FLUID.settleCap));
  }
}

/* ---------- 编辑管线: 单块/批量统一走重建队列 ----------
   重建一个 16×16×48 区块在移动端要数毫秒, 爆炸(1~4 区块)或连续挖掘
   同帧全量重建会顶爆帧预算(pad 真机开炮顿挫的主因) → 统一入队,
   主循环每帧按预算出队(视觉滞后 ≤2 帧 ≈ 33ms, 不可感知)。 */
const dirtyChunks = new Set(); // 本批已记账、尚未入队的区块
const remeshQueue = []; // 重建队列(FIFO)
const remeshQueued = new Set(); // 在队去重(同区块多次标记只排一次)
function markDirty(x, z) {
  const cx=Math.floor(x/CHUNK); const cz=Math.floor(z/CHUNK);
  dirtyChunks.add(chunkKey(cx, cz));
  if (x % CHUNK === 0) dirtyChunks.add(chunkKey(cx-1, cz));
  if (x % CHUNK === CHUNK-1) dirtyChunks.add(chunkKey(cx+1, cz));
  if (z % CHUNK === 0) dirtyChunks.add(chunkKey(cx, cz-1));
  if (z % CHUNK === CHUNK-1) dirtyChunks.add(chunkKey(cx, cz+1));
}
function editBlockDirty(x, y, z, id) {
  const old = getBlock(x, y, z);
  setBlockLit(x, y, z, id); /* 写格连带双通道光场增量(昼夜 §3.3) */
  setFluidLv(x, y, z, 0); // 编辑入口水位纪律(与 editBlock 同款)
  let removed = [];
  if (id === 0 && old !== 0) {
    removed = applyCascade(x, y, z, old);
  } else if (id !== 0) {
    removed = CascadeCore.cascadePlace(getBlock, setBlockLit, x, y, z, id, CASCADE_POLICY);
  }
  FLUID_SIM.notifyEdit(x, y, z); // 流体挂点(批量链注入此入口, 级联已生效同拍)
  markDirty(x, z);
  return removed; // 坦克批量链注入此入口: 级联已生效(炸林区整树倒), 返回值按需消费; 批量路径不放动画(自带爆风观感)
}
/* ---------- 批量破坏(TNT 聚叠爆 seam, editBlockDirty 的多格推广) ----------
   数据结算与逐格 editBlockDirty 逐格等价(raw 写入 → 级联(写也走 raw) →
   流体挂点 → 脏记账, 序同入参), 两处批量差异:
   · 光场: 逐格 updateEdit(每格 841 列天空带重扫)收敛为 updateBulk 一次
     合并区域重算(变化列包围盒 ±14)——满簇数千格逐格重算正是大爆卡顿根因;
   · 收口: flushDirty 只在末尾一次(逐格 flush 省略)。
   空气格跳过(无破坏无级联无光账); 返回逐格 {x, y, z, removed} 清单
   (removed=级联清单, 只含真破坏格, 序同入参)——记账/观感政策归消费方。 */
function editBlockBulk(cells) {
  const lightEdits = []; /* 平铺 [x,y,z,旧id,...]: raw 写入先行, 光场延迟合并重算 */
  const results = [];
  const rawWrite = (x, y, z, id) => { // 级联写注入: 旧值记账后裸写(光随 bulk 合并算)
    const prev = getBlock(x, y, z);
    setBlockRaw(x, y, z, id);
    lightEdits.push(x, y, z, prev);
  };
  for (const c of cells) {
    const old = getBlock(c.x, c.y, c.z);
    if (old === 0) continue; /* 空气格无破坏(免疫/空气格不入结果不入光账) */
    setBlockRaw(c.x, c.y, c.z, 0);
    lightEdits.push(c.x, c.y, c.z, old);
    const removed = CascadeCore.cascadeRemove(getBlock, rawWrite, c.x, c.y, c.z, old, CASCADE_POLICY);
    for (const r of removed) markDirty(r.x, r.z); // 级联块各自区块入脏(Set 去重)
    FLUID_SIM.notifyEdit(c.x, c.y, c.z);
    markDirty(c.x, c.z);
    results.push({x: c.x, y: c.y, z: c.z, removed});
  }
  if (lightEdits.length) {
    const box = LightCore.updateBulk(getBlock, WORLD_W, WORLD_D, WORLD_H, LIGHT_POLICY,
        lightEdits, lightSky, lightBlock);
    if (box) markLightDirty(box);
  }
  flushDirty(); // 批量收口一次(脏区块入重建队列, pumpRemesh 按预算跨帧摊平)
  return results;
}
function flushDirty() { // 记账收口: 脏区块转入重建队列
  for (const k of dirtyChunks) {
    if (!remeshQueued.has(k)) {
      remeshQueued.add(k); remeshQueue.push(k);
    }
  }
  dirtyChunks.clear();
}
function pumpRemesh(n) { // 每帧出队(主循环每帧调用; 同步预算 n, Worker 派发上限 VIEW.dispatch)
  flushDirty(); // 自动收口: 漏调 flushDirty 的脏区块最迟本帧入队(不再永远不可见); 批量编辑后手动 flush 仍是可选的即时提交
  ensureWorker();
  /* 编辑优先(玩家正看着), 铺满其次; Worker 路径下"出队"只是打包+派发,
     帧成本极低 — 网格在后台算, 响应异步回来挂载(视觉滞后 ≤2 帧不变) */
  let budget = meshWorker ? VIEW.dispatch : n;
  while (budget > 0 && remeshQueue.length) {
    const k = remeshQueue.shift();
    remeshQueued.delete(k);
    if (serveChunkKey(k)) budget--;
  }
  while (budget > 0 && fillQueue.length) {
    const it = fillQueue.shift();
    fillQueued.delete(it.k);
    if (serveChunkKey(it.k)) budget--;
  }
}

/* 清空世界(切换模式/重置关卡用) */
function clearWorld() {
  world.clear();
  FLUID_SIM.reset(); // 流体队列与时间基归零(世界数据已清, 残留条目作废)
  if (UPDRAFT_SIM) UPDRAFT_SIM.clear(); // 气流注册清场(篝火 T-C2): 切模式/换图无幽灵气柱, 重注册归模式层 init(装配守卫缺位=null 时跳过, 同口径)
  meshGen++; // 在途 Worker 响应整体作废
  inFlight.clear();
  meshToken.clear();
  dirtyChunks.clear();
  remeshQueue.length = 0;
  remeshQueued.clear();
  fillQueue.length = 0;
  fillQueued.clear();
  for (const k of chunkMeshes.keys()) unloadChunk(k);
  chunkMeshes.clear();
}

/* ---------- 水下/岩浆内雾色(liquid D10, 头部口径) ----------
   头没水 → 雾与天色切水下蓝(近距浓雾, 孩子读得出"我在水里"); 头入岩浆 →
   橙红浓雾; 出水复原。状态机三态防逐帧重设(仅切换时写) */
let fluidFogState = '';
function updateFluidFog() {
  const f = fluidAt(pos.x, pos.y + PLAYER.eye, pos.z);
  const want = f === 'water' ? 'water' : (f === 'lava' ? 'lava' : '');
  if (want === fluidFogState) return;
  fluidFogState = want;
  if (want === 'water') {
    scene.fog.color.setHex(0x1e4f92); scene.background.setHex(0x1e4f92);
    scene.fog.near = 1; scene.fog.far = 26;
  } else if (want === 'lava') {
    scene.fog.color.setHex(0x9c3a00); scene.background.setHex(0x9c3a00);
    scene.fog.near = 0.1; scene.fog.far = 4.5;
  } else {
    scene.fog.color.copy(sky); scene.background.copy(sky);
    scene.fog.near = VIEW.fogNear; scene.fog.far = VIEW.fogFar;
  }
}

/* ---------- 方块高亮 ---------- */
const hlGeo = new THREE.BoxGeometry(1.002, 1.002, 1.002);
const hlEdges = new THREE.EdgesGeometry(hlGeo);
const highlight = new THREE.LineSegments(hlEdges,
    new THREE.LineBasicMaterial({color: 0x000000, transparent: true, opacity: 0.5}));
highlight.visible = false;
scene.add(highlight);

/* 选中框贴形状(2026-10-28「透明框的边」反馈): 非整格方块换贴合小块——
   整格黑框罩在花草/火把上, 读作「透明方块外多了个框」很出戏。形状契约
   复用渲染口径: 图集在集薄块=十字片(0.8 宽全高, pushCross 同宽) ·
   wall(火把)=2×10×2 小盒(贴墙取向从邻块派生——与 mesh-core pushTorch
   同优先级的只读镜像, 取向不存档同红线) · pane=薄板(门开态=solid:false
   贴西缘/闭态贴北缘, 玻璃板=中柱, pushPane 同厚) · 其余 thin(床/引线/
   压力板)=整格 × thin 高; 实心/流体/TNT=整格缺省。各维微加垫厚防与
   贴图面共面。
   返回值 = 是否画框(2026-10-28「边框干掉」拍板): 贴形薄块(花草/麦/
   树苗/火把/床/引线/门/玻璃板)一律不画——贴形后仍是小黑框, 干净优先,
   薄块本身肉眼可见不缺瞄准反馈; 整格(实心/流体/TNT)返回 true 照画,
   位置+缩放由本函数内部施加, main.js 只消费返回值。 */
function highlightShape(hit) {
  const id = getBlock(hit.x, hit.y, hit.z);
  const b = id !== 0 ? BLOCKS[id] : null;
  let cx = 0.5; let cy = 0.5; let cz = 0.5; let sx = 1; let sy = 1; let sz = 1; /* 整格缺省 */
  let framed = true; /* 整格缺省画框; 贴形分支置 false */
  if (b && b.pane) {
    framed = false;
    if (b.glass) {/* 玻璃板: 中柱 2px(pushPane T=0.125) */
      sx = 0.19; sz = 0.19;
    } else if (b.solid === false) {/* 开门: 板贴西缘(x 0..3/16) */
      sx = 0.21; cx = 0.094; sz = 1;
    } else {/* 闭门: 板贴北缘(z 0..3/16) */
      sz = 0.21; cz = 0.094;
    }
  } else if (b && b.thin) {
    framed = false;
    if (b.wall) {/* 火把: 小盒 2×10×2 px + 垫厚 */
      const sup = (x, y, z) => {
        const n = getBlock(x, y, z);
        return n !== 0 && BLOCKS[n] && BLOCKS[n].solid !== false;
      };
      const onBase = sup(hit.x, hit.y - 1, hit.z);
      sx = 0.25; sz = 0.25; sy = 0.68; cy = 0.34; /* 立式: 底边贴地 10px 高 */
      if (!onBase) {/* 墙式: 小盒满贴支承墙面(pushTorch 同优先级派生) */
        if (sup(hit.x + 1, hit.y, hit.z)) cx = 15/16;
        else if (sup(hit.x - 1, hit.y, hit.z)) cx = 1/16;
        else if (sup(hit.x, hit.y, hit.z + 1)) cz = 15/16;
        else if (sup(hit.x, hit.y, hit.z - 1)) cz = 1/16;
      }
    } else if (ATLAS_LAYOUT && ATLAS_LAYOUT.tiles[id] != null) {/* 十字片(花草/麦/树苗) */
      sx = 0.84; sz = 0.84; sy = 1.02;
    } else {/* 床/引线/压力板: 整格 × thin 高 */
      sy = b.thin + 0.02; cy = sy / 2;
    }
  } else if (b && b.shape) {
    /* 细件(slab/slabTop/stairs/fence)不画框(T-W6a C11, DB-I6): 整格黑框罩在
       半砖/楼梯/栅栏上读作「透明方块外多了个框」, 同薄块「边框干掉」口径一律
       不画——细件本身肉眼可见不缺瞄准反馈; 叠整块(85/88)无 shape 旗标仍走
       整格缺省照画。细件贴合高亮盒(半砖半高/栅栏细柱)归观感票, 本卡只判画框。 */
    framed = false;
  }
  highlight.position.set(hit.x + cx, hit.y + cy, hit.z + cz);
  highlight.scale.set(sx, sy, sz);
  return framed;
}
