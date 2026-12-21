// ============================================================================
// world layout + procedural content generation (load-time only)
// ============================================================================

// designed rock masses: ax, az, bx, bz, radius, top, overhang, waist
// (overhang & waist kept gentle/zero so cliffs and pillars stay grounded with natural wide bases, no mushroom rocks)
const MESAS = [
  [-37, -42, -33, -22, 9, -7, 0.8, 0], [-29, -15, -33, 5, 12, -14, 0.6, 0], [-36, 11, -30, 27, 9, -5, 0.8, 0],   // west wall of the main canyon
  [30, -45, 35, -27, 9, -9, 0.8, 0], [37, -20, 31, -3, 11, -16, 0.6, 0], [32, 5, 35, 9, 7, -8, 0.8, 0],          // east wall
  [19, -15, 19, -15, 4.8, -6, 0.4, 0],   // pillar with window
  [6, -88, 6, -88, 10, -34, 0, 0],       // mound in the valley basin
  [0, -106, 0, -106, 9, 3, 0.3, 0],      // tall pillar (widened base, no pinched neck)
  [44, 6, 47, -8, 7, -17, 0.6, 0],       // ruin supports
  [33, 29, 37, 12, 9, -19, -6.5, 0],     // sloped sunlit wall
  [74, 14, 74, 14, 8, -15, 0.5, 0],
  [-84, -34, -80, -12, 10, -7, 1.0, 0], [-78, -6, -83, 12, 12, -13, 0.8, 0], [-82, 18, -79, 32, 9, -8, 1.0, 0],   // west canyon wall
  [-17, 62, -19, 78, 10, -6, 1.2, 0], [-21, 84, -18, 100, 11, -9, 1.2, 0],     // grounded west cliff
  [22, 67, 24, 80, 7.5, -11, 0.8, 0],    // rock outcrop
  [-16, 122, 34, 122, 9, -27, 0.5, 0],   // far wall
  [-19, -34, -19, -34, 6.2, -37, 0, 0],   // west abutment anchoring main river arch
  [12, -34, 12, -34, 6.2, -37, 0, 0],     // east abutment anchoring main river arch
];
// vertical ring arches: cx, cy, cz, yaw, major radius, minor radius, y squash
const ARCHES = [
  [-29, -22, -16, 0.3, 4.2, 1.8, 1.2],    // tucked into the west cliff wall so it doesn't float beside the canyon
  [-3.5, -47.5, -34, 0, 15.5, 4.2, 1.32], // spans E-W across the river; both thick feet anchored deep on dry banks
  [-40, -48, 44, 1.57, 11, 3.6, 1.35],    // deeply seated with thicker pillars
];
// carved tunnels: ax, ay, az, radius, bx, by, bz
const HOLES = [
  [19, -21, -23, 2.5, 19, -21, -7],
  [9, -37, 108, 4.2, 9, -34, 136],
];
// regions kept free of random mesas: ax, az, bx, bz, radius, softness
// flattened rainforest clearing beside the "高台空地" viewpoint (capsule ax, az, bx, bz, radius, edge softness);
// ~45 units east of the main river so banks and riverbed are untouched. Mirrored by the dens() shader via CLEARS.
const FLATZ = [52, 32, 64, 22, 11, 9];
const segD = (x, z, ax, az, bx, bz) => { const px = x - ax, pz = z - az, dx = bx - ax, dz = bz - az; const h = clamp((px * dx + pz * dz) / (dx * dx + dz * dz || 1), 0, 1); return hypot(px - dx * h, pz - dz * h); };
const flatDist = (x, z) => segD(x, z, FLATZ[0], FLATZ[1], FLATZ[2], FLATZ[3]);
const flatMask = (x, z) => 1 - sstep(0, FLATZ[5], flatDist(x, z) - FLATZ[4]);
const CLEARS = [
  [...FLATZ, 0, 1],   // flattened clearing: [.., height offset, flatten strength]
  [0, -45, 0, 35, 22, 10], [0, -86, 0, -86, 46, 12], [42, 24, 74, 6, 22, 10], [72, -26, 72, -26, 26, 10],
  [-60, -36, -60, 36, 13, 8], [-60, 42, -18, 46, 12, 8], [4, 58, 8, 100, 24, 10], [-34, -74, -56, -46, 11, 8],
];
const PURPLE = [6, 84];
const zoneP = (x, z) => sstep(44, 26, hypot(x - PURPLE[0], z - PURPLE[1]));
// Single continuous main river meandering along the lowest canyon corridor (shared with terrain shader & 2D minimap)
const riverX = (z) => 3.8 * sin(z * 0.032 + 0.4) + 1.9 * sin(z * 0.075 - 0.6) - 1.5;
const riverHalfW = (z) => 4.5 + 1.2 * (0.5 + 0.5 * sin(z * 0.048 + 1.2));
const riverMask = (x, z) => {
  if (z < -155 || z > 142) return 0;
  const d = abs(x - riverX(z)), hw = riverHalfW(z);
  const endFade = sstep(-155, -135, z) * sstep(142, 122, z);
  if (d <= hw) return (0.52 + 0.48 * sstep(hw, 0, d)) * endFade;
  return 0.52 * sstep(hw + 8.5, hw, d) * endFade;
};
const MAGENTA = [[14, 6, 13], [-4, 20, 9], [6, 84, 30], [-58, 8, 10], [50, 30, 12], [8, -70, 10], [-12, -98, 9], [-36, 44, 9], [-46, -60, 9], [24, 42, 8], [-56, 26, 9], [-44, 38, 8], [-10, 44, 8], [12, 24, 8], [-50, -45, 8]];
const magAt = (x, z) => {
  let m = sstep(0.54, 0.66, fbm(x * 0.03, 7, z * 0.03, 3)) * 0.9;
  for (const p of MAGENTA) m = max(m, sstep(p[2], p[2] * 0.45, hypot(x - p[0], z - p[1])));
  return m * sstep(0.3, 0.55, fbm(x * 0.17, 1, z * 0.17, 2) + m * 0.25);
};

function primBuffer() {
  const a = [];
  for (const m of MESAS) a.push(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7]);
  for (const m of ARCHES) a.push(m[0], m[1], m[2], m[3], m[4], m[5], m[6], 0);
  for (const m of HOLES) a.push(m[0], m[1], m[2], m[3], m[4], m[5], m[6], 0);
  for (const m of CLEARS) a.push(m[0], m[1], m[2], m[3], m[4], m[5], m[6] || 0, m[7] || 0);
  return new Float32Array(a);
}

// ---------------------------------------------------------------- terrain mesh from the density grid
function buildTerrain(D) {
  const sn = surfaceNets(D, NX, NY, NZ), nv = sn.nv, gp = sn.pos;
  const smp = sampler3(D, NX, NY, NZ);
  const vb = new ArrayBuffer(nv * 16), vf = new Float32Array(vb), v8 = new Int8Array(vb);
  const wp = new Float32Array(nv * 3), wn = new Float32Array(nv * 3);
  for (let k = 0; k < nv; k++) {
    const x = gp[k * 3], y = gp[k * 3 + 1], z = gp[k * 3 + 2], e = 0.8;
    let nx = smp(x - e, y, z) - smp(x + e, y, z), ny = smp(x, y - e, z) - smp(x, y + e, z), nz = smp(x, y, z - e) - smp(x, y, z + e);
    const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const X = OX + x * VS, Y = OY + y * VS, Z = OZ + z * VS;
    wp[k * 3] = vf[k * 4] = X; wp[k * 3 + 1] = vf[k * 4 + 1] = Y; wp[k * 3 + 2] = vf[k * 4 + 2] = Z;
    wn[k * 3] = nx; wn[k * 3 + 1] = ny; wn[k * 3 + 2] = nz;
    v8[k * 16 + 12] = round(nx * 127); v8[k * 16 + 13] = round(ny * 127); v8[k * 16 + 14] = round(nz * 127); v8[k * 16 + 15] = 127;
  }
  // bucket quads into the XZ culling grid
  const nq = sn.ni / 6, key = new Uint8Array(nq), cnt = new Uint32Array(CELLS * CELLS + 1);
  const lo = new Float32Array(CELLS * CELLS).fill(1e9), hi = new Float32Array(CELLS * CELLS).fill(-1e9);
  for (let q = 0; q < nq; q++) {
    const a = sn.idx[q * 6] * 3;
    const c = clamp(floor((wp[a] - OX) / CELLW), 0, CELLS - 1) + CELLS * clamp(floor((wp[a + 2] - OZ) / CELLW), 0, CELLS - 1);
    key[q] = c; cnt[c + 1]++;
    for (let j = 0; j < 6; j++) { const y = wp[sn.idx[q * 6 + j] * 3 + 1]; if (y < lo[c]) lo[c] = y; if (y > hi[c]) hi[c] = y; }
  }
  for (let c = 0; c < CELLS * CELLS; c++) cnt[c + 1] += cnt[c];
  const ib = new Uint32Array(sn.ni), fill = cnt.slice();
  for (let q = 0; q < nq; q++) { const o = fill[key[q]]++ * 6; for (let j = 0; j < 6; j++) ib[o + j] = sn.idx[q * 6 + j]; }
  return { vb, ib, nv, wp, wn, smp, start: cnt, lo, hi };
}

