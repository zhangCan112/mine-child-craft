shader_type spatial;
render_mode depth_draw_never, cull_disabled, unshaded, fog_disabled;

uniform float cloud_offset = 0.0;
uniform float cloud_scale = 12.0;
uniform float cloud_opacity = 0.8;
uniform float day_factor = 1.0;

varying vec3 v_world;

void vertex() {
	v_world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21) + vec2(56.7, 27.3));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

void fragment() {
	vec2 xz = v_world.xz + vec2(cloud_offset, 0.0);
	vec2 cell = floor(xz / max(cloud_scale, 0.001));
	float blocky = step(0.55, hash21(cell));
	vec3 tint = mix(vec3(0.3, 0.34, 0.45), vec3(1.0), day_factor);
	ALBEDO = tint;
	ALPHA = blocky * cloud_opacity;
}
