# T-W2a 验收留痕（tw2a-acceptance）

> 票：T-W2a demo ① 方块比例三档（丢弃式样例场）· 分支 `tw2a`（基线 `feat/world-tuning@3ade2fc`）
> 本文件随卡序增量落盘；检查点回执以本文件为底稿。

## 断点与提交台账（随卡更新）

| 卡 | 红提交 | 绿提交 | 验收记录 |
| --- | --- | --- | --- |
| W2a-00 | `700c33f`（绿→绿锁, 有牙自证） | —（零实现卡） | 跑具 `tw2a-w00-red3` 全绿 |
| W2a-01 | `c7f35e3` | `06bfb72` | 缝测试 4/4 亲跑绿; diff 恰两 hunk(+4/−1); 测试零改动 |
| （红测 lint 修正） | `607384a` | — | 红方自产测试文件过 eslint(43 自动+2 手工, 断言零变化) |
| W2a-02 | `833922e` | `224449b` | 提交态 15 条全绿亲跑(registry 6 + core 9) + demo-entry Z1-Z5 连带绿; diff 恰两新文件 +2183; 测试零改动; 台数更正 6+9=15 |
| （测试争议裁定修测①） | `6178b5c` + `73a7c19` | — | 绿方打回成立, 红方照修(见下对账) |
| （测试争议裁定修测②·装具） | `0be724b` | — | 绿方第二次打回成立, 红方照修(见下对账②); 修后对绿方工作区实现 15 条全绿亲跑(`tw2a-w02-greenverify`) |
| W2a-03 | `3c72d3c` | `dafeb28` ✓ | **完工放行**(四轮红绿: 打回①接缝→②③八处 D1-D8→④两数字矛盾; 修测 `f2ae3e7`/`a4468e7`)。验收亲跑: layout 11/11; registry 6+core 9+conventions 13+entry-ratio 2 合跑 44/44; demo-entry 5/5; eslint 零错; 全量 2828=2810 绿+17 红(mesh 10 ENOENT=W2a-04 预置 + demo-ratio.test.js 7=W2a-05 预置真断言红, 03 零贡献)。提交恰两文件(layout-core 446 行 + registry :54 注释一行, 已披露)。**溯源矩阵**: `.scratch/world-tuning-eng/tw2a-w03-assert-trace.md`(CP-A 附件)。备注: 05 预置红实测 7 条(旧记 ×8 修正) |
| W2a-04 | `80b1de8` | `abac5f0` ✓ | **完工放行**(三轮打回全为红方滑笔: z 式误用/装具 tiles 方向/+1 滑移/分量计数 ×2/wrap 陷阱 — 零实现错误; 绿方第三轮起「原型先行+红测零改动副本实跑」为转折点, 经理令已前移固化)。验收亲跑: mesh 10/10; 合跑 56/56(含 conventions 13/13); 全量 2828=2820 绿+7 红(全 W2a-05 预置)+1 skip(基线原有), fail 17→7 ✓; eslint 零错; 恰一文件 js/demo-ratio-mesh-core.js +217(quads/boxes/crosses/pane 一原语三薄壳, 接缝唯一过源文本守门, 转正零偏差) |
| W2a-05 | `02043d7` | `5f23b25` ✓ | **完工放行, 本组实现卡 00-05 收官**(两轮打回全为红方侧: 不可过断言 ×2 + 冻结绿测互斥; 第二轮红方裁「第三条路: 自愈时序错开」拒 D2 降级)。验收亲跑: demo-ratio 7/7; 合跑 63/63(含 conventions 13/13); **全量 2828=2827 绿+0 fail+1 skip(fail 7→0 ✓)**; eslint 零错; 恰两文件 js/demo-ratio.js +131 新 / js/demo-host.js 93 行(票文指名)。**CP-A 预自证(1-4 件)**: 起点 merge-base `3ade2fc`; ①npm test 全绿+lint 零错 ✓ ②diff 面既有文件恰 voxel.js+demo-host.js, 其余全新建 ✓ ③voxel.js 恰两处缝行(collideExtra 声明+collides 末行) ✓ ④冻结面 14 路径 diff 空 ✓; ⑤Q-A1 变异=经理亲测项未预跑; ⑥走查清单已备(含 :123 移交的 scene.fog 写入面) |
| W2a-06 | `79cd65b` | `2209b2a` ✓ | **完工放行**(首轮打回四处红测缺陷全成立: vm 域往返再犯/boot 档位链/负样本撞槽格/门洞 AABB 撞门楣 — 滑笔第 8-11 类; 绿方原型先行完全体: 诊断副本实证四处修后残余红=零; 二进新会话接手转正零偏差)。验收亲跑: fine-parts 5/5; 合跑 68/68(含 conventions 13/13); **全量 2834=2833 绿+0 fail+1 skip(fail 恒 0, 基线 2828+新增5)**; eslint 零错; 恰两文件 registry 盒表(+20/−1, §5.2 誊抄)+demo-ratio 私有面(+153/−25, collideExtra 只扩不换) |
| W2a-07 | `aa8f7cf` | `7b45363` ✓ | **完工放行**(一轮打回: 采样点格心错位第 12 类; 绿方实现米制口径一次落对+⑧⑨核定完成)。验收亲跑: overlay 4/4; 合跑 72/72(含 conventions 13/13); **全量 2838=2837 绿+0 fail+1 skip**; eslint 零错; 恰一文件 demo-ratio.js +231/−54(覆盖层三步+apply 七步+亚格件+人物缩放纯函数+collideExtra 只扩不换)。⑧部分成立(FLUID 绝对常量减半失真)/⑨不成立(云天然隐藏)备 W2a-10 回填; 交接两条留 08(wtPose 双换算/裸 boot 坠虚) |
| W2a-08 | `0deca8c` | `99d391d` ✓ | **完工放行**(一轮打回: :91 stringify 双重往返笔误成立 + CAM_TANK 惰值方案驳回还原基线裁定)。验收亲跑: observe 5/5; 合跑 77/77(含 conventions 13/13); **全量 2844=2842 绿+0 fail+1 skip**; eslint 零错; 恰一文件 demo-ratio.js +278/−12(bookmark apply 组装/观察态 CameraRig.mount+CAM_TANK 覆盖与**转出回写基线(0deca8c 裁定)**/keys 拦截转态/令牌双挂幂等/07 交接两条收口: wtPose fromWorld 统一换算+裸 boot 缺省 S0 锚)。**CP-B 预自证**: 件1 npm test 全绿+npm run lint 零错 ✓; 件2 四条 v1.1 断言「在」锚点齐(core:160-196 区块对齐/mesh:262-266 0.4375/mesh:260 恰四张面/observe:144 转态朝向), 变异各打=经理动作; 件3 Q-A1 经理亲测; 件4/5 人腿走查清单已备 |
| W2a-09 | — | （留痕卡, 无代码 — 本岗直接交付） | **预演读数**(vm 装具探针 `.scratch/tw2a-w09-timing-probe.js`, 标注非实机—正式量测归 T-W2d): now→fine 210ms / fine→small 242ms / small→now 205ms / now→small 226ms, 全部 1 轮 flush 落定(apply 同步段原子+排空一拍) — **远低于 2 秒门控阈值 → W2a-10 门控备选按保守路径不启用**(跳过空列/冻结帧替身不落), 读数回池后如实机 >2s 追加门控卡。失真项视觉面(⑧水中雾/⑨云/⑥-⑨全清单)移交走查池(与 CP-B 件4/5 同池, T-W2d/PO 承接)。⑧⑨回填备料见下方回填段 |
| W2a-10 | — | （收口卡, 无代码 — 本岗直接交付） | 门控不启用(预演 205-242ms≪2s)/票尾删除边四步(§10.4 逐文件指认)+转正边三样输入交 T-W6/两笔回填交回(⑧⑨核定文+附录 B 四只槽落定态); 全量最后一跑见 CP-C 报告 |

