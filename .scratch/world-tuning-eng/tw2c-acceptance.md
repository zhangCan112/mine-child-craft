# T-W2c 验收留痕(tw2c-acceptance)

> 票:T-W2c demo ③ 远处简化原型(丢弃式)· 分支 `tw2c`(基线 `feat/world-tuning@6983004`)
> 本文件为票级评审 R1 追令的留痕补笔(验收标准第 6 条第三分点「票尾写明删除边/转正边」
> 的落盘件);体例照 `tw2a-acceptance.md` 先例。丢弃式行为面(①不进默认装载
> ②主线零改动)已由票级评审验实成立,本笔只补「拍板后可执行的逐文件去向清单」。

## 断点与提交台账

| 步 | 提交 | 内容 | 验收记录 |
| --- | --- | --- | --- |
| 写红 | (会话内,未单独成笔) | 三文件 46 用例红相自证:全 AssertionError、零装具炸(缺实现不炸装具守卫 + need 包装) | 红相=真断言红 |
| 绿完工 | `8fc8d9f` | lod 四 js(registry/core/mesh-core/装配)+ 宿主两针 + 四 test(含 registry 同名单测配套件);53 测 47 绿 + 6 红随票回报 | 派令方反向验证两把:宿主针(demo-host.js 换回集线基线 → demo-lod.test.js 全链 12 败)、实现针(demo-lod-core.js 清空壳 → core 24 条 22 败)——实现面的牙验实 |
| 裁决修复 | `3ac235e` | 6 红裁决全为红测自身缺陷(跨 realm 假红 ×3 / chunkDist 断言互斥 / 装具漏 createContext / 色窗判据重叠 + uv 格界归属),实现零改动 | 修后四文件 53/53 全绿;npm test 全量 2980 绿 0 fail;lint 零错 |
| 收口补笔 | `abb7631` | 段接线断言缩进清偿(lint 149 行,纯格式零断言改动)+ 量化门槛自测 vm 读数留痕 `lod-gate-vm.md` 入库 | 前笔漏提交补齐 |
| R1 本笔 | (本笔) | 本文件(票尾删除边/转正边落盘 + 收口台账) | 票级评审唯一修复项收口 |
| R1 文书(`75c63b4` 在 `0542f28` 前 — 台账行序订正) | `75c63b4` | 本文件(删除边/转正边落盘) | — |
| 补充评审 R1p/R2p/R4 | `0542f28` | 树干 WA-5 原分辨率保留 + formCheck 三规则 + 探针入库重跑留痕 | 变异自证撤 trunk 断言转红; 三闸/上界锚未动 |
| R6 第一笔(回放核心) | `759978d` | demo-lod-replay-core + 同名单测 5 用例 | 红绿循环 + 撤 teleport 变异转红 |
| R6 第二笔(回放装配) | `0fff2ce` | demo-lod.js 回放段(wtReplay=1 门控)+ demo-host.js 清单加 replay-core + vm 全链 6 用例 | 变异自证撤 tick 回放推进转红; 开态量测轮真语义(走1 total>0 maxBatch≤8 / 走2 稳态后零重触发 — 首回稳态化 = WA-8 残差留痕) |
| R6 复核修复(入环升档) | (本笔) | demo-lod.js 升档条件摘 `!demoLodMeshes.has(k)` 排除项 + R2b 去而复返回归用例 + R2/R3 断言修正 + 等值对照探针 probe-lod-equiv.cjs | 变异自证恢复排除项 R2b 转红摘回转绿; 等值探针两面闸线一致(≤8/1|1/走2 零·稳态零/上界 201) |

## 票尾 · 删除边(D3 不过:原型随 demo 文件删除,主线零残留,T-W5 不立)

机制锚:arch-tw2-demo-host.md §2.4 删除边——「demo 文件一律以 demo- 开头,后续子票
文件第二段用子项名(demo-lod-…),各自的删除边就能按前缀单独执行」;守门
test/demo-entry.test.js 的 Z1(index.html 默认装载序 demo 文件目标数 = 0)在删除后
自然归零。四步,纸上走查每步指得到文件:

1. **删 js 五件**(前缀 `demo-lod-` 整组):`js/demo-lod-registry.js`、
   `js/demo-lod-core.js`、`js/demo-lod-mesh-core.js`、
   `js/demo-lod-replay-core.js`(R6 实机回放驱动核心)、`js/demo-lod.js`。
2. **删 test 六件**(镜像命名):`test/demo-lod-core.test.js`、
   `test/demo-lod-mesh-core.test.js`、`test/demo-lod-registry.test.js`、
   `test/demo-lod.test.js`、`test/demo-lod-replay-core.test.js`、
   `test/demo-lod-replay.test.js`(R6)。删 registry.js 后 conventions 守门的「-registry 必有
   同名单测」扫描同步归零(清单件与配套测同删,守门不红)。
