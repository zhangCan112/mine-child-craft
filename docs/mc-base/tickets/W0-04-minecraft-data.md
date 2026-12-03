# W0-04 minecraft-data 拉取与放置
> 依赖：W0-03（沿用 curl 调用与清单写法；若无 03 可独立跑，只写自己的清单段）· 预估 0.5 d · 上游：m1-w0-plan.md §3.2 · 对应验收 A8 · 规格：spec-v0.1 §5.1 minecraft-data 行、P-05（jar 无 item 数据，食物 / 工具 / 燃料 / 硬度 / 移速的唯一结构化来源）

## 目标
把 `minecraft-data@3.117.0` 的 `data/pc/1.21.4/` 下 12 个 JSON 用 curl 逐文件拉到 `godot/packs/vanilla/raw/minecraft-data/`，sha1 写入 `raw-manifest.json` 的 `minecraft-data` 段；`--verify` 可复算。不解析内容（W1 预烘精简表时才读）。

## 契约
1. `godot/tools/fetch-minecraft-data.mjs`（Node ≥ 20，零依赖；参数 `--verify`；默认 = 下载 + 校验 + 写清单）：
   - 常量：`VERSION = '3.117.0'`、`MC = '1.21.4'`、`BASE = 'https://unpkg.com/minecraft-data@' + VERSION + '/minecraft-data/data/pc/' + MC + '/'`；
   - `FILES`（12，顺序固定）：`blocks items recipes foods entities blockCollisionShapes enchantments effects materials particles tints biomes`（**不取** protocol / proto.yml / language）；
   - 下载：目标 `godot/.cache/mcdata/<name>.json`，命令 `curl.exe -k -L -C - --fail --retry 3 --retry-delay 2 -o <dst> <BASE><name>.json`（`spawnSync`，stdio inherit）；已存在且 `JSON.parse` 成功 → 跳过下载；
   - 校验：每个文件 `JSON.parse` 成功且字节数 > 0（foods ≈ 8.5 KB、blocks ≈ 790 KB、blockCollisionShapes ≈ 1.75 MB），sha1 = `crypto.createHash('sha1')`；
   - 放置：`fs.copyFileSync` 到 `godot/packs/vanilla/raw/minecraft-data/<name>.json`；
   - 清单：读 `godot/packs/vanilla/raw-manifest.json`（不存在则新建含 `tool` / `generated_at` 的骨架），写 / 覆盖 `minecraft-data` 段：
```json
"minecraft-data": { "version": "3.117.0", "mc": "1.21.4", "base": "<BASE>",
  "files": { "blocks": {"sha1": "…", "bytes": 0}, "items": {…}, "recipes": {…}, "foods": {…}, "entities": {…},
             "blockCollisionShapes": {…}, "enchantments": {…}, "effects": {…}, "materials": {…}, "particles": {…}, "tints": {…}, "biomes": {…} },
  "total_bytes": 0 }
```
   - `--verify`：不下载，对 `raw/minecraft-data/*.json` 重算 sha1 与清单比对；缺文件 / 不符 → 打印表并 exit 1；全符 → exit 0。
   - 末行打印 JSON `{"ok":true,"files":12,"total_bytes":N}`。
2. `test/mc-engine/minecraft-data.test.js`：目录不存在 → skip；存在则：① 12 个文件齐；② 每个可 `JSON.parse`；③ `blocks.json` 顶层含 `"stone"` 键且 `stone.hardness` 为数字（≈ 1.5）；④ `foods.json` 顶层含 `"apple"`；⑤ `entities.json` 顶层含 `"zombie"`（键名以实际文件为准——若 1.21.4 的 entities 键是数字 id 数组，则断言 `Array.isArray || typeof object` 并找 name 含 zombie 的项，把真实结构写进实测记录）。

## 验收
1. `node godot/tools/fetch-minecraft-data.mjs` → exit 0；末行 `files` = 12；`total_bytes` 落在 3.0–3.6 MB。
2. `node godot/tools/fetch-minecraft-data.mjs --verify` → exit 0，打印 12 行 `ok`。
3. 漂移自证：改 `raw/minecraft-data/foods.json` 任意一字节 → `--verify` exit 1 并点名 foods；重跑默认 → 绿。
4. `node --test test/mc-engine/minecraft-data.test.js` → pass；`npm test` 全绿。
5. `git status --short`：`raw-manifest.json` 变更可见，`raw/minecraft-data/` 不出现。
6. 票尾 `## 实测记录`：每文件字节数、总耗时、unpkg 实测速度、entities.json 真实结构。

