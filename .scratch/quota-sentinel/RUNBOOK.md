# RUNBOOK — quota-sentinel 锚点唤醒链 (v4, 极简化单链)

> v4 变更（2026-11-29 夜）: 按 PO 极简化拍板废除「10 分钟班 + 翻转兜底」架构，
> 只留「锚点班到点 → 探针一次 → 按结果单发重排或 +10min 重试」单链；
> 跨日盲区改为手算补排（无任何自动兜底）。§3 唤醒词与实际在飞锚点 prompt 对齐。
> 编排消费方: **scrum-master 会话 `ses_dd8767856ffeoO84QkclpdkwdK` 专责值守**（PO 2026-12-01 改派：SM 只管重置唤醒，设计/工程线勿接管 automation；在飞班 to.session 恒为本会话，SM 被任何事件唤醒先 automation.list 盘点补排。沿革: 11-30 午曾迁 engmgr、14:00 道具建模线曾按预设接班、12-01 上午设计线曾按旧派令短暂接管——均已由 PO 改派终局收回）。
> 分工: 脚本侧只算准并登记(probe.ps1 算 nextWakeAt 写进 state.json);
> automation.create 的排班/重排编排动作归 scrum-master; 人工只做登录态重登。

## 0. 链条总览 (v4 单链)

```
锚点班 (prompt automation "quota-reset-wake", scrum-master 手排, 一次性, 同名只留一班)
  └─ 到点唤醒 scrum-master → 手动跑一轮 probe.ps1 (1-token 探针 + 无头读用量页)
       ├─ state.json: last/lastCode/pctUsed/resetTime/nextWakeAt/resetTimeSource
       ├─ log.txt: 每班一行; STALE-RESET / WAKE-REARM 都落这里
       ├─ lastCode=200 → relay design-sync 叫醒全队 → 从刷新的 nextWakeAt 重排下一班 → log 记 WAKE-REARM
       └─ lastCode=429 → 只排一个 +10min 一次性重试班 (name=quota-reset-retry) 后收工, 不轮询

probe.ps1 只在锚点班唤醒时和人工对盘时手动跑; 无常驻轮询、无兜底班 (v3 架构已废)。
诚实声明: 锚点班断档即盲区, 恢复依赖下一次人机交互 (锚点唤醒 / SM 被叫醒 / 人工),
这是极简化拍板接受的代价, SM 被任何事件唤醒后应先 automation.list 盘点补排。
```

## 1. 排班 procedure (每次被锚点班唤醒、或接班对盘时走一遍)

1. 跑一轮 probe.ps1 拿新鲜 state（锚点班唤醒时这步本来就要做）;
2. 查重: `automation.list` 里已有同名班且 status=active → 先 `automation.delete` 旧 id 再排新的(同名双班会重复唤醒);
3. 定触发时刻 `at`:
   - state.nextWakeAt 非空 → 直接用;
   - nextWakeAt 为空且 resetTime 裸时刻已过当日 = **跨午夜重置**(F4) → 手算 resetTime+5min 的**次日**时刻(如 20:45 班遇 rst=01:45 → 手排 11-30T01:50);
   - [已过期] 刚过期不久仍可排(到点即补发); 过久了不排, 等下一次窗口/交互;
4. 排班后核对返回的 `nextDueAt` 是否等于预期 at; 不等(时区/格式问题)立即删掉重排;
5. log 追加一行 `WAKE-REARM code=<lastCode> ... next=<at>` 留痕; 跨日手算的注明 manual-next。

## 2. automation.create 参数模板 (整块复制, 只换 at 值)

```js
automation.create({
  name: "quota-reset-wake",   // 若已有同名班次, 先 automation.delete 旧 id
  trigger: { type: "at", at: "<nextWakeAt 或手算值>", tz: "Asia/Shanghai" },
  action: {
    type: "prompt",
    prompt: "<§3 唤醒词原文整体粘贴>",
    to: { session: "<当班 SM 会话 ID>" }   // 只挂 to.session, 勿再加 subagent (校验拒); 排班人=当班 SM, 接班时重排
  }
})
```

## 3. 唤醒词 (原文, 排班时整体粘贴进 prompt; 与在飞锚点保持一致)

