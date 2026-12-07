/* ==== molang.mjs ====
 * 名称: molang_entry
 * 职责: R1-01 Molang 子集离线求值器入口垫片——票面路径 `godot/tools/molang.mjs` 与实现目录
 *       `godot/tools/molang/` 同源（实现拆为 lexer / parser / evaluator / inputs / sampler / census）
 * 用法: import { evaluate, Unsupported, sampleAnimation, loadInputs } from './molang.mjs';
 * 边界: 零逻辑、只 re-export；纯 Node、不进 mc_engine
 */
export * from './molang/index.mjs';
