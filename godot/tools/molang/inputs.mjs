/* ==== inputs.mjs ====
 * 名称: molang_inputs
 * 职责: R1-01 输入表装载——anim-inputs.json（defaults 按变量名 / animations 按动画名覆盖）→
 *       求值器 inputs 字典 + 已登记名集合；采样器用「已登记集合」判定未登记输入（计 skipped，不猜值）
 * 用法: import { loadInputs, resolveAnimationInputs } from './inputs.mjs';
 * 边界: 只读 JSON；变量短名 → inputs[name]，查询 → inputs['query.q']，位移 → inputs.__dist
 */
import fs from 'node:fs';
import path from 'node:path';

export const INPUTS_FILE = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'anim-inputs.json',
);

/** 读表（缺文件 ⇒ 抛错：输入表是产物的一部分，不应静默为空） */
export function loadInputs(file = INPUTS_FILE) {
  const table = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    defaults: table.defaults || {},
    animations: table.animations || {},
    header: table._header || {},
  };
}

/**
 * 解析某动画的输入字典。
 * @returns {{inputs:Record<string,number>, registered:Set<string>, sources:Record<string,'animations'|'defaults'>}}
 */
export function resolveAnimationInputs(table, animName) {
  const inputs = {};
  const registered = new Set();
  const sources = {};
  const put = (key, value, from) => {
    inputs[key] = value;
    registered.add(key);
    sources[key] = from;
  };
  for (const [k, def] of Object.entries(table.defaults)) {
    if (k.startsWith('_')) continue;
    const v = typeof def === 'number' ? def : def.value;
    if (typeof v !== 'number') continue;
    put(k, v, 'defaults');
  }
  const ov = table.animations[animName];
  if (ov && ov.inputs) {
    for (const [k, v] of Object.entries(ov.inputs)) put(k, v, 'animations');
  }
  return { inputs, registered, sources };
}

/** 表达式引用的变量是否全部登记（query.anim_time / life_time / modified_distance_moved 内建除外） */
export function missingInputs(refs, registered) {
  const missing = [];
  for (const v of refs.variables) if (!registered.has(v)) missing.push(`variable.${v}`);
  for (const q of refs.queries) {
    if (q === 'anim_time' || q === 'life_time' || q === 'modified_distance_moved') continue;
    if (!registered.has(`query.${q}`)) missing.push(`query.${q}`);
  }
  for (const c of refs.contexts) if (c !== 'is_first_person' && !registered.has(`context.${c}`)) missing.push(`context.${c}`);
  return missing;
}
