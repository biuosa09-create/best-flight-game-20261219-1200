// The painted world: a small hand-rolled 3D projector draws the archipelago
// as flat-shaded terrain quads, a harbour town, pines, boats, the runway and
// the golden rings — painter-sorted, fogged toward the horizon.
import { H, TUNING, W } from './config.js';
import { clamp, hash2, lerp } from './random.js';
import { terrainColour, terrainHeight } from './terrain.js';

const heightCache = new Map();
function ground(x, z) {
  const key = `${Math.round(x)},${Math.round(z)}`;
  let h = heightCache.get(key);
  if (h === undefined) {
    if (heightCache.size > 24000) heightCache.clear();
    h = terrainHeight(x, z);
    heightCache.set(key, h);
  }
  return h;
}

const rgbCache = new Map();
function rgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) {
    c = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    rgbCache.set(hex, c);
  }
  return c;
}
function shaded(hex, fogRgb, fogAmt, light) {
  const c = rgb(hex);
  const r = clamp((c[0] * light) + (fogRgb[0] - c[0] * light) * fogAmt, 0, 255) | 0;
  const g = clamp((c[1] * light) + (fogRgb[1] - c[1] * light) * fogAmt, 0, 255) | 0;
  const b = clamp((c[2] * light) + (fogRgb[2] - c[2] * light) * fogAmt, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

// Camera sits behind and above the plane, rolling only part-way with it so
// the horizon stays readable in a steep bank.
export function makeCamera(f, cam) {
  const h = cam.heading, p = cam.pitch, roll = -cam.roll;
  const fwd = [Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p)];
  let right = [Math.cos(h), 0, -Math.sin(h)];
  let up = [-Math.sin(h) * Math.sin(p), Math.cos(p), -Math.cos(h) * Math.sin(p)];
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const r2 = right.map((v, i) => v * cr + up[i] * sr);
  const u2 = up.map((v, i) => v * cr - right[i] * sr);
  right = r2; up = u2;
  return {
    x: f.x - fwd[0] * 34, y: f.y - fwd[1] * 34 + 11, z: f.z - fwd[2] * 34,
    fwd, right, up, focal: H * 1.12, cx: W / 2, cy: H * 0.47,
  };
}

export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (cz < 6) return null;
  const cx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  const cy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  return { x: cam.cx + (cx * cam.focal) / cz, y: cam.cy - (cy * cam.focal) / cz, z: cz,
           scale: cam.focal / cz };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, pal, cam, time, missionId) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sea haze below the horizon line so clipped near ground never shows sky.
  const horizonY = cam.cy + Math.tan(cam.pitch ?? 0) * cam.focal;
  ctx.fillStyle = pal.water;
  ctx.fillRect(0, Math.min(H, horizonY + 40), W, H);

  // Sun, placed by time of day, with a soft halo.
  const sunAz = missionId === 'dusk-express' ? -2.25 : missionId === 'archipelago' ? 0.7 : 2.35;
  const sunEl = missionId === 'archipelago' ? 0.85 : 0.20;
  const sx = cam.x + Math.sin(sunAz) * 9000, sz = cam.z + Math.cos(sunAz) * 9000;
  const sp = project(cam, sx, cam.y + Math.tan(sunEl) * 9000, sz);
  if (sp) {
    const glow = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 260);
    glow.addColorStop(0, pal.sun);
    glow.addColorStop(0.18, 'rgba(255,214,160,0.55)');
    glow.addColorStop(1, 'rgba(255,214,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sp.x - 260, sp.y - 260, 520, 520);
    ctx.beginPath(); ctx.arc(sp.x, sp.y, 30, 0, Math.PI * 2);
    ctx.fillStyle = pal.sun; ctx.fill();
  }
  return { sunAz, sunEl };
}

