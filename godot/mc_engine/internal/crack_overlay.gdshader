// crack_overlay.gdshader — internal 破坏裂纹覆盖着色器（票 W2-04 契约 4）
// uniform crack_stage = 当前裂纹阶段；stages = 阶段总数；crack_tex = 程序化噪声灰度图
//（每像素一个 0..1 随机值）；可见像素 = noise × stages ≤ crack_stage，随阶段号递增扩散。
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, shadows_disabled;

uniform int crack_stage = 0;
uniform int stages = 10;
uniform sampler2D crack_tex : filter_nearest, repeat_disable;

void fragment() {
	float n = texture(crack_tex, UV).r;
	if (n * float(stages) > float(crack_stage)) {
		discard;
	}
	ALBEDO = vec3(0.02, 0.02, 0.02);
	ALPHA = 0.9;
}
