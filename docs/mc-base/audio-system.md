# 音频与背景音乐系统（v0.1.17）

> **状态**：已实现，2026-12-14，分支 `feat/godot-reset`。**范围**：`godot/mc_engine`（声音池 / 事件连线 / 玩家触发点）、`godot/packs/vanilla/sounds/`（曲库与清单）、`godot/default_bus_layout.tres`（总线布局）。
> **公开 API 面零增减**：`McAudio` 仍是 6 个成员，签名不变（[engine-api-v0.1 §3.9](engine-api-v0.1.md)）；新增的 29 个 `rule` 键见 [§3.11](engine-api-v0.1.md)。模块职责见 [engine-modules 的音频增量一节](engine-modules.md)，门禁口径见 [quality-gates](quality-gates.md)，决策理由见 [decisions-log](../godot-reset/decisions-log.md)。

## 1. 目标

1. 独立总线布局（Master / music / sfx / voice），`Mc.audio.set_volume` 支持音乐、音效、语音分路调音。
2. BGM 导演：歌单轮播、随机曲间静默、切歌淡入 / 交叉淡化；修掉 3D 声部复用时音量被上一事件残留的问题；补 3D 衰减距离与按空间位置的冷却去重。
3. 引擎自带触发器：脚步、挖掘敲击、进食喝水、水花与划水、攻击 / 拉弓 / 盾挡、开关门与箱子、天气雨雷、生物环境音。
4. VanillaPack 落曲库、`manifest.json` 的 `sounds` 字段，并在进世界 / 昼夜切换时自动 `Mc.audio.set_music`。

## 2. 总线与音量

| 总线 | 送入 | `audio_bus_base`（vanilla） | 设置键（缺省 1.0） | 暂停页滑块 |
|---|---|---|---|---|
| Master | — | 1.0 | `volume_master` | `Volume` |
| music | Master | 0.5 | `volume_music` | `VolumeMusic` |
| sfx | Master | 1.0 | `volume_sfx` | `VolumeSfx` |
| voice | Master | 1.0 | `volume_voice` | `VolumeVoice` |

- 布局文件 `godot/default_bus_layout.tres` 由 `project.godot` 的 `[audio] buses/default_bus_layout` 挂载；`McAudio._ready` 另有兜底：布局缺失时按同名补建总线并送入 Master。
- `set_volume(bus, linear)`：总线名大小写不敏感，未知名回落 Master；实际音量 = `clamp(linear, 0, 1) × audio_bus_base[bus]`，为 0 时同时置静音。数值基线走 `rule` 键，引擎本身不含任何音量常量。
- 启动时按四个设置键回放；暂停页拖动滑块即调 `set_volume` 并写回设置。设置键的缺省值在 `internal/settings.gd`，测试侧同表在 `tests/unit/helpers/world_reset.gd`。
- 声音池节点为 `PROCESS_MODE_ALWAYS`，游戏暂停时 BGM 与界面音继续。

### 音量滑块所在的设置页

三路音量滑块加进暂停页的设置面板后，面板由单栏五项变成双栏八项（左：界面尺寸 / 分辨率 / 视野距离 / 皮肤，右：主音量 / 音乐 / 音效 / 语音）。两套皮肤的几何不同，但都以「任意两个控件矩形不重叠、全部落在画布内」为准，另对触屏皮肤要求全部落在安全区 `Rect2(24, 24, 272, 168)` 内：

| 皮肤 | 半宽 | 行距 | 底部 |
|---|---|---|---|
| 基础场景 = 触屏皮肤继承 | ±136（左标签 56 + 控件 98，右标签 60 + 滑块 48） | 22（控件高 20） | 「完成」120×48 与「经典触控点按」开关并排 |
| 桌面皮肤 | ±168（左标签 52 + 控件 170，右标签 44 + 滑块 52） | 27（12 px 字体下标签高 26.5、下拉高 25） | 「完成」240×24 居中 |

- 触屏侧的宽度是量出来的：`皮肤` 下拉的最小宽度是 98（内容为皮肤 id），安全区在 320 宽画布上只有 272，标题、四行控件和 48 高的「完成」按钮竖排放不下，所以「完成」与开关并排。
- 桌面侧的 170 同样是量出来的：桌面字体下 `皮肤` 下拉显示 `bedrock_touch` 时最小宽度是 169。±168 让 341 宽的 4:3 画布也放得下。
- 标签开了 `clip_text` 与省略号；当前只有中文翻译表，四字标签在两种皮肤下都完整显示。

## 3. 事件词表

