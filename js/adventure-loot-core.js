'use strict';
/* ============================================================
   冒险·真宝箱分档核心 (AdventureLoot, 术语见 GLOSSARY.md) — 应用层·纯核心
   ------------------------------------------------------------
   真宝箱分档(R-01)的运行期机制面: 建场期按编号登记「坐标→档」、破坏期按
   位置取档表, 掷骰把扩形词汇归一成标准表后收口——查不到的坐标回落现网两表,
   副本与体验馆零变化。
   interface: advLootReset()(清运行期索引, 与 advOreSpotsReset 同拍清空) ·
     advLootRegister(id)(按 id 查 ADV_LOOT_CHESTS 登记, 双格箱两格都登;
     查无此 id 直接 throw 炸建场, 不静默) · advLootTableAt(x, y, z, small)
     (命中返回 ADV_LOOT_TIERS[tier] 本体或行 table 覆盖, 未命中返回
     ADV_DEN_LOOT_SMALL/ADV_DEN_LOOT 本体——本体不克隆, 共享对象同一性被钉) ·
     advLootRoll(rnd, table)(扩形归一掷骰入口)
   依赖(均经全局名, 调用期解析): js/adventure-loot-registry.js 的
     ADV_LOOT_CHESTS/ADV_LOOT_TIERS(登记清单与四档表; 装载序在本文件之后
     ——adventure-core 之后, 顶层 advShiftAll 平移) · js/adventure-dims-core.js
     的 ADV_DEN_LOOT/ADV_DEN_LOOT_SMALL(回落两表; 装载序在本文件之后)。
     本文件装载位: adventure-spawn-core 之后、adventure-core 之前(index.html);
     装载零副作用(-core 纪律), 顶层只声明常量与函数。
   可测性: 零 THREE · 零 DOM · 有单测(test/adventure-loot-core.test.js)
   ============================================================ */

/* ---------- 运行期索引「坐标→档」 ----------
   建场期 advLootRegister 写、进场 advLootReset 清(先例 advOreSpots: 建场期
   累积、reset 进场清空重建, impl-plan §A.4-3)。值存清单行本体——档名与
   K-02-C1 专表都从行上读, 坐标与档不抄第二份(清单唯一权威)。 */
const advLootIndex = new Map();
const advLootKey = (x, y, z) => x + ',' + y + ',' + z;

function advLootReset() {
  advLootIndex.clear();
}

function advLootRegister(id) {
  const row = ADV_LOOT_CHESTS.find((r) => r.id === id);
  if (!row) {
    throw new Error('advLootRegister: 登记清单查无此箱 id: ' + id +
    '(建场件拼写域错——炸建场暴露, 不静默)');
  }
  advLootIndex.set(advLootKey(row.x, row.y, row.z), row);
  if (row.x2 !== undefined) {/* 双格箱两格同登记: 挖任一半整箱消失, 取表不偏半 */
    advLootIndex.set(advLootKey(row.x2, row.y, row.z), row);
  }
}

function advLootTableAt(x, y, z, small) {
  const row = advLootIndex.get(advLootKey(x, y, z));
  if (row) return row.table || ADV_LOOT_TIERS[row.tier]; /* 行 table 覆盖缺省档表(K-02-C1 食物专表) */
  return small ? ADV_DEN_LOOT_SMALL : ADV_DEN_LOOT; /* 未登记回落现网两表(副本/体验馆零变化) */
}

/* ---------- 归一掷骰 ----------
   扩形词汇只有两个: rolls 条目 [id,保底,加成掷数] 标准 | {any:[候选…]} 等权
   (均匀挑一支 idx=floor(rnd()*k), 挑中支按标准条目掷); rare 条目 [id,p] 标准 |
   {p, items:[子清单]} 材料包(单次掷门, 门开把子清单条目全部归一成标准 rolls
   再掷——子清单条目可以是标准或 any 组, 不许逐件重掷门, T4 滑翔包单门语义)。
   归一只对扩形: 零扩形表原对象直通(norm 即 table 本体), 扩形表归一成标准表;
   归一产物一律交既有 advDenLootRoll 收口——掷骰语义单源在 dims 本体
   (impl-plan §A.4-3「掷骰本体零改」; 委托钉测断言原表对象与 rnd 实例透传),
   rnd 缺省 Math.random 的口径由本体自解析, 本函数不另立掷骰循环。 */
function advLootRoll(rnd, table) {
  const r = rnd || Math.random; /* r 只服务归一期的挑支与门; 收口透传原始 rnd 实例 */
  const ext = table.rolls.some((e) => !Array.isArray(e)) || table.rare.some((e) => !Array.isArray(e));
  const stdOf = (e) => {/* 扩形条目 → 标准条目(等权候选在此消费一次 rnd 挑支) */
    if (Array.isArray(e)) return e;
    if (e && Array.isArray(e.any)) return e.any[Math.floor(r() * e.any.length)];
    throw new Error('advLootRoll: 非法 rolls 条目(扩形词汇外): ' + JSON.stringify(e));
  };
  let norm = table; /* 零扩形: 原表对象直通(委托钉测钉同一性) */
  if (ext) {
    norm = {rolls: [], rare: []}; /* 归一产物仍是标准表: any 挑支进 rolls, 材料包门开驮全组进 rolls */
    for (const e of table.rolls) norm.rolls.push(stdOf(e));
    for (const e of table.rare) {
      if (Array.isArray(e)) {
        norm.rare.push(e);
        continue;
      }
      if (e && Array.isArray(e.items)) {
        if (r() < e.p) for (const it of e.items) norm.rolls.push(stdOf(it)); /* 单门: 门开子清单全给 */
        continue;
      }
      throw new Error('advLootRoll: 非法 rare 条目(扩形词汇外): ' + JSON.stringify(e));
    }
  }
  return advDenLootRoll(rnd, norm); /* 委托收口: 掷骰语义单源(本体零改) */
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {advLootReset, advLootRegister, advLootTableAt, advLootRoll};
}
