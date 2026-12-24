import * as THREE from 'three'
import { type Steps, until } from '../core/steps'
import { noiseGlsl, tileGlsl } from './glsl'

/**
 * Every surface in the game is painted by the graphics card at start-up: nothing to download, and any resolution.
 * Each recipe fills in colour `c`, height `h` (turned into a normal map), roughness `r` and metalness `m`.
 */
const recipes = {
  /** Enamelled laboratory wall panels: seams, rivets, chipped paint, rust weeping from the joints. 4.5 m a tile. */
  panel: /* glsl */ `
    vec2 g = uv * vec2(3.0, 2.0), cell = mod(floor(g), vec2(3.0, 2.0)), f = fract(g);
    vec2 e = min(f, 1.0 - f) / vec2(3.0, 2.0);
    float edge = min(e.x, e.y);
    float seam = smoothstep(0.0018, 0.005, edge);
    float id = h21(cell + 4.0);
    vec2 rv = abs(fract(g * vec2(6.0, 5.0)) - 0.5) / vec2(18.0, 10.0);
    float rivet = (1.0 - smoothstep(0.0028, 0.0045, length(rv))) * step(edge, 0.020) * step(0.008, edge);
    float big = tfbm(uv, 6.0, 5), fine = tfbm(uv + 0.37, 36.0, 4), streak = tn(vec2(uv.x * 140.0, uv.y * 4.0), 140.0);
    float near = 1.0 - smoothstep(0.0, 0.07, edge);
    float chip = smoothstep(0.625, 0.655, big * 0.62 + fine * 0.30 + near * 0.13);
    float rust = smoothstep(0.42, 0.85, streak * 0.7 + near * 0.35 + big * 0.25 - f.y * 0.18) * 0.75;
    float grime = tfbm(uv + 0.71, 6.0, 5);
    vec3 paint = mix(vec3(0.255, 0.290, 0.275), vec3(0.330, 0.355, 0.330), id) * (0.72 + grime * 0.55);
    paint = mix(paint, vec3(0.17, 0.095, 0.045), rust * 0.62);
    vec3 bare = mix(vec3(0.145, 0.072, 0.036), vec3(0.20, 0.19, 0.18), smoothstep(0.42, 0.62, fine));
    c = mix(paint, bare, chip); c *= mix(0.30, 1.0, seam); c = mix(c, vec3(0.24, 0.23, 0.21), rivet * 0.6);
    h = seam * 0.5 + rivet * 0.35 - chip * 0.10 + fine * 0.05 + tn(uv * 3.0, 3.0) * 0.10;
    r = mix(0.46 + grime * 0.28, 0.80, max(chip, rust * 0.7)); m = chip * smoothstep(0.42, 0.62, fine) * 0.8;`,
  /** Structural steel: brushed, stained, with islands of rust. 2 m a tile. */
  steel: /* glsl */ `
    float big = tfbm(uv, 5.0, 5), fine = tfbm(uv + 0.2, 40.0, 3), brush = tn(uv * vec2(220.0, 12.0), 220.0);
    float rust = smoothstep(0.50, 0.66, big + (fine - 0.5) * 0.35);
    float pit = smoothstep(0.62, 0.75, tfbm(uv + 0.5, 48.0, 2));
    vec3 metal = vec3(0.155, 0.160, 0.165) * (0.75 + brush * 0.35 + big * 0.2);
    vec3 ox = mix(vec3(0.115, 0.050, 0.022), vec3(0.265, 0.120, 0.045), fine);
    c = mix(metal, ox, rust * 0.88);
    h = brush * 0.03 + rust * (0.12 + fine * 0.25) - pit * 0.12;
    r = mix(0.38 + brush * 0.16 + big * 0.12, 0.90, rust); m = mix(0.92, 0.08, rust);`,
  /** Poured concrete with formwork lines, stains and hairline cracks. 4 m a tile. */
  concrete: /* glsl */ `
    float big = tfbm(uv, 3.0, 6), fine = tfbm(uv + 0.3, 32.0, 4);
    vec3 v = cells(uv + (vec2(tn(uv * 8.0, 8.0), tn(uv * 8.0 + 3.0, 8.0)) - 0.5) * 0.09, 5.0);
    float crack = (1.0 - smoothstep(0.0, 0.022, v.y - v.x)) * smoothstep(0.42, 0.62, tfbm(uv + 0.8, 4.0, 3));
    float pits = smoothstep(0.70, 0.78, tn(uv * 90.0, 90.0)) * 0.6;
    float board = smoothstep(0.0, 0.006, abs(fract(uv.y * 4.0) - 0.5) * 0.25);
    float stain = smoothstep(0.45, 0.8, tn(vec2(uv.x * 40.0, uv.y * 2.0), 40.0) * 0.6 + big * 0.5);
    c = mix(vec3(0.165, 0.165, 0.158), vec3(0.265, 0.262, 0.248), big) * (0.82 + fine * 0.35);
    c *= 1.0 - stain * 0.42; c *= 1.0 - crack * 0.75; c *= 0.82 + board * 0.18;
    h = big * 0.35 + fine * 0.10 - crack * 0.5 - pits * 0.18 + board * 0.10;
    r = 0.80 + fine * 0.18 - stain * 0.25; m = 0.0;`,
  /** Sealed laboratory floor: square tiles, some lifted, some cracked. 4 m a tile. */
  floor: /* glsl */ `
    vec2 g = uv * 5.0, cell = floor(g), f = fract(g);
    float id = h21(mod(cell, 5.0) + 2.0), edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float gap = smoothstep(0.012, 0.030, edge);
    float big = tfbm(uv, 4.0, 6), fine = tfbm(uv + 0.6, 36.0, 4);
    vec3 v = cells(uv + (vec2(tn(uv * 12.0, 12.0), tn(uv * 12.0 + 5.0, 12.0)) - 0.5) * 0.05, 9.0);
    float crack = (1.0 - smoothstep(0.0, 0.030, v.y - v.x)) * step(0.62, id);
    float scuff = smoothstep(0.55, 0.85, tn(uv * vec2(14.0, 120.0), 120.0) * 0.6 + fine * 0.5);
    c = mix(vec3(0.105, 0.120, 0.122), vec3(0.195, 0.212, 0.208), id * 0.55 + big * 0.45);
    c = mix(c, vec3(0.115, 0.082, 0.055), smoothstep(0.50, 0.78, big) * 0.55);
    c *= mix(0.22, 1.0, gap); c *= 1.0 - crack * 0.6; c += scuff * 0.022;
    h = gap * 0.45 + (h21(cell + 8.0) - 0.5) * 0.10 * gap - crack * 0.30 + fine * 0.05;
    r = 0.40 + big * 0.30 + fine * 0.15 + (1.0 - gap) * 0.3; m = 0.0;`,
  /** The robot's enamel: warm white, hand-worn, chipped to primer and steel. 1 m a tile. */
  enamel: /* glsl */ `
    float big = tfbm(uv, 5.0, 5), fine = tfbm(uv + 0.45, 36.0, 4);
    float scratch = 0.0;
    for (int i = 0; i < 3; i++) { float a = 0.5 + float(i) * 1.1; vec2 q = vec2(uv.x * cos(a) - uv.y * sin(a), uv.x * sin(a) + uv.y * cos(a));
      scratch = max(scratch, smoothstep(0.93, 0.985, vnoise(q * vec2(7.0, 260.0) + float(i) * 31.0)) * smoothstep(0.45, 0.7, vnoise(q * 9.0 + float(i) * 7.0))); }
    float chip = smoothstep(0.665, 0.69, big * 0.7 + fine * 0.36);
    float rim = smoothstep(0.635, 0.665, big * 0.7 + fine * 0.36) - chip;
    float soot = tfbm(uv + 0.15, 7.0, 5);
    c = vec3(0.640, 0.590, 0.495) * (0.80 + soot * 0.32);
    c = mix(c, vec3(0.30, 0.21, 0.13), smoothstep(0.55, 0.85, soot) * 0.45);
    c = mix(c, vec3(0.42, 0.13, 0.06), rim * 0.8); c = mix(c, vec3(0.17, 0.155, 0.145), chip); c = mix(c, vec3(0.34, 0.32, 0.29), scratch * 0.55);
    h = -chip * 0.22 - scratch * 0.10 + fine * 0.035;
    r = mix(0.40 + soot * 0.26, 0.55, chip); m = chip * 0.75 + scratch * 0.25;`,
  /** Paint on something large that was looked after: rain has run down it, and only here and there a flake is missing. 3 m a tile. */
  paint: /* glsl */ `
    float big = tfbm(uv, 3.0, 5), fine = tfbm(uv + 0.45, 60.0, 3), run = tfbm(vec2(uv.x * 9.0, uv.y), 3.0, 4), thin = tfbm(vec2(uv.x * 26.0, uv.y * 2.0) + 0.3, 3.0, 3);
    float chip = smoothstep(0.695, 0.71, big * 0.62 + fine * 0.44), rim = smoothstep(0.672, 0.695, big * 0.62 + fine * 0.44) - chip;
    c = vec3(0.640, 0.594, 0.512) * (0.88 + big * 0.20 + fine * 0.05);
    c = mix(c, vec3(0.36, 0.275, 0.19), smoothstep(0.50, 0.82, run) * 0.40 + smoothstep(0.56, 0.80, thin) * 0.16);
    c = mix(c, vec3(0.40, 0.17, 0.09), rim * 0.55); c = mix(c, vec3(0.20, 0.18, 0.165), chip * 0.9);
    h = -chip * 0.16 + fine * 0.02 + big * 0.05; r = 0.36 + run * 0.26 + chip * 0.1; m = chip * 0.6;`,
  /** Rubber, cable sleeves, dull plastic. 1 m a tile. */
  rubber: /* glsl */ `
    float big = tfbm(uv, 6.0, 5), fine = tfbm(uv + 0.45, 48.0, 3);
    c = vec3(0.030, 0.031, 0.033) * (0.7 + big * 0.8); c = mix(c, vec3(0.13, 0.115, 0.095), smoothstep(0.52, 0.80, big + fine * 0.2 - 0.05) * 0.5);
    h = fine * 0.15; r = 0.62 + big * 0.28; m = 0.0;`,
  /** Moss and small leaves, for where the outside gets in. 1.5 m a tile. */
  moss: /* glsl */ `
    vec3 a = cells(uv, 26.0), b = cells(uv + 0.31, 54.0); float big = tfbm(uv, 5.0, 5);
    float leaf = 1.0 - smoothstep(0.1, 0.75, a.x), small = 1.0 - smoothstep(0.1, 0.7, b.x);
    c = mix(vec3(0.030, 0.052, 0.018), vec3(0.120, 0.155, 0.045), leaf * 0.6 + small * 0.4) * (0.55 + a.z * 0.7 + big * 0.35);
    h = leaf * 0.7 + small * 0.35 + big * 0.4; r = 0.88; m = 0.0;`,
  /** Old flagstones: worn round at the edges, moss in the joints, lichen in pale rings. 4 m a tile. */
  /** A street that has been patched too often: stones in tar, cracks, darker squares where pipes were mended. 4 m a tile. */
  asphalt: /* glsl */ `
    float big = tfbm(uv, 3.0, 6), fine = tfbm(uv + 0.4, 64.0, 3);
    vec3 s = cells(uv, 120.0); float stone = smoothstep(0.55, 0.20, s.x);
    vec3 v = cells(uv + (vec2(tn(uv * 9.0, 9.0), tn(uv * 9.0 + 4.0, 9.0)) - 0.5) * 0.10, 4.0), w = cells(uv + (vec2(tn(uv * 24.0, 24.0), tn(uv * 24.0 + 9.0, 24.0)) - 0.5) * 0.04, 15.0);
    float crack = (1.0 - smoothstep(0.0, 0.020, v.y - v.x)) * smoothstep(0.40, 0.55, tfbm(uv + 0.7, 4.0, 3)), net = (1.0 - smoothstep(0.0, 0.05, w.y - w.x)) * smoothstep(0.56, 0.66, big);
    vec2 q = abs(uv - vec2(0.62, 0.36)) - vec2(0.21, 0.13) + (tn(uv * 40.0, 40.0) - 0.5) * 0.008; float patch_ = smoothstep(0.004, -0.004, max(q.x, q.y)), seam = smoothstep(0.010, 0.002, abs(max(q.x, q.y)));
    c = mix(vec3(0.060, 0.062, 0.066), vec3(0.108, 0.106, 0.104), big) * (0.62 + stone * 0.55 * (0.4 + s.z)) * (0.8 + fine * 0.4);
    c = mix(c, vec3(0.045, 0.046, 0.050) * (0.8 + stone * 0.3), patch_ * 0.75); c *= 1.0 - max(crack, net * 0.8) * 0.75; c *= 1.0 - seam * 0.5;
    h = stone * 0.20 + big * 0.30 - max(crack, net * 0.7) * 0.5 + patch_ * 0.10 - seam * 0.12;
    r = 0.70 + fine * 0.18 - patch_ * 0.10; m = 0.0;`,
  paving: /* glsl */ `
    vec2 w = uv + (vec2(tn(uv * 20.0, 20.0), tn(uv * 20.0 + 7.0, 20.0)) - 0.5) * 0.006;
    vec2 g = w * vec2(4.0, 6.0); float row = mod(floor(g.y), 6.0); g.x += row * 0.37 + h21(vec2(row, 5.0)) * 0.6;
    vec2 cell = vec2(mod(floor(g.x), 4.0), row), f = fract(g), e = min(f, 1.0 - f) / vec2(4.0, 6.0);
    float id = h21(cell + 11.0), edge = min(e.x, e.y), big = tfbm(uv, 4.0, 6), fine = tfbm(uv + 0.6, 36.0, 4);
    float gap = smoothstep(0.0016, 0.0075, edge + (fine - 0.5) * 0.003);
    vec3 v = cells(uv + (vec2(tn(uv * 11.0, 11.0), tn(uv * 11.0 + 5.0, 11.0)) - 0.5) * 0.06, 7.0);
    float crack = (1.0 - smoothstep(0.0, 0.028, v.y - v.x)) * step(0.66, id);
    vec3 l = cells(uv + (fine - 0.5) * 0.03, 13.0); float lichen = smoothstep(0.42, 0.30, l.x) * step(0.80, l.z) * smoothstep(0.3, 0.6, fine);
    float green = smoothstep(0.50, 0.68, big + (1.0 - smoothstep(0.0, 0.03, edge)) * 0.16);
    c = mix(vec3(0.150, 0.146, 0.130), vec3(0.262, 0.250, 0.216), id * 0.6 + fine * 0.4) * (0.72 + big * 0.55);
    c = mix(c, vec3(0.36, 0.37, 0.30), lichen * 0.55); c *= 1.0 - crack * 0.6;
    c = mix(c, vec3(0.060, 0.082, 0.028) * (0.6 + fine * 0.9), green * 0.55);
    c = mix(mix(vec3(0.050, 0.060, 0.024), vec3(0.085, 0.066, 0.042), fine) * (0.6 + fine), c, gap);
    h = gap * 0.42 + (id - 0.5) * 0.14 * gap - crack * 0.25 + fine * 0.10 + green * fine * 0.12;
    r = 0.62 + big * 0.22 + fine * 0.10 + (1.0 - gap) * 0.2; m = 0.0;`,
  /** The academy's walls: lime plaster, stained by a hundred rains, coming away from the brick. 3 m a tile. */
  brick: /* glsl */ `
    vec2 g = uv * vec2(24.0, 72.0); float row = floor(g.y); g.x += mod(row, 2.0) * 0.5;
    vec2 cell = vec2(mod(floor(g.x), 24.0), mod(row, 72.0)), f = fract(g), e = min(f, 1.0 - f) / vec2(24.0, 72.0);
    float id = h21(cell + 2.0), joint = smoothstep(0.0004, 0.0017, min(e.x, e.y)), big = tfbm(uv, 3.0, 6), fine = tfbm(uv + 0.3, 40.0, 4), soot = tfbm(uv + 0.71, 5.0, 5);
    float gone = smoothstep(0.545, 0.560, big + (fine - 0.5) * 0.10), lip = smoothstep(0.520, 0.546, big + (fine - 0.5) * 0.10) - gone;
    float slip = (tfbm(uv + 0.13, 4.0, 4) - 0.5) * 2.2, run = smoothstep(0.52, 0.92, tn(vec2(uv.x * 15.0 + slip, uv.y * 1.0), 15.0) * 0.45 + tn(vec2(uv.x * 41.0 + slip * 2.0, uv.y * 2.0), 41.0) * 0.18 + soot * 0.55);
    vec3 b = mix(vec3(0.150, 0.066, 0.042), vec3(0.285, 0.135, 0.082), id) * (0.65 + fine * 0.7); b = mix(vec3(0.20, 0.185, 0.155), b, joint);
    vec3 p = mix(vec3(0.300, 0.278, 0.222), vec3(0.455, 0.425, 0.345), soot) * (0.86 + fine * 0.25); p *= 1.0 - run * 0.34; p = mix(p, vec3(0.10, 0.115, 0.055), smoothstep(0.60, 0.82, soot) * 0.5);
    c = mix(p * (1.0 - lip * 0.35), b, gone);
    h = mix(0.46 + fine * 0.07 + soot * 0.08, joint * 0.16 + fine * 0.05, gone);
    r = 0.84 + fine * 0.12 - run * 0.15; m = 0.0;`,
  /** Bark: deep ridges that split and join on their way up. 1.5 m a tile. */
  bark: /* glsl */ `
    float bend = (tfbm(uv + 0.2, 3.0, 4) - 0.5) * 0.16, a = tn(vec2(uv.x * 16.0 + bend * 16.0, uv.y * 3.0), 16.0), b = tn(vec2(uv.x * 34.0 + bend * 34.0, uv.y * 8.0), 34.0), fine = tfbm(uv + 0.5, 40.0, 4), big = tfbm(uv, 3.0, 5);
    float ridge = smoothstep(0.10, 0.75, 1.0 - abs(a * 2.0 - 1.0) * 0.75 + (b - 0.5) * 0.6), split = smoothstep(0.55, 0.25, ridge);
    c = mix(vec3(0.038, 0.030, 0.023), vec3(0.165, 0.138, 0.108), ridge) * (0.7 + fine * 0.6); c = mix(c, vec3(0.085, 0.110, 0.040), smoothstep(0.50, 0.70, big) * 0.6 * ridge);
    h = ridge * 0.9 - split * 0.2 + fine * 0.16; r = 0.92; m = 0.0;`,
  /** Boards that have stood in the rain: silver grain, open joints, a few nails. 2 m a tile, eight boards. */
  wood: /* glsl */ `
    float g = uv.y * 8.0, board = floor(g), f = fract(g), id = h21(vec2(board, 3.0)), edge = min(f, 1.0 - f) / 8.0;
    float gap = smoothstep(0.0010, 0.0040, edge), knot = tfbm(uv + vec2(id, 0.0), 5.0, 4);
    float grain = tn(vec2(uv.x * 6.0 + id * 9.0 + knot * 1.6, uv.y * 190.0), 190.0) * 0.55 + tn(vec2(uv.x * 14.0, uv.y * 90.0 + knot * 4.0), 90.0) * 0.45, fine = tfbm(uv + 0.4, 40.0, 3);
    vec2 n = vec2(abs(fract(uv.x * 2.0 + 0.5) - 0.5) / 2.0, abs(f - 0.5) / 8.0 - 0.028); float nail = 1.0 - smoothstep(0.0030, 0.0045, length(n));
    c = mix(vec3(0.110, 0.080, 0.055), vec3(0.265, 0.222, 0.172), grain) * (0.68 + id * 0.55); c = mix(c, vec3(0.215, 0.205, 0.185), smoothstep(0.42, 0.70, knot) * 0.6);
    c *= mix(0.22, 1.0, gap); c = mix(c, vec3(0.10, 0.055, 0.035), nail * 0.8);
    h = gap * 0.40 + grain * 0.22 + (id - 0.5) * 0.12 + nail * 0.05; r = 0.74 + fine * 0.2; m = 0.0;`,
  /** Ground under grass: soil, short blades and last year's leaves. 5 m a tile. */
  turf: /* glsl */ `
    float big = tfbm(uv, 4.0, 6), fine = tfbm(uv + 0.4, 60.0, 4), blade = tn(vec2(uv.x * 210.0, uv.y * 70.0), 70.0) * 0.5 + tn(vec2(uv.x * 80.0 + uv.y * 40.0, uv.y * 160.0), 40.0) * 0.5;
    vec3 l = cells(uv + (vec2(tn(uv * 40.0, 40.0), tn(uv * 40.0 + 3.0, 40.0)) - 0.5) * 0.02, 34.0); float litter = smoothstep(0.46, 0.34, l.x) * step(0.60, l.z + big * 0.25);
    c = mix(vec3(0.062, 0.046, 0.030), vec3(0.070, 0.092, 0.030), smoothstep(0.36, 0.56, big)) * (0.55 + fine * 0.8 + blade * 0.35);
    c = mix(c, mix(vec3(0.150, 0.072, 0.024), vec3(0.260, 0.165, 0.060), fract(l.z * 7.0)) * (0.7 + fine * 0.5), litter * 0.85);
    h = big * 0.4 + blade * 0.35 + fine * 0.25 + litter * 0.25; r = 0.93; m = 0.0;`,
  /** Polished stone in large slabs: dark, veined, with the scratches of ten thousand shoes. 4 m a tile. */
  marble: /* glsl */ `
    vec2 g = uv * 3.0, cell = mod(floor(g), 3.0), f = fract(g); float id = h21(cell + 6.0), edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), gap = smoothstep(0.0035, 0.0080, edge);
    vec2 q = uv + vec2(id, fract(id * 7.0)); float big = tfbm(q, 3.0, 6), fine = tfbm(uv + 0.6, 44.0, 4), warp = tfbm(q + 0.4, 5.0, 5);
    float vein = pow(1.0 - abs(warp * 2.0 - 1.0), 22.0), thin = pow(1.0 - abs(tfbm(q + 0.13, 9.0, 5) * 2.0 - 1.0), 30.0);
    float scuff = smoothstep(0.62, 0.90, tn(uv * vec2(20.0, 150.0), 150.0) * 0.6 + fine * 0.45), film = smoothstep(0.48, 0.74, tfbm(uv + 0.21, 4.0, 5));
    c = mix(vec3(0.052, 0.058, 0.060), vec3(0.108, 0.118, 0.118), big) * (0.86 + id * 0.28); c = mix(c, vec3(0.30, 0.31, 0.29), vein * 0.55 + thin * 0.30); c = mix(c, vec3(0.115, 0.110, 0.098), film * 0.35);
    c *= mix(0.30, 1.0, gap); h = gap * 0.22 + fine * 0.012; r = 0.17 + film * 0.26 + scuff * 0.10 + (1.0 - gap) * 0.5; m = 0.0;`,
  /** Office carpet in half-metre squares, laid crosswise, with old coffee in it. 2 m a tile. */
  carpet: /* glsl */ `
    vec2 g = uv * 4.0, cell = mod(floor(g), 4.0), f = fract(g); float id = h21(cell + 3.0), way = mod(cell.x + cell.y, 2.0), edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float line = way > 0.5 ? uv.x : uv.y, rib = 0.5 + 0.5 * sin(line * 6.28318 * 72.0), tuft = tn(uv * 220.0, 220.0), big = tfbm(uv, 3.0, 5), fine = tfbm(uv + 0.4, 50.0, 3);
    float stain = smoothstep(0.55, 0.64, big) * 0.7, stripe = step(0.80, tn(vec2(line * 24.0, id * 7.0), 24.0));
    c = mix(vec3(0.060, 0.072, 0.074), vec3(0.108, 0.122, 0.120), rib * 0.35 + tuft * 0.65) * (0.80 + id * 0.35); c = mix(c, vec3(0.135, 0.150, 0.142), stripe * 0.35); c = mix(c, vec3(0.070, 0.056, 0.042), stain * 0.6);
    c *= mix(0.62, 1.0, smoothstep(0.0, 0.020, edge)); h = rib * 0.16 + tuft * 0.42 + smoothstep(0.0, 0.03, edge) * 0.20; r = 0.97; m = 0.0;`,
  /** A suspended ceiling: mineral tiles in a white grid, stained where a pipe has given up. 2.4 m a tile. */
  ceiling: /* glsl */ `
    vec2 g = uv * 4.0, cell = mod(floor(g), 4.0), f = fract(g); float id = h21(cell + 9.0), edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), bar_ = 1.0 - smoothstep(0.026, 0.032, edge), lip = smoothstep(0.032, 0.060, edge);
    float big = tfbm(uv, 3.0, 6), fine = tfbm(uv + 0.3, 60.0, 3), pin = smoothstep(0.70, 0.80, tn(uv * 170.0, 170.0)); float wet = smoothstep(0.56, 0.60, big + (fine - 0.5) * 0.06), rim = smoothstep(0.54, 0.57, big + (fine - 0.5) * 0.06) - wet;
    c = vec3(0.46, 0.47, 0.44) * (0.80 + id * 0.18 + fine * 0.12); c = mix(c, vec3(0.30, 0.235, 0.15), wet * 0.45 + rim * 0.75); c *= 1.0 - pin * 0.55; c *= 0.55 + 0.45 * lip; c = mix(c, vec3(0.50, 0.52, 0.51), bar_);
    h = lip * 0.10 + bar_ * 0.35 - pin * 0.25 + fine * 0.05; r = mix(0.93, 0.45, bar_); m = 0.0;`,
  /** Brushed aluminium that is still wiped by nobody: fingerprints, dents, no rust. 2 m a tile. */
  metal: /* glsl */ `
    float brush = tn(uv * vec2(8.0, 260.0), 260.0) * 0.6 + tn(uv * vec2(20.0, 120.0) + 0.3, 120.0) * 0.4, big = tfbm(uv, 4.0, 5), fine = tfbm(uv + 0.5, 40.0, 4), hand = smoothstep(0.50, 0.82, tfbm(uv + 0.17, 7.0, 5));
    c = vec3(0.345, 0.360, 0.362) * (0.80 + brush * 0.24 + big * 0.10); c = mix(c, vec3(0.22, 0.215, 0.200), hand * 0.35); h = brush * 0.02 + big * 0.06; r = 0.32 + brush * 0.10 + hand * 0.16; m = 0.90 - hand * 0.12;`,
} as const
export type Recipe = keyof typeof recipes
/** What the laboratory is made of. Everything else can wait until it runs. */
const atOnce = new Set<Recipe>(['panel', 'steel', 'concrete', 'floor', 'enamel', 'rubber', 'moss'])
export interface Surface { map: THREE.Texture; normalMap: THREE.Texture; orm: THREE.Texture }