事件名是点分字符串，由 `sounds/sounds.json` 映射到音轨。vanilla 共 **247 个事件 / 205 个音频文件**（54 个事件配多轨，播放时随机取一）：

| 族 | 事件形态 | 数量 | 例 |
|---|---|---|---|
| 方块动作 × 材质 | `step.` / `dig.` / `place.` / `hit.` + `<材质>` | 60 | `step.grass`、`hit.stone` |
| 门开关 × 材质 | `open.` / `close.` + `<材质>` | 8 | `open.wood`、`close.metal` |
| 生物 | `entity.<生物>.ambient` / `.hurt` / `.death` | 144（48 个生物 id） | `entity.cow.ambient` |
| 玩家 | `entity.player.<动作>` | 8 | `splash` `swim` `attack` `attack_crit` `hurt` `death` `burp` `levelup` |
| 通用 | `entity.generic.<类别>` | 6 | `hurt` `death` `explode` `eat` `drink` `splash` |
| 掉落物 / 投射物 / 经验球 | `entity.item.pickup` / `.break`、`entity.arrow.shoot`、`entity.experience_orb.pickup` | 4 | |
| 物品动作 | `item.bow.draw`、`item.shield.block` | 2 | |
| 界面 | `ui.<屏>.open` / `.close`、`ui.click`、`ui.advancement` | 6 | `ui.chest.open`、`ui.generic.close` |
| 天气 / 环境 | `weather.rain`（循环）、`weather.thunder`、`ambience.birds`、`ambience.village` | 4 | |
| BGM | `music.<情绪>` | 5 | `music.day` |

- **材质**共 15 种，与方块表 `sound_group` 的取值域一一对应：`stone deepslate nether wood bamboo grass gravel sand snow glass metal anvil slime honey wool`。
- **回退规则**：未登记的三段式事件 `a.b.c` 回落到 `a.generic.c`（如某生物没有自己的受击音时用 `entity.generic.hurt`）。
- **清单格式**：值是 `"sounds/…"` 路径或路径数组；单路径装载为单个 `AudioStream`，多路径装载为 `Array`。BGM 取歌单时两种形态都会归一成列表，所以单曲情绪写成字符串或单元素数组效果相同。
- 内容包经 `manifest.json` 的 `"sounds": "sounds/sounds.json"` 声明清单，`Mc.packs` 装载时逐条 `ResourceLoader.load`，加载失败的条目跳过并告警，同事件后装载的包覆盖先前的。
- **两个已登记但没有触发器的事件**：`ambience.village`（村庄环境音，引擎没有「在村庄附近」的判定）与 `entity.generic.splash`（生物落水，引擎没有对应的实体事件）。它们留在曲库供内容包自行 `Mc.audio.play`，不算已实现的功能。

## 4. 触发点

| 行为 | 事件 | 触发位置 |
|---|---|---|
| 走路（每累计 1.0 m 水平位移） | `step.<脚下材质>` | `mc_player.gd` `_post_frame` → `player_audio.stepped` |
| 水中移动（每 1.5 m） | `entity.player.swim` | 同上 → `player_audio.swam` |
| 入水（下落高度 ≥ 1.0） | `entity.player.splash` | `mc_player.gd` `_update_fluid_state` |
| 持续挖掘（每 4 刻） | `hit.<材质>` | `mc_player.gd` → `player_audio.mine`（`mining_controller.gd` 回传已过 / 总刻数） |
| 方块被破坏 / 玩家放置 | `dig.<材质>` / `place.<材质>` | `audio_events.gd` 订阅 `block_broken` / `block_edited` |
| 开关门（带 `open` 属性的方块翻转） | `open.<材质>` / `close.<材质>` | `audio_events.gd` 订阅 `block_edited` |
| 进食（每 4 刻一口）/ 吃完 / 喝 | `entity.generic.eat` / `entity.player.burp` / `entity.generic.drink` | `mc_player.gd`（`mc:drinkable` 标签的物品走喝且不打嗝）；喝牛奶在 `packs/vanilla/m5_survival.gd` |
| 拉弓 / 放箭 | `item.bow.draw` / `entity.arrow.shoot` | `mc_player.gd` |
| 盾牌格挡 | `item.shield.block` | `mc_player.gd` `damage()` |
| 玩家受击 / 死亡 / 升级 | `entity.player.hurt` / `.death` / `.levelup` | `mc_player.gd`；死亡经 `audio_events.gd` 订阅 `player_died` |
| 近战命中 | `entity.player.attack`（暴击 `attack_crit`）+ 受击方 `entity.<主体>.hurt` | `audio_events.gd` 订阅 `entity_hurt` |
| 实体死亡 / 爆炸 | `entity.<主体>.death` / `entity.generic.explode` | `audio_events.gd` 订阅 `entity_died` / `explosion` |
| 拾取 / 物品损坏 / 经验球 | `entity.item.pickup` / `entity.item.break` / `entity.experience_orb.pickup` | `audio_events.gd`；经验球在 `mc_entity.gd` |
| 打开容器 / 功能站界面 | `ui.<screen>.open`，界面关闭时 `ui.<screen>.close` | `mc_player.gd` → `player_audio.screen_open` |
| 成就达成 | `ui.advancement` | `packs/vanilla/vanilla_pack.gd` |
| 下雨 / 雷暴 | `weather.rain` 循环 | `audio_events.gd` 订阅 `weather_changed` / `layer_changed`（仅主世界且非晴天） |
| 落雷 | `weather.thunder` | `internal/weather.gd` `_strike_at` |
| 生物环境音 | `entity.<生物>.ambient` | `audio_events.gd` 环境音导演，订 `Mc.clock.tick` |
| 鸟鸣 | `ambience.birds` | 同上，限晴天白天的主世界，每次扫描按概率触发 |
| 界面按钮 | `ui.click` | `mc_hud.gd` `open()`：界面进树后给其中全部 `BaseButton` 接 `pressed`；开屏之后才创建的按钮经场景树的 `node_added` 补接。常驻的触控按键不经过 `open()`，按下不响 |

