shader_type spatial;
// chunk_material.gdshader — W1-01 顶点契约配套材质（internal 层）
// 光照全在顶点色：最终光 = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b
// W5-01：render_mode unshaded —— 光照全部烘焙在顶点色，场景灯不参与（无灯场景不再渲染成全黑）
render_mode unshaded;
// COLOR = (block_light/15, sky_light/15, ao, tint)；atlas = 256×256、16×16 格（占位图集 / 票 R2-02 真实图集同构，
// 格数由 UV 换算承担，shader 不感知）
uniform sampler2D atlas : source_color, filter_nearest, repeat_enable;
uniform float sky_factor : hint_range(0.0, 1.0) = 1.0;
// 票 R2-02：tint 色（COLOR.a > 0.5 的格乘此色；包经材质缝写，缺省白 = 不着色）+ 透明裁切阈值
// （树叶 / 玻璃 / 花草贴图 alpha < 阈值的像素丢弃；不透明像素 alpha = 1 不受影响）
uniform vec4 tint_color : source_color = vec4(1.0);
uniform float alpha_scissor : hint_range(0.0, 1.0) = 0.5;

void fragment() {
	vec4 tex = texture(atlas, UV);
	float light = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b;
	vec3 col = tex.rgb;
	if (COLOR.a > 0.5) {
		col *= tint_color.rgb;
	}
	ALBEDO = col * light;
	ALPHA = tex.a;
	ALPHA_SCISSOR_THRESHOLD = alpha_scissor;
}
