# T-H05 红阶段报告 · HUD 饥饿条（tdd 线 · 红方施工）

> 红方施工工 · 2026-11-29 · worktree：`1631a8\hunger-system`（分支 hunger-system，HEAD=bbdc9ce T-H03 绿定）
> 票面：tickets.md T-H05 · 行为权威：spec §3.7/D17 · 视觉权威：ui-hud-spec（§3/§4/§5/§6/§7.3）
> 只碰测试文件（mode-kit / adventure-mode / showroom-mode / button-icons 四件），零 js/css/html 改动，未 git 提交。

## 0. 状态

- 红测落点：`test/mode-kit.test.js`（mkHungerBar 契约段，mkArmorBar :1621 先例形态）+
  `test/adventure-mode.test.js`（文件尾 T-H05 接线段 5 测 + **改写** T-H03 临时行测试 1 测）+
  `test/showroom-mode.test.js`（体验馆锚 1 测）+ `test/button-icons.test.js`（工坊键 1 测）。
- 自证日志：`.scratch/t-h05-red.log`（四文件定向）、`.scratch/t-h05-red-full.log`（全仓隔离）、
  `.scratch/t-h05-adv-only.log`（adventure 单文件）、`%TEMP%\opencode\tnt-*.log`（TNT 归因二分）。
- 状态：**红已自证，待绿方施工**。并发 T-H04 红方在同一批文件施工（其红与本票红互不相干，§2 分账）。

## 1. 红测清单（18 测 = 16 红 + 2 红阶段即绿锚）

### 红（16 条，全部 AssertionError 干净断言红——每测首行 typeof/存在性守卫，装具零炸）

| # | 文件 | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|---|
| 1 | mode-kit | 饥饿条形状 | 根 .hungerbar + img.hunger-cell ×10（tag=img·alt=""·零文字）+ mount 注入 + interface 四件套 | UI 稿 §3.1/§7.1 |
| 2 | mode-kit | 值映射矩阵 | hunger 0-20 七点矩阵（20/19/18/7/6/1/0）+ 半格图源接线（半=btnIcon('hunger_half')·满=iconOf('cooked_chicken')） | UI 稿 §5.1/§4.1 + research §8.1 |
| 3 | mode-kit | 状态类 | sat≤0→sat-empty/回正摘；hunger<7→hunger-low/≥7 摘；两类并存（§5.6）；满值恒显不藏条（D17） | UI 稿 §5.2/§5.3/§5.6 + spec §3.7 |
| 4 | mode-kit | 签名节流 | 同签名（hunger\|sat>0\|low）连喂零 DOM 写（__classOps 观测），跨档才重画 | UI 稿 §5.1（mkArmorBar 先例） |
| 5 | mode-kit | pop | pop() 挂类·缺省 240ms 摘类（60ms 仍在/360ms 内摘）·时长可注入；未 pop 零类 | UI 稿 §5.4/§7.1 |
| 6 | mode-kit | 低核档 | lowcore 注入→根类挂（降频不降形，映射逐字同全量档）；缺省零类 | UI 稿 §6 |
| 7 | mode-kit | lowAt 注入 | lowAt=9 时 h=8 已亮；缺省 7 不亮（kit 不直读 config） | UI 稿 §7.1 |
| 8 | mode-kit | dispose 收口 | root 离树 + 重复 dispose 容错 | advBubbles/mkArmorBar 同款 |
| 9 | mode-kit | 防御式解析 | 工坊缺位（typeof 非函数）构造+update 零炸、缺省 mount=doc.body | UI 稿 §7.1（F8 加载序） |
| 10 | mode-kit | css 类面 | style.css 九选择器（.hungerbar 族 + lowcore 覆盖段）+ 三 keyframes（jitter/low-pulse/pop）在位；类名契约不量像素 | UI 稿 §3.2/§5/§6 |
| 11 | button-icons | hunger_half 键 | BTN_PIX.hunger_half 已注册 + btnIcon 出非空图（chrome 归按钮工坊，不入 ITEM_PIX） | UI 稿 §4.1/§4.3 + GLOSSARY 红线 |
| 12 | adventure | 接线·真条上岗 | init 后 docBody 出现 hungerbar（十格）·初值 20 全满·update 喂点活（19→半格步进；0/0→全熄+双状态类） | UI 稿 §7.2 装配/喂点 |
| 13 | adventure | 低核接线 | IS_LOWCORE_TOUCH=true 注入→根类 lowcore；常规档零类（try/finally 还原不泄漏） | UI 稿 §6/§7.2 |
| 14 | adventure | 事件消费 | 长按完成（advOnEatVisual 缝，见 §3.3）→ 真条挂 pop 类（T-H04 发/T-H05 消费） | UI 稿 §5.4/§9-U3 |
| 15 | adventure | 退役·占位退场 | 主世界/下界 advHudLines 零 🍗 文本行；镇内安静模式照旧只留横幅 | UI 稿 §7.2 移除裁定（改写，§3.2） |
| 16 | adventure | 收口 | cleanup 后零 hungerbar 残留（init 建/cleanup 收生命周期） | advBubbles 同款 |