## 5. BGM 导演

- **歌单**：`set_music(mood)` 取 `music.<mood>`；洗牌袋保证一轮内不重复且不连播同一首，另有 16 首的历史记录避免短期内重复。情绪未变时再调 `set_music` 不打断当前曲。
- **节奏**：进情绪后先等 `audio_bgm_first_min_ticks` … `audio_bgm_first_max_ticks` 刻再起第一首；每曲播完后随机静默 `audio_bgm_gap_min_ticks` … `audio_bgm_gap_max_ticks` 刻。排程全部经 `Mc.clock.schedule`，引擎内零墙钟。`stop_music(fade)` 会取消未起播的排程。
- **淡化**：起播用 `audio_bgm_fade_in_sec` 淡入；切情绪时旧曲淡出、新曲淡入，时长 `audio_bgm_crossfade_sec`（双播放器）。
- **闪避**：语音播放时音乐压到 `audio_duck_level`（用时 `audio_duck_sec`），结束后用 `audio_unduck_sec` 恢复。
- **vanilla 情绪**（`packs/vanilla/music_director.gd` 决策，`vanilla_pack.gd` 订阅 `world_started` / `world_ended` / `phase_changed` / `layer_changed` 后调 `set_music`）：

| 情绪 | 进入条件 | 曲目（时长） |
|---|---|---|
| `day` | 主世界白天 | Calm Piano 1 (160.7 s) · Infinite World (86.4 s) · Flowerbed Fields (39.8 s) · Going Up (55.0 s) |
| `night` | 主世界夜晚，或主世界以外的非下界维度 | Morning Sky (132.0 s) |
| `battle` | 主世界且玩家在 200 刻内被非被动类别的生物打中 | 8-Bit Battle (26.6 s) · RPG Battle (59.1 s) |
| `nether` | 下界 | The Seeing Pool (68.9 s) |
| `calm` | 已配歌单，导演暂不选它（留给后续玩法态） | Infinite World · Calm Piano 1 |

## 6. 规则键（29 个，vanilla 落值）

