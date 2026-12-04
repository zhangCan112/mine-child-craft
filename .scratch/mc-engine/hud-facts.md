# HUD facts（desktop）

## 结论（票 W4-01 契约 1；实测 2026-12-04，Godot 4.7.2 桌面 GL 兼容 / RTX 5060 Ti）
- **采用**：`stretch = false` + `container.scale = s / r` + `viewport.size = floor(W/s)×floor(H/s)`
  （hud_root.gd 恒走此路）。属性名：`stretch`（默认 false）、`stretch_shrink`（默认 1）、
  `scale`（默认 (1,1)）、`canvas_item_default_texture_filter`（Viewport，已设 NEAREST）、
  `window_get_size()`。
- **偏差记票尾**：plan §1.5 原定"s/r 整数优先 stretch + stretch_shrink"；桌面 hud-shot 实测
  stretch_shrink 路径在非整除窗口（1280/3 = 426.67）下出现相邻画布像素线性插值（快捷栏槽内
  噪声贴图逐像素断言 ~47% 失配，MISM 诊断 shot = 相邻两画布像素的中间值）；而 facts 抓图
  scale 路径（含 2.5 非整倍）红块边缘中间色 0 种 → scale 路径纯色无插值，恒用之。
- **像素纯度（SP-6 桌面代理）**：scale = 2.5 红块边缘中间色 **0 种** ⇒ 纯色无插值（是）。
- **headless 可否截图**：否（`RenderingServer` dummy，`texture_2d_get` 为 null → get_image()
  返回空）——见 hud-facts-headless.md；截图断言一律桌面非 headless。
- 记录偏差：facts 抓图首测把清屏灰 (0.298,0.298,0.298) 误判为"中间色"，已修 is_bg 阈值
  （0.3 灰 = 背景）后复测，上表为复测真实输出。

## SubViewportContainer 属性（默认值）
- oversampling_with_scale = 0
- texture_filter = 0
- custom_minimum_size = (0.0, 0.0)
- custom_maximum_size = (-1.0, -1.0)
- propagate_maximum_size = true
- size = (0.0, 0.0)
- scale = (1.0, 1.0)
- size_flags_horizontal = 1
- size_flags_vertical = 1
- size_flags_stretch_ratio = 1.0
- offset_transform_scale = (1.0, 1.0)
- mouse_filter = 1
- stretch = false
- stretch_shrink = 1
## SubViewport 属性（默认值）
- scaling_3d_scale = 1.0
- anisotropic_filtering_level = 2
- canvas_item_default_texture_filter = 1
- sdf_oversize = 1
- sdf_scale = 1
- positional_shadow_atlas_size = 2048
- size = (512, 512)
- size_2d_override = (0, 0)
- size_2d_override_stretch = false

## DisplayServer 相关
- get_name() = Windows
- window_get_size() = (1280, 720)

## 抓图（desktop）
- root 图像尺寸 = (1280, 720)，非空 = true
- scale2.5：边缘列颜色 2；中间色 0 种 []
- shrink3：边缘列颜色 1；中间色 0 种 []
- 结论：红块边缘中间色见上；SP-6 桌面代理判定 = 中间色 0 ⇒ 像素纯色无插值
