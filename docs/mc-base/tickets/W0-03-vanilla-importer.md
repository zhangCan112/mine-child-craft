# W0-03 jar 解包导入器骨架（只拷贝 + 清单，不解析语义）
> 依赖：W0-01（只需目录与 .gitignore）· 预估 1.0 d · 上游：m1-w0-plan.md §3.2 · 对应验收 A7 · 规格：spec-v0.1 §2.1（1.21 单数目录）、§5.1 / §5.2（体积）、§5.3（不分发）

## 目标
一条命令把本机 client.jar 1.21.4 中 W0 需要的目录**原样**解到 `godot/packs/vanilla/raw/`，并写出可复算的 `raw-manifest.json`；`--verify` 能在不解压的情况下证明产物未漂移。不解析任何 JSON 含义、不改文件名、不生成 `.tres`（那是 W1 bake 的事）。

## 契约
1. `godot/tools/import-vanilla.mjs`（Node ≥ 20，零依赖，`node:fs` / `node:path` / `node:crypto` / `node:child_process`；头部注释照 test/conventions.test.js 风格）：
   - 参数：`--check`（只校验 jar 与 zh_cn）、`--verify`（只复算清单比对）、`--jar <path>`；默认 = 完整导入。
   - jar 查找序：`--jar` → `MC_JAR` 环境变量 → `E:\mc-assets\1.21.4\client-1.21.4.jar`；找不到 → 打印提示 exit 2。
   - sha1 校验：流式读文件 `crypto.createHash('sha1')`，期望 `a7e5a6024bfd3cd614625aa05629adf760020304`，字节数 28335587；不符 → exit 3（**绝不解压**）。
   - 解压：`spawnSync('tar.exe', ['-xf', jar, '-C', 'godot/.cache/jar', ...ENTRIES], {stdio: 'inherit'})`；tar 不存在或失败 → 回退 `pwsh -NoProfile -Command` 调 `[System.IO.Compression.ZipFile]::ExtractToDirectory` 到同一缓存目录（全量解压，可接受）。
   - ENTRIES → RAW 映射（左 = jar 内路径；右 = `godot/packs/vanilla/` 下路径；括号 = 期望文件数，已用 tar -tf 核过）：
     | jar 条目 | raw 路径 | 期望 |
     |---|---|---|
     | `assets/minecraft/blockstates` | `raw/blockstates` | 1097 |
     | `assets/minecraft/models` | `raw/models`（block 2213 + item 1076） | 3289 |
     | `assets/minecraft/items` | `raw/items`（物品模型定义，不是 item 数据） | 1385 |
     | `assets/minecraft/textures/block` · `.../item` | `raw/textures/block` · `raw/textures/item` | 1088 + 644 = 1732 |
     | `assets/minecraft/lang/en_us.json` | `raw/lang/en_us.json` | 1 |
     | `data/minecraft/recipe` | `raw/recipe`（**单数**） | 1370 |
     | `data/minecraft/loot_table` | `raw/loot_table`（blocks / entities / chests … 原样） | 1237 |
     | `data/minecraft/tags` | `raw/tags`（block / item / entity_type … 原样） | 562 |
     拷贝 = `fs.cpSync(src, dst, {recursive: true})`，不改名、不过滤。
   - zh_cn.json：`raw/lang/zh_cn.json` 缺失或 sha1 不符时下载到 `godot/.cache/zh_cn.json`：`curl.exe -k -L -C - --fail --retry 3 -o <dst> https://resources.download.minecraft.net/a8/9aca01fd0955d28441b062821040acb7233902`（URL 路径 = `<sha1 前两位>/<sha1>`，故期望 sha1 = `a89aca01fd0955d28441b062821040acb7233902`）；校验后拷贝。
   - 收尾：写空文件 `godot/packs/vanilla/raw/.gdignore`；写 `godot/packs/vanilla/raw-manifest.json`（提交进仓库；`raw/` 本身已被 .gitignore 排除）：
```json
{ "tool": "tools/import-vanilla.mjs", "generated_at": "<ISO8601>",
  "source": { "jar": {"file": "client-1.21.4.jar", "version": "1.21.4", "sha1": "a7e5…", "bytes": 28335587},
              "zh_cn": {"url": "https://resources.download.minecraft.net/a8/9aca…", "sha1": "a89aca…", "bytes": 0} },
  "dirs": { "raw/blockstates": {"count": 1097, "bytes": 0, "sha1": "<聚合>"},
            "raw/models": {…}, "raw/items": {…}, "raw/textures/block": {…}, "raw/textures/item": {…},
            "raw/recipe": {…}, "raw/loot_table": {…}, "raw/tags": {…} },
  "files": { "raw/lang/en_us.json": {"sha1": "…", "bytes": 0}, "raw/lang/zh_cn.json": {"sha1": "…", "bytes": 0} } }
```
     聚合 sha1 = 对目录下所有文件按相对路径排序后，拼接 `"<相对路径>\n<文件 sha1>\n"` 再取 sha1（确定性、跨机器一致）。
   - 输出：末行打印 JSON `{"ok":true,"dirs":{"raw/blockstates":1097,…},"total_bytes":N}`；任何一步失败 exit 非 0 并打印失败步骤。
