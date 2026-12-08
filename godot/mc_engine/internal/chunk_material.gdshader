shader_type spatial;
// chunk_material.gdshader — W1-01 顶点契约配套材质（internal 层）
// 光照全在顶点色：最终光 = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b
// W5-01：render_mode unshaded —— 光照全部烘焙在顶点色，场景灯不参与（无灯场景不再渲染成全黑）
render_mode unshaded;
// COLOR = (block_light/15, sky_light/15, ao, tint)；atlas = 256×256、16×16 格（占位图集 / 票 R2-02 真实图集同构，
// 格数由 UV 换算承担，shader 不感知）
uniform sampler2D atlas : source_color, filter_nearest, repeat_enable;
uniform float sky_factor : hint_range(0.0, 1.0) = 1.0;
// 票 R2-08 ②：群系着色 —— COLOR.a = 着色类 / 8（0 不着色、1 grass、2 foliage、3 water…；Godot 顶点色按 8 位落 mesh，
// 故 a 只存类号、色值住本 uniform：tint_colors[类号]，有效项数 tint_count；tint_count = 0 = 不着色）。
// 旧口径 a = 1.0（R2-02 的 tint 标志）→ 类号 8 ≥ tint_count → 不着色。R2-02 的 tint_color uniform 已删除。
uniform vec4 tint_colors[8];
uniform int tint_count = 0;
// alpha_scissor：透明裁切阈值（树叶 / 玻璃 / 花草贴图 alpha < 阈值的像素丢弃；不透明像素 alpha = 1 不受影响）
uniform float alpha_scissor : hint_range(0.0, 1.0) = 0.5;
// 票 R2-08 ①：水面动画 —— 图集内全部帧（第 k 帧格 = 首帧格 + (k % cols, k / cols) 格偏移），片元 UV 落在首帧格内时偏移到当前帧格。
// water_anim = (首帧格左上 u, 左上 v, 单格归一化边长, 帧布局列数)；边长 0 = 无水动画（缺省）。water_frame = 当前帧（包按 Mc.clock 写，暂停即停）。
uniform vec4 water_anim = vec4(0.0);
uniform float water_frame = 0.0;
// 票 G-02 契约 ③：距离雾走 Environment 深度雾——桌面实测 gl_compatibility 下本自定义 unshaded 着色器自动吃到环境雾
//（与片元手动 smoothstep 雾同机位截图一致，见工单实测记录），故不声明 fog_disabled、不另设雾 uniform。

void fragment() {
	vec2 uv = UV;
	if (water_anim.z > 0.0) {
		vec2 rel = UV - water_anim.xy;
		if (rel.x >= 0.0 && rel.y >= 0.0 && rel.x < water_anim.z && rel.y < water_anim.z) {
			float fcol = water_frame - water_anim.w * floor(water_frame / water_anim.w);
			float frow = floor(water_frame / water_anim.w);
			uv = water_anim.xy + vec2(fcol, frow) * water_anim.z + rel;
		}
	}
	vec4 tex = texture(atlas, uv);
	float light = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b;
	vec3 col = tex.rgb;
	// 顶点色 a 解码类号：floor(a·8 + 0.5)（8 位量化 32/255 → 1、96/255 → 3 精确还原）；0 或 ≥ tint_count → 不着色
	int kind = int(floor(COLOR.a * 8.0 + 0.5));
	if (kind > 0 && kind < tint_count) {
		col *= tint_colors[kind].rgb;
	}
	ALBEDO = col * light;
	ALPHA = tex.a;
	ALPHA_SCISSOR_THRESHOLD = alpha_scissor;
}