function drawTerrainGrid(ctx, cam, pal, fogRgb, centreX, centreZ, cell, extent, skipInner) {
  const quads = [];
  const x0 = Math.round((centreX - extent) / cell) * cell;
  const z0 = Math.round((centreZ - extent) / cell) * cell;
  const n = Math.round((extent * 2) / cell);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = x0 + i * cell, z = z0 + j * cell;
      if (skipInner && Math.abs(x + cell / 2 - centreX) < skipInner &&
          Math.abs(z + cell / 2 - centreZ) < skipInner) continue;
      const h00 = ground(x, z), h10 = ground(x + cell, z);
      const h11 = ground(x + cell, z + cell), h01 = ground(x, z + cell);
      const pts = [
        project(cam, x, Math.max(h00, 0), z),
        project(cam, x + cell, Math.max(h10, 0), z),
        project(cam, x + cell, Math.max(h11, 0), z + cell),
        project(cam, x, Math.max(h01, 0), z + cell),
      ];
      if (pts.some((p) => !p)) continue;
      const depth = (pts[0].z + pts[2].z) / 2;
      if (depth > 8200) continue;
      const mx = x + cell / 2, mz = z + cell / 2;
      const mh = (h00 + h10 + h11 + h01) / 4;
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / cell;
      // Sun from the east-ish: east-facing slopes catch the light.
      const light = clamp(0.92 + ((h00 - h10) / cell) * 0.55 + ((h00 - h01) / cell) * 0.2, 0.68, 1.18);
      const fogAmt = clamp((depth - 900) / 6200, 0, 0.86);
      const colour = terrainColour(mx, mz, mh, slope, pal);
      const jitter = 0.985 + hash2(Math.round(mx / cell), Math.round(mz / cell)) * 0.03;
      quads.push({ pts, depth, fill: shaded(colour, fogRgb, fogAmt, light * jitter) });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) poly(ctx, q.pts, q.fill);
}

function drawRunway(ctx, cam, pal, fogRgb, time) {
  const rw = TUNING.runway;
  const y = ground(rw.x, rw.z) + 0.6;
  const seg = 14;
  const strips = [];
  for (let i = 0; i < seg; i++) {
    const zA = rw.z - rw.length / 2 + (i / seg) * rw.length;
    const zB = rw.z - rw.length / 2 + ((i + 1) / seg) * rw.length;
    const pts = [
      project(cam, rw.x - rw.width / 2, y, zA), project(cam, rw.x + rw.width / 2, y, zA),
      project(cam, rw.x + rw.width / 2, y, zB), project(cam, rw.x - rw.width / 2, y, zB),
    ];
    if (pts.some((p) => !p)) continue;
    strips.push({ pts, depth: pts[0].z, zA, zB });
  }
  strips.sort((a, b) => b.depth - a.depth);
  for (const s of strips) {
    const fogAmt = clamp((s.depth - 900) / 6200, 0, 0.8);
    poly(ctx, s.pts, shaded('#3c4149', fogRgb, fogAmt, 1));
  }
  // Edge lines, centreline dashes and threshold bars, as ground ribbons.
  const ribbon = (xA, zA, xB, zB, w, colour) => {
    const pts = [
      project(cam, xA - w / 2, y + 0.4, zA), project(cam, xA + w / 2, y + 0.4, zA),
      project(cam, xB + w / 2, y + 0.4, zB), project(cam, xB - w / 2, y + 0.4, zB),
    ];
    if (pts.some((p) => !p)) return;
    poly(ctx, pts, colour);
  };
  ribbon(rw.x - rw.width / 2 + 2, rw.z - rw.length / 2, rw.x - rw.width / 2 + 2, rw.z + rw.length / 2, 1.6, '#e8e2d2');
  ribbon(rw.x + rw.width / 2 - 2, rw.z - rw.length / 2, rw.x + rw.width / 2 - 2, rw.z + rw.length / 2, 1.6, '#e8e2d2');
  for (let i = 0; i < 12; i++) {
    const z = rw.z - rw.length / 2 + 70 + i * 74;
    ribbon(rw.x, z, rw.x, z + 38, 2.2, '#f4ecd8');
  }
  for (const end of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const z = rw.z + end * (rw.length / 2 - 46);
      ribbon(rw.x + i * 8, z - 22, rw.x + i * 8, z + 22, 3.4, '#f4ecd8');
    }
  }
  // PAPI lights beside the near threshold: two white, two red on the glidepath.
  for (let i = 0; i < 4; i++) {
    const p = project(cam, rw.x - rw.width / 2 - 16 - i * 7, y + 2, rw.z - rw.length / 2 + 150);
    if (!p) continue;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 1.4), 0, Math.PI * 2);
    ctx.fillStyle = i < 2 ? '#fff6da' : '#ff5040'; ctx.fill();
  }
}