// ---------------------------------------------------------------- instance stores
function makeWorld(D, T, flyPts, POSES) {
  const gi = (x, y, z) => x + NX * (y + NY * z);
  const smp = T.smp;
  const Dw = (x, y, z) => smp((x - OX) / VS, (y - OY) / VS, (z - OZ) / VS);
  const nCells = CELLS * CELLS;
  const cellOf = (x, z) => clamp(floor((x - OX) / CELLW), 0, CELLS - 1) + CELLS * clamp(floor((z - OZ) / CELLW), 0, CELLS - 1);
  const big = Array.from({ length: nCells }, () => []), small = Array.from({ length: nCells }, () => []);
  let nth = 0;
  const leaf = (L, x, y, z, len, yaw, tilt, wid, hA, type, s1, s2, bend) => { if (type === 1 || !(nth++ % THIN)) L[cellOf(x, z)].push(x, y, z, len, yaw, tilt, type === 1 ? wid : wid * (1 + LV / 2), hA, type, s1, s2, bend); };
  const glint = (...a) => { nth++ % THIN || glints.push(...a); };
  const solids = []; // per mesh id: arrays of 12 floats
  const props = Array.from({ length: 6 }, () => Array.from({ length: nCells }, () => []));
  const solid = (mesh, x, y, z, sc, q, mat, seed, ts = 1, bob = 0) => { (mesh > 3 && mesh < 10 ? props[mesh - 4][cellOf(x, z)] : (solids[mesh] ||= [])).push(x, y, z, sc, q[0], q[1], q[2], q[3], mat, seed, ts, bob); };
  const chunks = Array.from({ length: NCHUNK }, () => Array.from({ length: nCells }, () => []));
  const glints = [];
  const rel = (i, f, r) => { const p = POSES[i]; let fx = p[3] - p[0], fz = p[5] - p[2]; const l = hypot(fx, fz); fx /= l; fz /= l; return [p[0] + fx * f - fz * r, p[2] + fz * f + fx * r]; };
  const bubbles = [], kelpAbs = new Float32Array((NX / 2) * (NY / 2) * (NZ / 2));

  // --- surface queries
  const fl = [];
  const floorsAt = (x, z) => {
    const ix = clamp(round((x - OX) / VS), 1, NX - 2), iz = clamp(round((z - OZ) / VS), 1, NZ - 2);
    fl.length = 0; let ceil = 3;
    for (let gy = NY - 2; gy >= 0; gy--) {
      const d = D[gi(ix, gy, iz)], da = D[gi(ix, gy + 1, iz)];
      if (da <= 0 && d > 0) { const y = OY + (gy + d / (d - da)) * VS; fl.push(y, min(ceil, 0) - y); } else if (da > 0 && d <= 0) ceil = OY + (gy + 0.5) * VS;
    }
    return fl;
  };
  const grad = (x, y, z) => {
    const e = 0.6; let nx = Dw(x - e, y, z) - Dw(x + e, y, z), ny = Dw(x, y - e, z) - Dw(x, y + e, z), nz = Dw(x, y, z - e) - Dw(x, y, z + e);
    const l = hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l];
  };
  const pickV = () => ((rnd() * T.nv) | 0) * 3;
  const nearFly = (x, y, z, r) => { for (const p of flyPts) if (hypot(x - p[0], z - p[2]) < r && y < p[1] + 3 && y > p[1] - 13) return true; return false; };
  const nearPose = (x, z, r = 3) => { for (const p of POSES) if (hypot(x - p[0], z - p[2]) < r) return true; return false; };

  // --- canyon forest trees (true 3D tapered branching trunks via meshCoral + radial canopy leaf clusters)
  const treeTpls = [treeTemplate(0), treeTemplate(1)];
  const column = (x, y, z, H, kind, dens = 1) => {
    const variant = kind === 2 ? 1 : (rnd() < 0.36 ? 1 : 0);
    const tpl = treeTpls[variant];
    const yaw = rnd() * TAU, cY = cos(yaw), sY = sin(yaw);
    const q = qAxis(0, 1, 0, yaw);
    const barkSeed = rnd();
    const treeH = H * rr(0.92, 1.08);
    // place 3D cylindrical branching trunk mesh (id 7 = broadleaf oak, id 8 = tall cedar/pine) with mat = 4 (matte bark)
    solid(variant === 0 ? 7 : 8, x, y - 0.18, z, treeH, q, 4, barkSeed, 1, 0);

    // radial multi-layered canopy leaf clusters anchored at exact transformed branch tips
    const full = rr(0.95, 1.35) * dens;
    const isCedar = variant === 1;
    for (let ti = 0; ti < tpl.tips.length; ti++) {
      const tip = tpl.tips[ti];
      const wx = x + (tip[0] * cY + tip[2] * sY) * treeH;
      const wy = y - 0.12 + tip[1] * treeH;
      const wz = z + (-tip[0] * sY + tip[2] * cY) * treeH;
      const baseN = isCedar ? 12 : 15;
      const nLeaves = max(6, floor(baseN * full * (0.72 + 0.50 * tip[3])));
      const clusterR = (isCedar ? 0.62 : 0.85) * (0.65 + 0.65 * tip[3]) * (treeH / 22);
      for (let i = 0; i < nLeaves; i++) {
        const a = rnd() * TAU, el = rr(-0.55, 1.05), rd = pow(rnd(), 0.55) * clusterR;
        const lx = wx + cos(a) * cos(el) * rd;
        const ly = wy + sin(el) * rd * (isCedar ? 0.48 : 0.76);
        const lz = wz + sin(a) * cos(el) * rd;
        const L = (isCedar ? rr(0.90, 1.75) : rr(1.10, 2.25)) * (0.78 + 0.34 * treeH / 24);
        const tilt = isCedar ? rr(0.85, 1.75) : rr(0.35, 1.75);
        const type = kind === 1 ? (rnd() < 0.65 ? 3 : 2)
          : kind === 2 ? (rnd() < 0.55 ? 4 : 0)
          : isCedar ? (rnd() < 0.72 ? 3 : 0)
          : (rnd() < 0.52 ? 0 : (rnd() < 0.74 ? 2 : 4));
        const wid = L * (isCedar ? rr(0.24, 0.34) : rr(0.34, 0.50)) + 0.05;
        leaf(big, lx, ly, lz, L, a + rr(-0.9, 0.9), tilt, wid, tip[1] * treeH, type, rnd(), rnd(), rr(0.25, 0.72));
      }
    }
    // subtle sun-lit forest dust / fireflies hovering under the canopy and light shafts
    for (let i = floor(treeH * 0.85); i > 0; i--) {
      const h = rr(0.10, 0.76) * treeH, a = rnd() * TAU, r = rr(0.8, 3.8) * (1 - 0.22 * h / treeH);
      glint(x + cos(a) * r, y + h, z + sin(a) * r, h, rnd(), rnd(), rr(0.018, 0.036), 0);
    }
    // light absorption footprint for the skylight bake (trunk + canopy shade)
    const hx = round((x - OX) / VS / 2), hz = round((z - OZ) / VS / 2);
    for (let hy = floor((y - OY) / VS / 2); hy <= floor((y + treeH - OY) / VS / 2); hy++) {
      if (hy >= 0 && hy < NY / 2 && hx > 0 && hx < NX / 2 - 1 && hz > 0 && hz < NZ / 2 - 1) {
        const frac = (hy - (y - OY) / VS / 2) / max(1, treeH / VS / 2);
        kelpAbs[hx + NX / 2 * (hy + NY / 2 * hz)] += frac > 0.4 ? 0.36 : 0.16;
      }
    }
  };
  const KELPZ = [[-32, -5, 18, 0.95], [0, -86, 52, 1], [72, -26, 32, 0.95], [-60, -4, 18, 0.9], [0, -36, 18, 0.85], [-17, -8, 12, 0.9], [15, -8, 12, 0.9], [-4, 120, 26, 0.7], [-45, -63, 22, 0.95], [62, -26, 18, 0.95], [-100, 70, 36, 0.9], [100, 60, 36, 0.9], [-95, -90, 36, 0.9], [105, -85, 36, 0.85]];
  const NOKELP = [[-5, -106.5, 6], [4.6, -109.4, 8], [14.2, -112.3, 10], [4, 112, 9], [42, 22, 10], [6, 78, 12]];
  const kelpDens = (x, z) => {
    for (const p of NOKELP) if (hypot(x - p[0], z - p[1]) < p[2]) return 0;
    let d = 0.45 + sstep(0.45, 0.62, fbm(x * 0.022, 4, z * 0.022, 3)) * 0.55;
    for (const p of KELPZ) d = max(d, p[3] * sstep(p[2], p[2] * 0.7, hypot(x - p[0], z - p[1])));
    return d;
  };
  const occ = new Set();
  rseed(1);
  const tryColumn = (x, z, kind, force, dens = 1) => {
    const key = floor(x / 7.4) * 4096 + floor(z / 7.4);
    if (occ.has(key)) return;
    const f = floorsAt(x, z); const c = [];
    for (let i = 0; i < f.length; i += 2) if (f[i + 1] > 9) c.push(i);
    if (!c.length) return;
    const i = c[(rnd() * c.length) | 0], y = f[i];
    if (grad(x, y, z)[1] < 0.5) return;
    // wide open sightline corridor along both riverbanks, even wider at the river head (north) and tail (south)
    if (z > -158 && z < 148) {
      const distR = abs(x - riverX(z)), hw = riverHalfW(z);
      const nearEnd = z < -100 || z > 90;
      if (distR < hw + (nearEnd ? 18.0 : 9.5)) return;
      if (nearEnd && !force && distR < hw + 28.0 && rnd() < 0.6) return;
    }
    if (flatMask(x, z) > 0.08) return; // keep the clearing open; trees only ring its rim
    if (!force && (nearPose(x, z, 11) || flyPts.some((p) => hypot(x - p[0], z - p[2]) < 8.5))) return;
    occ.add(key);
    column(x, y - 0.3, z, min(f[i + 1] - rr(0.8, 5), force ? rr(24, 38) : rr(13, 32)), kind, dens);
  };
  // hand-placed trees framing the viewpoints
  for (const p of [[...rel(0, 11, -8.5), 0], [...rel(0, 16, -10.5), 0], [...rel(0, 21, -9), 0], [...rel(0, 9, 7), 0], [...rel(0, 14, 9.5), 0], [...rel(0, 19, 8), 0], [...rel(0, 26, 6), 0],
    [...rel(5, 6.5, 5.2), 1], [...rel(5, 12, 7), 1], [...rel(5, 15, -8), 0], [...rel(5, 22, -5), 1], [...rel(3, 12, -5.5), 0], [...rel(3, 16, 5.5), 0], [...rel(3, 20, -4.5), 0], [...rel(3, 25, 6), 0], [...rel(3, 13, 8), 0], [...rel(3, 30, -7), 0], [24, 62, 1], [-6, 96, 1], [20, 96, 2], [-10, 70, 0], [16, 52, 1],
    [...rel(4, 15, -9), 0, 1.2], [...rel(4, 19, -13), 0, 1.2], [...rel(4, 23, -8.5), 0, 1.2], [...rel(4, 25, -15), 0, 1.2],
    [...rel(4, 25, 0.5), 2, 1.2], [...rel(4, 27, -3), 2, 1.2], [...rel(4, 28, 3.5), 2, 1.2], [...rel(4, 31, 0), 0, 1.3], [...rel(4, 33, -5), 0, 1.3], [...rel(4, 33, 5), 0, 1.3], [...rel(4, 21, 9), 0, 1.2], [...rel(4, 27, 11), 0, 1.2],
    [...rel(2, 6.5, -5.5), 0, 1.4], [...rel(2, 9.5, -8), 0, 1.3], [...rel(2, 8, 6), 0, 1.4], [...rel(2, 12, 3.6), 0, 1.3], [...rel(2, 17, -2.5), 0, 1.2], [...rel(2, 21, 4), 0, 1.2], [...rel(2, 12, -4.5), 2, 1.2], [...rel(2, 27, -9), 0, 1.2], [...rel(2, 30, 8.5), 0, 1.2], [...rel(2, 37, -3), 0, 1.1],
    [...rel(2, 13.5, 6.5), 0, 1.3], [...rel(2, 14.5, -7), 0, 1.3], [...rel(2, 6.5, 6.5), 0, 1.3], [...rel(2, 9, -8), 2, 1.3]]) tryColumn(p[0], p[1], p[2], true, p[3]);
  // sparse open forest across the valley (breaks up tight clusters along banks)
  rseed(2);
  for (let i = 0; i < 6400; i++) {
    const a = rnd() * TAU, r = sqrt(rnd()) * 170, x = cos(a) * r, z = sin(a) * r;
    if (rnd() < kelpDens(x, z)) tryColumn(x, z, zoneP(x, z) > 0.5 && rnd() < 0.45 ? 1 : rnd() < 0.14 ? 2 : 0);
  }
  // natural tree wall ringing the flattened clearing (river valley -> grass slope -> open forest clearing)
  rseed(31);
  for (let i = 0; i < 260; i++) {
    const t = rnd(), a = rnd() * TAU, r = FLATZ[4] + FLATZ[5] + rr(1.5, 9);
    tryColumn(mix(FLATZ[0], FLATZ[2], t) + cos(a) * r, mix(FLATZ[1], FLATZ[3], t) + sin(a) * r, rnd() < 0.3 ? 1 : 0);
  }

  // --- clusters of bushes & ferns on the ground
  const cluster = (x, y, z, n, type, lmin, lmax, wmin, wmax, tmax, sway) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, r = rnd() * 0.55, L = rr(lmin, lmax);
      leaf(big, x + cos(a) * r, y - 0.15, z + sin(a) * r, L, a, rr(0.1, tmax), rr(wmin, wmax), sway, type, rnd(), rnd(), rr(0.3, 0.75));
    }
  };
  const HOT = [[0, 5, 30], [42, 30, 24], [6, 82, 34], [-58, 10, 24], [4, -88, 30], [-36, 44, 18], [-46, -60, 20]];
  const hot = (x, z) => { let h = 0.5; for (const p of HOT) h = max(h, sstep(p[2], p[2] * 0.4, hypot(x - p[0], z - p[1]))); return h; };
  const inRiverClear = (x, z, pad = 0.8) => z > -152 && z < 140 && abs(x - riverX(z)) < riverHalfW(z) + pad;
  rseed(3);
  for (let i = 0; i < 42000; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], ny = T.wn[k + 1];
    if (hypot(x, z) > 172 || y > -6) continue;
    const h = hot(x, z), zp = zoneP(x, z), u = rnd();
    if (nearFly(x, y, z, 4) || hypot(x + 1, z - 2) < 9 || nearPose(x, z, 8) || (ny > 0.45 && inRiverClear(x, z, 1.0)) || (ny > 0.5 && flatMask(x, z) > 0.55)) continue;
    if (ny > 0.72 && u < 0.12 * h) cluster(x, y, z, 10 + rnd() * 14 | 0, 2, 1.0, 2.8, 0.16, 0.30, 0.7, 1.2);
    else if (ny > 0.58 && u < 0.12 * h + 0.08 * max(zp, h * 0.4)) cluster(x, y, z, 10 + rnd() * 16 | 0, rnd() < 0.75 ? 3 : 4, 0.9, 2.5, 0.16, 0.30, 0.95, 1.0);
    else if (ny < -0.35 && u < 0.5 * max(zp, 0.25)) { // hanging canyon vines
      const n = 10 + rnd() * 16 | 0;
      for (let j = 0; j < n; j++) leaf(big, x + rr(-0.6, 0.6), y + 0.2, z + rr(-0.6, 0.6), rr(1.0, 3.6), rnd() * TAU, PI - rr(0, 0.35), rr(0.10, 0.20), 0, 2, rnd(), rnd(), rr(0.3, 0.6));
    } else if (ny > -0.2 && ny < 0.8 && u < 0.08) { // cliff moss/grass tufts
      const yaw = atan2(T.wn[k + 2], T.wn[k]), n = 5 + rnd() * 7 | 0;
      for (let j = 0; j < n; j++) leaf(big, x, y, z, rr(0.5, 1.4), yaw + rr(-0.9, 0.9), rr(0.3, 1.1), rr(0.08, 0.15), 0.3, rnd() < 0.5 ? 0 : 3, rnd(), rnd(), rr(0.2, 0.6));
    }
  }
  // --- ground cover: lush grass & wildflowers
  rseed(4);
  for (const p of MAGENTA) for (let i = p[2] * p[2] * PI * 40; i > 0; i--) {
    const a = rnd() * TAU, r = sqrt(rnd()) * p[2], x = p[0] + cos(a) * r, z = p[1] + sin(a) * r;
    if (rnd() > magAt(x, z) + 0.15 || nearPose(x, z) || inRiverClear(x, z, 0.7)) continue;
    const f = floorsAt(x, z); if (!f.length) continue;
    const y = f[f.length - 2]; if (grad(x, y, z)[1] < 0.7) continue;
    const nl = 2 + (rnd() * 3 | 0), yw = rnd() * TAU;
    for (let j = 0; j < nl; j++) leaf(small, x, y - 0.03, z, rr(0.12, 0.32), yw + j * TAU / nl + rr(-0.4, 0.4), rr(0.15, 0.85), rr(0.04, 0.08), 0, 5, rnd(), rnd(), rr(0.3, 0.7));
    if (rnd() < 0.35) for (let j = 0; j < 2; j++) leaf(small, x + rr(-0.2, 0.2), y - 0.04, z + rr(-0.2, 0.2), rr(0.22, 0.6), rnd() * TAU, rr(0.05, 0.6), rr(0.035, 0.07), 0, 7, rnd(), rnd(), rr(0.3, 0.8));
  }
  rseed(5);
  for (let i = 0; i < 620000; i++) {
    const k = pickV(), ny = T.wn[k + 1];
    if (ny < 0.72) continue;
    const x = T.wp[k] + rr(-0.45, 0.45), z = T.wp[k + 2] + rr(-0.45, 0.45), y = T.wp[k + 1];
    if (hypot(x, z) > 170 || nearPose(x, z) || inRiverClear(x, z, 0.7)) continue;
    const m = magAt(x, z), zp = zoneP(x, z), u = rnd();
    if (m > 0.3 && u < m * 0.9) for (let j = 0; j < 4; j++) leaf(small, x + rr(-0.1, 0.1), y - 0.05, z + rr(-0.1, 0.1), rr(0.15, 0.38), rnd() * TAU, rr(0.05, 0.75), rr(0.045, 0.085), 0, 5, rnd(), rnd(), rr(0.3, 0.7));
    else if (u < m * 0.9 + 0.55 * max(zp, hot(x, z)) * sstep(0.42, 0.6, fbm(x * 0.09, 9, z * 0.09, 2))) for (let j = 0; j < 3; j++) leaf(small, x + rr(-0.1, 0.1), y - 0.05, z + rr(-0.1, 0.1), rr(0.25, 0.75), rnd() * TAU, rr(0.1, 0.8), rr(0.055, 0.11), 0, 7, rnd(), rnd(), rr(0.3, 0.8));
  }

  // --- lush low grass meadow slopes along both cleared riverbanks (keeps water center clear)
  rseed(19);
  for (let i = 0; i < 16000; i++) {
    const z = rr(-144, 132), hw = riverHalfW(z), side = rnd() < 0.5 ? -1 : 1;
    const x = riverX(z) + side * (hw + rr(0.85, 11.2));
    if (nearPose(x, z, 2.5)) continue;
    const f = floorsAt(x, z); if (!f.length) continue;
    const y = f[f.length - 2]; if (y > -36 || grad(x, y, z)[1] < 0.62) continue;
    const nl = 3 + (rnd() * 3 | 0);
    for (let j = 0; j < nl; j++) {
      leaf(small, x + rr(-0.22, 0.22), y - 0.04, z + rr(-0.22, 0.22), rr(0.18, 0.52), rnd() * TAU, rr(0.12, 0.85), rr(0.045, 0.09), 0, rnd() < 0.18 ? 5 : 7, rnd(), rnd(), rr(0.28, 0.72));
    }
  }
  // --- unused sponge mesh slots 4, 6 kept valid with 1 hidden dummy each; 5/10/11 = 3 taro variants, 7..8 = trees, 9 = forest deer
  for (const m of [4, 6]) solid(m, 0, -999, 0, 0.001, [0, 0, 0, 1], 4, 0, 1, 0);

  const gy = (x, z) => { const f = floorsAt(x, z); return f.length ? f[f.length - 2] : -45; };
  // Sample lowest floor across a rock's footprint so no downhill edge overhangs in mid-air on slopes
  const gyMin = (x, z, r) => min(gy(x, z), gy(x - r, z), gy(x + r, z), gy(x, z - r), gy(x, z + r));
  // --- rocks: grounded boulder clusters + scattered ground rocks (no floating boulders)
  const BOULD = [[-11, -11, -105, 14, 5], [-56, -19, -18, 18, 6], [10, -13, -88, 22, 7], [24, -15, -24, 22, 7], [-18, -12, 4, 14, 6], [30, -14, 30, 16, 6], [36, -12, -70, 22, 8], [-30, -13, -84, 16, 7], [-58, -14, 0, 14, 6], [19, -13, 98, 18, 6], [62, -9, 34, 14, 6]];
  rseed(8);
  for (let i = 0; i < 9; i++) { const a = rnd() * TAU, r = rr(60, 150); BOULD.push([cos(a) * r, rr(-20, -9), sin(a) * r, 10 + rnd() * 12 | 0, rr(5, 9)]); }
  for (const b of BOULD) for (let i = 0; i < b[3]; i++) {
    const sc = rnd() < 0.12 ? rr(1.6, 2.8) : rr(0.35, 1.4);
    const x = b[0] + rr(-1, 1) * b[4], z = b[2] + rr(-1, 1) * b[4];
    if (hypot(x, z) > 170 || inRiverClear(x, z, 2.0) || flatMask(x, z) > 0.04) continue;
    const f = floorsAt(x, z); if (!f.length) continue;
    const y = f[f.length - 2];
    if (grad(x, y, z)[1] < 0.58) continue;
    const yBase = sc > 0.9 ? gyMin(x, z, sc * 0.65) : y;
    const sd = rnd();
    solid(rnd() * 4 | 0, x, yBase - sc * 0.36, z, sc, qRand(), 1, sd, 1, 0);
    if (sc > 1.1) for (let j = 0; j < 5; j++) {
      const sx = x + rr(-1.4, 1.4) * sc, sz = z + rr(-1.4, 1.4) * sc;
      if (inRiverClear(sx, sz, 1.4) || flatMask(sx, sz) > 0.04) continue;
      const sf = floorsAt(sx, sz); if (!sf.length) continue;
      const sy = sf[sf.length - 2], ssc = rr(0.12, 0.36);
      solid(rnd() * 4 | 0, sx, sy - ssc * 0.34, sz, ssc, qRand(), 1, sd, 1, 0);
    }
  }
  rseed(9);
  for (let i = 0; i < 2600; i++) {
    const k = pickV(), rx = T.wp[k], ry = T.wp[k + 1], rz = T.wp[k + 2];
    if (T.wn[k + 1] < 0.7 || hypot(rx, rz) > 170 || nearFly(rx, ry, rz, 6) || inRiverClear(rx, rz, 1.8)) continue;
    const sc = rr(0.25, 1.3) * (rnd() < 0.1 ? 2 : 1);
    if (sc > 0.45 && flatMask(rx, rz) > 0.04) continue;
    const gy9 = sc > 0.9 ? gyMin(rx, rz, sc * 0.6) : gy(rx, rz);
    solid(rnd() * 4 | 0, rx, gy9 - sc * 0.36, rz, sc, qRand(), 1, rnd(), 1, 0);
  }

  rseed(10);
  for (let i = 0; i < 60000; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], ny = T.wn[k + 1];
    if (hypot(x, z) > 172 || y > -3 || (ny > 0.8 && rnd() < 0.6) || nearFly(x, y, z, 3.5)) continue;
    const sc = (0.35 + 2.1 * pow(rnd(), 2.6)) * (ny > 0.8 ? 0.5 : 1), q = qRand();
    // keep large blocking rock chunks out of the main river channel
    if (ny > 0.45 && sc > 0.55 && inRiverClear(x, z, 1.8)) continue;
    if (sc > 0.6 && flatMask(x, z) > 0.04) continue; // no blocking rocks inside the clearing
    const cy = ny > 0.55 ? (sc > 0.85 ? gyMin(x, z, sc * 0.55) : gy(x, z)) - sc * 0.38 : y - ny * sc * 0.38;
    chunks[(sc > 1.15 ? 3 : 0) + (rnd() * 3 | 0)][cellOf(x, z)].push(x - T.wn[k] * sc * 0.3, cy, z - T.wn[k + 2] * sc * 0.3, sc, q[0], q[1], q[2], q[3], 1, rnd(), sc > 1.15 ? 0 : 96, 0);
  }
  rseed(11);
  for (let i = 0; i < 170000; i++) {
    const k = pickV(), x = T.wp[k] + rr(-0.4, 0.4), z = T.wp[k + 2] + rr(-0.4, 0.4);
    if (T.wn[k + 1] < 0.8 || hypot(x, z) > 170) continue;
    const y = gy(x, z);
    if (nearFly(x, y, z, 1.3)) continue;
    const sc = 0.05 + 0.3 * pow(rnd(), 2), q = qRand();
    // reduce pebble clutter inside the clear river water surface
    if (inRiverClear(x, z, 0.2) && rnd() < 0.72) continue;
    nth++ % THIN || chunks[6][cellOf(x, z)].push(x, y - sc * 0.30, z, sc, q[0], q[1], q[2], q[3], 1, rnd(), 44, 0);
  }
  // --- giant taro (Alocasia) clumps: 3 distinct variants (5 = young 2-leaf, 10 = medium 4-leaf, 11 = lush 6-leaf)
  rseed(29);
  const taroIds = [5, 10, 11];
  const taro = (x, z, s) => {
    if (inRiverClear(x, z, 0.9) || nearPose(x, z, 4.5)) return;
    const f = floorsAt(x, z); if (!f.length) return;
    const y = f[f.length - 2];
    if (y > -34 || grad(x, y, z)[1] < 0.66 || nearFly(x, y, z, 2.5)) return;
    const isYoung = rnd() < 0.28;
    const id = isYoung ? 5 : taroIds[(rnd() * 3) | 0];
    const sc = s * (isYoung ? rr(0.55, 0.88) : rr(0.88, 1.32));
    const q = qMul(qAxis(0, 1, 0, rnd() * TAU), qMul(qAxis(1, 0, 0, rr(-0.15, 0.15)), qAxis(0, 0, 1, rr(-0.14, 0.14))));
    solid(id, x, y - 0.07 * sc, z, sc, q, 6, rnd(), 1, 0);
  };
  for (let i = 0; i < 70; i++) {
    const z = rr(-140, 128), side = rnd() < 0.5 ? -1 : 1, cx = riverX(z) + side * (riverHalfW(z) + rr(1.6, 5.5)), n = 2 + (rnd() * 3 | 0);
    for (let j = 0; j < n; j++) taro(cx + rr(-1.6, 1.6), z + rr(-1.8, 1.8), rr(1.0, 1.7));
  }
  for (let i = 0; i < 34; i++) {
    const t = rnd(), a = rnd() * TAU, r = FLATZ[4] + FLATZ[5] * rr(0.35, 1.1);
    const cx = mix(FLATZ[0], FLATZ[2], t) + cos(a) * r, cz = mix(FLATZ[1], FLATZ[3], t) + sin(a) * r;
    if (flatMask(cx, cz) > 0.75) continue;
    const n = 2 + (rnd() * 3 | 0);
    for (let j = 0; j < n; j++) taro(cx + rr(-1.8, 1.8), cz + rr(-1.8, 1.8), rr(1.1, 1.9));
  }
  // --- climbing green vines, hanging flowering vines (bougainvillea), and source-matched fallen petals
  rseed(37);
  const flowerSources = [];
  let vinesCount = 0, flowersCount = 0, petalsCount = 0;
  const addVine = (vx, vy, vz, len, flowering, colSeed) => {
    vinesCount++;
    const strands = flowering ? 3 : 2;
    for (let s = 0; s < strands; s++) {
      const ox = rr(-0.65, 0.65), oz = rr(-0.55, 0.55), sl = len * rr(0.78, 1.18);
      const yaw = rnd() * TAU, swayH = sl * 0.65;
      // main trailing green vine ribbon (sways automatically via W_LEAF)
      leaf(big, vx + ox, vy, vz + oz, sl, yaw, PI - rr(0.03, 0.22), rr(0.14, 0.24), swayH, 2, rnd(), rnd(), rr(0.24, 0.58));
      // paired side leaves down the trailing stem
      const nL = max(4, floor(sl * 2.4));
      for (let j = 0; j < nL; j++) {
        const t = (j + 0.4) / nL, ly = vy - sl * t;
        leaf(big, vx + ox + rr(-0.34, 0.34), ly, vz + oz + rr(-0.34, 0.34), rr(0.48, 0.92), rnd() * TAU, rr(1.10, 2.40), rr(0.18, 0.32), swayH * t, rnd() < 0.65 ? 2 : 3, rnd(), rnd(), rr(0.28, 0.65));
      }
      // compact 3-5 petal bougainvillea blossom balls (type 6 = veinless rounded rose-pink / peach / cream petals)
      if (flowering) {
        const nClusters = 3 + (rnd() * 3 | 0);
        for (let ci = 0; ci < nClusters; ci++) {
          const t = rr(0.14, 0.94), cy = vy - sl * t;
          const cx = vx + ox + rr(-0.48, 0.48), cz = vz + oz + rr(-0.48, 0.48);
          const nPetals = 3 + (rnd() * 3 | 0);
          for (let j = 0; j < nPetals; j++) {
            const pa = j / nPetals * TAU + rr(-0.35, 0.35);
            const pr = rr(0.06, 0.16);
            leaf(
              big,
              cx + cos(pa) * pr, cy + rr(-0.08, 0.08), cz + sin(pa) * pr,
              rr(0.24, 0.42), pa, rr(0.65, 2.35), rr(0.18, 0.30),
              swayH * t, 6, clamp(colSeed + rr(-0.06, 0.06), 0, 1), rnd(), rr(0.32, 0.65)
            );
            flowersCount++;
          }
        }
      }
    }
    if (flowering) flowerSources.push([vx, vy, vz, colSeed]);
  };
  // 1) curated hero flowering & green vines on the OUTER camera/river-facing surface of the main river arch (ARCHES[1]: x=-3.5, z=-34, minorR=4.2)
  const archVines = [
    [-12.2, -34 + 4.9, 5.8, true, 0.12],
    [-7.8,  -34 + 5.0, 6.4, true, 0.28],
    [-3.2,  -34 + 5.1, 5.6, true, 0.08],
    [1.8,   -34 + 5.0, 6.0, true, 0.42],
    [6.4,   -34 + 4.8, 5.2, true, 0.80],
    [-9.5,  -34 - 4.9, 5.5, true, 0.18],
    [-1.0,  -34 - 5.0, 5.8, true, 0.35],
    [5.2,   -34 - 4.9, 5.0, false, 0.0],
  ];
  for (const [ax, az, alen, isF, cSeed] of archVines) {
    const archTopY = -47.5 + sqrt(max(1, 15.5 * 15.5 - (ax + 3.5) * (ax + 3.5))) * 1.32;
    addVine(ax, archTopY + 1.2, az, alen, isF, cSeed);
  }
  // 2) curated flowering vines on the central canyon window pillar ([19, -15], radius ~4.8) facing the river
  for (const [px, py, pz, plen, cSeed] of [
    [13.8, -22, -14.2, 6.0, 0.15],
    [14.2, -28, -11.6, 4.8, 0.34],
    [14.0, -24, -18.0, 5.4, 0.78],
  ]) addVine(px, py, pz, plen, true, cSeed);
  // 3) cliffside & canyon rock walls hugging the main river valley (pushed OUTWARD along +T.wn into open air)
  for (let i = 0; i < 65000 && flowerSources.length < 34; i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], ny = T.wn[k + 1];
    if (z < -115 || z > 95 || y < -40 || y > -14) continue;
    if (ny > 0.42 || ny < -0.88) continue;
    const distR = abs(x - riverX(z));
    if (distR < riverHalfW(z) + 2.5 || distR > 38) continue;
    const isFlowering = distR < 28 && rnd() < 0.42;
    addVine(x + T.wn[k] * 0.65, y, z + T.wn[k + 2] * 0.65, rr(3.6, 7.8), isFlowering, rnd());
  }
  // 4) sparse fallen & floating petals (< 1/3 density so the clear emerald-teal river stays clean)
  for (const [sx, sy, sz, colSeed] of flowerSources) {
    const nWater = 2 + (rnd() * 2 | 0);
    for (let i = 0; i < nWater; i++) {
      const pz = sz + rr(-1.0, 14.0);
      if (pz < -145 || pz > 132) continue;
      const px = riverX(pz) + rr(-riverHalfW(pz) * 0.80, riverHalfW(pz) * 0.80);
      const py = gy(px, pz);
      if (py > -36) continue;
      leaf(big, px, py + 0.075, pz, rr(0.16, 0.28), rnd() * TAU, rr(1.44, 1.56), rr(0.12, 0.20), 0, 6, clamp(colSeed + rr(-0.07, 0.07), 0, 1), rnd(), rr(0.14, 0.28));
      petalsCount++;
    }
    const nSoil = 2 + (rnd() * 3 | 0);
    for (let i = 0; i < nSoil; i++) {
      const px = sx + rr(-3.8, 3.8), pz = sz + rr(-2.5, 4.5);
      const py = gy(px, pz);
      if (py > -34 || grad(px, py, pz)[1] < 0.62) continue;
      leaf(big, px, py + 0.05, pz, rr(0.16, 0.26), rnd() * TAU, rr(1.40, 1.54), rr(0.12, 0.19), 0, 6, clamp(colSeed + rr(-0.07, 0.07), 0, 1), rnd(), rr(0.16, 0.30));
      petalsCount++;
    }
  }
  console.log('[Vines]', { vinesCount, flowersCount, petalsCount, flowerSourcesCount: flowerSources.length });

  // --- decorate bare cliff walls south of the clearing & by the river bend (MESAS[10]: [33,29,37,12], MESAS[17]: [22,67,24,80])
  rseed(43);
  // multi-layered hanging vines, crevice ferns & sparse veinless rose/cream flower clusters on both cliff walls
  const isBareCliff = (x, z) => (x > 19 && x < 44 && z > 6 && z < 36) || (x > 11 && x < 31 && z > 58 && z < 84);
  let cliffVines = 0, cliffFerns = 0;
  for (let i = 0; i < 90000 && (cliffVines < 26 || cliffFerns < 22); i++) {
    const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], ny = T.wn[k + 1];
    if (!isBareCliff(x, z) || y < -42 || y > -11) continue;
    const ox = x + T.wn[k] * 0.55, oz = z + T.wn[k + 2] * 0.55;
    if (cliffVines < 26 && ny < 0.35 && ny > -0.75 && y > -32) {
      addVine(ox, y, oz, rr(3.2, 7.6), rnd() < 0.28, rnd() < 0.72 ? rr(0.08, 0.45) : rr(0.76, 0.95));
      cliffVines++;
    } else if (cliffFerns < 22 && ny > 0.25 && ny < 0.85) {
      const fYaw = atan2(T.wn[k + 2], T.wn[k]), nF = 5 + (rnd() * 5 | 0);
      for (let j = 0; j < nF; j++) {
        leaf(big, ox, y - 0.05, oz, rr(0.65, 1.45), fYaw + rr(-1.1, 1.1), rr(0.35, 1.25), rr(0.11, 0.19), 0.35, rnd() < 0.65 ? 2 : 3, rnd(), rnd(), rr(0.28, 0.62));
      }
      cliffFerns++;
    }
  }
  // 3) 3 skyline trees perched along the cliff rim leaning gently toward the main river
  for (const [tx, tz, tKind, tH] of [[31.5, 18.5, 0, 18], [34.5, 25.5, 1, 21], [21.5, 70.0, 0, 17]]) {
    const f = floorsAt(tx, tz);
    if (!f.length) continue;
    const ty = f[f.length - 2];
    if (ty > -3) continue;
    column(tx, ty - 0.4, tz, min(tH, -2 - ty), tKind, 1.0);
  }
  // --- forest wildlife: deer in sunlit canyon clearings (mesh 9 = meshTubes repurposed as low-poly deer)
  rseed(17);
  const deerHerds = [
    [...rel(0, 16, -2), 3],
    [...rel(2, 17, 1.2), 2],
    [...rel(3, 18, 0.5), 3],
    [...rel(4, 18, 3.0), 2],
    [...rel(5, 14, -2.5), 2],
    [4, -76, 3], [52, 18, 2], [-22, 46, 2], [12, 74, 2],
  ];
  for (const [hx, hz, count] of deerHerds) {
    for (let i = 0; i < count; i++) {
      const dx = hx + rr(-3.8, 3.8), dz = hz + rr(-3.8, 3.8);
      const y = gy(dx, dz);
      if (y > -10 || grad(dx, y, dz)[1] < 0.72) continue;
      const sc = i === 0 ? rr(1.12, 1.28) : rr(0.86, 1.08);
      const yaw = rnd() * TAU;
      solid(9, dx, y - 0.04, dz, sc, qAxis(0, 1, 0, yaw), 5, rnd(), 1, 0);
    }
  }
  // --- meadow fireflies & sunlit butterflies hovering under canyon light shafts
  rseed(23);
  for (let i = 0; i < 650; i++) {
    const a = rnd() * TAU, r = sqrt(rnd()) * 115, fx = cos(a) * r, fz = sin(a) * r;
    const fy = gy(fx, fz);
    if (fy > -8) continue;
    const h = rr(0.6, 8.5);
    glint(fx, fy + h, fz, h, rnd(), rnd(), rr(0.020, 0.042), 0);
  }
  // --- whale fluke (10) and shipwreck (11) safely hidden underground (1 dummy each to keep WebGPU buffers valid)
  solid(10, 0, -999, 0, 0.001, [0, 0, 0, 1], 2, 0, 1, 0);
  solid(11, 0, -999, 0, 0.001, [0, 0, 0, 1], 3, 0, 1, 0);

  // --- bubbles removed (1 hidden dummy)
  bubbles.push(0, -999, 0, 0.001, 0, 1, 1, 0);

  // --- pack leaves (36 bytes: 8 floats + 4 unorm8), sorted by culling cell
  const pack = (L, step = 1, wm = 1) => {
    let n = 0; const start = new Uint32Array(nCells + 1);
    for (let c = 0; c < nCells; c++) { start[c] = n; n += Math.ceil(L[c].length / 12 / step); }
    start[nCells] = n;
    const buf = new ArrayBuffer(n * 36), f = new Float32Array(buf), u8 = new Uint8Array(buf), lo = new Float32Array(nCells).fill(1e9), hi = new Float32Array(nCells).fill(-1e9);
    let k = 0;
    for (let c = 0; c < nCells; c++) { const a = L[c]; for (let i = 0; i < a.length; i += 12 * step, k++) {
      for (let j = 0; j < 8; j++) f[k * 9 + j] = a[i + j];
      f[k * 9 + 6] *= wm;
      u8[k * 36 + 32] = a[i + 8]; u8[k * 36 + 33] = a[i + 9] * 255; u8[k * 36 + 34] = a[i + 10] * 255; u8[k * 36 + 35] = a[i + 11] * 255;
      const y = a[i + 1], l = a[i + 3]; if (y - l < lo[c]) lo[c] = y - l; if (y + l > hi[c]) hi[c] = y + l;
    } }
    return { buf, n, start, lo, hi };
  };

  // --- half-res volume: r = openness, g = skylight
  const hx = NX / 2, hy = NY / 2, hz = NZ / 2, volD = new Uint8Array(hx * hy * hz * 2);
  let Lp = new Float32Array(hx * hz).fill(1), Ln = new Float32Array(hx * hz), tmp = new Float32Array(hx * hz);
  for (let y = hy - 1; y >= 0; y--) {
    for (let z = 0; z < hz; z++) for (let x = 0; x < hx; x++) { const i = x + hx * z; tmp[i] = (Lp[x > 0 ? i - 1 : i] + 2 * Lp[i] + Lp[x < hx - 1 ? i + 1 : i]) * 0.25; }
    for (let z = 0; z < hz; z++) for (let x = 0; x < hx; x++) {
      const i = x + hx * z, b = (tmp[z > 0 ? i - hx : i] + 2 * tmp[i] + tmp[z < hz - 1 ? i + hx : i]) * 0.25;
      const g0 = gi(x * 2, y * 2, z * 2);
      const d = (D[g0] + D[g0 + 1] + D[g0 + NX] + D[g0 + NX + 1] + D[g0 + NX * NY] + D[g0 + NX * NY + 1] + D[g0 + NX * NY + NX] + D[g0 + NX * NY + NX + 1]) * 0.125;
      const o = x + hx * (y + hy * z);
      const l = b * clamp(0.5 - d / 1.5, 0, 1) * (1 - min(kelpAbs[o], 0.5));
      Ln[i] = l;
      volD[o * 2] = clamp(0.5 - d / 12, 0, 1) * 255; volD[o * 2 + 1] = min(1, b) * 255;
    }
    const t = Lp; Lp = Ln; Ln = t;
  }

  // --- ground map: r wildflower cover, g main river mask (0..0.55 wet bank, 0.55..1 river channel), b canyon tint zone, a dust/humus
  const gm = new Uint8Array(512 * 512 * 4);
  for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) {
    const x = (i + 0.5) / 512 * 384 - 192, z = (j + 0.5) / 512 * 384 - 192, o = (i + 512 * j) * 4;
    gm[o] = magAt(x, z) * 255; gm[o + 1] = riverMask(x, z) * 255; gm[o + 2] = zoneP(x, z) * 255; gm[o + 3] = sstep(0.42, 0.6, fbm(x * 0.04, 3, z * 0.04, 3)) * 255;
  }

  // --- soaring birds & canyon songbird flocks (reusing animated manta/fish GPU pipelines)
  rseed(13);
  const fish = [];
  // flocks of swallows / songbirds weaving above the canyon floor and between treetops
  const flocks = [[0, -18, 0, 16, 26], [8, -22, -62, 22, 30], [50, -16, 14, 18, 22], [-46, -15, 22, 18, 22], [10, -19, 76, 18, 24], [-18, -12, -28, 16, 20]];
  for (const [cx, cy, cz, rad, cnt] of flocks) {
    const dir = rnd() < 0.5 ? 1 : -1;
    const spd = rr(0.28, 0.44) * dir;
    const ph = rnd() * TAU;
    for (let i = 0; i < cnt; i++) {
      fish.push(cx + rr(-3, 3), cy + rr(-2.5, 3.5), cz + rr(-3, 3), rad + rr(-2.5, 2.5), rnd(), spd * rr(0.92, 1.08), rr(0.55, 0.95), ph + rr(-0.35, 0.35));
    }
  }
  // soaring hawks / eagles circling high above the canyon & forest canopy
  const mantas = [
    [0, -4, -10, 26, 0.2, 0.14, 2.6, 0.1],
    [12, -1, -72, 32, 1.8, -0.12, 2.9, 1.3],
    [-28, -3, 18, 24, 3.1, 0.15, 2.4, 2.4],
    [42, 1, 24, 28, 4.2, -0.13, 2.7, 3.7],
    [6, 0, 74, 25, 5.1, 0.14, 2.5, 4.9],
    [-40, -2, -46, 30, 0.9, 0.11, 2.8, 5.5],
    [22, -6, -34, 20, 2.5, -0.16, 2.2, 0.8],
  ];
  const mantaArr = [];
  for (const m of mantas) mantaArr.push(...m);

  // --- drifting dust/pollen particles
  const snow = new Float32Array(5000 * 4);
  for (let i = 0; i < snow.length; i++) snow[i] = rnd();

  const sol = { data: [], ranges: [] }; let si = 0;
  for (let m = 0; m < 12; m++) { const a = solids[m] || []; sol.ranges.push([si, a.length / 12]); si += a.length / 12; for (let i = 0; i < a.length; i++) sol.data.push(a[i]); }
  const packC = (L) => {
    let n = 0; const start = new Uint32Array(nCells + 1);
    for (let c = 0; c < nCells; c++) { start[c] = n; n += L[c].length / 12; }
    start[nCells] = n;
    const data = new Float32Array(n * 12), lo = new Float32Array(nCells).fill(1e9), hi = new Float32Array(nCells).fill(-1e9);
    let k = 0;
    for (let c = 0; c < nCells; c++) { const a = L[c]; for (let i = 0; i < a.length; i += 12) { for (let j = 0; j < 12; j++) data[k++] = a[i + j]; lo[c] = min(lo[c], a[i + 1] - 3); hi[c] = max(hi[c], a[i + 1] + 3); } }
    return { data, n, start, lo, hi };
  };
  return { gy, glints: new Float32Array(glints), chunks: chunks.map(packC), props: props.map(packC), big: pack(big), bigF: pack(big, 2, 1.5), small: pack(small), solids: { data: new Float32Array(sol.data), ranges: sol.ranges }, bubbles: new Float32Array(bubbles), volD, gm, fish: new Float32Array(fish), mantas: new Float32Array(mantaArr), snow };
}
const fract = (x) => x - floor(x);