## ⑧⑨ 失真项回填备料（W2a-10 票尾交回需求线用；核定=07 卡，本段=08 前转抄+09 复核）

- **⑧ 部分成立**（档三水中米制减半失真在案）：绝对常量不在覆盖层分类表内——`FLUID.sinkSpeed` 1.6→0.8 m/s、`swimUp` 3.2→1.6、`pushSpeed` 1.39→0.695（config.js L190-192）；水下雾 near 1 格/far 26 格→米制 0.5/13 m（`updateFluidFog`，world.js L897；岩浆雾 0.1/4.5 同理，样例内只有农田水路三格水、无岩浆）。**无失真部分**：游速（spd0×swimMult）/水中重力（gravity×gravMul）/水面跃出（jump×0.62）经 PLAYER 覆盖层自动米制一致；airMax/伤害 dps 为秒口径无量纲不受影响。
- **⑨ 不成立**：云显隐唯一驱动 = `dayCycleOn`（world.js L152 `cloudGroup.visible` 缺省 false），demo 会话 CV-3 恒 false → 云天然隐藏；且云是玩家取景框锚（`wrapRange` 以 pos 为中心）非世界坐标锚——三档位置恒同，无失真，无需 demo 侧隐藏动作。
- **交回格式**：W2a-10 票尾按此两行回填 U9 §8.1（U9 文档在主 checkout 工作区 = 冻结目录，由需求线落笔；本岗交核定文与行号锚）。

