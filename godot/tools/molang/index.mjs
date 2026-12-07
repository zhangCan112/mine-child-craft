/* ==== index.mjs ====
 * 名称: molang
 * 职责: R1-01 Molang 子集离线求值器入口（词法 / 语法 / 求值 / 输入表 / 采样器统一导出）
 * 用法: import { evaluate, Unsupported, sampleAnimation, loadInputs } from './molang/index.mjs';
 * 边界: 纯 Node（>= 18）、零 npm 依赖、不进 mc_engine；运行时零解释（引擎只读采样帧）
 */
export { tokenize, Unsupported } from './lexer.mjs';
export { parse, collectReferences, FN_ARITY } from './parser.mjs';
export { evaluate, evaluateAt, round4, FN } from './evaluator.mjs';
export { loadInputs, resolveAnimationInputs, missingInputs, INPUTS_FILE } from './inputs.mjs';
export { sampleAnimation, sampleTrack, SAMPLE_FPS } from './sampler.mjs';
export { stripJsonComments, loadAnimationFile, iterExpressions, censusFiles, censusText, isMolangText, FOCUS_FILES, HOSTILE_FILES, HUMANOID_FILES, TRANSFORM_PROPS } from './census.mjs';
export { sampleAll, formatReport } from './sample-all.mjs';