function drawBox(ctx, cam, pal, fogRgb, b) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  const corner = (lx, ly, lz) => project(cam,
    b.x + lx * c - lz * s, b.y + ly, b.z + lx * s + lz * c);
  const hw = b.w / 2, hd = b.d / 2;
  const base = [corner(-hw, 0, -hd), corner(hw, 0, -hd), corner(hw, 0, hd), corner(-hw, 0, hd)];
  const top = [corner(-hw, b.h, -hd), corner(hw, b.h, -hd), corner(hw, b.h, hd), corner(-hw, b.h, hd)];
  if ([...base, ...top].some((p) => !p)) return;
  const depth = base[0].z;
  const fogAmt = clamp((depth - 900) / 6200, 0, 0.82);
  const wall = b.tone > 0.75 ? '#f0e2c8' : b.tone > 0.45 ? pal.town : '#dfc9a4';
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(ctx, [base[i], base[j], top[j], top[i]],
      shaded(wall, fogRgb, fogAmt, i % 2 ? 0.82 : 1.02));
  }
  // Gabled roof: ridge along the long axis.
  const ridge = b.w >= b.d
    ? [corner(-hw, b.h + b.h * 0.42, 0), corner(hw, b.h + b.h * 0.42, 0)]
    : [corner(0, b.h + b.h * 0.42, -hd), corner(0, b.h + b.h * 0.42, hd)];
  if (ridge.some((p) => !p)) return;
  if (b.w >= b.d) {
    poly(ctx, [top[3], top[2], ridge[1], ridge[0]], shaded(pal.roof, fogRgb, fogAmt, 1.05));
    poly(ctx, [top[1], top[0], ridge[0], ridge[1]], shaded(pal.roof, fogRgb, fogAmt, 0.78));
  } else {
    poly(ctx, [top[0], top[3], ridge[1], ridge[0]], shaded(pal.roof, fogRgb, fogAmt, 1.05));
    poly(ctx, [top[2], top[1], ridge[0], ridge[1]], shaded(pal.roof, fogRgb, fogAmt, 0.78));
  }
  if (b.tower) { // church spire
    const apex = corner(0, b.h + 34, 0);
    if (apex) poly(ctx, [top[0], top[1], apex], shaded('#5a6b7d', fogRgb, fogAmt, 1));
    if (apex) poly(ctx, [top[1], top[2], apex], shaded('#48586a', fogRgb, fogAmt, 1));
  }
  // Lit windows when the light is low.
  if (depth < 1500 && b.h > 12) {
    ctx.fillStyle = 'rgba(255,196,96,0.9)';
    for (let i = 0; i < 3; i++) {
      const wp = corner(-hw * 0.5 + i * hw * 0.5, b.h * 0.55, -hd - 0.5);
      if (wp) ctx.fillRect(wp.x - 1.6, wp.y - 2.2, 3.2, 4.4);
    }
  }
}

function drawTree(ctx, cam, pal, fogRgb, t) {
  const base = project(cam, t.x, t.y, t.z);
  if (!base || base.z > 3200) return;
  const hgt = 26 * t.s * base.scale;
  if (hgt < 3) return;
  const fogAmt = clamp((base.z - 900) / 6200, 0, 0.82);
  const green = shaded(t.tone > 0.5 ? pal.forest : '#4c8a4a', fogRgb, fogAmt, 0.95);
  ctx.strokeStyle = shaded('#6b4a33', fogRgb, fogAmt, 1);
  ctx.lineWidth = Math.max(1, hgt * 0.05);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - hgt * 0.3); ctx.stroke();
  ctx.fillStyle = green;
  for (let i = 0; i < 3; i++) {
    const wHalf = hgt * (0.30 - i * 0.075);
    const yBase = base.y - hgt * (0.22 + i * 0.26);
    ctx.beginPath();
    ctx.moveTo(base.x - wHalf, yBase);
    ctx.lineTo(base.x + wHalf, yBase);
    ctx.lineTo(base.x, yBase - hgt * 0.42);
    ctx.closePath(); ctx.fill();
  }
}

function drawBoat(ctx, cam, pal, fogRgb, b, time) {
  const bob = Math.sin(time * 0.9 + b.x * 0.01) * 0.8;
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  const pt = (lx, ly, lz) => project(cam, b.x + lx * c - lz * s, ly + bob, b.z + lx * s + lz * c);
  const hull = [pt(-16, 2, -5), pt(14, 2, -5), pt(20, 5, 0), pt(14, 2, 5), pt(-16, 2, 5)];
  if (hull.some((p) => !p)) return;
  const fogAmt = clamp((hull[0].z - 900) / 6200, 0, 0.8);
  poly(ctx, hull, shaded(b.tone > 0.5 ? '#a84a34' : '#e8e0cc', fogRgb, fogAmt, 1));
  const mastTop = pt(0, 30, 0), mastBase = pt(0, 3, 0), sailFoot = pt(-13, 5, 0);
  if (mastTop && mastBase && sailFoot) {
    poly(ctx, [mastTop, mastBase, sailFoot], shaded('#f6efdc', fogRgb, fogAmt, 1));
  }
}