## W2a-10 收口交付（原子卡 · 门控不启用 · 本岗直接交付）

- **门控决定**：09 预演读数 205-242ms（vm，1 轮落定）≪ 2 秒阈值 → 门控备选（跳过空列/冻结帧替身）**不启用**；实机读数回池后如实测 >2s 由需求线追加门控卡（Q-A8 紧凑档同样不出，已裁）。
- **票尾 · 删除边**（§10.4 四步，纸上走查 — 每步指得到文件）：①删 demo 侧六文件 `js/demo-ratio.js`/`-registry.js`/`-core.js`/`-layout-core.js`/`-mesh-core.js` + `js/demo-ratio-*.test.js` 七测试 + `test/voxel-collide-extra.test.js`；②`js/demo-host.js` 清单去 ratio 一组（L584 `demoRenderBookmarks` 挂载点 + 五脚本注入段）；③`js/voxel.js` 两行还原**或留**——需求线已裁：丢弃评审时此缝一并评估去留（票面括注一；现无第二消费方，倾向删）；④`npm test`+`npm run lint` 全绿、无参数打开与改前无差。**回原样判据**：`git diff 3ade2fc..HEAD -- js/voxel.js` 为空（起点 merge-base）。
- **票尾 · 转正边**（§10.5）：demo 代码不直接转正；交 T-W6 三样输入 = `DEMO_CELL_UNIT` 分类表与「14 数值字段同乘 K」结论、§7.5 失真项清单（真 K 必须解决而样例场没解决的）、U9 §6 重做规则。
- **两笔回填交回**：⑧⑨核定文见上段（备料已齐）；附录 B 四只槽落定态 = `FINE_PART_BLOCK_IDS` **空（终态**，细件走私有网格）/`FINE_PART_ATLAS_TILES` **空（终态**，母格 T_PLANKS=8/T_COBBLE=4 像素窗）/`DEMO_APRON` R=32、雾 18/28、平面 240 **落定**，回退档未动用待 iPad 实测/`DEMO_PERF_IPAD5` 预演读数 205-242ms 已留痕，**实机量测归 T-W2d**。
- **全量复核**：交付时最后一跑（npm test + npm run lint），数字见 CP-C 报告。

## 环境记录：w08-proto 嵌套整树镜像事故（CP-C 收口要求 2，2026-11-26 已处置）

- **形态**：`.scratch/w08-proto/.scratch/`（及其上级同层）为根 `.scratch/` 与 worktree 整树的镜像——嵌套 `.scratch/` 16 目录 590 文件（campfire/glider/handoffs/world-tuning-eng 等，与根逐目录同名），`w08-proto/` 本体还含 assets/css/docs/js/test/AGENTS.md 等 worktree 结构文件（08 卡绿方原型沙箱把整树拷了进去）。
- **谁/何时**：复制机制不可考——w08-proto 为 08 卡绿方原型工作目录，镜像时间戳为昨日 18:58 快照（+三件今晨更新），推测为 08 绿会话建沙箱时批量拷贝整树（mk-redcopy 类脚本的整树形态）；何时发现 = CP-C 收口巡检（经理侧发现台账副本行数 < 真身）。
- **核实与处置**：①根 `.scratch/world-tuning-eng/tw2a-acceptance.md` 确认为真身（含 W2a-09/10 行与回填段；嵌套副本无此二节 = 过期）；②嵌套树与根树全量对比 **only-in-nest = 0**（590 文件 ⊆ 根 1994，零独有文件）→ 整树删除零丢失；③`Remove-Item -Recurse -Force` 删除嵌套 `.scratch/`，w08-proto 本体（原型沙箱）按经理令保留，真身复核 Test-Path ✓。
- **防再犯（retro 与 worktree-pitfalls 增补候选）**：①原型沙箱目录建成后自检「不含 `.scratch/` 子树与 worktree 结构文件（AGENTS.md/package.json/index.html）」——发现整树镜像即停并回报；②收口清单固定一步「检查嵌套 `.scratch/`」（本票此形态首见）；③批量拷贝脚本（mk-redcopy 类）白名单限定文件清单，禁整树 copy。

## 测试争议裁定记录（W2a-02 打回, 2026-11-25）

绿方（implement-engineer, 前一会话）打回两处断言不可满足; 本岗裁定: **测试错, 实现未错**, 照修。对账（原断言 → 改后断言 → 原意为何不变）:

1. **「demoRatioOverlay 纯」的 k=1 恒等遍历面**（`test/demo-ratio-core.test.js`）
   - 原断言: `for (const k of Object.keys(p0)) assert(one.player[k] === p0[k])` —— 遍历基线 PLAYER 全部 16 键（含 unscaled 的 heldItem/autoJump）。
   - 改后断言: `for (const f of v.unit.player) …` + `for (const f of v.unit.cam) …` —— 遍历分类表的缩放字段（14 player + 6 cam）。
   - 原意不变: 方案 §2.3 的「k=1 时返回与入参逐字段相等」说的是**缩放产物对缩放字段**恒等; unscaled 两键按同一节「装配只把缩放产物 Object.assign 回写、unscaled 不动」本就不进产物——原遍历面把「不进产物」的键拉进恒等断言, 与同测试内「heldItem 不进产物」自相矛盾。修后 14+6 恒等断言 = 原意的准确表达, 未放宽任何字段。
2. **「平移六条件」整数细格对齐**（同文件）
   - 原断言: 对 PROBE_PTS 全表（含八书签机位）逐分量 `Number.isInteger(toWorld(p,2))`。
   - 改后断言: 对结构点集（六条站位 / 样例两角 / O / 玻璃板中心, 共 10 点, 绿方实测全整数）逐分量整数; 机位点退出该断言。
   - 原意不变: 六条件第 5 条说的是「样例**结构**细格整数对齐、区块对齐」（§4.3 第 5 条原文: 书签、止步线经换算后落整数细格——站位与结构点全数保留）; 机位眼高 (26.62) 与 S5 机位 z (92.25) 是米制半值视角点, 方案 §4.3 自己的换算表就印着 y′=29.24 非整数——它们受「相对几何不变」（同测试第 4 条断言, 原样保留）与「回程逐分量 ===」（原样保留）约束, 从不欠整数对齐。逐字段守门（Q-A1 成立条件）不在本次改动面内, 原文未动。
   - 独立复核: 十个结构点 ×3 分量逐一验算全为整数（(67.5,25,76.5)→(119,26,105) 等; 玻璃板中心 (64.5,26.5,81.5)→(113,29,115)）。

### 裁定②（第二次打回, 装具级缺陷 A/B——两处都在测试文件, 与断言无关, 断言零变化）

3. **登记表测试的 JSON 往返做在 vm 域内**（`test/demo-ratio-registry.test.js` loadRegistry）
   - 原状: `vm.runInContext('…flat: JSON.parse(JSON.stringify({…}))…', ctx)` —— parse 在 vm 域执行, 产物带 vm 域原型, 宿主 deepStrictEqual 逐原型必假红（绿方最小复现证实; 恰是本文件注释自己引用的 conventions §7.1 铁律 #1）。
   - 修后: vm 内只挂原引用, `return JSON.parse(JSON.stringify(ctx.__v.raw))` 在宿主域完成往返。
   - 原意不变: 该装具的意图本来就是 §7.1 铁律 #1 的「跨域产物先摊平进宿主域再断言」——原实现把摊平做错了域; 断言面（档名/书签/常量/快照的每个字面量）一字未动。修后 15 条对绿方实现全绿（`tw2a-w02-greenverify`）即为可满足性证明。
4. **快照守门的 require 缺解构**（同文件）
   - 原状: `const mkSizedWorld = require('./helpers/sized-world.js')` —— 导出面是 `{mkSizedWorld, …}`, 调用必 TypeError。
   - 修后: `const {mkSizedWorld} = require(…)`。
   - 原意不变: 纯语法缺陷; 守门逻辑（vm 重跑 home 图逐格双向比对）原样。

**条数更正**: 两测试文件实为 6+9 = 15 条（此前派令写 6+8 = 14, core 第 9 条「源文本守门」此前漏计——验收口径以 15 条为准）。

## 环境与纪律记录

- worktree: `C:\Users\user\.local\share\opencode\worktree\1631a8\world-tuning-tw2a`, 首令 `git rev-parse --show-toplevel` 过门槛 ✓; node_modules 独立安装（`--ignore-scripts --strict-ssl=false`）, 未借主仓库 junction。
- 目录门槛事件 ×3（绿方会话继承主仓库目录 → 零写停机 → session_move 移入 → 续令）; 主（本岗）会话已自行移入 worktree, 后续新起子会话预期直接落对目录。
- 提交纪律: 全部路径限定 `git commit -- <路径>`, 提交前 `git diff --cached --name-only` 核查; 消息避开 `~` `#` em-dash。
- 跑具: `.scratch/run-green.js --label tw2a-*`（红因分类段机械生成, conventions §7.4）。

## 检查点回执（CP-A 待填）

- 提交链 / 红测试清单与红因 / 变异自证清单 / 全量 test 与 lint 数字 / 工作区状态 / 判据逐项自证 / 需裁定事项: 待 W2a-05 完工后按方案 §11 CP-A 六件填写。