const vertexShader = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const fragment = (body: string) => /* glsl */ `
precision highp float; varying vec2 vUv; uniform int uPass; uniform float uTexel, uBump;
${tileGlsl}
void surface(vec2 uv, out vec3 c, out float h, out float r, out float m) { ${body} }
void main() {
  vec3 c; float h, r, m; surface(vUv, c, h, r, m);
  if (uPass == 0) { gl_FragColor = vec4(max(c, 0.0), 1.0); return; }
  if (uPass == 1) {
    vec3 k; float hx, hy, x, y; surface(vUv + vec2(uTexel, 0.0), k, hx, x, y); surface(vUv + vec2(0.0, uTexel), k, hy, x, y);
    gl_FragColor = vec4(normalize(vec3(vec2(h - hx, h - hy) * uBump, 1.0)) * 0.5 + 0.5, 1.0); return;
  }
  gl_FragColor = vec4(smoothstep(-0.2, 0.55, h) * 0.5 + 0.5, clamp(r, 0.04, 1.0), clamp(m, 0.0, 1.0), 1.0);
}`
const bump: Record<Recipe, number> = { panel: 16, steel: 14, concrete: 13, floor: 18, enamel: 11, paint: 10, rubber: 7, moss: 26, asphalt: 12, paving: 22, brick: 20, bark: 26, wood: 14, turf: 22, marble: 6, carpet: 9, ceiling: 10, metal: 5 }

