# W7-01 bedrock-samples 拉取 + geo / animation 解析器骨架（Node 离线，不跑 Godot）
> 依赖：无 · 预估 1.0 d · 上游：m1-w7-plan §1.3 / §0 A 线 · spec §7.4 步 1/步 3 · decisions-log P-10 · existing-solutions-research §1.7 (a)/(d)、§3 S6、§4 Spike-2 · R18 · 对应验收 C2a

## 目标
把 bedrock-samples 的实体几何 / 动画 / AI 数据拉到本机（sparse，`.cache/` 不入库），写三个 **纯 Node `.mjs`** 工具：拉取、geo.json → 精简几何 JSON、animation.json → 20 Hz 采样 JSON；先烘 **zombie / creeper / player 三件 + 14 敌对 geo 全量**，产物进 `godot/packs/vanilla/models/{geo,anim}/`。本票**不碰引擎、不跑 Godot**。

## 契约
1. **拉取** `godot/tools/fetch-bedrock-samples.mjs`：`git clone --filter=blob:none --depth 1 --sparse https://github.com/Mojang/bedrock-samples godot/.cache/bedrock-samples`（已存在则跳过）；`git sparse-checkout set resource_pack/models/entity resource_pack/animations resource_pack/animation_controllers resource_pack/entity behavior_pack/entities`；成功后读 `git rev-parse HEAD` 写 `godot/packs/vanilla/models/BAKE_MANIFEST.json`：`{commit, fetched_at, files: {geo: <n>, anim: <n>, behaviors: <n>}}`。断言 14 敌对的 `*.geo.json` 全在（`zombie zombie_villager husk drowned skeleton stray bogged creeper spider enderman witch slime phantom creaking`）；任一缺 → **切 `preview` 分支重试一次**，仍缺 → 退出码 2 并列出缺名（lead 裁决，R11）。
2. **贴图解出** `godot/tools/extract-entity-textures.mjs`：从 `.cache/jar/assets/minecraft/textures/entity/**`（已解）复制 14 种 + `steve` 到 `godot/packs/vanilla/textures/entity/<path>`（保留子目录：`zombie/zombie.png`、`skeleton/skeleton.png`…；`entity/` 下非 png 忽略）。
3. **geo 解析** `godot/tools/parse-geo.mjs`（可 `import`，也可 CLI `node parse-geo.mjs <in.geo.json> <out.json>`）：输入 bedrock `geometry.<name>`（取 `format_version ≥ 1.12.0` 的第一个 description；`minecraft:geometry` 数组时按 `identifier` 匹配实体名）；输出精简表：
   ```
   { id, texture: [w, h], visible_bounds: [w, h, y_offset],
     bones: [ { name, parent, pivot: [x,y,z], rotation: [x,y,z], neverRender,
                cubes: [ { origin: [x,y,z], size: [w,h,d], inflate, uv: {box: [u,v,w,h]} | {faces: {north: [u,v,w,h], …}} } ] } ] } }
   ```
   **不改坐标、不镜像、不归一化**（像素原值落盘；换算在 W7-03 的 `model_builder.gd`，便于实测钉死镜像规则，R8）；`uv` 为 `[u,v]` 两元时按盒式自动展开为 `{box: [u,v,size.x, size.y, size.z]}` 的标准盒（north/south 用 `size.x × size.y`、east/west 用 `size.z × size.y`、up/down 用 `size.x × size.z`），per-face 原样保留。`mirror` / `mirror_uv` 字段保留到 cube 上（`mirror_uv: true` 标记，W7-03 处理）。
4. **动画解析** `godot/tools/parse-animation.mjs`：输入 `animations/*.animation.json`（`animations.<name>` 每条 `{loop, animation_length, bones}`）；按 `id` 过滤动画名前缀（`animation.zombie.walk` → `walk`）；对每 bone 的 `rotation / position / scale`：关键帧时间为数值或数值字符串（`"0.5"`）；值 `[x,y,z]` 或 Molang 字符串；**凡含 `query.` / `variable.` / `math.` / `context.` 的关键帧 → 整条轨道跳过**，`skipped_molang[name] += 1`；否则 20 Hz 采样：帧 `k` 时间 `k/20`，线性插值到相邻关键帧（`loop` 真时首尾环绕；非 loop 钳到末帧）。输出 `anim/<id>.json`：`{ id, sample_rate: 20, animations: { walk: { length, loop, tracks: { <bone>: { rot: [[x,y,z]…] | pos: [[x,y,z]…] | scale } } }, … }, skipped_molang: { walk: 2, … } }`。
5. **驱动** `godot/tools/bake-entity-models.mjs`：`--ids a,b,c`（缺省三件 `zombie,creeper,player`）、`--geo-only`、`--verify`（读 `BAKE_MANIFEST.json` + 产物，打印每件 bone 数 / cube 数 / 轨道数 / skipped 数，任一件 bone 数 0 → 退出码 1）。`player` 的 geo 取 `resource_pack/models/entity/mobs.json` 内 `geometry.humanoid`（bedrock 玩家几何在 `mobs.json`，不在 `player.geo.json`——实测核对）；贴图名从 `resource_pack/entity/<id>.entity.json` 的 `textures.default` 解析（找不到 → 用目录同名约定）。
6. **烘焙清单**：`models/BAKE_MANIFEST.json` 追加 `baked: { <id>: { bones, cubes, anims, skipped_molang } }`；`.gitignore` 不动（`godot/.cache/` 已忽略）；`models/` 产物**入库**。

