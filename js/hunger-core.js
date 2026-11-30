'use strict';
/* ============================================================
   饥饿核心 (HungerCore) — 应用层·纯核心
   ------------------------------------------------------------
   MC Java 三值饥饿系统的全部数学(行为权威 .scratch/hunger/spec.md
   §3, 数值权威 docs/mc-hunger-research.md, 设计裁定 spec §0.2):
   饥饿值 0–20 + 饱和度(恒 ≤ 饥饿) + 耗竭度(≥ 4.0 即刻结算:
   减 4 保溢出 → 先扣饱和、sat 尽改扣饥饿, D1)。三只秒域节拍器:
   自然回血(hunger ≥ 18 每 4s, D2 单判据; 回血 exh+6.0 内部入账)、
   快速回血(hunger 满且 sat>0 每 0.5s、sat −1.5、零耗竭, 且替代
   普通拍——D3)、饿伤(hunger 0 每 4s 意图; hp ≤ 下限的拍跳过且
   清账不留债——简单难度不饿死人)。进食政策: hunger+food 钳 20、
   sat=min(sat+食物sat, hunger)(上限规则)、饱腹禁食(heal 食物
   例外——金苹果任何时候可吃)、腐肉 sick 概率掷骰(命中一次性
   exh 入账, D6)。tick 吐纯数据拍数意图 {regen, fast, starve},
   HP 折算与双账本写账归模式层(钳 maxHp 也归模式层)。
   interface: mkState() → 三值+三节拍累加器(20/5/0 重生口径)
     reset(st)          就地回 20/5/0(死亡/重生口径, 节拍清零)
     rescue(st)         死亡救护: hunger=floor(h/2)+sat/exh/三节拍清零(表 SETTLE,
                        D 稿 S-2; 死亡路径用, reset 保留新档/读档缺键口径)
     accrue(st,acts,H)  耗竭入账(acts={sprintM,swimM,jumps,sprintJumps,
                        attacks,hurts,breaks,extra}, 入账后内部结算)
     settle(st,H)       exh ≥ H.exhMax 循环结算(sat 优先/域钳不变式)
     tick(st,dt,H,ctx)  → {regen, fast, starve} 拍数意图(纯数据;
                        ctx={hp,maxHp}, hp 仅饿伤下限判定, maxHp 保留)
     canSprint(st,H)    hunger ≥ H.sprintMin(疾跑门槛 >6 即 ≥7)
     eatPolicy(st,item,opts{rnd,bypassFull,sickExh})
                        → {canEat, hunger, sat, heal?, sickExh?}
                        (canEat=false 状态零变化; 可吃则同步落账)
     norm(v,lo,hi[,step]) 档归一钳域(存档 decode 用; step=1 取整、
                        0.001 千分位, D12)
   依赖(零全局, 全部注入): H=HUNGER 参数表逐调用注入(核心不读
   config——参数全注入, 换表换行为有专测) · dt 秒(模式层 update 喂,
   暂停不喂即冻结) · rnd 掷骰(eatPolicy opts 注入, 缺省回落——
   RandCore 同款缺省口径) · ctx.hp(饿伤下限判定)。
   模型常量(核心内固定, 非行为参数): 上限 20 / 初始 20/5/0 是 MC
   正典三值模型的形状(spec §3.1/§5.1 草案 mkState 无参); 节拍/
   速率/门槛等行为参数一律走 H 表注入。
   可测性: 零 THREE·零 DOM·零墙钟(dt 全注入)·零裸随机(rnd 注入),
   有单测(test/hunger-core.test.js)。
   ============================================================ */
