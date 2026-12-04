# HUD facts（headless）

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
- get_name() = headless
- window_get_size() = (0, 0)

## 抓图（headless）
- root.get_texture().get_image() = null（RenderingServer dummy，texture_2d_get null）
- headless 结论：不可截图 → 截图断言一律走桌面非 headless（plan §4.9 实测复核）
