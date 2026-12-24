export const noiseGlsl = /* glsl */ `
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float vfbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }`

/** The same family of noise, repeating every `per` cells so baked textures tile. */
export const tileGlsl = /* glsl */ `
${noiseGlsl}
float tn(vec2 p, float per) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define C(o) h21(mod(i + o, per) + per * 1.7)
  return mix(mix(C(vec2(0)), C(vec2(1, 0)), f.x), mix(C(vec2(0, 1)), C(vec2(1, 1)), f.x), f.y);
}
float tfbm(vec2 uv, float per, int oct) {
  float a = 0.5, s = 0.0, n = 0.0;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * tn(uv * per, per); n += a; per *= 2.0; a *= 0.5; }
  return s / n;
}
/** Distance to the nearest and second nearest cell point, and the cell's id. */
vec3 cells(vec2 uv, float per) {
  vec2 p = uv * per, i = floor(p), f = fract(p); vec3 r = vec3(9.0, 9.0, 0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), id = mod(i + g, per);
    vec2 d = g + h22(id + 3.1) - f; float l = dot(d, d);
    if (l < r.x) r = vec3(l, r.x, h21(id + 9.7)); else if (l < r.y) r.y = l;
  }
  return vec3(sqrt(r.xy), r.z);
}`
