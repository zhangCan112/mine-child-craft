shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, shadows_disabled;

uniform int crack_stage = 0;
uniform int stages = 10;
uniform int frames = 0;
uniform sampler2D crack_tex : filter_nearest, repeat_disable;

void fragment() {
	vec4 tex = texture(crack_tex, UV);
	if (frames > 0) {
		int f = clamp(crack_stage - 1, 0, frames - 1);
		tex = texture(crack_tex, vec2((float(f) + UV.x) / float(frames), UV.y));
		if (tex.a < 0.5) {
			discard;
		}
	} else if (tex.r * float(stages) > float(crack_stage)) {
		discard;
	}
	ALBEDO = vec3(0.02, 0.02, 0.02);
	ALPHA = 0.9;
}
