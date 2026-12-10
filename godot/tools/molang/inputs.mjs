import fs from 'node:fs';
import path from 'node:path';

export const INPUTS_FILE = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'anim-inputs.json',
);

export function loadInputs(file = INPUTS_FILE) {
  const table = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    defaults: table.defaults || {},
    animations: table.animations || {},
    header: table._header || {},
  };
}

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