| 键 | vanilla | 含义 |
|---|---|---|
| `audio_max_polyphony_touch` / `_desktop` | 8 / 16 | 同时发声上限；满员时抢最久未用的声部 |
| `audio_cooldown_ticks` | 1 | 未列入 `audio_cooldowns` 的事件的缺省冷却 |
| `audio_cooldowns` | `step.` 2 · `hit.` 1 · `entity.item.pickup` 2 · `entity.player.swim` 1 · `entity.player.hurt` 10 · `entity.player.splash` 10 · `ambience.` 200 · `weather.thunder` 40 · `ui.` 2 | 前缀表（最长前缀匹配），单位刻 |
| `audio_gain` | `hit.` 0.8 · `step.` 0.85 · `entity.player.swim` 0.9 · `ambience.` 0.5 · `weather.rain` 0.55 · `entity.generic.eat` 0.7 · `entity.player.hurt` 0.6 · `entity.generic.hurt` 0.6 · `entity.player.attack` 0.7 · `ui.advancement` 0.5 · `entity.parrot.` 0.5 | 前缀表，线性倍率，钳 0–1 |
| `audio_bus_base` | master 1 · music 0.5 · sfx 1 · voice 1 | 各总线的数值基线（§2） |
| `audio_pitch_jitter` | 0.06 | 每次播放的音高抖动幅度（±6%） |
| `audio_3d_unit_size` / `audio_3d_max_distance` | 4 / 32 | `AudioStreamPlayer3D` 的衰减单位距离与最大可闻距离 |
| `audio_step_distance` / `audio_swim_distance` / `audio_splash_fall` | 1.0 / 1.5 / 1.0 | 脚步、划水的累计位移间隔；触发水花的下落高度 |
| `audio_dig_hit_ticks` / `audio_eat_bite_ticks` | 4 / 4 | 挖掘敲击、进食咬嚼的间隔 |
| `audio_ambient_scan_ticks` | 20 | 环境音导演扫描间隔 |
| `audio_ambient_min_ticks` / `_max_ticks` / `_radius` | 80 / 200 / 16 | 生物两次环境音之间的随机区间与可闻半径 |
| `audio_baby_pitch` | 1.3 | 幼体环境音音高 |
| `audio_birds_chance` | 0.015 | 每次扫描播鸟鸣的概率 |
| `audio_bgm_first_min_ticks` / `_max_ticks` | 16 / 40 | 进情绪后到第一首的延迟区间 |
| `audio_bgm_gap_min_ticks` / `_max_ticks` | 80 / 200 | 曲间静默区间 |
| `audio_bgm_fade_in_sec` / `audio_bgm_crossfade_sec` | 1.2 / 1.2 | 淡入与交叉淡化时长 |
| `audio_duck_level` / `audio_duck_sec` / `audio_unduck_sec` | 0.15 / 0.25 / 0.8 | 语音闪避深度与快慢 |

零包（`internal/rule_defaults.gd`）为这 29 个键带缺省，取值让引擎在没有任何内容包时完全静音。

### 冷却与去重

- 冷却键 = 事件名 + （3D 音效的）所在空间格；同一个事件在同一格的冷却窗内不重复播，不同格互不影响。
- 2D 音效（`at` 为 `Vector3.INF`）只按事件名冷却。

### 增益取值的依据

`audio_gain` 按实测响度定：对每个事件取最响 50 ms 窗的 RMS，叠加增益后 242 个非音乐事件的范围是 −29.6 … −12.1 dBFS（中位数 −17.4）。调整前是 −35.3 … −9.2：受击音最响且在源头削波，挖掘敲击与脚步比中位数低 15 dB 以上，会被 BGM 盖住。增益只能衰减（钳 0–1），所以偏低的事件靠抬高倍率、偏高的靠压低倍率，源素材本身的响度差没有做逐文件归一。

## 7. 素材管线

- **来源**：BGM 与 11 个通用音效来自仓库 `assets/audio/` 的 CC0 曲库（107 个 `.m4a`），经 ffmpeg libvorbis 转码；其余 186 个（方块 / 门 / 生物 / 水 / 战斗 / 界面 / 雨 / 雷）由 `godot/tools/bake-vanilla-sounds.mjs` 纯 Node 合成，带确定性种子。不含 Minecraft / C418 原声的任何内容。
- **规格**：BGM 与长音效为 Ogg Vorbis（`-q:a 3`，44.1 kHz 单声道）；短音效为 PCM16 单声道 WAV（44.1 kHz 为转码、32 kHz 为合成）；雨声 8.000 s 无缝循环；雷声起音 160–200 ms，不做成炸响。
- **命令**（需要带 libvorbis 的 ffmpeg；探测顺序为 `FFMPEG` 环境变量 → `node_modules/ffmpeg-static` → `PATH`）：

```
$env:FFMPEG = python -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"
node godot/tools/bake-vanilla-sounds.mjs            # 生成 sounds/ 全部音频 + sounds.json + CREDITS.md
node godot/tools/bake-vanilla-sounds.mjs --verify   # 逐字节比对当前配方，游离文件也算失败
Godot --headless --path godot --import              # 让新音频获得 .import
```

- **烘焙顺序**：`bake-vanilla-blocks` → `bake-vanilla-lang` → `bake-vanilla-sounds`。前一个工具会整表重写 `bake-manifest.json`，后两个各把自己的产物指纹合并进去；音效工具登记 `sounds/sounds.json` 与 `sounds/CREDITS.md` 的 sha1，并在 `--verify` 时核对。
- **可复现性**：同一台机器上重复烘焙逐字节一致。跨机器不保证——Ogg 内嵌 ffmpeg / libvorbis 的版本串，合成 WAV 依赖 Node 版本。因此质量门禁只查结构，不做字节比对。
- **许可**：逐文件的作者、源地址与许可见 `godot/packs/vanilla/sounds/CREDITS.md`（由工具生成，勿手改）。`.import` 文件随仓库跟踪，与贴图的做法一致。