// ---------------------------------------------------------------- procedural meshes
function meshChunk(sd, sub = 2, det = sub > 2) {
  if (LV > 1 && sub > 1) sub--;
  rseed(100 + sd);
  const pl = []; for (let i = 0; i < 4; i++) { const q = qRand(); pl.push([q[0], q[1], q[2], rr(0.8, 0.98)]); const l = hypot(q[0], q[1], q[2]) || 1; pl[i][0] /= l; pl[i][1] /= l; pl[i][2] /= l; }
  return icosphere(sub, (x, y, z) => {
    let r = 1 + (fbm(x * 1.6 + sd, y * 1.6, z * 1.6, 2) - 0.5) * 0.9 + (det ? (fbm(x * 4 + sd, y * 4, z * 4, 2) - 0.5) * 0.25 : 0);
    let px = x * r, py = y * r * 0.8, pz = z * r;
    for (const p of pl) { const d = px * p[0] + py * p[1] + pz * p[2] - p[3]; if (d > 0) { px -= p[0] * d; py -= p[1] * d; pz -= p[2] * d; } }
    return [px, py, pz];
  });
}
function meshLathe(prof, seg, lump, ribs = 0) {
  // Reuse unused sponge slot 5 (seg === 16) for the 3rd giant taro variant (young tall 2-leaf clump)
  if (seg === 16) return meshTaro(2, 419, 0.78, 1.18);
  const m = new Mesh(), rings = [];
  for (const [r, h, ao] of prof) { const ring = []; for (let s = 0; s < seg; s++) { const a = s / seg * TAU, rl = r * (1 + lump * (fbm(cos(a) * 1.5 + h * 2, h * 3, sin(a) * 1.5, 2) - 0.5) + 0.07 * cos(ribs * a + h * 1.5)); ring.push(m.v(cos(a) * rl, h, sin(a) * rl, ao)); } rings.push(ring); }
  for (let k = 0; k < rings.length - 1; k++) for (let s = 0; s < seg; s++) { const s2 = (s + 1) % seg; m.quad(rings[k][s], rings[k + 1][s], rings[k + 1][s2], rings[k][s2]); }
  return m;
}
// Shared deterministic skeleton for procedural 3D trees (normalized height = 1.0)
// variant 0 = broadleaf canyon oak (wide multi-tiered limbs); variant 1 = tall canyon cedar/pine (whorled boughs)
function treeTemplate(variant) {
  rseed(variant === 0 ? 301 : 307);
  const nrm = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const segs = []; // { pts, r0, r1, depth }
  const tips = []; // [x, y, z, radiusWeight]
  const isCedar = variant === 1;

  // Subtle grounded surface roots (tightly tucked near trunk base, no skirt/umbrella look)
  const nRoots = isCedar ? 3 : 4;
  for (let i = 0; i < nRoots; i++) {
    const a = i / nRoots * TAU + rr(-0.3, 0.3);
    const out = rr(0.032, 0.048);
    segs.push({
      pts: [[cos(a) * out, -0.015, sin(a) * out], [cos(a) * out * 0.52, 0.022, sin(a) * out * 0.52], [0, 0.065, 0]],
      r0: isCedar ? 0.012 : 0.016, r1: isCedar ? 0.008 : 0.011, depth: 1,
    });
  }

  // Main trunk with natural subtle S-bend & slight flare only at the very bottom
  const trunkPts = [];
  const tSegs = 7;
  const leanX = rr(-0.035, 0.035), leanZ = rr(-0.035, 0.035);
  const swayA = rnd() * TAU;
  for (let k = 0; k <= tSegs; k++) {
    const t = k / tSegs;
    const bend = sin(t * PI) * (isCedar ? 0.022 : 0.042) + sin(t * TAU) * (isCedar ? 0.006 : 0.012);
    trunkPts.push([leanX * t + cos(swayA) * bend, t * (isCedar ? 0.96 : 0.85), leanZ * t + sin(swayA) * bend]);
  }
  const baseR = isCedar ? 0.027 : 0.036, topR = isCedar ? 0.006 : 0.010;
  segs.push({ pts: trunkPts, r0: baseR, r1: topR, depth: 0, flare: true });

  const trunkAt = (t) => {
    const ft = clamp(t, 0, 1) * tSegs;
    const i = min(floor(ft), tSegs - 1), f = ft - i;
    const a = trunkPts[i], b = trunkPts[i + 1];
    return [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
  };

  // Recursive curved branching helper (3 levels for broadleaf oak, 2-3 for cedar)
  const addBranch = (origin, dir, len, r0, depth, maxDepth) => {
    const d0 = nrm(dir);
    const curveLift = isCedar ? (depth === 1 ? -0.10 : 0.14) : rr(0.08, 0.28);
    const d1 = nrm([d0[0] + rr(-0.22, 0.22), d0[1] + curveLift * 0.55, d0[2] + rr(-0.22, 0.22)]);
    const d2 = nrm([d1[0] + rr(-0.24, 0.24), d1[1] + curveLift + (isCedar && depth === 1 ? 0.22 : 0.08), d1[2] + rr(-0.24, 0.24)]);
    const p1 = [origin[0] + d0[0] * len * 0.36, origin[1] + d0[1] * len * 0.36, origin[2] + d0[2] * len * 0.36];
    const p2 = [p1[0] + d1[0] * len * 0.34, p1[1] + d1[1] * len * 0.34, p1[2] + d1[2] * len * 0.34];
    const p3 = [p2[0] + d2[0] * len * 0.30, p2[1] + d2[1] * len * 0.30, p2[2] + d2[2] * len * 0.30];
    const r1 = r0 * (depth === maxDepth ? 0.38 : 0.56);
    segs.push({ pts: [origin, p1, p2, p3], r0, r1, depth });

    if (depth < maxDepth) {
      const nKids = isCedar ? 2 : (depth === 1 ? 3 : 2);
      for (let k = 0; k < nKids; k++) {
        const baseA = atan2(d1[2], d1[0]);
        const spA = baseA + (k - (nKids - 1) * 0.5) * rr(0.65, 1.05) + rr(-0.26, 0.26);
        const pitch = isCedar ? rr(-0.08, 0.32) : rr(0.18, 0.72);
        const kd = nrm([cos(spA) * cos(pitch), sin(pitch), sin(spA) * cos(pitch)]);
        const startP = k === nKids - 1 ? p3 : (k === 0 ? [mix(p1[0], p2[0], 0.55), mix(p1[1], p2[1], 0.55), mix(p1[2], p2[2], 0.55)] : p2);
        addBranch(startP, kd, len * rr(0.54, 0.74), r1 * 0.88, depth + 1, maxDepth);
      }
      if (!isCedar && depth >= 2) tips.push([p3[0], p3[1], p3[2], 0.82]);
    } else {
      tips.push([p3[0], p3[1], p3[2], isCedar ? 0.95 : 1.0]);
    }
  };

  if (isCedar) {
    // Tiered evergreen whorls raised significantly higher for a tall, airy forest understory
    const tiers = 5;
    for (let ti = 0; ti < tiers; ti++) {
      const tt = 0.52 + ti / (tiers - 1) * 0.43;
      const origin = trunkAt(tt);
      const count = tt > 0.80 ? 3 : 4;
      const tierLen = mix(0.24, 0.085, (tt - 0.52) / 0.43);
      const tierR = mix(0.011, 0.0045, (tt - 0.52) / 0.43);
      for (let j = 0; j < count; j++) {
        const a = j / count * TAU + ti * 0.92 + rr(-0.25, 0.25);
        const pitch = mix(0.02, 0.32, (tt - 0.52) / 0.43);
        addBranch(origin, [cos(a) * cos(pitch), sin(pitch), sin(a) * cos(pitch)], tierLen * rr(0.85, 1.15), tierR, 1, 2);
      }
    }
    tips.push([trunkPts[tSegs][0], trunkPts[tSegs][1] + 0.03, trunkPts[tSegs][2], 1.15]);
  } else {
    // Broadleaf oak: taller clear trunk below sweeping high canopy limbs
    const nMain = 6;
    for (let i = 0; i < nMain; i++) {
      const tt = 0.58 + i / (nMain - 1) * 0.32;
      const origin = trunkAt(tt);
      const a = i * 2.399 + rr(-0.28, 0.28);
      const pitch = mix(0.46, 0.98, (tt - 0.58) / 0.32);
      const len = mix(0.30, 0.20, (tt - 0.58) / 0.32) * rr(0.88, 1.16);
      const r0 = mix(0.018, 0.011, (tt - 0.58) / 0.32);
      addBranch(origin, [cos(a) * cos(pitch), sin(pitch), sin(a) * cos(pitch)], len, r0, 1, 3);
    }
    tips.push([trunkPts[tSegs][0], trunkPts[tSegs][1] + 0.055, trunkPts[tSegs][2], 1.2]);
  }
  return { segs, tips };
}

function meshCoral(fan, lo = LV > 1) {
  const tpl = treeTemplate(fan ? 1 : 0);
  const m = new Mesh();
  for (const s of tpl.segs) {
    // Keep curved 3-4 point branch splines even in LOD so branches never turn into stiff straight rods
    const radSeg = s.depth === 0 ? (lo ? 6 : 9) : s.depth === 1 ? (lo ? 4 : 6) : 3;
    const pts = (lo && s.depth >= 2 && s.pts.length > 3) ? [s.pts[0], s.pts[2], s.pts[s.pts.length - 1]] : s.pts;
    const nn = max(1, pts.length - 1);
    m.tube(
      pts,
      (k) => {
        const t = k / nn;
        const base = mix(s.r0, s.r1, t);
        return s.flare && t < 0.16 ? base * (1 + 0.22 * pow(1 - t / 0.16, 2)) : base;
      },
      radSeg,
      true,
      (k) => clamp(0.45 + 0.55 * (k / nn), 0, 1)
    );
  }
  return m;
}

// Forest deer (clean low-poly silhouette using Mesh + m.tube(), facing +Z, hooves at y = 0)
function meshTubes() {
  const m = new Mesh();
  // Torso (rump to chest)
  m.tube([[0, 0.96, -0.56], [0, 1.00, -0.22], [0, 0.97, 0.16], [0, 1.03, 0.48]], (k) => [0.16, 0.21, 0.20, 0.19][k] || 0.16, 8, true, (k) => 0.75 + 0.05 * k);
  // Neck
  m.tube([[0, 1.04, 0.42], [0, 1.28, 0.58], [0, 1.54, 0.72]], (k) => [0.135, 0.105, 0.088][k] || 0.085, 7, true, (k) => 0.8 + 0.08 * k);
  // Head & snout
  m.tube([[0, 1.56, 0.67], [0, 1.58, 0.84], [0, 1.49, 1.05]], (k) => [0.095, 0.072, 0.042][k] || 0.04, 7, true, () => 0.95);
  // Ears
  for (const sx of [-1, 1]) {
    m.tube([[sx * 0.055, 1.62, 0.69], [sx * 0.145, 1.73, 0.64], [sx * 0.19, 1.78, 0.62]], (k) => [0.026, 0.028, 0.008][k] || 0.01, 4, true, () => 0.9);
  }
  // Antlers (elegant branching silhouette)
  for (const sx of [-1, 1]) {
    m.tube([[sx * 0.04, 1.65, 0.72], [sx * 0.12, 1.82, 0.66], [sx * 0.22, 1.98, 0.64], [sx * 0.24, 2.12, 0.72]], (k) => [0.019, 0.014, 0.010, 0.005][k] || 0.005, 4, true, () => 1.0);
    m.tube([[sx * 0.12, 1.82, 0.66], [sx * 0.14, 1.92, 0.80]], (k) => k ? 0.005 : 0.011, 4, true, () => 1.0);
    m.tube([[sx * 0.20, 1.95, 0.64], [sx * 0.30, 2.04, 0.66]], (k) => k ? 0.004 : 0.009, 4, true, () => 1.0);
  }
  // Short tail
  m.tube([[0, 0.98, -0.54], [0, 0.95, -0.68], [0, 0.86, -0.71]], (k) => [0.055, 0.045, 0.02][k] || 0.02, 5, true, () => 0.8);
  // Front legs (left & right)
  for (const sx of [-1, 1]) {
    m.tube([[sx * 0.11, 0.92, 0.38], [sx * 0.105, 0.48, 0.40], [sx * 0.10, 0.0, 0.39]], (k) => [0.058, 0.036, 0.024][k] || 0.024, 6, true, (k) => 0.4 + 0.2 * k);
  }
  // Hind legs (left & right, subtle hock bend)
  for (const sx of [-1, 1]) {
    m.tube([[sx * 0.12, 0.92, -0.44], [sx * 0.115, 0.62, -0.34], [sx * 0.11, 0.38, -0.52], [sx * 0.105, 0.0, -0.49]], (k) => [0.078, 0.052, 0.034, 0.024][k] || 0.024, 6, true, (k) => 0.4 + 0.15 * k);
  }
  return m;
}
// giant taro / Alocasia clump: n organically curving petioles with ruffled, asymmetric, gently drooping blades.
// aux: petiole 0.12..0.42, blade 0.62 (+ midrib up to 1); base sits at y = 0 for anchored sway.
function meshTaro(n, seed, hScale = 1, spread = 1) {
  rseed(seed);
  const m = new Mesh(), NXL = 14, NR = 5;
  const outer = (x) => x >= 0 ? 0.5 * pow(1 - x, 0.82) * (1 - 0.10 * x) : mix(0.5, 0.28, pow(-x / 0.32, 1.35));
  const inner = (x) => x >= 0 ? 0 : 0.28 * pow(-x / 0.32, 1.08);
  for (let i = 0; i < n; i++) {
    const yaw = i / n * TAU + rr(-0.52, 0.52), cy = cos(yaw), sy = sin(yaw);
    const isShortShoot = i >= n - 1 && n >= 4;
    const H = rr(0.62, 1.18) * hScale * (i === 0 ? 1.16 : isShortShoot ? 0.68 : 1);
    const out = rr(0.18, 0.42) * spread * (isShortShoot ? 0.75 : 1);
    const bendSide = rr(-0.10, 0.10);
    const stem = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5, r = out * pow(t, 1.45), lat = bendSide * sin(t * PI);
      stem.push([cy * r - sy * lat, H * t, sy * r + cy * lat]);
    }
    m.tube(stem, (k) => mix(0.036, 0.014, k / 5) * (isShortShoot ? 0.82 : 1), 6, false, (k) => 0.12 + 0.3 * k / 5);
    const top = stem[5], L = rr(0.56, 0.92) * (0.86 + 0.22 * H) * (isShortShoot ? 0.78 : 1);
    const pitch = rr(-0.46, 0.12);
    const cp = cos(pitch), sp = sin(pitch);
    const d = [cy * cp, sp, sy * cp], s = [-sy, 0, cy], up = [-cy * sp, cp, -sy * sp];
    const droop = rr(0.22, 0.38), cup = rr(0.04, 0.09);
    const leafPh = rnd() * TAU, twist = rr(-0.16, 0.16);
    const asymL = rr(0.86, 1.12), asymR = rr(0.86, 1.12);
    for (const sg of [-1, 1]) {
      const asym = sg > 0 ? asymL : asymR;
      const grid = [];
      for (let j = 0; j <= NXL; j++) {
        const x = mix(-0.32, 1, j / NXL), row = [];
        for (let k = 0; k <= NR; k++) {
          const edgeT = k / NR;
          const y = mix(inner(x), outer(x), edgeT) * sg * asym, ay = abs(y);
          // natural wavy ruffled margin + soft tip droop + subtle midrib twist (avoids stiff umbrella shape)
          const ruffle = (sin(x * 10.5 + leafPh + sg * 0.7) * 0.052 + sin(x * 18.5 + leafPh * 1.6) * 0.024) * edgeT * edgeT;
          const tipDroop = -droop * (x >= 0 ? pow(x, 1.55) : x * x * 0.55);
          const edgeCurl = -cup * pow(ay / 0.5, 1.6);
          const sideTwist = twist * y * (0.4 + 0.6 * max(x, 0));
          const b = (tipDroop + edgeCurl + ruffle + sideTwist + 0.014 * max(0, 1 - ay / 0.06)) * L;
          const px = x * L, py = y * L;
          row.push(m.v(
            top[0] + d[0] * px + s[0] * py + up[0] * b,
            top[1] + d[1] * px + s[1] * py + up[1] * b,
            top[2] + d[2] * px + s[2] * py + up[2] * b,
            0.62 + 0.38 * max(0, 1 - ay / 0.05)
          ));
        }
        grid.push(row);
      }
      for (let j = 0; j < NXL; j++) for (let k = 0; k < NR; k++) {
        const a = grid[j][k], b = grid[j + 1][k], c = grid[j + 1][k + 1], e = grid[j][k + 1];
        if (sg > 0) m.quad(a, b, c, e); else m.quad(a, e, c, b);
      }
    }
  }
  return m;
}
// 3 distinct giant taro clump variants across mesh slots 5 (via meshLathe), 10, and 11
function meshFluke() { return meshTaro(4, 401, 1.0, 1.05).build(); }
function meshShip() { return meshTaro(6, 409, 1.12, 0.92); }
// Soaring hawk / eagle (organic curved airfoil wings + smooth joined fan tail; aux = spanwise u in [-1, 1])
function meshManta() {
  const m = new Mesh(), NU = 48, M = 14, rings = [];
  for (let j = 0; j <= NU; j++) {
    const u = j / NU * 2 - 1, au = abs(u);
    // Natural curved hawk wing planform: fuller inner wing, gracefully swept outer primaries, upturned tip
    const chord = 0.29 * (1 - 0.58 * pow(au, 1.75)) + 0.05 * sin(au * PI);
    const sweep = 0.06 * sin(au * PI) - 0.26 * pow(au, 1.9);
    const zl = chord * 0.52 + sweep;
    const zt = -chord * 0.48 + sweep - 0.03 * sin(au * PI * 2.0);
    const dihedral = 0.045 * sin(au * PI * 0.5) + 0.06 * pow(au, 2.6);
    const th = 0.042 * pow(1 - au, 1.35) + 0.004 + 0.052 * exp(-pow(u / 0.13, 2));
    const ring = [];
    for (let k = 0; k < M; k++) {
      const a = k / M * TAU;
      const camber = 0.018 * (1 - abs(cos(a))) * (1 - 0.5 * au);
      ring.push(m.v(u, th * sin(a) * (0.72 + 0.28 * cos(a)) + dihedral + camber, mix(zt, zl, 0.5 + 0.5 * cos(a)), u));
    }
    rings.push(ring);
  }
  for (let j = 0; j < NU; j++) for (let k = 0; k < M; k++) { const k2 = (k + 1) % M; m.quad(rings[j][k], rings[j + 1][k], rings[j + 1][k2], rings[j][k2]); }
  // Sleek eagle body & head/beak along +Z
  const n0 = m.p.length / 3;
  m.tube([[0, 0.0, -0.32], [0, 0.01, -0.02], [0, 0.025, 0.22], [0, 0.03, 0.36], [0, 0.01, 0.46]], (k) => [0.042, 0.072, 0.068, 0.042, 0.011][k] || 0.011, 8, true);
  // Smooth continuous fan tail (joined curved fan, no broom strips)
  const NT = 10, tRoot = [], tTip = [];
  for (let j = 0; j <= NT; j++) {
    const s = j / NT * 2 - 1;
    tRoot.push(m.v(s * 0.055, 0.004, -0.24, 0));
    tTip.push(m.v(s * 0.19, 0.010 - 0.008 * s * s, -0.58 + 0.09 * s * s, 0));
  }
  for (let j = 0; j < NT; j++) {
    m.quad(tRoot[j], tTip[j], tTip[j + 1], tRoot[j + 1]);
    m.quad(tRoot[j], tRoot[j + 1], tTip[j + 1], tTip[j]);
  }
  for (let k = n0; k < m.aux.length; k++) m.aux[k] = 0;
  return m;
}
// Rainforest flying bird (reuses fish GPU pipeline; forward = +X, wings along +-Z)
// Distinct beak, rounded head, neck dip, full rounded chest, M-arc swept wings, and horizontal swallow fan tail
function meshFish() {
  const m = new Mesh();
  // [x, yOffset, halfHeight, halfWidth] from pointed beak tip (+X) through head, neck, full chest to tail root (-X)
  const prof = [
    [0.50,  0.042, 0.008, 0.008], // beak tip
    [0.40,  0.056, 0.024, 0.024], // beak base
    [0.34,  0.068, 0.056, 0.052], // rounded head
    [0.27,  0.050, 0.046, 0.044], // slight neck dip
    [0.18,  0.014, 0.088, 0.072], // full rounded breast/shoulders
    [0.04, -0.004, 0.092, 0.074], // deep belly
    [-0.12, 0.006, 0.064, 0.054], // tapering rear body
    [-0.28, 0.016, 0.028, 0.032], // slender rump / tail base
  ];
  const S = 8, rings = [];
  for (const [px, py, hh, hw] of prof) {
    const r = [];
    for (let k = 0; k < S; k++) {
      const a = k / S * TAU;
      r.push(m.v(px, py + sin(a) * hh, cos(a) * hw));
    }
    rings.push(r);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < S; k++) {
      const k2 = (k + 1) % S;
      m.quad(rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]);
    }
  }
  // Gull / rainforest bird M-arc wings anchored forward at the chest (x = 0.21..-0.02), double-sided
  for (const sz of [-1, 1]) {
    const rL = m.v(0.21, 0.028, sz * 0.055), rT = m.v(-0.02, 0.020, sz * 0.055);
    const wL = m.v(0.24, 0.072, sz * 0.24), wT = m.v(-0.03, 0.046, sz * 0.22); // wrist arched up & slightly forward
    const mL = m.v(0.06, 0.050, sz * 0.42), mT = m.v(-0.12, 0.030, sz * 0.36); // mid outer wing sweeping back
    const tip = m.v(-0.20, 0.018, sz * 0.58);                                 // slender swept wingtip
    if (sz > 0) {
      m.quad(rL, wL, wT, rT); m.quad(rL, rT, wT, wL);
      m.quad(wL, mL, mT, wT); m.quad(wL, wT, mT, mL);
      m.tri(mL, tip, mT);     m.tri(mL, mT, tip);
    } else {
      m.quad(rT, wT, wL, rL); m.quad(rT, rL, wL, wT);
      m.quad(wT, mT, mL, wL); m.quad(wT, wL, mL, mT);
      m.tri(mT, tip, mL);     m.tri(mT, mL, tip);
    }
  }
  // Horizontal spread fan / gentle swallow tail at -X (flat in XZ plane, double-sided)
  const tL = m.v(-0.26, 0.018,  0.030), tC = m.v(-0.26, 0.018, 0), tR = m.v(-0.26, 0.018, -0.030);
  const fL = m.v(-0.54, 0.024,  0.175), fML = m.v(-0.48, 0.022,  0.075), fC = m.v(-0.43, 0.020, 0);
  const fMR = m.v(-0.48, 0.022, -0.075), fR = m.v(-0.54, 0.024, -0.175);
  const tri2 = (a, b, c) => { m.tri(a, b, c); m.tri(a, c, b); };
  tri2(tL, fL, fML); tri2(tL, fML, tC);
  tri2(tC, fML, fC); tri2(tC, fC, fMR);
  tri2(tC, fMR, tR); tri2(tR, fMR, fR);
  return m;
}