```
【重置唤醒·锚点班】窗口重置已过 5 分钟。处置: 1) 手动跑一轮 E:\my-craft-demo\.scratch\quota-sentinel\probe.ps1 (探针+页面读刷新 state) 并看 lastCode; 2) 若仍 429 → 用 automation.create 排一个 +10 分钟的一次性重试锚点 (name=quota-reset-retry, trigger at=now+10min, prompt 复用本文案) 后收工, 不轮询; 3) 若 200 → relay design-sync 叫醒全队 (报: 已恢复/中断始于 state.outSince/新窗口已用 state.pctUsed%), 然后从刷新后的 state.nextWakeAt 用 automation.create 重排下一班锚点 (name=quota-reset-wake, trigger.at=nextWakeAt, prompt 复用本文案, to.session=本会话), log 追加 WAKE-REARM。注: 若 state.nextWakeAt 为空 = resetTime 裸时刻跨午夜被 STALE-RESET 置空, 按 resetTime+5min 手算次日时刻排班。
```

## 4. 故障模式与处置

| 故障 | 特征 | 处置 |
| --- | --- | --- |
| F1 429@唤醒点 | 锚点班到点, state.lastCode 仍 429 | 排一个 +10min 一次性重试班(name=quota-reset-retry, prompt 复用 §3)后收工; 重试班到点仍 429 就再顺延一班(每次只排一班, 链式但不并发); 连续数班仍 429 → 手动跑一轮 probe.ps1 排除探针假阴再定 |
| F2 页面读连续落空 | log 连续 page=False / state.pageOkStreak ≥ 6 | 重登程序见 §5 |
| F3 锚点自动化丢失 | automation.list 无 active 的 quota-reset-wake, 链条断档 | 跑一轮 probe.ps1 取新鲜 state: nextWakeAt 可用 → 按 §1 重排; 置空/过期 → 按 F4/盲区处置。无兜底班, 断档期间恢复不会自动唤醒——SM 被任何事件叫醒时先盘点补排 |
| F4 跨日锚点盲区 | 深夜窗口的重置落明天, probe 把裸时刻按当日判 >60min 过点 → STALE-RESET 置空 nextWakeAt | 属预期非故障: 按 resetTime+5min **手算次日**时刻排班并注明 manual-next (实例: 2026-11-29 20:45 班遇 rst=01:45 → 手排 11-30T01:50) |

## 5. F2 重登程序 (登录态过期)

无 10 分钟班, 探针只在被叫醒/人工时跑, 无需先停班。程序:
1. 起带副本的 Edge 登录窗:
   `& 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' --user-data-dir=E:\my-craft-demo\.scratch\quota-sentinel\browser\edge-default-copy https://bigmodel.cn/coding-plan/personal/usage`
   人工完成登录 → **完全关闭该窗口的所有 Edge 进程**;
2. 手动跑一轮 probe.ps1 验证: state.json 里 pctUsed/resetTime 出新值、pageOkStreak 归 0。

## 6. 文件清单

| 文件 | 角色 |
| --- | --- |
| probe.ps1 | 探针+页面读+锚点计算(nextWakeAt), 锚点班/人工调用, 值班件, 改动必须向后兼容 |
| browser\read-usage.cjs | CDP 无头读器(Node 24 全局 WebSocket, 零依赖) |
| browser\edge-default-copy | 已登录 Edge 配置副本(登录态唯一副本, 敏感: 勿删勿提交勿外传; 2026-11-29 自 %TEMP% 迁入) |
| state.json | 状态账: nextWakeAt=当日 resetTime+5min(yyyy-MM-ddTHH:mm), resetTimeSource=page |
| show-next-wake.ps1 | 排班前核对板(只读零副作用; 输出 UTF-8, 人工看先 chcp 65001) |
| RUNBOOK.md | 本文 |

## 7. 纪律红线 (改脚本前必读, 前几版踩过的坑)

- PS 5.1 兼容(powershell.exe, 不是 pwsh); 改完用 `[scriptblock]::Create((Get-Content -Raw <file>))` 编译检查;
- .ps1 必须 UTF-8 带 BOM(无 BOM 中文串解析炸); 改完验前 3 字节 EF BB BF;
- PS5.1 调原生程序丢空字符串参数: 参数槽不许留空(read-usage.cjs 的 textOut 在前、可空参放尾部);
- 页面解析走文件不走控制台(控制台代码页会花): read-usage.cjs 写 usage-text.txt, probe 用正则读文件;
- probe.ps1 在值班: state.json 只增字段不删字段, 唤醒判定逻辑不动; %TEMP% 不放任何长期资产(会被清);
- automation.create 的 action.to 只给 session 或只给 subagent, 同给必拒("Expected never")。