## 8. 取舍与已知限制

1. **曲长超出早期预算**。[engine-api §3.9](engine-api-v0.1.md) 为网页版写过「BGM 每首 ≤ 60 s、≤ 4 首」；Godot 版流式播放 Ogg，内存不再是约束，vanilla 实际是 8 首、单曲最长 160 s、每情绪 ≤ 4 首。预算文字保留并注明实装差异，没有改写历史结论。
2. **生物变体共用原型音**。僵尸村民 / 尸壳 / 溺水者共用僵尸音，流浪者 / 沼骸共用骷髅音，史莱姆三种体型、哞菇、豹猫、驴、流浪商人等同理。差异只靠引擎的幼体音高，没有逐变体音色。
3. **响度未逐文件归一**（见 §6）。短促的点击类音效峰值已接近满刻度，无法再提升，只能靠压低其它事件来缩小差距。
4. **没有经过人耳试听**。全部音频只做了测量校验（采样率 / 位深 / 削波 / 响度 / 循环接缝），合成音色的主观听感需要试听后再调。
5. **`calm` 情绪未接入导演**。歌单已配，但当前没有玩法态会选它。
6. **WAV 导入用 Godot 缺省参数**（有损压缩）。短音效可接受；需要无损时改 `.import` 的压缩模式后重新导入。
7. **雨声循环标记在运行时设置**。`.import` 里 `loop=false`，引擎起播循环通道时把流对象标成循环，所以导入参数不影响功能。

## 9. 测试与门禁

| 件 | 内容 |
|---|---|
| `godot/tests/unit/test_audio.gd` | 既有 9 例，保持全绿 |
| `godot/tests/unit/test_audio_system.gd` | 34 例：总线布局装载与项目挂载、分总线隔离、数值基线倍率、设置键驱动、空间冷却去重、前缀冷却与增益、通用回退、3D 裁剪与衰减、3D 声部复位、满员抢占、音高抖动、BGM 轮播 / 留白 / 首曲延迟 / 交叉淡化 / 淡入到位 / 闪避、循环通道、天气驱动雨声、门开关与放置音、攻击反馈、环境音导演、鸟鸣、情绪策略、脚步节奏、水花与划水、挖掘节奏、进食喝水、开关界面音、界面按钮点击音 |
| `godot/tests/unit/test_audio_world.gd` | 17 例，真实世界 + vanilla 曲库：清单登记、进世界自动响 BGM、昼夜切换换情绪、脚步、挖掘敲击、进食、喝水、水花、缓步入水不溅、拉弓放箭、盾挡与受击、开关箱子、菜单按钮、攻击命中、雨循环与雷声、生物环境音、划水 |
| `godot/tests/unit/test_pad_touch_hud_e2e.gd`（`test_07`） | 设置页几何：触屏皮肤在 320×240 / 341×256 / 384×240 / 426×240 四种画布下全部控件落在安全区且互不重叠，桌面皮肤在 341×256 / 426×240 下落在画布内且互不重叠 |
| `godot/tests/unit/test_play_scene.gd`（`test_play_scene_audio`） | 真实入口场景 `app/play.tscn` + vanilla：music / sfx / voice 总线存在、进世界即定情绪、首曲延迟到点起播（Ogg Vorbis、走 music 总线）、挖掘出敲击声、走路出脚步声 |
| `test/mc-engine/vanilla-sounds.test.js` | 清单结构与引用、`.import` 配对、无游离文件、材质音效族、`manifest.sounds`、情绪歌单、WAV 规格与零满刻度采样，外加一条用构造缓冲区证明检测器会报错的自检 |

`vanilla-sounds.test.js` 的削波检查做过一次对真实素材的验证：临时去掉受击音的转码余量重新烘焙，门禁失败并指出 `sounds/cc0/impactsoft_heavy.wav 有 35 个满刻度采样`；恢复后重新烘焙，门禁通过。

## 10. 顺带修复的数据缺陷

vanilla 盾的物品定义原来没有 `shield` 标签（`"tags": []`），而引擎的 `_is_shield_stack()` 只认这个标签，于是 `_shield_slot()` 恒为 −1，**原版盾牌在游戏里无法格挡**，盾挡音效也永远不会响。集成测试 `test_shield_block_and_hurt` 首次在真实数据上跑时暴露了这一点。修在数据源头：`tools/bake-vanilla-blocks.mjs` 的盾条目补 `tags: ['shield']`，重烘后物品表只有这一处变化。
