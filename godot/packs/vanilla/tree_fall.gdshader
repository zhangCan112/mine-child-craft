shader_type spatial;

render_mode unshaded;

uniform sampler2D atlas : source_color, filter_nearest, repeat_enable;
uniform float sky_factor : hint_range(0.0, 1.0) = 1.0;
uniform float night_vision : hint_range(0.0, 1.0) = 0.0;
uniform float ambient_light : hint_range(0.0, 1.0) = 0.0;
uniform float fade : hint_range(0.0, 1.0) = 0.0;
uniform vec3 biome_org = vec3(0.0);

uniform vec4 tint_colors[8];
uniform int tint_count = 0;

uniform sampler2D biome_lut : filter_nearest, repeat_disable;

uniform float alpha_scissor : hint_range(0.0, 1.0) = 0.5;

varying vec3 v_grass;
varying vec3 v_foliage;
varying vec3 v_water;

vec4 lut_fetch(int slot, int part) {
	int tp = slot * 4 + part;
	return texelFetch(biome_lut, ivec2(tp - ((tp >> 6) << 6), tp >> 6), 0);
}

void vertex() {
	vec3 g = tint_colors[1].rgb;
	vec3 f = tint_colors[2].rgb;
	vec3 w = tint_colors[3].rgb;
	int kind = int(floor(COLOR.a * 8.0 + 0.5));
	if (kind > 0 && kind < 4 && tint_count > 0) {
		ivec3 sc = ivec3(round(biome_org / 16.0));
		int key = ((sc.x & 255) << 16) | ((sc.z & 255) << 8) | (sc.y & 255);
		int slot = int((uint(key) * 2654435761u) >> 20u);
		vec3 want = vec3(float((key >> 16) & 255), float((key >> 8) & 255), float(key & 255)) / 255.0;
		for (int p = 0; p < 16; p++) {
			vec4 k = lut_fetch(slot, 0);
			if (k.a < 0.5) {
				break;
			}
			if (abs(k.r - want.r) < 0.002 && abs(k.g - want.g) < 0.002 && abs(k.b - want.b) < 0.002) {
				g = lut_fetch(slot, 1).rgb;
				f = lut_fetch(slot, 2).rgb;
				w = lut_fetch(slot, 3).rgb;
				break;
			}
			slot = (slot + 1) & 4095;
		}
	}
	v_grass = g;
	v_foliage = f;
	v_water = w;
}

void fragment() {
	vec4 tex = texture(atlas, UV);
	float light = max(max(max(COLOR.r, COLOR.g * sky_factor) * COLOR.b, night_vision), ambient_light);
	vec3 col = tex.rgb;
	int kind = int(floor(COLOR.a * 8.0 + 0.5));
	if (kind > 0 && kind < tint_count) {
		if (kind == 1) {
			col *= v_grass;
		} else if (kind == 2) {
			col *= v_foliage;
		} else if (kind == 3) {
			col *= v_water;
		} else {
			col *= tint_colors[kind].rgb;
		}
	}
	if (tex.a < alpha_scissor) {
		discard;
	}
	ALBEDO = col * light;
	ALPHA = tex.a * (1.0 - fade);
}
