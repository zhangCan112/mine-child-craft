# T-H03 红阶段报告 · 探险接线（tdd 线 · 红方施工）

> 红方施工工 · 2026-11-29 · worktree：`1631a8\hunger-system`
> 票面：tickets.md T-H03 · 行为权威：spec §3.1–§3.5/§3.8/§5.4/§6 · 只碰测试文件
> （test/adventure-mode.test.js + test/showroom-mode.test.js），零 js/ 改动，未 git 提交。

## 0. 状态

- 红测文件：`test/adventure-mode.test.js`（票面指定落点，:430 装具桩 + :8532 起 T-H03 段 18 测）
  + `test/showroom-mode.test.js`（:408 缝探针装具 + :2049 起 4 测——体验馆行为断言需
  showroom 装具：dev profile 换装在 showroomDevInstall，adventure-mode 的 Node 域 require
  装具摸不到壳内 `advProfile`，故落 showroom 文件；票面验收判据「profile.hunger=false
  零 tick 零门控」得以为行为级红）。
- 自证日志：`.scratch/t-h03-red.log`（两文件定向）、`.scratch/t-h03-red-full.log`（全仓隔离）
- 状态：**红已自证，待绿方施工**（本票未动 js/modes/adventure.js / js/modes/showroom.js / js/config.js 任何行）。

## 1. 红测清单（22 测 = 19 红 + 3 红阶段即绿锚）

### 红（19 条，全部 AssertionError——ADV.player 缺键/桩零注册/政策键缺席的干净断言红）

| # | 组 | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|---|
| 1 | 接线 | init 建饥饿账 | ADV.player 三值 20/5/0 + init 注册疾跑政策进缝 | spec §3.1/§5.4 |
| 2 | 接线 | update 喂 tick | 米表→accrue→settle 全链：40m=sat−1、饱和尽后 hunger−1（掉半格）；读即清零双计；dt=0 冻结 | spec §3.1/§3.2/§9-5 |
| 3 | 接线 | 回血意图消费 | 双账本同写（pe.hp+ADV.player.hp）、maxHp=30 钳、快速回血 1s 两拍 −3.0sat | spec §3.3/D3 |
| 4 | 接线 | 饿伤意图消费 | advEnvHurt(1,null,{mute})：受击音在/零 TTS/不走战斗漏斗；全钻甲仍原值 −1（不吃甲）；hp=10 拍跳过零观感；hunger 回升即停 | spec §3.4/D14/D7 |
| 5 | 门控 | 政策判据 | 注册政策 hunger≥7 放行 / ≤6 拒绝 / 回升恢复 | spec §3.5/research §5 |
| 6 | 门控 | cleanup 摘缝 | 注册在先→cleanup 置 null（切模式无幽灵政策） | spec §3.5/§5.3 |
| 7 | 采样 | 米表四桶 | jumps 0.05/次 + sprintJumps 0.2/次 + swimM 0.01/m 一帧合计 1.4 入账；空帧零双计 | spec §4.2/research §2 |
| 8 | 采样 | 近战命中 +0.1 | advMelee onHit 挂点；挥空零入账 | spec §4.2（adventure.js:1089） |
| 9 | 采样 | 受击 +0.1/环境不计 | advHitPlayer 过甲漏斗 +0.1；advEnvHurt 零耗竭 | spec §4.2/D7（:1192/:1132） |
| 10 | 采样 | 破坏 +0.005/格 | advBreakBlock 消费侧结算成功处；级联（fell 原木×2 连带倒）零加账 | spec §4.2/D8 |
| 11 | 存档 | 三值往返 | 无档缺省 20/5/0 + cleanup 落盘重进 13/2.5/1.234 原样（payload/encode/decode/init 四点全链） | spec §6 |
| 12 | 存档 | 千分位量化 | raw 档 JSON：hunger 取整 14、sat 3.333、exh 1.235（D12 原式，宿主侧 JSON 往返 §7.1 铁律 4） | spec §6/D12 |
| 13 | 存档 | 老档缺键+坏值钳 | 缺三键→20/5/0；999/−5/99 钳域；sat 99>hunger 5→钳 5（不变式） | spec §6/§9-6 |
| 14 | 死亡 | home 路径重置+累加器不进档 | 致死→20/5/0；重进满条；拍中途退场余量不接力（3.75s 不入档，重进 0.25s 不成拍） | spec §6/§5.4/D15 |
| 15 | HUD | 临时饥饿行 | 🍗 饥饿: N / 20 进主世界+下界分支（照生命行待遇），镇内安静模式不进 | spec §3.7/票面要求 7 |
| 16 | 提醒 | 首次 ≤6 一次性 | 跨沿 TTS+toast 双通道各一（句式不锁字面）；停 6 共 2.4s 零刷屏；新会话重新武装 | spec §3.4/D14/票面要求 8 |
| 17 | 守门 | advProfileDefault 锚 | 源码切片：advProfileDefault 增 `hunger: true`、showroomProfile 增 `hunger: false`（政策缝正路，不做第二实现） | spec §3.8/§9-10 |
| 18 | 体验馆 | hunger 政策关闭 | profileDefault.hunger=true 锚 + dev profile.hunger=false + 进馆三值在位且零 tick（1s 快速回血拍不烧 sat） | spec §3.8/D10 |
| 19 | 体验馆 | HUD 无行+inPlace 重置 | 展馆 HUD 零饥饿行；hunger 3 致死→inPlace 复活路径重置 20/5/0（死亡两路径之二） | spec §3.8/D15 |

