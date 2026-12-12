shader_type spatial;

render_mode unshaded, blend_mix, depth_draw_opaque, cull_disabled;

uniform sampler2D atlas : source_color, filter_nearest, repeat_enable;
uniform float sky_factor : hint_range(0.0, 1.0) = 1.0;

uniform vec4 tint_colors[8];
uniform int tint_count = 0;

uniform vec4 water_anim = vec4(0.0);
uniform float water_frame = 0.0;

uniform float translucent_alpha = 1.0;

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
	int kind = int(floor(COLOR.a * 8.0 + 0.5));
	if (kind > 0 && kind < tint_count) {
		col *= tint_colors[kind].rgb;
	}
	float a_src = UV2.x;
	if (a_src <= 0.0) {
		a_src = translucent_alpha;
	}
	ALBEDO = col * light;
	ALPHA = tex.a * a_src;
}
