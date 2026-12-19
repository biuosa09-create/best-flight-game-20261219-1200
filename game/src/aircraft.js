// The aircraft in frame and the lit instrument panel: a cream-and-crimson
// mail plane seen from the chase view, banking with the stick, over a brass-
// rimmed panel of round gauges, plus the glass HUD tapes.
import { DEG, H, W } from './config.js';
import { altitudeFt, headingDeg, speedKt } from './flight.js';
import { clamp } from './random.js';

export function drawAircraft(ctx, game) {
  const f = game.flight;
  const t = game.time;
  const cx = W / 2 + Math.sin(f.roll) * -42;
  const cy = H * 0.578 - f.pitch * 110 + Math.sin(t * 2.1) * (f.airborne ? 2.2 : 0);
  const bank = f.roll * 0.82; // screen-space bank of the airframe
  const shake = f.stalled ? Math.sin(t * 47) * 2.4 : 0;

  ctx.save();
  ctx.translate(cx + shake, cy);
  ctx.rotate(bank);
  const S = 0.80;

  // Propeller arc, a translucent disc ahead of the nose.
  const propR = 118 * S;
  ctx.beginPath();
  ctx.ellipse(0, -64 * S, propR, propR * 0.30, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,42,52,0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,235,220,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const bladeA = t * (14 + f.throttle * 40);
  ctx.strokeStyle = 'rgba(52,46,40,0.55)';
  ctx.lineWidth = 7;
  for (let i = 0; i < 2; i++) {
    const a = bladeA + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -propR * 0.92, -64 * S + Math.sin(a) * propR * 0.27);
    ctx.lineTo(Math.cos(a) * propR * 0.92, -64 * S - Math.sin(a) * propR * 0.27);
    ctx.stroke();
  }

  // Main wing, cream with crimson tips and roundels, flexing a touch.
  const flex = Math.sin(t * 3.2) * 3 + Math.abs(f.roll) * 7;
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 26 * S, -6 * S);
    ctx.quadraticCurveTo(side * 210 * S, -26 * S - flex, side * 322 * S, -16 * S - flex);
    ctx.quadraticCurveTo(side * 330 * S, 2 * S - flex, side * 300 * S, 12 * S - flex);
    ctx.quadraticCurveTo(side * 180 * S, 26 * S, side * 30 * S, 30 * S);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -30, 0, 34);
    g.addColorStop(0, '#f7efdb');
    g.addColorStop(0.6, '#e9dcbc');
    g.addColorStop(1, '#cbb98f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,45,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Crimson tip band.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#b23a2e';
    ctx.fillRect(side > 0 ? 262 * S : -332 * S, -60 * S, 70 * S, 120 * S);
    ctx.fillStyle = '#f6ecd7';
    ctx.fillRect(side > 0 ? 252 * S : -262 * S, -60 * S, 10 * S, 120 * S);
    ctx.restore();
    // Roundel.
    ctx.beginPath(); ctx.arc(side * 196 * S, 2 * S - flex * 0.6, 21 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#2e5f8a'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 196 * S, 2 * S - flex * 0.6, 12.5 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#f6ecd7'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 196 * S, 2 * S - flex * 0.6, 6 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#b23a2e'; ctx.fill();
    // Aileron hinge line.
    ctx.beginPath();
    ctx.moveTo(side * 120 * S, 20 * S);
    ctx.quadraticCurveTo(side * 220 * S, 10 * S - flex, side * 296 * S, 6 * S - flex);
    ctx.strokeStyle = 'rgba(90,70,45,0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };
  wing(-1); wing(1);

  // Tailplane and fin, nearer the camera and lower.
  ctx.beginPath();
  ctx.moveTo(-118 * S, 104 * S);
  ctx.quadraticCurveTo(0, 88 * S, 118 * S, 104 * S);
  ctx.quadraticCurveTo(112 * S, 124 * S, 0, 118 * S);
  ctx.quadraticCurveTo(-112 * S, 124 * S, -118 * S, 104 * S);
  ctx.closePath();
  ctx.fillStyle = '#e9dcbc'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,45,0.5)'; ctx.stroke();
  ctx.fillStyle = '#b23a2e';
  ctx.fillRect(-118 * S, 100 * S, 26 * S, 20 * S);
  ctx.fillRect(92 * S, 100 * S, 26 * S, 20 * S);

  // Fuselage: a tapered cream body with a crimson cheatline.
  ctx.beginPath();
  ctx.moveTo(0, -88 * S);
  ctx.bezierCurveTo(34 * S, -80 * S, 44 * S, -30 * S, 40 * S, 26 * S);
  ctx.bezierCurveTo(36 * S, 78 * S, 20 * S, 112 * S, 0, 122 * S);
  ctx.bezierCurveTo(-20 * S, 112 * S, -36 * S, 78 * S, -40 * S, 26 * S);
  ctx.bezierCurveTo(-44 * S, -30 * S, -34 * S, -80 * S, 0, -88 * S);
  ctx.closePath();
  const fg = ctx.createLinearGradient(-44, 0, 44, 0);
  fg.addColorStop(0, '#c9b586');
  fg.addColorStop(0.32, '#f7efdb');
  fg.addColorStop(0.55, '#fffaf0');
  fg.addColorStop(1, '#bfa87c');
  ctx.fillStyle = fg; ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,45,0.6)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#b23a2e';
  ctx.fillRect(-46 * S, 34 * S, 92 * S, 13 * S);
  ctx.fillStyle = 'rgba(217,168,78,0.9)';
  ctx.fillRect(-46 * S, 47 * S, 92 * S, 4 * S);
  ctx.restore();

  // Canopy glass with a sky reflection and the pilot's helmet inside.
  ctx.beginPath();
  ctx.ellipse(0, -18 * S, 25 * S, 42 * S, 0, 0, Math.PI * 2);
  const cg = ctx.createLinearGradient(-25, -60, 25, 24);
  cg.addColorStop(0, '#bfe0f2');
  cg.addColorStop(0.45, '#5e93b8');
  cg.addColorStop(1, '#2c4f6e');
  ctx.fillStyle = cg; ctx.fill();
  ctx.strokeStyle = '#3a3f4c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -2 * S, 13 * S, 0, Math.PI * 2);
  ctx.fillStyle = '#7a4a30'; ctx.fill(); // leather helmet
  ctx.beginPath(); ctx.ellipse(-8 * S, -34 * S, 7 * S, 20 * S, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-25 * S, -18 * S); ctx.lineTo(25 * S, -18 * S);
  ctx.strokeStyle = 'rgba(58,63,76,0.8)'; ctx.lineWidth = 2.4; ctx.stroke();

  // Vertical fin with the mail pennant.
  ctx.beginPath();
  ctx.moveTo(-7 * S, 66 * S);
  ctx.quadraticCurveTo(-9 * S, 26 * S, 2 * S, 18 * S);
  ctx.quadraticCurveTo(13 * S, 30 * S, 10 * S, 70 * S);
  ctx.quadraticCurveTo(0, 80 * S, -7 * S, 66 * S);
  ctx.closePath();
  ctx.fillStyle = '#b23a2e'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,30,0.6)'; ctx.stroke();
  // Painted mail envelope on the fin.
  ctx.fillStyle = '#f6ecd7';
  ctx.fillRect(-6 * S, 38 * S, 13 * S, 9 * S);
  ctx.beginPath();
  ctx.moveTo(-6 * S, 38 * S); ctx.lineTo(0.5 * S, 44 * S); ctx.lineTo(7 * S, 38 * S);
  ctx.strokeStyle = '#b23a2e'; ctx.lineWidth = 1.6; ctx.stroke();

  // Exhaust puffs and wingtip nav lights.
  if (f.throttle > 0.15) {
    for (let i = 0; i < 4; i++) {
      const ph = (t * 2.4 + i * 0.25) % 1;
      ctx.beginPath();
      ctx.arc((i % 2 ? 30 : -30) * S, (58 + ph * 66) * S, (4 + ph * 13) * S, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(235,230,220,${0.20 * (1 - ph)})`;
      ctx.fill();
    }
  }
  const blink = (t % 1.2) < 0.14;
  for (const [x, colour] of [[-324, '#ff5040'], [324, '#40e080']]) {
    ctx.beginPath(); ctx.arc(x * S, -8 * S - flex, blink ? 6 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = colour; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 120 * S, blink ? 5 : 3, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6da'; ctx.fill();

  ctx.restore();
}

// ---- Instrument panel -------------------------------------------------------
function gauge(ctx, x, y, r, label, value01, ticks, needleColour = '#ffd98a') {
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#14161c'; ctx.fill();
  ctx.strokeStyle = '#d9a84e'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x, y - r * 0.4, r * 0.2, x, y, r);
  g.addColorStop(0, '#2e3442'); g.addColorStop(1, '#191d26');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(246,236,215,0.85)';
  for (let i = 0; i <= ticks; i++) {
    const a = Math.PI * 0.75 + (i / ticks) * Math.PI * 1.5;
    ctx.lineWidth = i % 2 ? 1.2 : 2.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.80, y + Math.sin(a) * r * 0.80);
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(value01, 0, 1) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(na) * r * 0.18, y - Math.sin(na) * r * 0.18);
  ctx.lineTo(x + Math.cos(na) * r * 0.86, y + Math.sin(na) * r * 0.86);
  ctx.strokeStyle = needleColour; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2);
  ctx.fillStyle = '#d9a84e'; ctx.fill();
  ctx.fillStyle = 'rgba(246,236,215,0.92)';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.62);
}

function horizonGauge(ctx, x, y, r, pitch, roll) {
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#14161c'; ctx.fill();
  ctx.strokeStyle = '#d9a84e'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-roll);
  const off = clamp(pitch / 0.6, -1, 1) * r * 0.85;
  ctx.fillStyle = '#4a90c4'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#f6ecd7'; ctx.fillRect(-r * 1.6, off - 1.2, r * 3.2, 2.4);
  ctx.strokeStyle = 'rgba(246,236,215,0.75)'; ctx.lineWidth = 1.6;
  for (const k of [-2, -1, 1, 2]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, off + k * r * 0.22);
    ctx.lineTo(r * 0.34, off + k * r * 0.22);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd254'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.20, y);
  ctx.lineTo(x - r * 0.20, y + r * 0.16);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.20, y);
  ctx.lineTo(x + r * 0.20, y + r * 0.16);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd254'; ctx.fill();
  ctx.fillStyle = 'rgba(246,236,215,0.92)';
  ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('HORIZON', x, y + r * 0.78);
}

export function drawPanel(ctx, game) {
  const f = game.flight;
  const pal = game.pal;
  const top = H - 148;
  // Panel slab with a curved coaming.
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, top + 34);
  ctx.quadraticCurveTo(W * 0.30, top - 16, W * 0.5, top - 8);
  ctx.quadraticCurveTo(W * 0.70, top - 16, W, top + 34);
  ctx.lineTo(W, H);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#313644'); g.addColorStop(0.25, pal.panel); g.addColorStop(1, '#15181f');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(217,168,78,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  // Rivets along the coaming.
  ctx.fillStyle = 'rgba(217,168,78,0.75)';
  for (let i = 0; i <= 24; i++) {
    const x = (i / 24) * W;
    const y = top + 26 - Math.sin((i / 24) * Math.PI) * 30;
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  const gy = top + 68, r = 44;
  gauge(ctx, W / 2 - 300, gy, r, 'AIRSPEED KT', speedKt(f) / 160, 8);
  horizonGauge(ctx, W / 2 - 150, gy, r, f.pitch, f.roll);
  gauge(ctx, W / 2, gy, r, 'ALTITUDE', (altitudeFt(f) % 1000) / 1000, 10);
  gauge(ctx, W / 2 + 150, gy, r, 'HEADING', headingDeg(f) / 360, 12);
  gauge(ctx, W / 2 + 300, gy, r, 'VERT SPEED', clamp(0.5 + f.vspeed / 36, 0, 1), 8,
    f.vspeed < -7 ? '#ff7a5e' : '#ffd98a');
  // Digital readouts under the centre gauges.
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 17px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(altitudeFt(f))} FT`, W / 2, gy + r + 22);
  ctx.fillText(`${String(Math.round(headingDeg(f))).padStart(3, '0')}°`, W / 2 + 150, gy + r + 22);
  ctx.fillText(`${Math.round(speedKt(f))} KT`, W / 2 - 300, gy + r + 22);

  // Throttle quadrant, left.
  const tx = 96, ty = top + 36, th = 96;
  ctx.fillStyle = '#14161c';
  roundRect(ctx, tx - 30, ty - 12, 60, th + 34, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(217,168,78,0.6)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = '#4a5064'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(tx, ty + th); ctx.lineTo(tx, ty); ctx.stroke();
  const leverY = ty + th - f.throttle * th;
  ctx.strokeStyle = '#c8ccd8'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(tx, ty + th); ctx.lineTo(tx, leverY); ctx.stroke();
  ctx.beginPath(); ctx.arc(tx, leverY, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#b23a2e'; ctx.fill();
  ctx.strokeStyle = '#7d271e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(246,236,215,0.92)';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText('THROTTLE', tx, ty + th + 24);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText(`${Math.round(f.throttle * 100)}%`, tx, ty - 20);

  // Fuel gauge and warning lamps, right.
  const fx = W - 150;
  gauge(ctx, fx, gy, 40, 'FUEL', game.fuel / 100, 6, game.fuel < 18 ? '#ff7a5e' : '#ffd98a');
  const lamp = (x, y, on, colour, label) => {
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = on ? colour : '#2a2e38'; ctx.fill();
    ctx.strokeStyle = 'rgba(217,168,78,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (on) {
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fillStyle = colour.replace(')', ',0.22)').replace('rgb', 'rgba');
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(246,236,215,0.9)';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.fillText(label, x, y + 24);
  };
  lamp(W - 64, top + 48, f.stalled, 'rgb(255,64,48)', 'STALL');
  lamp(W - 64, top + 104, game.fuel < 18, 'rgb(255,170,48)', 'FUEL');
  lamp(196, top + 48, !f.airborne && f.speed > 4, 'rgb(120,220,150)', 'GROUND');
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- Glass HUD --------------------------------------------------------------
export function drawHud(ctx, game, nextCentre) {
  const f = game.flight;
  ctx.textAlign = 'center';
  // Heading tape across the top.
  const tapeW = 460, tapeX = W / 2 - tapeW / 2, tapeY = 16;
  ctx.fillStyle = 'rgba(16,20,30,0.55)';
  roundRect(ctx, tapeX, tapeY, tapeW, 44, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(217,168,78,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  const hdg = headingDeg(f);
  ctx.save();
  roundRect(ctx, tapeX, tapeY, tapeW, 44, 10); ctx.clip();
  ctx.fillStyle = '#f6ecd7';
  ctx.font = 'bold 15px Georgia, serif';
  for (let d = -60; d <= 60; d += 10) {
    const deg = ((Math.round(hdg / 10) * 10 + d) % 360 + 360) % 360;
    const x = W / 2 + (d - (hdg - Math.round(hdg / 10) * 10)) * 3.4;
    ctx.fillRect(x - 1, tapeY + 26, 2, deg % 30 === 0 ? 12 : 7);
    if (deg % 30 === 0) {
      const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W'
        : String(deg / 10).padStart(2, '0');
      ctx.fillText(label, x, tapeY + 20);
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, tapeY + 44); ctx.lineTo(W / 2 + 8, tapeY + 44); ctx.lineTo(W / 2, tapeY + 54);
  ctx.closePath(); ctx.fillStyle = '#ffd254'; ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillText(`HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, tapeY + 76);

  // Speed and altitude ribbons.
  const ribbon = (x, title, value, unit, frac, warn) => {
    ctx.fillStyle = 'rgba(16,20,30,0.55)';
    roundRect(ctx, x, 150, 118, 92, 10); ctx.fill();
    ctx.strokeStyle = warn ? 'rgba(255,90,70,0.9)' : 'rgba(217,168,78,0.65)';
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = 'rgba(246,236,215,0.85)';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(title, x + 59, 172);
    ctx.fillStyle = warn ? '#ff9a7a' : '#ffd98a';
    ctx.font = 'bold 30px "Courier New", monospace';
    ctx.fillText(value, x + 59, 206);
    ctx.fillStyle = 'rgba(246,236,215,0.8)';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(unit, x + 59, 226);
    ctx.fillStyle = 'rgba(246,236,215,0.22)';
    ctx.fillRect(x + 14, 232, 90, 5);
    ctx.fillStyle = warn ? '#ff7a5e' : '#ffd254';
    ctx.fillRect(x + 14, 232, 90 * clamp(frac, 0, 1), 5);
  };
  ribbon(26, 'SPEED', String(Math.round(speedKt(f))), 'KNOTS', speedKt(f) / 160, f.stalled);
  ribbon(W - 144, 'ALTITUDE', String(Math.round(altitudeFt(f))), 'FEET', altitudeFt(f) / 3000, false);

  // Objective banner.
  ctx.fillStyle = 'rgba(16,20,30,0.55)';
  roundRect(ctx, W / 2 - 250, 104, 500, 40, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(217,168,78,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#f6ecd7';
  ctx.font = 'bold 17px Georgia, serif';
  const ringsLeft = game.rings.length - game.ringIndex;
  const mins = Math.max(0, Math.floor(game.timeLeft / 60));
  const secs = Math.max(0, Math.floor(game.timeLeft % 60));
  ctx.fillText(
    ringsLeft > 0
      ? `RING ${game.ringIndex + 1} OF ${game.rings.length}   ·   ${mins}:${String(secs).padStart(2, '0')}   ·   SCORE ${game.score}`
      : `ALL RINGS FLOWN — LAND ON RUNWAY 36   ·   SCORE ${game.score}`,
    W / 2, 130);

  // Arrow to the next ring when it is off-screen or far.
  if (nextCentre && game.ringIndex < game.rings.length) {
    const ring = game.rings[game.ringIndex];
    const dist = Math.round(Math.hypot(ring.x - f.x, ring.z - f.z));
    const onScreen = nextCentre.x > 60 && nextCentre.x < W - 60 &&
      nextCentre.y > 60 && nextCentre.y < H - 190;
    if (onScreen) {
      ctx.strokeStyle = 'rgba(255,210,84,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(nextCentre.x, nextCentre.y, 17 + Math.sin(game.time * 4) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.fillText(`${dist} m`, nextCentre.x, nextCentre.y - 30);
    } else {
      const ang = Math.atan2(nextCentre.y - H * 0.42, nextCentre.x - W / 2);
      const ax = W / 2 + Math.cos(ang) * 300, ay = H * 0.42 + Math.sin(ang) * 190;
      ctx.save();
      ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(26, 0); ctx.lineTo(-14, -15); ctx.lineTo(-6, 0); ctx.lineTo(-14, 15);
      ctx.closePath();
      ctx.fillStyle = '#ffd254'; ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.fillText(`${dist} m`, ax, ay + 34);
    }
  }

  drawMinimap(ctx, game);
}

function drawMinimap(ctx, game) {
  const cx = W - 92, cy = 330, r = 62;
  ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,20,30,0.62)'; ctx.fill();
  ctx.strokeStyle = 'rgba(217,168,78,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#2e6f8e'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / 3800;
  const toMap = (x, z) => [cx + x * scale, cy - z * scale];
  // Island blobs.
  ctx.fillStyle = '#6fa653';
  for (const [x, z, rad] of [[0, 200, 1500], [-2600, 1400, 1050], [2700, 600, 1200],
    [1500, -2400, 950], [-1900, -2100, 900], [400, 3400, 800], [-800, -3600, 1000]]) {
    const [mx, my] = toMap(x, z);
    for (const [ox, oy, orad] of [[0, 0, 1], [0.42, 0.3, 0.62], [-0.45, -0.25, 0.58], [0.1, -0.48, 0.5]]) {
      ctx.beginPath();
      ctx.arc(mx + ox * rad * scale, my + oy * rad * scale, rad * orad * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Runway.
  const [rx, ry] = toMap(0, 0);
  ctx.fillStyle = '#f6ecd7';
  ctx.fillRect(rx - 2, ry - 490 * scale, 4, 980 * scale);
  // Rings.
  game.rings.forEach((ring, i) => {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.beginPath(); ctx.arc(mx, my, i === game.ringIndex ? 5 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = i < game.ringIndex ? '#78dc96' : i === game.ringIndex ? '#ffd254' : 'rgba(246,236,215,0.75)';
    ctx.fill();
  });
  // The plane, nose toward its heading.
  const [px, py] = toMap(game.flight.x, game.flight.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.flight.heading);
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = '#fff6da'; ctx.fill();
  ctx.strokeStyle = '#b23a2e'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = 'rgba(246,236,215,0.9)';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 12);
}
