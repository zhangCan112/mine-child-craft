shader_type spatial;
render_mode depth_draw_never, cull_disabled, unshaded, fog_disabled, shadows_disabled;

uniform vec3 day_color = vec3(0.47, 0.65, 1.0);
uniform vec3 night_color = vec3(0.04, 0.08, 0.19);
uniform vec3 sunset_color = vec3(1.0, 0.55, 0.31);
uniform float sun_angle = 0.0;
uniform float moon_phase = 0.0;
uniform float day_factor = 1.0;
uniform vec2 star_seed = vec2(1.0, 1.0);

varying vec3 v_dir;

void vertex() {
	v_dir = VERTEX;
}

float hash31(vec3 p) {
	p = fract(p * 0.1031 + vec3(star_seed.x, star_seed.y, star_seed.x * 0.113));
	p += dot(p, p.zyx + 31.32);
	return fract((p.x + p.y) * p.z);
}

void fragment() {
	vec3 dir = normalize(v_dir);
	float sun_r = cos(sun_angle);
	float sun_y = sin(sun_angle);
	vec3 sun_dir = vec3(sun_r, sun_y, 0.0);
	float horizon = pow(1.0 - clamp(dir.y, 0.0, 1.0), 3.0);
	vec3 zenith = mix(night_color, day_color, day_factor);
	float sunset_w = clamp(1.0 - abs(sun_y) * 4.0, 0.0, 1.0);
	sunset_w *= sunset_w;
	float az = clamp(dir.x * sign(sun_dir.x), 0.0, 1.0);
	float flat_band = clamp(1.0 - abs(dir.y), 0.0, 1.0);
	sunset_w *= flat_band * (0.35 + 0.65 * az) * day_factor;
	vec3 horizon_col = mix(zenith, sunset_color, sunset_w);
	vec3 col = mix(zenith, horizon_col, horizon);
	float sd = dot(dir, sun_dir);
	float disk = smoothstep(0.99955, 0.99985, sd);
	float glow = pow(max(sd, 0.0), 150.0) * 0.4;
	vec3 sun_col = vec3(1.0, 0.96, 0.85);
	col = mix(col, sun_col, disk * day_factor);
	col += sun_col * glow * day_factor;
	vec3 moon_dir = vec3(-sun_r, -sun_y, 0.0);
	float md = dot(dir, moon_dir);
	float ang_r = 0.032;
	float ang = acos(clamp(md, -1.0, 1.0));
	float ph = clamp(moon_phase, 0.0, 7.0);
	float sep = (ph <= 4.0 ? ph : 8.0 - ph) * ang_r * 0.5;
	float side = ph <= 4.0 ? 1.0 : -1.0;
	vec3 tdir = normalize(cross(vec3(0.0, 0.0, 1.0), moon_dir));
	float t = dot(dir, tdir);
	float u = dot(dir, normalize(cross(moon_dir, tdir)));
	float d1 = length(vec2(t - side * sep, u));
	float d2 = length(vec2(t + side * sep, u));
	float moon = (1.0 - smoothstep(ang_r * 0.85, ang_r, d1))
		* (1.0 - smoothstep(ang_r * 0.85, ang_r, d2)) * step(0.0001, md);
	float night_w = clamp((1.0 - day_factor) * 2.0, 0.0, 1.0);
	col = mix(col, vec3(0.92, 0.92, 0.88), moon * night_w);
	float night = 1.0 - day_factor;
	vec3 sp = dir * 90.0 + vec3(star_seed.x, star_seed.y, 0.0);
	vec3 cell = floor(sp);
	vec3 fp = fract(sp);
	vec3 spoint = vec3(hash31(cell), hash31(cell + 7.31), hash31(cell + 13.7));
	float star_d = length(fp - spoint);
	float star = (1.0 - smoothstep(0.0, 0.08, star_d)) * step(0.8, hash31(cell + 3.3));
	col += vec3(1.0, 1.0, 0.9) * star * clamp(night * 2.0, 0.0, 1.0);
	ALBEDO = col;
}