2. `test/mc-engine/vanilla-raw.test.js`：`godot/packs/vanilla/raw/` 不存在 → `t.skip('raw 未导入：先跑 node godot/tools/import-vanilla.mjs')`；存在则：① `raw-manifest.json` 可解析且 `source.jar.sha1` 匹配；② 每个 `dirs` 条目实际递归文件数 == count；③ 金丝雀 JSON 可 `JSON.parse`：`raw/blockstates/stone.json`、`raw/recipe/stick.json`、`raw/tags/block/mineable/pickaxe.json`、`raw/loot_table/blocks/stone.json`；④ `raw/.gdignore` 存在；⑤ `raw/lang/zh_cn.json` 文本含 `"block.minecraft.stone"`。

## 验收
1. `node godot/tools/import-vanilla.mjs --check` → exit 0，打印 jar sha1 一致。
2. `node godot/tools/import-vanilla.mjs` → exit 0；末行 JSON 计数 = 1097 / 3289 / 1385 / 1088 / 644 / 1370 / 1237 / 562；`raw/lang/zh_cn.json` 存在且 sha1 = `a89aca01…`；总 `total_bytes` 落在 6–8 MB（spec §5.2 口径 ≈ 6.6 MB + zh_cn 0.57 MB）。
3. `node godot/tools/import-vanilla.mjs --verify` → exit 0，打印每目录 `count ok / sha1 ok`。
4. 漂移自证：删 `godot/packs/vanilla/raw/tags/` 任一文件 → `--verify` exit 1 并指出目录；重跑默认导入 → `--verify` 绿。
5. `node --test test/mc-engine/vanilla-raw.test.js` → pass（4 用例）；`npm test` 全绿。
6. `git status --short`：出现 `raw-manifest.json`，**不出现** `raw/` 下任何文件、不出现 `.cache/`。
7. 票尾 `## 实测记录`：tar 耗时、各目录真实字节数、zh_cn 下载耗时、是否触发了 pwsh 回退。

## 不要做
- 不解析 / 不改写任何 jar 内 JSON（blockstates、recipe、tags 原样）；不合并成单文件打包表（S-17 是 W1 bake 决策）；不下载 music / records / 音效（M2）；不拉 mc-meta / minecraft-assets。
- 不把 `raw/` 提交进仓库（已在 .gitignore）；不把 jar 复制进仓库；不把 zh_cn 以外的语言文件拉进来。
- 不动 `godot/packs/vanilla/manifest.json`（vanilla 作为可加载包是 W1 的事）。

## 提示
- 本机事实：jar 在 `E:\mc-assets\1.21.4\client-1.21.4.jar`（28,335,587 B，SHA1 已校验过）；`tar.exe` = bsdtar 3.8.9，可直接 `-tf` / `-xf` zip；上表计数 = 2026-12-03 用 `tar -tf` 分组统计结果。
- `tar -xf jar -C dir a/b/c`：只解指定条目；条目必须与 jar 内路径完全一致（区分大小写）；`.cache/jar` 可重复使用（已解过就跳过解压：以 `.cache/jar/version.json` 存在为标记）。
- `curl.exe` 必须带 `.exe`、`-k`（证书）、`-L`（重定向到 CDN）、`-C -`（续传）；网络 ≈ 60 KB/s，573 KB 约 10 s。
- 聚合 sha1 的目的是跨机器可复算：不要把绝对路径、mtime 写进去；`generated_at` 之外不写任何与机器相关的值。
- Windows：路径拼接一律 `path.join`；日志 / 清单用 `fs.writeFileSync(..., JSON.stringify(obj, null, 2) + '\n', 'utf8')`，禁 `| Out-File`。

## 实测记录
- 验收1 `--check`：exit 0，`jar 校验 ok: sha1=a7e5…0304 bytes=28335587 (20 ms)`；zh_cn 缺失如实报告。
- 验收2 默认导入：exit 0，末行计数 1097/3289/1385/1088/644/1370/1237/562 全符；zh_cn sha1 = `a89aca01…` ok。**偏差**：`total_bytes=5235440`（+zh_cn 572710 ≈ 5.8 MB）低于票期望 6–8 MB——spec §5.2 "≈6.6 MB" 是含 textures/gui + advancement 的粗估，本票范围不含这两项；以实测为准，留架构师处置。
- 验收3 `--verify`：exit 0，8 目录全 `count ok / sha1 ok` + 2 lang `sha1 ok`。
- 验收4 漂移自证：删 `tags/banner_pattern/no_item_required.json` → `--verify` exit 1，指出 `raw/tags: count 漂移(562→561) / sha1 漂移`；重跑默认导入 → `--verify` exit 0。
- 验收5：`node --test test/mc-engine/vanilla-raw.test.js` 4 用例全 pass；`npm test` 3422 中 3419 pass / 2 fail / 1 skip——2 个红均在 `W0-01-*.md`（缺收尾换行 + :103 黑话「断言失败」，非豁免快照），系 W0-01 存量问题，非本票产物。
- 验收6：`git check-ignore` 证实 raw/ 与 .cache/ 均被忽略；`raw-manifest.json` 在 godot/ 未跟踪集内，raw/ 下零文件出现。
- 各目录字节数：blockstates 927611 / models 966583 / items 292404 / tex-block 310445 / tex-item 136569 / recipe 345343 / loot_table 1104303 / tags 137214；en_us 442258。
- 耗时与回退：tar.exe 首次解压 1056 ms（.cache/jar 复用后 0–1 ms）；**pwsh 回退未触发**；zh_cn 下载 1780 ms（572710 B，curl 实测 ~300 KB/s 远快于 60 KB/s 预估）；全流程 ~9 s。
- 协作注：W0-04 并行写入清单 `minecraft-data` 段；本工具重写清单时保留非自有键（实测重跑后 `minecraft-data kept: true`）。
