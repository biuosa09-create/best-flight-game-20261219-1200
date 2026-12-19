// Dawn Patrol — Archipelago Air Mail. Fly the mail plane through the golden
// rings over the island chain and bring her home to Runway 36: three sorties
// from dawn to dusk, fuel and daylight always ticking away.
import { drawAircraft, drawHud, drawPanel, roundRect } from './aircraft.js';
import { H, MISSIONS, PALETTES, TUNING, W } from './config.js';
import { groundContact, newFlight, stepFlight } from './flight.js';
import { Input } from './input.js';
import { angleDelta, clamp, lerp } from './random.js';
import { drawWorld, makeCamera } from './render.js';
import { applyShot } from './shots.js';
import { SoundBank } from './sound.js';
import { buildClouds, buildFeatures, terrainHeight } from './terrain.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);

class Game {
  constructor() {
    this.features = buildFeatures(seed);
    this.clouds = buildClouds(seed);
    this.sound = new SoundBank();
    this.best = Number(localStorage.getItem('dawnpatrol.best') || 0);
    this.unlocked = Number(localStorage.getItem('dawnpatrol.unlocked') || 1);
    this.state = 'title';
    this.time = 0;
    this.frozen = false;
    this.popups = [];
    this.message = '';
    this.messageT = 0;
    this.stallBeepT = 0;
    this.startMission(0);
    this.state = 'title';
    this.input = new Input(canvas, (code) => this.onKey(code));
  }

  startMission(index) {
    this.missionIndex = index;
    this.mission = MISSIONS[index];
    this.pal = PALETTES[this.mission.palette];
    this.flight = newFlight(this.mission);
    let prev = this.mission.start === 'runway'
      ? [TUNING.runway.x, 120, TUNING.runway.z]
      : [this.flight.x, this.flight.y, this.flight.z];
    this.rings = this.mission.rings.map(([x, y, z]) => {
      const dir = Math.atan2(x - prev[0], z - prev[2]);
      prev = [x, y, z];
      return { x, y, z, dir };
    });
    this.ringIndex = 0;
    this.fuel = this.mission.fuel;
    this.timeLeft = this.mission.timeLimit;
    this.score = 0;
    this.streak = 0;
    this.popups = [];
    this.endReason = '';
    this.landedOnce = false;
    this.state = 'flying';
    this.cam = { heading: this.flight.heading, pitch: 0, roll: 0 };
    this.syncCamera(true);
    this.say(this.mission.start === 'runway'
      ? 'Throttle up with R — rotate at 55 kt, then chase the gold rings'
      : 'You are airborne — the gold ring is ahead');
  }

  say(text) { this.message = text; this.messageT = 4.2; }
  popup(text, colour = '#ffd254') {
    this.popups.push({ text, colour, t: 0 });
  }

  syncCamera(snap = false) {
    const f = this.flight;
    const target = {
      heading: f.heading,
      pitch: f.pitch * 0.72 - 0.015,
      roll: f.roll * 0.45,
    };
    if (snap || !this.cam) { this.cam = { ...target }; return; }
    const k = 0.16;
    this.cam.heading += angleDelta(this.cam.heading, target.heading) * k;
    this.cam.pitch = lerp(this.cam.pitch, target.pitch, k);
    this.cam.roll = lerp(this.cam.roll, target.roll, k);
  }