function drawLighthouse(ctx, cam, pal, fogRgb, lh, time) {
  const base = project(cam, lh.x, lh.y, lh.z);
  const top = project(cam, lh.x, lh.y + 92, lh.z);
  if (!base || !top) return;
  const fogAmt = clamp((base.z - 900) / 6200, 0, 0.8);
  const wB = 13 * base.scale, wT = 8 * top.scale;
  const bands = ['#e8e2d2', '#c0452f', '#e8e2d2', '#c0452f', '#e8e2d2'];
  for (let i = 0; i < bands.length; i++) {
    const yA = lerp(base.y, top.y, i / bands.length);
    const yB = lerp(base.y, top.y, (i + 1) / bands.length);
    const wA = lerp(wB, wT, i / bands.length), wBb = lerp(wB, wT, (i + 1) / bands.length);
    poly(ctx, [
      { x: base.x - wA, y: yA }, { x: base.x + wA, y: yA },
      { x: top.x + wBb, y: yB }, { x: top.x - wBb, y: yB },
    ], shaded(bands[i], fogRgb, fogAmt, 1));
  }
  // Lamp room and its slow sweeping beam.
  ctx.beginPath(); ctx.arc(top.x, top.y - 6 * top.scale, Math.max(2.5, 7 * top.scale), 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9a8'; ctx.fill();
  const beamA = time * 0.45;
  const beamEnd = project(cam, lh.x + Math.sin(beamA) * 900, lh.y + 80, lh.z + Math.cos(beamA) * 900);
  if (beamEnd) {
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - 6 * top.scale);
    ctx.lineTo(beamEnd.x, beamEnd.y - 26);
    ctx.lineTo(beamEnd.x, beamEnd.y + 26);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,233,168,0.13)';
    ctx.fill();
  }
}

function drawWindmill(ctx, cam, pal, fogRgb, wm, time) {
  const base = project(cam, wm.x, wm.y, wm.z);
  const top = project(cam, wm.x, wm.y + 58, wm.z);
  if (!base || !top) return;
  const fogAmt = clamp((base.z - 900) / 6200, 0, 0.8);
  const wB = 15 * base.scale, wT = 9 * top.scale;
  poly(ctx, [
    { x: base.x - wB, y: base.y }, { x: base.x + wB, y: base.y },
    { x: top.x + wT, y: top.y }, { x: top.x - wT, y: top.y },
  ], shaded('#e6dbc2', fogRgb, fogAmt, 1));
  const hub = { x: top.x, y: top.y - 4 * top.scale };
  const bladeLen = 44 * top.scale;
  ctx.strokeStyle = shaded('#f2ead6', fogRgb, fogAmt, 1);
  ctx.lineWidth = Math.max(1.4, 3.4 * top.scale);
  for (let i = 0; i < 4; i++) {
    const a = time * 0.8 + i * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(hub.x + Math.cos(a) * bladeLen, hub.y + Math.sin(a) * bladeLen);
    ctx.stroke();
  }
}

export function drawRing(ctx, cam, ring, state, time) {
  // state: 'next' | 'todo' | 'done'
  const R = TUNING.ringRadius;
  const pts = [];
  const N = 36;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    // Ring plane faces the incoming course direction.
    const lx = Math.cos(a) * R, ly = Math.sin(a) * R;
    const wx = ring.x + lx * Math.cos(ring.dir);
    const wz = ring.z - lx * Math.sin(ring.dir);
    pts.push(project(cam, wx, ring.y + ly, wz));
  }
  if (pts.some((p) => !p)) return null;
  const centre = project(cam, ring.x, ring.y, ring.z);
  if (!centre) return null;
  if (state === 'next') {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = `rgba(255,205,84,${0.10 + 0.05 * Math.sin(time * 4)})`;
    ctx.fill();
  }
  const width = clamp(centre.scale * 3.2, 2, 15);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = state === 'done' ? 'rgba(120,220,150,0.32)'
    : state === 'next' ? '#ffd254' : 'rgba(240,220,170,0.8)';
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.strokeStyle = state === 'next' ? '#fff3c4' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, width * 0.38);
  ctx.stroke();
  // Pennant flags around the rim so it reads as a gate, not a halo.
  if (centre.z < 2200) {
    for (let i = 0; i < 8; i++) {
      const p = pts[i * 4];
      const q = pts[i * 4 + 2];
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.lineTo((p.x + q.x) / 2, (p.y + q.y) / 2 + width * 1.7);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#c0452f' : '#f6ecd7';
      ctx.fill();
    }
  }
  return centre;
}