### 红阶段即绿（3 条守门锚，防退化语义）

- `体验馆: 门控不注册——进馆 sprintPolicy 缝仍 null + cleanup 无幽灵`：探针经 eng 词法直读
  voxel 真缝（并发 T-H02 绿方已落盘 js/voxel.js:265/:275，typeof undefined 的 SEAM_MISSING
  分支已成死枝）——本测现锚「体验馆不注册」：绿方在 showroom 误注册即红。
- `装配守门: 展馆篡改 payload 不加饥饿键`：showroomWorldPayload([]) 三键缺位
  （decode 缺省兜底，armor:null/campfires:[] 先例）——防绿方向 dev payload 加键。
- `模式隔离: 建造/竞技场零饥饿词`：build.js/arena.js 源码 /hunger/i 零命中
  （payload 分叉是刻意设计，共享 physics 经缝缺省恒许=零行为变化）。

## 2. 红因分类（引用 run-green.js `[red-cause]` 段，日志 .scratch/t-h03-red.log / t-h03-red-full.log）

```
error_class_counts: {"AssertionError":19}
verdict: 断言红(AssertionError=19)
```

- 全量隔离（t-h03-red-full）：**2684 测 / 2664 绿 / 19 败——败项全数本票 19 红**，
  既有测试零波及（含并发 T-H02 已转绿的 voxel 全绿）。`TypeError:3` 系通过测试
  **名称**含「TypeError」字样被机械计数误收（T-H02 报告 §5 同款先例），非真实失败。
- 红自证过程中抓到并修掉的两处（红方对装具的自检职责，测试文件内修正，非改断言迁就）：
  1. 「三值往返」首版假绿——`A.ADV.player.hunger = 13` 注入键残留在长寿 ADV.player
     对象上跨 init 存活，往返腿红期平凡绿；已补「无档进场缺省 20/5/0」首腿（红期即红，
     绿期兼锁 decode 兜底路径）。
  2. lint prefer-const 1 处（:8789 死亡测 `pe` 从未重赋值）——追票已清，
     `npx eslint` 两文件零错误；断言语义零改动。

## 3. 装具改动（红方报备）

- `test/adventure-mode.test.js:430-446`：`hungerSeam` 两镜像桩——`setSprintPolicy`（记
  注册政策函数）/`takePlayerMeters`（脚本值读即清）。setFly 镜像桩同款纪律（票面要求 9，
  docs/player-state-seam-design.md 自铺玩家状态桩先例）；Node 侧物理不跑，米表走脚本值。
- `test/showroom-mode.test.js:404-410`：`SR_SEAM` eng 词法缝探针（`__v` 惰性桥接同款
  口径）——红期 SEAM_MISSING，绿期读 voxel 真缝注册态。
- 既有断言零改动；两文件既有测试全量跑序下零波及（全量日志为证）。

## 4. 给绿方的实现提示（挂点行号/喂序/存档四点改动面）

1. **账本注入面（关键）**：红测以 `A.ADV.player.{hunger,sat,exh}` 注入并断言（票面
   「ADV.player 扩三值——hp 镜像账本同容器」）。绿方须保证三值是**活账本**：HungerCore
   state（mkState 六键）为节拍源，模式层每口 op（accrue/tick/eat/死亡 reset/读档灌账）
   后向 ADV.player 三值**双写镜像**（hp 双账本同款惯例）——只在 init/tick 单向拷贝会让
   红测注入失效。beat 累加器对象不进档、测试不可达（无须导出）。