  onKey(code) {
    this.sound.ensure();
    if (code === 'KeyM') {
      const muted = this.sound.toggleMute();
      this.say(muted ? 'Sound off' : 'Sound on');
      return;
    }
    if (this.state === 'title') {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
        const idx = Number(code.slice(-1)) - 1;
        if (idx < this.unlocked) { this.sound.click(); this.startMission(idx); }
        else this.say('That sortie is locked — finish the one before it');
      } else if (code === 'Enter' || code === 'Space') {
        this.sound.click();
        this.startMission(Math.min(this.unlocked - 1, MISSIONS.length - 1));
      } else if (code === 'PointerDown') {
        const mx = this.input.mouseX * W, my = this.input.mouseY * H;
        MISSIONS.forEach((m, i) => {
          const card = missionCardRect(i);
          if (mx > card.x && mx < card.x + card.w && my > card.y && my < card.y + card.h) {
            if (i < this.unlocked) { this.sound.click(); this.startMission(i); }
            else this.say('That sortie is locked — finish the one before it');
          }
        });
      }
      return;
    }
    if (this.state === 'flying' && (code === 'KeyP' || code === 'Escape')) {
      this.state = 'paused'; this.sound.click();
    } else if (this.state === 'paused' && (code === 'KeyP' || code === 'Escape' || code === 'Enter')) {
      this.state = 'flying'; this.sound.click();
    } else if ((this.state === 'won' || this.state === 'lost') && code === 'Enter') {
      this.sound.click();
      this.startMission(this.state === 'won'
        ? Math.min(this.missionIndex + 1, MISSIONS.length - 1)
        : this.missionIndex);
    } else if ((this.state === 'won' || this.state === 'lost' || this.state === 'paused') &&
               code === 'KeyT') {
      this.state = 'title';
      this.startMission(0);
      this.state = 'title';
    }
  }

  update(dt) {
    if (this.frozen) return;
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter((p) => p.t < 1.9);

    if (this.state === 'title') {
      // Slow orbit of the parked plane on the dawn strip.
      const f = this.flight;
      f.heading = Math.sin(this.time * 0.11) * 0.55;
      this.cam.heading = f.heading;
      this.cam.pitch = 0.02;
      this.cam.roll = 0;
      this.sound.update(0.08, 0, false);
      return;
    }
    if (this.state !== 'flying') {
      this.sound.update(0, 0, false);
      return;
    }

    const f = this.flight;
    const stick = this.input.stick();
    const throttleDelta = this.fuel > 0 ? this.input.throttleDelta() : -1;
    stepFlight(f, { ...stick, throttleDelta, brake: this.input.brake },
      dt, this.mission.wind, this.time);
    if (this.fuel <= 0) f.throttle = Math.max(0, f.throttle - dt * 0.8);
    this.fuel = Math.max(0, this.fuel - TUNING.fuelBurn * f.throttle * dt);
    this.timeLeft -= dt;
    this.syncCamera();

    // Ring check: threading the disc, not just brushing the sphere.
    if (this.ringIndex < this.rings.length) {
      const ring = this.rings[this.ringIndex];
      const d = Math.hypot(f.x - ring.x, f.y - ring.y, f.z - ring.z);
      if (d < TUNING.ringRadius) {
        this.ringIndex++;
        this.streak++;
        const gained = 500 + (this.streak - 1) * 100;
        this.score += gained;
        this.popup(`RING ${this.ringIndex}/${this.rings.length}  +${gained}`);
        this.sound.ringChime(this.streak);
        if (this.ringIndex === this.rings.length) {
          this.say('Mail delivered — bring her home to Runway 36');
        }
      }
    }

    const contact = groundContact(f);
    if (contact === 'crashed') {
      this.endSortie(false, f.y < 4
        ? 'You ditched in the sea. The mail is soggy, the pilot is sheepish.'
        : 'You bent the aeroplane on the hillside. The mail survives; the pride does not.');
      this.sound.crash();
      return;
    }
    if (contact === 'landed') {
      this.sound.thump(f.damage > 0);
      if (this.ringIndex === this.rings.length) {
        this.landedOnce = true;
        this.say('Touchdown — roll her to a stop');
      } else {
        this.say('Down safely, but the mail is not delivered — take off again');
        this.streak = 0;
      }
    }
    if (this.landedOnce && !f.airborne && f.speed < 7) {
      const bonus = Math.round(this.fuel * 6 + Math.max(0, this.timeLeft) * 2 +
        Math.max(0, 300 - f.damage * 9));
      this.score += bonus;
      this.endSortie(true, `Home before dark with ${Math.round(this.fuel)}% fuel. Landing bonus +${bonus}.`);
      this.sound.fanfare();
      return;
    }
    if (f.damage >= 60) {
      this.endSortie(false, 'One thump too many — the undercarriage folds on the strip.');
      return;
    }
    if (this.timeLeft <= 0) {
      this.endSortie(false, 'Darkness catches you over the water. The mail waits for morning.');
      return;
    }
    if (f.stalled) {
      this.stallBeepT -= dt;
      if (this.stallBeepT <= 0) { this.sound.stallWarble(); this.stallBeepT = 0.55; }
    }
    this.sound.update(f.throttle, f.speed / TUNING.maxSpeed, f.airborne);
  }

  endSortie(won, reason) {
    this.state = won ? 'won' : 'lost';
    this.endReason = reason;
    if (won) {
      this.unlocked = Math.max(this.unlocked, Math.min(MISSIONS.length, this.missionIndex + 2));
      localStorage.setItem('dawnpatrol.unlocked', String(this.unlocked));
    }
    if (this.score > this.best) {
      this.best = this.score;
      localStorage.setItem('dawnpatrol.best', String(this.best));
    }
  }

  draw() {
    const cam = makeCamera(this.flight, this.cam);
    cam.pitch = this.cam.pitch;
    const { nextCentre } = drawWorld(ctx, this, cam);
    drawAircraft(ctx, this);
    drawPanel(ctx, this);
    if (this.state !== 'title') drawHud(ctx, this, nextCentre);
    this.drawPopups();
    if (this.messageT > 0 && this.state === 'flying') {
      ctx.fillStyle = 'rgba(16,20,30,0.62)';
      const w = Math.min(880, 30 + this.message.length * 9.2);
      roundRect(ctx, W / 2 - w / 2, 158, w, 38, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(217,168,78,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#f6ecd7';
      ctx.font = 'bold 16.5px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.message, W / 2, 183);
    }
    if (this.state === 'title') this.drawTitle();
    if (this.state === 'paused') this.drawOverlay('Paused', 'The mail can wait a moment.', 'P or Enter — resume   ·   T — title');
    if (this.state === 'won') {
      this.drawOverlay('Sortie complete', this.endReason,
        `Score ${this.score}   ·   Best ${this.best}   ·   Enter — next sortie   ·   T — title`, true);
    }
    if (this.state === 'lost') {
      this.drawOverlay('Sortie lost', this.endReason,
        `Score ${this.score}   ·   Best ${this.best}   ·   Enter — fly it again   ·   T — title`, false);
    }
  }

  drawPopups() {
    ctx.textAlign = 'center';
    this.popups.forEach((p, i) => {
      const rise = p.t * 46;
      ctx.globalAlpha = clamp(1.6 - p.t, 0, 1);
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillStyle = 'rgba(20,16,8,0.65)';
      ctx.fillText(p.text, W / 2 + 2, 262 - rise - i * 40 + 2);
      ctx.fillStyle = p.colour;
      ctx.fillText(p.text, W / 2, 262 - rise - i * 40);
      ctx.globalAlpha = 1;
    });
  }

  drawTitle() {
    ctx.fillStyle = 'rgba(10,13,24,0.34)';
    ctx.fillRect(0, 0, W, H - 148);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText('· ARCHIPELAGO AIR MAIL ·', W / 2, 74);
    ctx.fillStyle = '#fff6da';
    ctx.font = 'bold 76px Georgia, serif';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 14;
    ctx.fillText('DAWN PATROL', W / 2, 146);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f6ecd7';
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText('Thread the golden rings, mind the fuel, and land her home before dark.', W / 2, 180);

    MISSIONS.forEach((m, i) => {
      const card = missionCardRect(i);
      const locked = i >= this.unlocked;
      ctx.fillStyle = locked ? 'rgba(22,26,38,0.78)' : 'rgba(28,34,52,0.88)';
      roundRect(ctx, card.x, card.y, card.w, card.h, 14); ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(150,150,160,0.5)' : '#d9a84e';
      ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = locked ? '#9aa0ae' : '#ffd98a';
      ctx.font = 'bold 19px Georgia, serif';
      ctx.fillText(m.name, card.x + card.w / 2, card.y + 34);
      ctx.fillStyle = locked ? '#7d8494' : '#f6ecd7';
      ctx.font = '15px Georgia, serif';
      wrapText(m.brief, card.x + card.w / 2, card.y + 62, card.w - 34, 20);
      ctx.font = 'bold 14px Georgia, serif';
      ctx.fillStyle = locked ? '#7d8494' : '#ffd254';
      ctx.fillText(locked ? 'LOCKED' : `PRESS ${i + 1} OR CLICK`, card.x + card.w / 2, card.y + card.h - 16);
    });

    ctx.fillStyle = 'rgba(246,236,215,0.94)';
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Arrows / WASD — stick   ·   R / F — throttle   ·   Space — brake   ·   Hold mouse — mouse stick   ·   P — pause   ·   M — sound',
      W / 2, 548);
    if (this.best > 0) {
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillText(`Best score ${this.best}`, W / 2, 92);
    }
  }

  drawOverlay(title, body, footer, won = null) {
    ctx.fillStyle = 'rgba(10,13,24,0.45)';
    ctx.fillRect(0, 0, W, H - 148);
    const w = 640, h = 220, x = W / 2 - w / 2, y = 168;
    ctx.fillStyle = 'rgba(24,29,44,0.94)';
    roundRect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = won === null ? '#d9a84e' : won ? '#78dc96' : '#ff7a5e';
    ctx.lineWidth = 2.6; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6da';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText(title, W / 2, y + 66);
    ctx.fillStyle = '#f6ecd7';
    ctx.font = '18px Georgia, serif';
    wrapText(body, W / 2, y + 108, w - 80, 25);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(footer, W / 2, y + h - 26);
  }
}

function missionCardRect(i) {
  const w = 352, h = 168, gap = 26;
  const total = w * 3 + gap * 2;
  return { x: W / 2 - total / 2 + i * (w + gap), y: 356, w, h };
}

function wrapText(text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

const game = new Game();
const shot = params.get('shot');
if (shot) applyShot(game, shot);
window.__dawnPatrol = game; // playtest hook: inspect state, start sorties

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  game.update(dt);
  game.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
