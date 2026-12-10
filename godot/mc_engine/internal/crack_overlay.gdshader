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