3. **js/demo-host.js 两针还原**(本票唯一触碰的既有文件,+17 行两处 —
   R6 后行数;R6 前 +16):
   ① `update()` 开头的子项 tick 钩子消费四行(`const cur = demoItems[...]` +
   `if (cur && typeof cur.tick === 'function') cur.tick();` + 两行注释);
   ② 文件尾 `wtItem === 'lod'` 装载组十三行(if 块整段, R6 五脚本版含块内
   两行注释; 数组含 replay-core)。还原后与集成分支基线零差。
4. **删留痕件**:`.scratch/world-tuning/demo/lod-gate-vm.md`(abb7631 入库的
   量化门槛自测 vm 读数;D3 不过时它随票废弃,不留误导性读数)。

收尾复核(删除边执行完):`npm test` + `npm run lint` 全绿;无参数打开与改前无差。

**回原样判据**(终点态 = 主线零残留,逐条可核):
- `git diff 6983004..HEAD -- js/demo-host.js` 为空(两针还原后);
- `git diff 6983004..HEAD -- index.html js/config.js js/main.js js/world.js
  js/mesh-core.js js/demo-host-core.js js/demo-record-registry.js
  js/demo-size-registry.js js/demo-size-core.js js/demo-size.js
  js/demo-ratio-registry.js js/demo-ratio-core.js js/demo-ratio-layout-core.js
  js/demo-ratio-mesh-core.js js/demo-ratio.js test/world-rings.test.js` 恒为空
  (本票零触碰面,删除边执行时不许顺手动它们);
- `ls js/demo-lod-*` 零命中、`ls test/demo-lod-*` 零命中。

## 票尾 · 转正边(D3 过:T-W5 按正式票落主线,demo 代码不直接转正)

票文丢弃式三点第③点语义:拍板后 D3 过 → T-W5 复活票解钉 + ADR,按正式票重做,
demo 代码不直接转正(spec §4.1「选中的档按正式票重做」/ §4.3 落地两步)。T-W5
从本票搬三样输入(可搬运纪律:纯函数带用例,不重复付验证成本):

1. **驻留策略纯函数面**(`js/demo-lod-core.js` + `test/demo-lod-core.test.js`
   24 用例):`demoLodResidency`(滞回状态机:外挂阈值 T↑ = R×16 / T↓ = T↑ + B×16、
   带内保持、近距优先、settle='band' 传送带内简化结算)、`demoLodThresholds` /
   `demoLodBudget`(升先降后预算切片,降档不饿死)、`demoLodScript` /
   `demoLodSimulate`(走1/走2/走3 门槛模拟器,进场零翻转、事件记在可见切换帧)。
   T-W5 落主线形态 = 审计 B 插槽(纯策略核心 -core + 同名单测,缺省策略 = 全图、
   输出与今天逐字节一致;world.js 只消费策略核心输出)。
2. **降档网格同源采样面**(`js/demo-lod-mesh-core.js` +
   `test/demo-lod-mesh-core.test.js` 12 用例):`demoLodMeshChunk`(同源粗块:
   N×N 水平归并、竖向不归并逐层代表块、图集源整格 uv、纯色源 faceColor ×
   世界锚定 tint、水走玻璃通道)、`demoLodWallScan`(闸3 几何自检)、
   `demoLodFormCheck`(表 FORM 结果规则自检)。T-W5 落 MeshCore;新依赖须双登记
   (index.html 加载序 + mesh-worker importScripts,W1-2 §9.5-4)。
3. **门槛读数留痕**(`.scratch/world-tuning/demo/lod-gate-vm.md`):三闸 vm 回放档
   读数(表 QR 桌面份:走2/走3 本趟翻转 0、走1 单批 2、开关单批 8、弓字扫全图
   maxFull 149 ≤ 201 上界盘、关态对照 0/0)。spec §3.3 要求 T-W5 合入前须有
   iPad 5 实测翻转计数记录——vm 读数是底稿,实机量测与表 QR iPad 份(走查准入证)
   归 T-W2d。

## 收口台账(票级评审结论指针)

- **票级评审**:标准轴通过无保留;规格轴 7 条中 6 条全兑现,唯一修复项 R1
  (票尾删除边/转正边未落盘)由本笔修复。
- **全量**:2981 = 2980 绿 + 1 skip(既有),集成 tip `6d7e494` 补笔后首跑
  派令方亲验;`npm run lint` 0 错误。
- **变异自证**:滞回/预算/同源采样断言网四把变异互不重叠、全咬合(评审抽查);
  201 上界断言(π(R+B)²,W1-2 §5.4 表逐值)在 `3ac235e` 未放宽。
- **红方六条裁决**(6 红实现无关)评审抽查成立,修测笔 `3ac235e` 已入库。
- **worktree**:`C:\Users\user\.local\share\opencode\worktree\1631a8\world-tuning-tw2c`,
  分支 `tw2c`;提交链 `6983004 → 8fc8d9f → 3ac235e → abb7631 → (本笔)`。
