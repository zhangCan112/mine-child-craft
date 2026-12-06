'use strict';
/* ============================================================
   D5 原型 · 动画对照内核（设计工具，非交付物，不进产线）
   ------------------------------------------------------------
   用途: anim.html (并排实时对照) 与 strip.html (静态分解条) 共用——
   左 = 现状动画 (逐式照 js/avatar.js:243-272), 右 = 轻润饰 (AN-1)。
   依赖: js/mob-look-kit.js + mob-look/player.js + ./d5-skins.js 先载。
   导出: window.D5ANIM = {mkActor, mkBlink, drive, stepNow, stepNew, AMP, ...}
   ============================================================ */
(function () {
  if (typeof MobLookKit === 'undefined') return;
  const MODEL_SCALE = 0.9375; /* 对齐值 (spec §2.4.2) */
  const WALK = 4.317; const SPRINT = 5.612; /* feat 分支 PLAYER.speed / sprint */
  const JUMP_V = 8.6; const GRAV = 26; /* 落地封顶按跳跃起跳速度折算 */

  /* AN-1 轻润饰全部幅度 (rad / 格 / 秒) —— 规格稿表 PD-A 的数值出处。
     sway / twist (躯干单独侧摆 / 扭转) 试过后置 0 不用: kit 骨架是平铺的, 单转躯干盒
     会让腰线错位约 0.4 模型像素 (近看是一格锯齿)——只保留作用在整根 root 上的变换 */
  const AMP = {bobWalk: 0.03125, bobSprint: 0.05, leanWalk: 0.025, leanSprint: 0.10,
    legSprint: 1.15, armSprint: 1.30, armOutSprint: 0.10, sway: 0, twist: 0,
    landDip: 0.0625, landT: 0.26, idleDelay: 2.5, lookYaw: 0.17, lookPitch: 0.07,
    blinkEvery: [2.5, 6.0], blinkDur: 0.13};

  function mkActor(scene, key, x, title) {
    const p = MobLookKit.puppet(key);
    if (p.bones.wingL) { p.bones.wingL.visible = false; p.bones.wingR.visible = false; }
    p.root.scale.setScalar(MODEL_SCALE);
    p.root.position.set(x, 0, 0);
    scene.add(p.root);
    /* 骨架名≠解剖学左右 (avatar.js 头注): legR=解剖左腿, armR=解剖左臂 */
    return {
      key, root: p.root, mat: p.material,
      head: p.bones.head, body: p.bones.body,
      legL: p.bones.legR, legR: p.bones.legL, armL: p.bones.armR, armR: p.bones.armL,
      st: {t: 0, y: 0, vy: 0, onGround: true, landT: -1, landV: 0, idle: 0, lookY: 0, lookP: 0,
        tgtY: 0, tgtP: 0, nextLook: 3, blinkAt: 2.5, blink: false, hs: 0, sprint: false},
    };
  }

  /* 眨眼贴图: 复制底图, 把眼区涂成「闭眼」(一条眼线) —— 仅 1× 档原型用。
     换装稿 (d5-skins2.js) 分两种: pd2_* 戴墨镜看不到眼睛 ⇒ 同一通道改画「镜片反光」(贴图里的镜片微光点提白);
     pd2g_* 墨镜架在帽檐上、露眼 ⇒ 闭眼 (眼区涂肤色 + 一条眼线)。密度按画布宽判 (256 = 2× 档) */
  function mkBlink(B, look) {
    const R = MobLookKit.regions(look);
    const f = R.head.front; const cv = B.mat.map.image;
    const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height;
    const g = c2.getContext('2d'); g.drawImage(cv, 0, 0);
    const d = cv.width >= 256 ? 2 : 1;
    if (/^pd2(?!g)/.test(look)) {
      g.fillStyle = 'rgb(246,244,240)';
      if (d === 2) { g.fillRect(f[0] + 3, f[1] + 5, 1, 1); g.fillRect(f[0] + 10, f[1] + 5, 1, 1); }
      else { g.fillRect(f[0] + 2, f[1] + 4, 1, 1); g.fillRect(f[0] + 6, f[1] + 4, 1, 1); }
    } else if (/^pd2g/.test(look)) {
      g.fillStyle = 'rgb(240,194,151)';
      if (d === 2) {
        g.fillRect(f[0] + 2, f[1] + 8, 4, 2); g.fillRect(f[0] + 10, f[1] + 8, 4, 2);
        g.fillRect(f[0] + 2, f[1] + 11, 4, 1); g.fillRect(f[0] + 10, f[1] + 11, 4, 1);
        g.fillStyle = 'rgb(40,34,36)';
        g.fillRect(f[0] + 2, f[1] + 10, 4, 1); g.fillRect(f[0] + 10, f[1] + 10, 4, 1);
      } else {
        g.fillRect(f[0] + 1, f[1] + 4, 2, 2); g.fillRect(f[0] + 5, f[1] + 4, 2, 2);
        g.fillStyle = 'rgb(40,34,36)';
        g.fillRect(f[0] + 1, f[1] + 5, 2, 1); g.fillRect(f[0] + 5, f[1] + 5, 2, 1);
      }
    } else {
      const skin = 'rgb(212,166,126)'; const line = 'rgb(42,42,51)';
      g.fillStyle = skin; g.fillRect(f[0] + 1, f[1] + 4, 2, 2); g.fillRect(f[0] + 5, f[1] + 4, 2, 2);
      g.fillRect(f[0], f[1] + 4, 1, 2); g.fillRect(f[0] + 7, f[1] + 4, 1, 2);
      g.fillStyle = line; g.fillRect(f[0] + 1, f[1] + 5, 2, 1); g.fillRect(f[0] + 5, f[1] + 5, 2, 1);
    }
    const texShut = new THREE.CanvasTexture(c2);
    texShut.magFilter = THREE.NearestFilter; texShut.minFilter = THREE.NearestFilter;
    texShut.generateMipmaps = false;
    return {open: B.mat.map, shut: texShut};
  }

  /* ---------- 动作输入模拟 (mode: walk | sprint | idle | jump) ---------- */
  function drive(a, dt, mode) {
    const st = a.st;
    st.hs = mode === 'walk' ? WALK : (mode === 'sprint' ? SPRINT : 0);
    st.sprint = mode === 'sprint';
    if (!st.onGround) {
      st.vy -= GRAV * dt; st.y += st.vy * dt;
      if (st.y <= 0) { st.y = 0; st.onGround = true; st.landT = 0; st.landV = Math.min(JUMP_V, -st.vy); st.vy = 0; }
    } else if (mode === 'jump') { st.onGround = false; st.vy = JUMP_V; st.y = 0.001; }
    if (st.landT >= 0) { st.landT += dt; if (st.landT > AMP.landT) st.landT = -1; }
  }

  /* ---------- 现状 (逐式照 js/avatar.js:245-258 · :271-272) ---------- */
  function stepNow(a, dt, mode) {
    const st = a.st; const hs = st.hs || 0; const w = Math.min(1, hs / WALK);
    st.t += dt * (2 + hs * 1.6);
    if (st.onGround) {
      const sw = Math.sin(st.t) * 0.6 * w;
      a.legL.rotation.x = sw; a.legR.rotation.x = -sw;
      a.armL.rotation.x = -sw * 0.85; a.armR.rotation.x = sw * 0.85;
      a.armL.rotation.z = 0.05; a.armR.rotation.z = -0.05;
    } else {
      a.legL.rotation.x = 0.35; a.legR.rotation.x = -0.20;
      a.armL.rotation.x = -0.45; a.armR.rotation.x = -0.45;
      a.armL.rotation.z = 0.50; a.armR.rotation.z = -0.50;
    }
    const b = Math.sin(st.t * 0.55) * 0.03 * (1 - w);
    a.armL.rotation.x += b; a.armR.rotation.x += b;
    a.head.rotation.x = 0; a.head.rotation.y = 0;
    a.root.rotation.x = 0;
    a.root.position.y = st.y;
  }

  /* ---------- AN-1 轻润饰 (本岗候选; 幅度 = AMP) ---------- */
  function stepNew(a, dt, mode, blink) {
    const st = a.st; const hs = st.hs || 0; const sprint = st.sprint && hs > 0.5;
    const w = Math.min(1, hs / WALK);
    st.t += dt * (2 + hs * 1.6);
    const s = Math.sin(st.t); const c = Math.cos(st.t);
    const legA = 0.6 * (sprint ? AMP.legSprint : 1);
    const armA = (legA / 1.4) * (sprint ? AMP.armSprint : 1);
    if (st.onGround) {
      a.legL.rotation.x = s * legA * w; a.legR.rotation.x = -s * legA * w;
      a.armL.rotation.x = -s * armA * w; a.armR.rotation.x = s * armA * w;
      const out = (sprint ? AMP.armOutSprint : 0) * w;
      a.armL.rotation.z = 0.05 + out; a.armR.rotation.z = -0.05 - out;
    } else {
      a.legL.rotation.x = 0.35; a.legR.rotation.x = -0.20;
      a.armL.rotation.x = -0.45; a.armR.rotation.x = -0.45;
      a.armL.rotation.z = 0.50; a.armR.rotation.z = -0.50;
    }
    const b = Math.sin(st.t * 0.55) * 0.03 * (1 - w);
    a.armL.rotation.x += b; a.armR.rotation.x += b;
    /* 起伏 + 前倾 (绕脚底, 人物朝 -Z ⇒ 绕 x 负向) + 躯干轻微侧摆 / 扭转 */
    const bob = st.onGround ? Math.abs(c) * (sprint ? AMP.bobSprint : AMP.bobWalk) * w : 0;
    const lean = st.onGround ? (sprint ? AMP.leanSprint : AMP.leanWalk) * w : 0;
    a.root.rotation.x = -lean;
    a.body.rotation.z = st.onGround ? s * AMP.sway * w : 0;
    a.body.rotation.y = st.onGround ? s * AMP.twist * w : 0;
    /* 落地缓冲: 下沉量按落速封顶, landT 内缓出 */
    let dip = 0; let k = 0;
    if (st.landT >= 0) {
      const u = Math.min(1, st.landT / AMP.landT); k = (1 - u) * (1 - u);
      dip = AMP.landDip * Math.min(1, st.landV / JUMP_V) * k;
      a.armL.rotation.z += 0.30 * k; a.armR.rotation.z -= 0.30 * k;
      a.legL.rotation.x -= 0.25 * k; a.legR.rotation.x += 0.25 * k;
    }
    a.root.position.y = st.y + bob - dip;
    /* 待机张望: 静止 idleDelay 秒后, 每 2.5~5 s 换一个目标角; 一动就回正 */
    if (hs < 0.05 && st.onGround) {
      st.idle += dt;
      if (st.idle > AMP.idleDelay && st.t > st.nextLook) {
        st.tgtY = (Math.random() * 2 - 1) * AMP.lookYaw;
        st.tgtP = (Math.random() * 2 - 1) * AMP.lookPitch;
        st.nextLook = st.t + 2.5 + Math.random() * 2.5;
      }
    } else { st.idle = 0; st.tgtY = 0; st.tgtP = 0; st.nextLook = st.t + 2.5; }
    const e = Math.min(1, dt * (hs < 0.05 ? 6 : 14));
    st.lookY += (st.tgtY - st.lookY) * e; st.lookP += (st.tgtP - st.lookP) * e;
    a.head.rotation.y = st.lookY; a.head.rotation.x = st.lookP;
    /* 眨眼: 每 2.5~6 s 一次, blinkDur 秒 (材质换图; 仅给了 blink 贴图时启用) */
    if (blink) {
      if (st.t >= st.blinkAt) { st.blink = true; if (st.t >= st.blinkAt + AMP.blinkDur) { st.blink = false; st.blinkAt = st.t + AMP.blinkEvery[0] + Math.random() * (AMP.blinkEvery[1] - AMP.blinkEvery[0]); } }
      a.mat.map = st.blink ? blink.shut : blink.open;
    }
  }

  window.D5ANIM = {MODEL_SCALE, WALK, SPRINT, JUMP_V, GRAV, AMP, mkActor, mkBlink, drive, stepNow, stepNew};
})();