2. **喂序插点**：`advHungerTick(dt)` 插 update 环境伤事件结算段之后、advBubbles.update
   之前（adventure.js:5801–5821 之间）；takePlayerMeters→accrue→tick→意图结算序照票面
   要求 2。饿伤 `HP >10 才调 advEnvHurt(HUNGER.starveHp, null, {mute:true})`（:1132
   函数体已满足双账本+mute 语义，直调即可）；回血双账本直写（:4089-4090 先例）+maxHp 钳。
3. **门控装配**：init 注册 `setSprintPolicy(() => HungerCore.canSprint(账本, HUNGER))`
   （canSprint 双参注入形，T-H01 红报告 §3 已钉）；cleanup `setSprintPolicy(null)`。
   缺省政策注册挂在 profile.hunger!==false 分支下（体验馆整段跳过——测试 18/19/体验馆
   缝探针三面守）。
4. **存档四点**（hp 键同式）：payload :367 邻位增三键；defaults :247-261 增
   `hunger:null, sat:null, exh:null`（「两条路径都成立」纪律）；encode :268 同式 typeof
   三问 + 量化（hunger 取整、sat/exh 千分位=HungerCore.norm(v,lo,hi,step)）；decode :286
   邻位钳域+缺键 20/5/0（sat 须 ≤hunger 钳，测试 13 钉死）；init 灌账 :5628-5629 hp 邻位
   （三值灌 ADV.player + mkState 节拍清零）。节拍累加器**不进档**（测试 14 后半钉死）。
5. **事件采样挂点**：受击 advHitPlayer（:1192，`hurts+1`）；近战 advMelee onHit
   （:1089 回调尾，`attacks+1`——注意 freshDead 不豁免：本测 nextHit 存活，绿方自定
   死亡命中是否计耗竭不在本票红测面）；破坏 advPlaceKit.breakBlock 消费侧成功处
   （advBreakBlock :3800 同缝，`breaks+1`——级联清零不路过此处天然满足 D8，红测以
   fell 原木连带前置自证）。米表四桶每帧一次 takePlayerMeters 消费（测试 7）。
6. **HUD 行**：advHudLines 非镇分支（:5436-5444 nether/den 与 :5446-5455 主世界）生命行
   邻位插 `🍗 饥饿: ${ADV.player.hunger} / 20`；镇内分支 :5435 不动（红测 15 钉死字面）。
7. **提醒旗标**：会话级一次性旗标 push 进 `advSessionResets`（:125 注册表，init/cleanup
   两口自动复位）；通道走 advSpeak+advToast（测试 16 只锁「两通道各一次+不刷屏+新会话
   重新武装」，句式自由）。
8. **政策缝两行**：advProfileDefault（:570-580）增 `hunger: true`；showroomProfile
   （js/modes/showroom.js:64-74）增 `hunger: false`（测试 17/18 源码切片+对象面双锁）。

## 5. 票外发现（如实登记，不扩票）

- **并发 T-H02 绿方已把引擎缝落进 js/voxel.js**（sprintPolicy:265/setSprintPolicy:275/
  takePlayerMeters:280 在位，未提交窗口）——本票体验馆缝探针因此直接读到真缝；全量
  跑序中 voxel 红已清零（T-H02 的 17 红全绿）。本红测与其无交联、零改动对方文件。
- 体验馆行为红测落 test/showroom-mode.test.js 是**装具事实的落点扩展**（票面只点名
  adventure-mode.test.js）：dev profile 换装只在 showroom 装具可达，理由见 §0；其余
  18 测全在票面指定文件。
- fast 回血拍对测试帧预算的约束：hunger 20/sat 5 下喂 dt 累计 ≥0.5s 即烧 sat——红测
  帧预算已按此设计（测试 2 用 0.05s×7 帧=0.35s 隔离米表结算；测试 3/8 显式计入拍数），
  绿方实现无需为此特判。
- eslint 两文件零错误；`npx eslint` 级联规则（google 基线+动态全局扫描）对 hungerSeam
  两桩零告警——镜像桩全局名与未来 voxel 缝同名是既有词法环境惯例（setFly 同款）。