### 红阶段即绿（2 条守门锚，防绿期退化）

- `T-H05 模式隔离`：build/arena/focus/math/robot/tank-range 六壳源码 /hungerbar/i 零命中
  （mkHungerBar 住 mode-kit 家族=全模式加载按需使用零影响，recon §4 同款注记；零引用⇒永不建 DOM）。
- `T-H05 体验馆: 零 hungerbar DOM`：freshEnter+update+cleanup 三腿 docBody 子树零 hungerbar
  （D10 不建不喂不留，UI 稿 §3.5）——绿方装具桥接 mkHungerBar（showroom :309 同位）后，
  探险壳在展馆 profile 误装配即红。

## 2. 红因分类（run-green.js `[red-cause]` 段，机械生成）

```
定向(t-h05-red.log):      error_class_counts: {"AssertionError":27}  → 本票 15 + 并发 T-H04 12
单文件(t-h05-adv-only.log): {"AssertionError":17}                    → 本票 5 + TNT 1(票外,§4.1) + T-H04 11
全量(t-h05-red-full.log): {"AssertionError":38, "TypeError":3}       → 本票 16 + 并发 T-H04 21 + TNT 1
verdict: 断言红(AssertionError)——本票 16 红全数干净断言红，零装具炸
```

- `TypeError:3` 系通过测试**名称**含「TypeError」字样被机械计数误收（T-H02/T-H03 报告同款先例），非真实失败。
- 全量分账：38 红 = **本票 16** + 并发 T-H04 红方 21（长按吃/金苹果/营养表/音效/advOnEatVisual 等，
  其票面，与我无关）+ TNT 1（票外污染，§4.1，非本票红）。本票 2 锚全绿。

## 3. 裁决记录（本岗裁决 + 待对齐登记）

1. **排空方向钉 research §8.1「左端先空」**（空位在左·满格靠右·半格居满格左侧，与心条互为镜像朝
   屏幕中线排空）。派令票文明示此口径；ui-hud-spec §5.1「从左起填充/右→左」与 §7.3「第 10 格半格」
   系 research §8.1 追票核验落盘前的旧写法（§9.1-2/U5 已由 researcher 补证收口）——两权威冲突以
   research 为准（research=MC 正典唯一权威）。红测矩阵：19='hfffffffff'、7='xxxxxxhfff'、1='xxxxxxxxxh'。
   **派令方如裁定维持旧稿右→左，红测翻一字改回（矩阵字符串+图源断言两处），登记待裁。**
2. **ui-hud-spec §7.3 内部矛盾裁决**：清单第 3 行「update(7,0)→…+hunger-low」与第 4 行「update(7,·)回→
   类摘除」互斥，且与 §5.3 规范正文「hunger<lowAt(7)」矛盾——按 §5.3 + MC 正典（≤6 才失疾跑）钉
   **h=7 无 hunger-low**；清单第 3 行判笔误不取。
3. **事件缝对齐状态：已对齐（以并发红方落盘红测为准）**。t-h04-red-report.md 尚未落盘（查询两次均缺），
   但 T-H04 红测已在其文件钉死缝名 **`advOnEatVisual`**（A.advOnEatVisual(cb) 回调注册缝——完成恰发
   一次/取消·饱腹拒不发，注释自标「T-H05 pop 消费」）。本票消费面=advHungerBar.pop()；红测 #14 钉
   「完成→真条 pop 类」，该测**双绿才转绿**（T-H04 缝+状态机绿 + 本票接线绿），红期属预期跨界红。
4. **改写 T-H03「临时饥饿行」测试（红先行+spec 背书）**：UI 稿 §7.2「🍗 临时行移除，正式条取代」+
   spec §3.7「T-H05 正式条落成后移除」——断言从「行在」翻转「行退场」，原测试语义收编（镇内安静模式
   判据逐字保留）。非改测试迁就实现，解票须知 4 口径。
5. **镇内安静档（.pairbar 档位 §3.5）不钉**：镜像行容器归 T-H05b（派令明示不越界）；本票样式断言限
   .hungerbar 族。**A/B 案容器分歧不锁**：红测只钉根类 hungerbar 与挂 doc.body 子树，兼容 A 案
   （pairbar 内）与 B 案（--solo 直挂）两种绿方落法。