## 不要做
- 不改文件内容、不裁剪字段、不合并；不拉 protocol / language（zh_cn 已由 W0-03 单独处理）；不升级版本（锁 3.117.0 / 1.21.4，升级 = 新票 + 全部比对重跑）。
- 不用 `fetch` / `web_fetch`（本机只能 curl.exe）；不并发超过 3 个 curl（60 KB/s 带宽下无意义且易断）。

## 提示
- URL 已探测：`https://unpkg.com/minecraft-data@3.117.0/minecraft-data/data/pc/1.21.4/foods.json` → 200（8,482 B）；unpkg 会 302 到具体版本文件，`-L` 必带。
- `-C -` 对已完整文件会让 curl 返回 exit 33（range 不满足）或 416——实现里对"文件已存在且 JSON 可解析"先跳过，避免误判。
- minecraft-data 的 `blocks.json` 为对象数组（每项含 `name` / `hardness` / `tool` / `drops` …），`items.json` 同形；断言前先看结构再写测试，不要猜。
- 清单写入用 `fs.writeFileSync(..., JSON.stringify(obj, null, 2) + '\n', 'utf8')`；禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
- 验收 1：`node godot/tools/fetch-minecraft-data.mjs` → exit 0，末行 `{"ok":true,"files":12,"total_bytes":3229870}`（3.23 MB，落在 3.0–3.6 MB 内）。
- 验收 2：`--verify` → exit 0，12 行 `ok`（每行含 bytes 与 sha1 前 12 位）。
- 验收 3：改 foods.json 第 100 字节 → `--verify` exit 1，`FAIL foods` 点名；重跑默认（缓存命中跳过下载）→ exit 0 复绿。
- 验收 4：`node --test test/mc-engine/minecraft-data.test.js` → 16 pass 0 fail；`npm test` → 3422 tests, 3419 pass, 2 fail——两条失败均来自他人文件 `docs/mc-base/tickets/W0-01-skeleton-gut-headless.md`（缺收尾换行、:103 黑话「断言失败」），本票文件全部卫生通过，不在本票范围。
- 验收 5：`git status --short` → `raw/minecraft-data/` 不出现（`.gitignore:12 godot/packs/vanilla/raw/` 覆盖，`git check-ignore` 证实；`.cache` 由 :9 覆盖）；`raw-manifest.json` 变更可见（在 `?? godot/` 下）。
- 每文件字节数：blocks 789,602 · items 171,037 · recipes 375,714 · foods 8,482 · entities 82,320 · blockCollisionShapes 1,752,462 · enchantments 16,454 · effects 3,876 · materials 2,116 · particles 5,536 · tints 8,142 · biomes 14,129；合计 3,229,870 B。
- 总耗时与速度：12 文件串行 curl 约 45 s（含 unpkg 302 跳转）；大文件实测 124–291 KB/s（blockCollisionShapes 1.67 MB 用 8 s），小文件 1–7 KB/s（握手开销主导），整体有效约 72 KB/s。
- entities.json 真实结构：1.21.4 的 entities.json 是**对象数组**（149 项，JSON 数组、数字索引），非 id→对象 映射；每项含 `name` / `width` / `height` 等，`zombie` = `{name:"zombie", width:0.6, height:1.95}`。测试按 `name` 字段查找。
- 同类结构：blocks（1095 项）/ items（1385 项）/ foods（40 项）也全是对象数组；`foods` 的 apple = `{id:831, name:"apple", foodPoints:4, saturation:19.2, ...}`。故测试断言"顶层含 apple"实现为"数组内 name==='apple'"。
- 坑：raw-manifest.json 由 W0-03 并发生成（`tool: tools/import-vanilla.mjs`），本脚本读-改-写保留其段落后追加 `minecraft-data` 段；期间观察到一次竞态覆盖，重跑默认即补齐，最终清单含 `tool/generated_at/source/dirs/files/minecraft-data` 六键。`raw/.gdignore` 由本票补建。
