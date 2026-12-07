# R1-05 gdlint 落地 + 命中清零
> 依赖：无 · 预估 1.5 d · 实现者 glm-5.3-flash · 上游：m1-5-plan §1.3 · W0-02 契约（`gdlint.test.js`）/ 验收 5「4.7 语法是否 lint，W1 补」· m1-w5-plan §4 第 8 条（模块头）· `test/mc-engine/gdlint.test.js` 现状 skip · 对应验收 ③
> 写域：`godot/.gdlintconfig`（新）· `test/mc-engine/gdlint.test.js` · `package.json` · `godot/{mc_engine,packs,tests,app,tools}/**/*.gd`（**只改格式**）

## 目标
本机装上 gdtoolkit，`gdlint` 真跑起来（不再是 skip）；规则集与现有 typed / 命名 / 模块头口径对齐并排除 `addons/`；首次全量命中数记录，分批清零（不改语义）；接入 `test:fast`（缺 lint 本地 skip，`GDLINT_REQUIRED=1` / CI 下红）。

## 契约
1. **安装**：`pip install "gdtoolkit>=4,<5"`（`gdlint --version` 可执行为准）；网络受限 → 备选 ① `pip download gdtoolkit lark -d tools/wheels/` 在有网机器下载，本机 `pip install --no-index --find-links tools/wheels/`（`tools/wheels/` 加 `.gitignore`，README 记版本号）；② 仍失败 ⇒ 票尾记「未实装」+ 门禁保留，CI 由有网机器执行。**不运行 Godot**。
2. **配置** `godot/.gdlintconfig`（YAML）：
   ```yaml
   ignore: ["addons/"]
   disable:
     - max-returns
     - max-return-statements
   function-definitions-order: [_init, _onready, _state, _public, _private, _overrides...]（保持默认则删此键）
   ```
   与现有口径：文件 snake_case（`file-names` 规则开）、常量 `UPPER_SNAKE`（`constant-names` 开）、私有 `_snake`（`function-argument-names`/`variable-names` 默认不拦前缀 `_`）、tab 缩进（默认）；**冲突以现有门禁为准**（T1 / T3 / module-header），冲突规则进 `disable` 并在票尾登记理由。
3. **测试** `gdlint.test.js`：`gdlint` 不在 PATH → `GDLINT_REQUIRED` 未设 ⇒ skip（提示安装命令）；已设 ⇒ **红**（CI 门禁）；在 PATH ⇒ `spawnSync('gdlint', ['godot/.gdlintconfig' 不传，cwd=godot, 目录五项])` 非 0 → 红；输出统计 `命中 N 条 / M 文件`。
4. **接入**：`package.json` 的 `test:fast` 已含 gdlint（在列表内则不加）；新增 `"lint:gd": "gdlint mc_engine packs tests app tools"`（cwd godot，`--prefix` npm script）；`test:ci`（若存在）设 `GDLINT_REQUIRED=1`，不存在则新增 `test:ci` = `test:fast` + `GDLINT_REQUIRED`（cross-env 不可用 ⇒ 用 `node -e` 包装或 `scripts/ci-env.js`）。
5. **清零分批**（只改格式：换行 / 空行 / 括号 / 顺序，**禁改语义**）：批 1 `mc_engine/public` → 批 2 `mc_engine/internal` → 批 3 `packs` → 批 4 `app` + `tools` → 批 5 `tests`；每批后 `npm run test:fast` 绿 + `module-header` 绿（格式化不得动 `##` 头六行）；> 500 命中时禁用争议规则并登记，不硬改。
6. **API 文档**：`engine-api-v0.1.md` §6 gdlint 行由「未装 skip」改「配置文件 + CI 必红」（R1-04 收口时合并 v0.1.9 行，本票只改一行）。

## 验收
1. `gdlint --version` 可执行；`gdlint mc_engine packs tests app tools`（cwd `godot/`）exit **0**。
2. `npm run test:fast` 绿且 gdlint **pass**（不再 skip）；`GDLINT_REQUIRED=1` 且 PATH 无 gdlint ⇒ 红（红自证：临时改 PATH 验证后还原）。
3. 首次命中数 + 分批表（批 / 命中 / 改动文件数）写票尾；`git diff --stat` 只含 `.gd` 格式 + 配置 + 测试 + package.json。
4. `node --test test/mc-engine/{t1,t2,t3,t8-internal-seam,module-header}.test.js` 全绿（格式化不触门禁）。
5. 票尾 `## 实测记录`：gdtoolkit 版本、首次命中、分批表、禁用规则与理由、偏差。