const HungerCore = (() => {
  /* 模型常量(MC 正典形状, spec §3.1): 三值上限/初始值——节拍、
     速率、门槛等行为参数不在此列, 全经 H 表逐调用注入 */
  const MAX = 20; // 三值上限(饥饿值域 [0,20], research §1)
  const INIT_HUNGER = 20; // 初始/重生饥饿(research §1)
  const INIT_SAT = 5; // 初始/重生饱和(research §1)
  const INIT_EXH = 0; // 初始/重生耗竭(research §1)
  const DEATH_DIV = 2; // 死亡救护饥饿除数(floor(h/2) 向下取整, D 稿表 SETTLE/J-2)

  /* 三值状态(mkState 键面被单测 deepStrictEqual 钉死: 恰六键) */
  function mkState() {
    return {
      hunger: INIT_HUNGER,
      sat: INIT_SAT,
      exh: INIT_EXH,
      regenAcc: 0, // 自然回血节拍累加器(秒)
      fastAcc: 0, // 快速回血节拍累加器(秒)
      starveAcc: 0, // 饿伤节拍累加器(秒)
    };
  }

  /* 重生/死亡口径: 三值与三节拍累加器就地回 20/5/0(spec §3.1) */
  function reset(st) {
    st.hunger = INIT_HUNGER;
    st.sat = INIT_SAT;
    st.exh = INIT_EXH;
    st.regenAcc = 0;
    st.fastAcc = 0;
    st.starveAcc = 0;
    return st;
  }

  /* 死亡救护口径(D 稿表 SETTLE, T-FOR-08 S-2): 饥饿减半向下取整(J-2)、
     饱和清零(J-3)、耗竭清零(派生默认案), 三节拍累加器同时清零——死亡
     折损一半饥饿而非回 20/5/0(reset 保留给新档/读档缺键与体验馆
     inPlace 路径)。就地改账返回同引用(reset 同款惯例) */
  function rescue(st) {
    st.hunger = Math.floor(st.hunger / DEATH_DIV);
    st.sat = 0;
    st.exh = 0;
    st.regenAcc = 0;
    st.fastAcc = 0;
    st.starveAcc = 0;
    return st;
  }

  /* 耗竭结算(spec §3.1, research §1): exh ≥ H.exhMax 循环——每轮
     减 4 保溢出(D1, 非清零口径) → sat>0 先扣饱和、sat 尽改扣饥饿
     (顺序钉死) → 钳 sat ≤ hunger(spec §9-6 不变式)。hunger 0 处
     钳停(饿不死为负); exh 每轮减正的 exhMax, 循环必然终止 */
  function settle(st, H) {
    while (st.exh >= H.exhMax) {
      st.exh -= H.exhMax;
      if (st.sat > 0) {
        st.sat -= 1;
      } else if (st.hunger > 0) {
        st.hunger -= 1;
      }
      if (st.sat > st.hunger) st.sat = st.hunger; // 上限不变式(扣饥饿后重钳)
    }
  }

  /* 耗竭入账(spec §3.2, research §2 速率表): 米表族×速率 + 模式
     事件族×次数 + extra(测试/扩展口), 入账后立即跑结算(每次入账
     后检查——多动作合并跨阈即时落账)。纯函数(就地改 st) */
  function accrue(st, acts, H) {
    const a = acts || {};
    st.exh += (a.sprintM || 0) * H.runExh +
      (a.swimM || 0) * H.swimExh +
      (a.jumps || 0) * H.jumpExh +
      (a.sprintJumps || 0) * H.sprintJumpExh +
      (a.attacks || 0) * H.attackExh +
      (a.hurts || 0) * H.hurtExh +
      (a.breaks || 0) * H.breakExh +
      (a.extra || 0);
    settle(st, H);
    return st;
  }

  /* 秒域节拍步进(advCampfireBurnStep 同款数学, spec §3.3):
     acc+=dt 进账, 每满 beatS 出 1 拍, 亚拍余量回账不丢拍,
     大 dt 循环追平(掉帧不丢拍), 零 dt 零拍 */
  function beatStep(acc, dt, beatS) {
    let a = acc + dt;
    let fires = 0;
    while (a >= beatS) {
      a -= beatS;
      fires++;
    }
    return {acc: a, fires};
  }

  /* 三节拍推进(spec §3.3/§3.4): 三分支互斥——快速回血(hunger 满
     且 sat>0)替代普通拍(D3: 任一失效即回落); hunger ≥ 18 走普通
     回血(D2 单判据, sat 非零救不了 17); hunger ≤ 0 走饿伤。
     意图是纯数据拍数(0/1/N), HP 写账与 maxHp 钳制归模式层双账本 */
  function tick(st, dt, H, ctx) {
    const it = {regen: 0, fast: 0, starve: 0};
    if (st.hunger >= MAX && st.sat > 0) {
      // 快速回血(D3): 0.5s 拍、sat −1.5(钳 0)、零耗竭——饱和直接消耗即代价
      const r = beatStep(st.fastAcc, dt, H.fastBeatS);
      st.fastAcc = r.acc;
      for (let i = 0; i < r.fires; i++) {
        st.sat = Math.max(0, st.sat - H.fastSatCost);
        it.fast++;
      }
    } else if (st.hunger >= H.regenMin) {
      // 自然回血(D2): hunger ≥ regenMin 每 regenBeatS 一拍,
      // 每拍 exh+regenExh 内部入账并结算(sat 0 时反噬饥饿——链自停)
      const r = beatStep(st.regenAcc, dt, H.regenBeatS);
      st.regenAcc = r.acc;
      for (let i = 0; i < r.fires; i++) {
        st.exh += H.regenExh;
        settle(st, H);
        it.regen++;
      }
    } else if (st.hunger <= 0) {
      // 饿伤(spec §3.4 简单难度): hunger 0 每 starveBeatS 吐 1 拍;
      // hp ≤ 下限的拍跳过且清账不留债(重起计拍——无积债爆发、
      // 无 0 伤害观感噪声; 下限判定先于扣血)
      const r = beatStep(st.starveAcc, dt, H.starveBeatS);
      const hp = ctx && ctx.hp != null ? ctx.hp : null;
      const blocked = r.fires > 0 && hp != null && hp <= H.starveFloorHp;
      st.starveAcc = blocked ? 0 : r.acc;
      it.starve = blocked ? 0 : r.fires;
    }
    return it;
  }

  /* 疾跑门槛(spec §3.5, research §5): hunger ≥ sprintMin(= >6)。
     进行中中断/恢复由模式层每帧重判自然生效, 核心只答布尔 */
  function canSprint(st, H) {
    return st.hunger >= H.sprintMin;
  }

  /* 进食结算(spec §3.6/§4.3): hunger+food 钳上限 → sat=min(sat+
     食物sat, hunger')(上限规则——低饥饿吃高饱和, 溢出浪费); 饱腹
     (hunger 满)拒吃零消耗, heal 食物例外(金苹果任何时候可吃, D5)、
     bypassFull 豁免(体验馆创造口径, D10); 腐肉 sick 概率掷骰
     (rnd 注入缺省回落, D6)——命中一次性 exh+=opts.sickExh 入账。
     canEat=false 状态零变化; 可吃则同步落账 st 并回结果 */
  function eatPolicy(st, item, opts) {
    const o = opts || {};
    const it = item || {};
    if (!(o.bypassFull || it.heal) && st.hunger >= MAX) {
      return {canEat: false}; // 饱腹禁食: 恒算 attempt 不进蓄力归模式层
    }
    st.hunger = Math.min(MAX, st.hunger + (it.food || 0));
    st.sat = Math.min(st.sat + (it.sat || 0), st.hunger);
    const res = {canEat: true, hunger: st.hunger, sat: st.sat};
    if (it.heal) res.heal = it.heal; // heal 一次性直回 HP(双账本写账归模式层)
    if (it.sick) {
      const rnd = o.rnd || Math.random; // 掷骰注入面(缺省回落, RandCore 同款)
      if (rnd() < it.sick) {
        const ex = o.sickExh || 0; // 恶心折算耗竭量由模式层注入(HUNGER.sickExh)
        st.exh += ex;
        res.sickExh = ex;
      }
    }
    return res;
  }

  /* 档归一钳域(spec §5.1/§6 存档 decode 用): 先按 step 量化
     (1=整数档取整、0.001=千分位——D12 原式), 再受 [lo,hi] 域钳;
     无 step 为纯钳域(域内原样不改值) */
  function norm(v, lo, hi, step) {
    let x = v;
    if (step === 1) {
      x = Math.round(x); // hunger 整数入档(D12)
    } else if (step === 0.001) {
      x = Math.round(x * 1000) / 1000; // sat/exh 千分位量化(D12 原式)
    } else if (step) {
      x = Math.round(x / step) * step; // 通用步长量化(备扩展)
    }
    if (x < lo) x = lo;
    if (x > hi) x = hi;
    return x;
  }

  return {mkState, reset, rescue, settle, accrue, tick, canSprint, eatPolicy, norm};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = HungerCore;