function drawCloud(ctx, cam, cloud, time) {
  const drift = (time * 6) % 12000;
  let x = cloud.x + drift;
  if (x > 6000) x -= 12000;
  const c = project(cam, cam.x + x * 0 + (x - cam.x), cloud.y, cloud.z);
  if (!c || c.z > 9000) return;
  const s = cloud.s * c.scale;
  if (s < 6) return;
  ctx.fillStyle = 'rgba(255,250,240,0.82)';
  for (let i = 0; i < cloud.puffs; i++) {
    const ox = Math.sin(cloud.seed + i * 2.4) * s * 0.55;
    const oy = Math.cos(cloud.seed * 1.3 + i * 1.7) * s * 0.13;
    const r = s * (0.34 - Math.abs(i - cloud.puffs / 2) * 0.045);
    ctx.beginPath();
    ctx.ellipse(c.x + ox, c.y + oy, r, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(190,180,200,0.16)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + s * 0.16, s * 0.62, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Whole scene behind the aircraft and panel.
export function drawWorld(ctx, game, cam) {
  const { pal, features, clouds, flight, rings, ringIndex, time } = game;
  const fogRgb = rgb(pal.skyLow);
  drawSky(ctx, pal, cam, time, game.mission.id);

  drawTerrainGrid(ctx, cam, pal, fogRgb, flight.x, flight.z, 360, 5760, 1500);
  drawTerrainGrid(ctx, cam, pal, fogRgb, flight.x, flight.z, 90, 1620, 0);
  drawRunway(ctx, cam, pal, fogRgb, time);

  // Set dressing, far to near.
  const items = [];
  for (const b of features.houses) items.push({ d: dist2(cam, b), draw: () => drawBox(ctx, cam, pal, fogRgb, b) });
  items.push({ d: dist2(cam, features.hangar), draw: () => drawBox(ctx, cam, pal, fogRgb,
    { ...features.hangar, w: 90, d: 70, h: 30, rot: 0, tone: 0.6 }) });
  items.push({ d: dist2(cam, features.tower), draw: () => drawBox(ctx, cam, pal, fogRgb,
    { ...features.tower, w: 26, d: 26, h: 78, rot: 0, tone: 0.95, tower: true }) });
  for (const t of features.trees) {
    if (Math.abs(t.x - cam.x) > 3200 || Math.abs(t.z - cam.z) > 3200) continue;
    items.push({ d: dist2(cam, t), draw: () => drawTree(ctx, cam, pal, fogRgb, t) });
  }
  for (const b of features.boats) items.push({ d: dist2(cam, b), draw: () => drawBoat(ctx, cam, pal, fogRgb, b, time) });
  items.push({ d: dist2(cam, features.lighthouse), draw: () => drawLighthouse(ctx, cam, pal, fogRgb, features.lighthouse, time) });
  items.push({ d: dist2(cam, features.windmill), draw: () => drawWindmill(ctx, cam, pal, fogRgb, features.windmill, time) });
  // Runway lamps as warm dots.
  for (const lamp of features.lamps) {
    items.push({ d: dist2(cam, lamp), draw: () => {
      const p = project(cam, lamp.x, ground(lamp.x, lamp.z) + 2.4, lamp.z);
      if (!p) return;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.7, 1.2, 5), 0, Math.PI * 2);
      ctx.fillStyle = '#ffd98a'; ctx.fill();
    } });
  }
  items.sort((a, b) => b.d - a.d);
  for (const it of items) it.draw();

  // Rings far to near; remember where the next one sits on screen for the HUD arrow.
  const ringDraws = rings.map((ring, i) => ({
    ring, i, d: Math.hypot(ring.x - cam.x, ring.z - cam.z),
  })).sort((a, b) => b.d - a.d);
  let nextCentre = null;
  for (const { ring, i } of ringDraws) {
    const state = i < ringIndex ? 'done' : i === ringIndex ? 'next' : 'todo';
    const centre = drawRing(ctx, cam, ring, state, time);
    if (state === 'next') nextCentre = centre;
  }

  const sortedClouds = [...clouds].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const cloud of sortedClouds) drawCloud(ctx, cam, cloud, time);

  return { nextCentre };
}
function dist2(cam, o) {
  const dx = o.x - cam.x, dz = o.z - cam.z;
  return dx * dx + dz * dz;
}