## 验收
1. `node godot/tools/fetch-bedrock-samples.mjs` → 退出码 0；`godot/.cache/bedrock-samples/resource_pack/models/entity/` 下 14 个敌对 geo + `mobs.json` 存在；`BAKE_MANIFEST.json` 含 `commit`。
2. `node godot/tools/extract-entity-textures.mjs` → `packs/vanilla/textures/entity/` 下 ≥ 15 个 png（14 + steve），`zombie/zombie.png` 64×64。
3. `node godot/tools/parse-geo.mjs .cache/bedrock-samples/resource_pack/models/entity/zombie.geo.json /tmp/z.json` → `bones.length == 6`、bone 名集合 = `{head, body, leftArm, rightArm, leftLeg, rightLeg}`、`head.pivot == [0,24,0]`、head 唯一 cube `size == [8,8,8] origin == [-4,24,-4]`、`body` cube `size == [8,12,4]`；creeper 6 bone（head / body / leg0–leg3），leg `size == [4,6,4]`；spider 头 `[8,8,8]`、腿 `[16,2,2]`（V#52）。
4. `node godot/tools/parse-animation.mjs .cache/bedrock-samples/resource_pack/animations/zombie.animation.json /tmp/za.json` → 含 `walk`；若 bedrock `walk` 腿部轨道为 Molang → `skipped_molang.walk ≥ 1` 且产物中该 bone 无 `rot` 键；`hurt` / `death` 若为常量关键帧 → 产物有 `tracks`，帧数 = `length × 20`（±1）。
5. `node godot/tools/bake-entity-models.mjs --ids zombie,creeper,player --verify` → 三件各 `bones ≥ 4`、`anims ≥ 1`；`--geo-only --ids <14 敌对>` → `models/geo/` 下 14 文件；`BAKE_MANIFEST.json.baked` 三件记录齐。
6. `node --test godot/tools/test/parse_geo.test.mjs`（Node 内建 test runner，不依赖 npm 包）：盒式 UV 展开四组、Molang 跳过计数、线性插值中点值、loop 环绕插值各 ≥ 1 例。
7. 票尾 `## 实测记录`：commit hash、体积（`.cache/bedrock-samples` MB）、skipped_molang 占比、14 geo 存在性、player 几何来源文件。

## 不要做
- 不改 `godot/mc_engine/**` 任何文件；不跑 Godot（导入 / GUT 都不跑）；不写 `.tscn` / ArrayMesh（W7-03）。
- 不实现 Molang 求值（哪怕只是 `query.anim_time`）——留 W9 评估（§3 R1）；不猜值填轨道。
- 不做镜像 / 归一化 / 合并 bone（像素原值落盘）；不烘 `animation_controllers`（M1 直接按名播 `walk / idle / hurt / death / attack`）。
- 不拉整仓（禁 `git clone` 不带 `--sparse`）；`.cache/` 不入库；不拉贴图以外的 jar 资源。

## 提示
- `git sparse-checkout` 需 git ≥ 2.25；若 `--filter=blob:none` 被网络拦截 → 退路 = GitHub `releases` 页按版本 zip（只解 5 目录），`fetch` 脚本留 `--from-zip <path>` 入口。
- bedrock geo 可能在**一个文件多几何**（`minecraft:geometry` 数组）或**一几何多版本**：按 `identifier` 匹配 `geometry.<id>`，不匹配取第一个并记 warn。
- 动画 JSON 中 `rotation` 单位是**度**、`position` 单位**像素**——采样只插值不换算；W7-03 换算。
- `animation_length` 缺省 = 最大关键帧时间；`loop` 缺省 false。
- 用 `node:test`（`import test from 'node:test'`）写测试，零 npm 依赖（仓库运行时不依赖 node_modules）。
- 命令缩写见计划 §2；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：命令、输出摘要、偏差、未决，≤ 15 行）
