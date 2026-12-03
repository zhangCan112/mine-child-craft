shader_type spatial;
// chunk_material.gdshader — W1-01 顶点契约配套材质（internal 层）
// 光照全在顶点色：最终光 = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b
// COLOR = (block_light/15, sky_light/15, ao, tint)；atlas = 256×256、16×16 格程序化占位图
uniform sampler2D atlas : source_color, filter_nearest, repeat_enable;
uniform float sky_factor : hint_range(0.0, 1.0) = 1.0;

void fragment() {
	float light = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b;
	ALBEDO = texture(atlas, UV).rgb * light;
}