export class TextureForge {
  private made = new Map<Recipe, { surface: Surface; targets: THREE.WebGLRenderTarget[] }>()
  private quad = new THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>(new THREE.PlaneGeometry(2, 2))
  private scene = new THREE.Scene()
  private camera = new THREE.Camera()
  /** Textures that have been asked for and are still blank, each with what paints it. */
  private blank: { target: THREE.WebGLRenderTarget; material: THREE.ShaderMaterial; before: () => void; urgent: boolean }[] = []
  readonly noise: THREE.WebGLRenderTarget
  /** The grain of all things: slope in red and green, light and roughness in blue and alpha. It fades by itself with distance. */
  readonly grain: THREE.WebGLRenderTarget

  constructor(private renderer: THREE.WebGLRenderer, private size: number) {
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
    // Four independent tiling noises in one texture, for weathering that never repeats visibly.
    this.noise = this.paint(256, this.brush(/* glsl */ `precision highp float; varying vec2 vUv; ${tileGlsl}
      void main() { gl_FragColor = vec4(tfbm(vUv, 4.0, 6), tfbm(vUv + 0.31, 8.0, 5), tfbm(vUv + 0.67, 16.0, 4), tn(vUv * 64.0, 64.0)); }`), THREE.NoColorSpace, true)
    this.grain = this.paint(512, this.brush(/* glsl */ `precision highp float; varying vec2 vUv; ${tileGlsl}
      float lines(vec2 uv, float per) {
        vec2 p = uv * per, i = floor(p), f = fract(p); float s = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), id = mod(i + g, per), d = g + h22(id + 2.0) - f; float a = h21(id + 5.0) * 6.2832; vec2 way = vec2(cos(a), sin(a));
          s = max(s, step(0.45, h21(id + 8.0)) * smoothstep(0.045, 0.0, abs(d.x * way.y - d.y * way.x + dot(d, way) * dot(d, way) * 0.10)) * smoothstep(0.85, 0.2, abs(dot(d, way)))); }
        return s; }
      float high(vec2 uv) { float pit = cells(uv, 46.0).x, pin = cells(uv + 0.23, 110.0).x; return tfbm(uv, 24.0, 4) * 0.9 - (1.0 - smoothstep(0.05, 0.30, pit)) * step(0.55, tn(uv * 14.0, 14.0)) * 0.42 - (1.0 - smoothstep(0.1, 0.4, pin)) * 0.16 - lines(uv, 5.0) * 0.30 - lines(uv + 0.4, 9.0) * 0.16; }
      void main() { float e = 1.0 / 512.0, h = high(vUv), x = high(vUv + vec2(e, 0.0)), y = high(vUv + vec2(0.0, e));
        gl_FragColor = vec4(clamp(vec2(h - x, h - y) * 3.6, -1.0, 1.0) * 0.5 + 0.5, clamp(0.5 + (h - 0.40) * 0.85 + (tn(vUv * 180.0, 180.0) - 0.5) * 0.16, 0.0, 1.0), clamp(0.5 + (tfbm(vUv + 0.5, 12.0, 4) - 0.5) * 1.2 - lines(vUv, 5.0) * 0.25, 0.0, 1.0)); }`), THREE.NoColorSpace, true)
  }
  private paint(size: number, material: THREE.ShaderMaterial, colorSpace: THREE.ColorSpace, urgent: boolean, before = () => {}) {
    const target = new THREE.WebGLRenderTarget(size, size, {
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      generateMipmaps: true, anisotropy: Math.min(this.size > 512 ? 8 : 4, this.renderer.capabilities.getMaxAnisotropy()), colorSpace, depthBuffer: false,
    })
    this.blank.push({ target, material, before, urgent })
    return target
  }
  private brush = (fragmentShader: string, uniforms: Record<string, THREE.IUniform> = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false })
  /** Paints what has been asked for: all of it, or only what the first rooms are made of. The recipes are compiled side by side, away from the page. */
  public *work(urgent: boolean): Steps {
    const list = this.blank.filter((b) => b.urgent || !urgent), ready: Promise<unknown>[] = []
    this.blank = this.blank.filter((b) => !list.includes(b))
    for (const m of new Set(list.map((b) => b.material))) { this.quad.material = m; ready.push(this.renderer.compileAsync(this.scene, this.camera)); yield }
    yield* until(Promise.all(ready))
    for (const { target, material, before } of list) {
      before()
      this.quad.material = material
      const was = this.renderer.getRenderTarget()
      this.renderer.setRenderTarget(target)
      this.renderer.render(this.scene, this.camera)
      this.renderer.setRenderTarget(was)
      yield
    }
    for (const b of list) b.material.dispose()
  }
  get(name: Recipe): Surface {
    const known = this.made.get(name)
    if (known) return known.surface
    const uPass = { value: 0 }, brush = this.brush(fragment(recipes[name]), { uPass, uTexel: { value: 1 / this.size }, uBump: { value: bump[name] * (this.size / 1024) } })
    const pass = (n: number, colorSpace: THREE.ColorSpace) => this.paint(this.size, brush, colorSpace, atOnce.has(name), () => { uPass.value = n })
    const targets = [pass(0, THREE.SRGBColorSpace), pass(1, THREE.NoColorSpace), pass(2, THREE.NoColorSpace)]
    const surface = { map: targets[0]!.texture, normalMap: targets[1]!.texture, orm: targets[2]!.texture }
    this.made.set(name, { surface, targets })
    return surface
  }
  /** A sprig of some forty leaves with nothing behind it, for the crowns of trees and for ivy. Made once, on first use. */
  get sprig(): THREE.Texture {
    this.leaves ??= this.paint(512, this.brush(/* glsl */ `precision highp float; varying vec2 vUv; ${noiseGlsl}
      void main() {
        vec2 p = vUv - 0.5; vec4 c = vec4(0.10, 0.13, 0.045, 0.0);
        { float a = atan(p.y, p.x), spoke = abs(fract(a / 6.2831 * 9.0 + 0.2 * sin(length(p) * 9.0)) - 0.5) * length(p); if (spoke < 0.0035 && length(p) < 0.36) c = vec4(0.11, 0.08, 0.05, 1.0); }
        for (int i = 0; i < 46; i++) {
          float k = float(i), t = (k + 0.5) / 46.0, ring = sqrt(t) * 0.37, a = k * 2.39996 + h21(vec2(k, 1.0)) * 0.7, long_ = 0.085 + 0.045 * h21(vec2(k, 2.0)), turn = a + (h21(vec2(k, 3.0)) - 0.5) * 1.9;
          vec2 q = p - vec2(cos(a), sin(a)) * ring; q = vec2(q.x * cos(turn) + q.y * sin(turn), -q.x * sin(turn) + q.y * cos(turn)); q.x /= long_;
          if (abs(q.x) > 1.0) continue;
          float w = long_ * 0.46 * (1.0 - q.x * q.x) * (1.0 - 0.38 * q.x); if (abs(q.y) > w) continue;
          float vein = smoothstep(0.0, 0.10, abs(q.y) / long_), side = abs(fract((q.x * 3.2 - abs(q.y) / long_ * 3.0)) - 0.5), old = h21(vec2(k, 4.0));
          vec3 leaf = mix(vec3(0.115, 0.165, 0.040), vec3(0.235, 0.255, 0.070), h21(vec2(k, 5.0))); leaf = mix(leaf, vec3(0.38, 0.235, 0.065), step(0.86, old) * 0.8);
          c = vec4(leaf * (0.60 + 0.40 * vein) * (0.88 + 0.24 * side) * (0.62 + 0.38 * smoothstep(-1.0, 0.4, q.x)), 1.0);
        }
        gl_FragColor = c;
      }`), THREE.SRGBColorSpace, false)
    return this.leaves.texture
  }
  private leaves: THREE.WebGLRenderTarget | null = null
  dispose() {
    this.leaves?.dispose()
    for (const { targets } of this.made.values()) for (const t of targets) t.dispose()
    this.noise.dispose()
    this.grain.dispose()
    this.quad.geometry.dispose()
  }
}
