'use strict';
/* 流程黑话回流守门扫描器 — 纯函数, 无副作用(约定正文见 test/conventions.test.js §1.13 段)
   契约(红方立):
     parseAvoidTerms(glossaryText) → string[]
       解析 docs/process-glossary.md 的 _Avoid_ 行为黑话清单。规则照词表实际
       定式(2026-11-29): 行首 `_Avoid_:` 起取 → 由内向外迭代剥全角括号(换算
       指引「新文用…」不入清单, 现库最深两层嵌套) → 取首个 `；` 段(其后是
       附注, 如「主自施工」＝特例说明) → 按 `、` 切分 → 逐项去首尾空白与
       整段「」包裹 → 去空去重(保序)。
       已知盲区(照实留档): 规则形条目(「单说「线」指代职能」「未加注释的新造
       线名」)是行为规则非字面词, 机械解析后留在清单作子串匹配——实际几乎不
       命中, 宁误报不漏报; 三层以上嵌套括号会残留(现库最深两层), 解析自证
       测试的残留守卫兜红。
     scanGlossaryJargon(entries, terms, exemptSet) → violations[]
       entries: [{ relPath: string, text: string }]  待扫描文件(相对路径+源文本)
       terms: string[]  parseAvoidTerms 产物
       exemptSet: Set<relPath>  文件级豁免(存量快照); 命中集合内文件整件跳过
       violations: string[]  每条含 relPath:行号 且指认黑话词; 合规或全豁免 ⇒ 空数组
     确定性: 同输入同输出(无随机无时钟)。 */
module.exports.parseAvoidTerms = function parseAvoidTerms(glossaryText) {
  const terms = [];
  const seen = new Set();
  for (const line of String(glossaryText).split('\n')) {
    const m = line.match(/^_Avoid_:\s*(.*)$/);
    if (!m) continue;
    let seg = m[1];
    /* 由内向外迭代剥全角括号: 换算指引含嵌套(如「先合入观察（soak），再切
       默认」「混杂提交（禁止）/部分暂存提交」), 单趟非嵌套正则会留残渣 */
    while (/（[^（）]*）/.test(seg)) seg = seg.replace(/（[^（）]*）/g, '');
    seg = seg.split('；')[0];
    for (const raw of seg.split('、')) {
      let t = raw.trim();
      t = t.replace(/^「(.+)」$/, '$1');
      if (!t || seen.has(t)) continue;
      seen.add(t);
      terms.push(t);
    }
  }
  return terms;
};

module.exports.scanGlossaryJargon = function scanGlossaryJargon(entries, terms, exemptSet) {
  const violations = [];
  const list = Array.isArray(terms) ? terms : [];
  for (const entry of entries) {
    if (exemptSet && exemptSet.has(entry.relPath)) continue;
    const lines = String(entry.text).split('\n');
    for (let i = 0; i < lines.length; i++) {
      for (const term of list) {
        if (term && lines[i].includes(term)) {
          violations.push(entry.relPath + ':' + (i + 1) + ' 黑话「' + term + '」— ' +
              '换 docs/process-glossary.md 对应标准术语(豁免快照不含新文件)');
        }
      }
    }
  }
  return violations;
};