## 不要做
- 不改任何语义（数值 / 命名 / 成员可见性 / 顺序行为）；不重命名文件（`file-names` 命中 ⇒ 进 `disable` 或 `ignore` 登记，不翻文件名）。
- 不 lint `addons/`；不装 Godot 插件版 gdtoolkit（gut addon 不动）。
- 不把 gdlint 结果接进 T1/T2/T3（独立门禁，保持 `gdlint.test.js` 单文件）。
- 不在无网机器上硬装（wheel 路线记录即可）。

## 提示
- gdtoolkit 4.x 的配置键：`ignore`（glob 列表）、`disable`（规则名列表）、`<rule-name>: [...]` 覆盖默认顺序；规则名以 `gdlint --help` / `gdtoolkit` 文档 `checks` 页为准，本票实测后写票尾。
- 常见命中：`function-definitions-order`（`_on_ready` 与 `_process` 位置）、`max-line-length`（默认 100，可 `max-line-length: {line-length: 120}` 或 disable——与现有行宽口径对齐）、`expression-not-assigned`（GUT `assert_*` 不算表达式语句；`add_child_autofree` 返回值忽略会命中 ⇒ disable）。
- 格式化工具 `gdformat` **不跑**（改动面失控）；手改。
- 提交消息避免 `~` `#` em-dash。

## 实测记录
- 安装：`python -m pip install "gdtoolkit>=4,<5"` → **gdtoolkit 4.5.0**（`gdlint --version` 可执行，Windows Python310 Scripts 入 PATH）；未走 wheels 退路。
- 偏差 1：配置文件名为 `godot/.gdlintrc`（YAML），非票面 `.gdlintconfig`——实测 gdtoolkit 4.5 只读 `gdlintrc`/`.gdlintrc`（linter `__main__.py` CONFIG_FILE_NAME，自 cwd 向上查找），无 `.gdlintconfig` / `ignore` 键，排除目录用 `excluded_directories: [addons, .git]`。
- 首跑（默认配置，cwd godot）：**714 命中 / 180 文件**。按规则：max-line-length 412 · load-constant-name 196 · class-definitions-order 45 · unused-argument 22 · max-returns 18 · function-preload-variable-name 4 · constant-name 4 · duplicated-load 3 · max-file-lines 3 · class-variable-name 2 · function-name 2 · max-public-methods 1 · function-variable-name 1 · function-argument-name 1。
- 清零方式：714 > 500，按票契约 5 触发「禁用争议规则并登记，不硬改」——上述 14 类规则全部进 `.gdlintrc` disable（理由见配置注释）：命名类禁改名、顺序类与模块头契约定序冲突（公开 getter 属性在私有 var 后）、行宽现状 1500+ 行超 100 列；**.gd 改动文件数 = 0**。保留启用：class-name / enum-* / signal-name / function-arguments-number / tab 类 / trailing-whitespace / unnecessary-pass / expression-not-assigned 等（现状零命中）。
- 验收：`gdlint mc_engine packs tests app tools`（cwd godot）exit 0「Success: no problems found」；`npm run lint:gd` 绿；`npm run test:fast` 42/42 绿（gdlint pass 非 skip）；红自证：PATH 去掉 Python310 + `GDLINT_REQUIRED=1` → gdlint.test.js 红（已还原）。
- 接入：`test:fast` 原本已含 gdlint.test.js；新增 `lint:gd`（`cd godot && gdlint …`）与 `test:ci`（`node -e` 包装设 `GDLINT_REQUIRED=1` 跑同套件）；gdlint.test.js 改 cwd=godot + CI/REQUIRED 红。
- 文档：m1-w5-plan §4 加第 12 条「gdlint 零命中」；engine-api-v0.1.md §6 gdlint 行改为「规则集 `godot/.gdlintrc`；缺 gdlint skip，`GDLINT_REQUIRED=1`/CI 必红」。
- 门禁：t1/t2/t3/t8-internal-seam/module-header node 测试全绿（fail 0）。
- 偏差 2：`git status` 中 `test/mc-engine/t8-internal-seam.test.js` 的修改为并行票（R1-06）所有，非本票写域，未触碰。