## 4. 票外发现（如实登记，不扩票）

1. **T7 转正 TNT 在全量跑序被并发红测污染（非本票）**：T-H04 改写的 `F4 熟食链`（adventure-mode
   :3850）在 :3872 断言失败中断，:3875 `onHold(false)` 收尾腿未跑——按住态残留破坏后续 TNT 短按点燃
   判定（'arc' 不发）。归因证据链：TNT 隔离跑绿；[长按吃+TNT]、[金苹果+TNT] 双测组合均绿；
   **[F4 熟食链+TNT] 组合必现红**；定向四文件跑（当时 F4 旧版在库）TNT 绿。处置建议：T-H04 红方给
   F4/长按吃两测的 onHold(false)/清理腿上 try/finally（其「取消四面」测同款纪律），或红测断言前置。
   本岗不改对方票面文件。
2. T-H04 红方已扩四文件（adventure-core/items-core/audio-registry/adventure-nether）并持续落测——
   全量分账以测试名 T-H04 前缀归属；其 eslint 残留一处 `'eatS' is assigned but never used`
   （adventure-mode :2206，其票面）。
3. 装备 T5 先例的 mkArmorBar 以 innerHTML 塞 img，本票 UI 稿 §3.1 钉 img 直单元（img.hunger-cell）——
   家族内两形态并存，红测按稿钉 img，绿方勿照抄 armorbar 的 innerHTML 形态。
4. 红测对 src 读取走 `getAttribute('src') || src` 双面（真 DOM 反射兼容），绿方 setAttribute 或 .src
   赋值均过；节流观测用假 DOM __classOps 计数（等价于稿面「innerHTML 前后相等」，装具无 innerHTML
   子树序列化面）。

## 5. 给绿方的实现提示

1. **kit 面**（js/mode-kit.js 家族，mkBubbleBar/mkArmorBar 之间落位）：interface 照 UI 稿 §7.1——
   `mkHungerBar(opts{doc?, mount?, lowAt?=7, lowcore?=false}) → {update(hunger, sat), pop(ms?=240),
   dispose(), root}`；DOM `div.hungerbar > img.hunger-cell ×10`（alt=""）；图源三态：满
   `iconOf('cooked_chicken')` / 半 `btnIcon('hunger_half')` / 熄=满图+.off 类（零第三张图）；签名
   `hunger + '|' + (sat>0) + low`，签名不变零 DOM 写；根类 toggle sat-empty/hunger-low/pop/lowcore
   （全 classList.contains 可断言）；CJS 导出面同步（ModeKit.mkHungerBar）。
2. **BTN_PIX**：hunger_half 键（UI 稿 §4.3 art/map 逐字照抄；16 行×16 列第 8 列竖切，右半 α0.18 熄影）；
   守门已有 button-icons.test.js 全量出口测试自动罩新键。满格零新画（iconOf 委托）。
3. **css/style.css**：九选择器+三 keyframes 照 UI 稿 §3.2/§5/§6 抄（红测 #10 逐字锁类名）；建议插
   .bubblebar 段后同族相邻；A 案根类无定位（容器归 T-H05b）——勿写 .hungerbar--solo 与定位实值。
4. **adventure 接线**：init 建（`lowAt: HUNGER.sprintMin`，`lowcore: typeof IS_LOWCORE_TOUCH !==
   'undefined' && !!IS_LOWCORE_TOUCH`——Node 装具经 globalThis 可注）/update 喂（L5821-5822 邻位，
   `advHungerBar.update(ADV.player.hunger, ADV.player.sat)`，ADV.player 三值是活账本）/cleanup dispose；
   pop 消费一行挂 advOnEatVisual 完成分支（U3 归本票面，与 T-H04 绿合并时对齐）。
5. **装具桥接（绿方两行）**：adventure-mode.test.js :454-455 同位 + showroom-mode.test.js :309 同位补
   `globalThis.mkHungerBar = ModeKit.mkHungerBar`（UI 稿 §7.2 已注记）；装具 iconOf 空串桩不妨碍红测
   （红测自装可辨桩并还原）。体验馆分支条件=`advProfile.hunger !== false`（D10 整段跳过，锚测守门）。
6. **临时行退役**：advHudLines 两处 `🍗 饥饿` 行删除（主世界+下界分支；镇内分支本就不进）。

## 6. lint 自清

`npx eslint` 四文件本票新增段零错误（余 1 错误为 T-H04 票面 :2206，§4.2）；test/ 文本卫生
（LF/无尾随空白/收尾换行）由 conventions 守门全量跑绿佐证。
