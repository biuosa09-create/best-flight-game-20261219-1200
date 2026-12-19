// The archipelago: a deterministic heightfield of islands, a harbour town,
// a lighthouse point and the home runway, all grown from one seed.
import { TUNING } from './config.js';
import { hash2, makeRng, smoothstep } from './random.js';

// Island humps: centre, radius, peak height. The home island holds the runway.
const ISLANDS = [
  { x: 0, z: 200, r: 2100, h: 210 },      // home island
  { x: -2600, z: 1400, r: 1500, h: 330 }, // west ridge
  { x: 2700, z: 600, r: 1700, h: 390 },   // east peak
  { x: 1500, z: -2400, r: 1400, h: 240 }, // south isle
  { x: -1900, z: -2100, r: 1300, h: 270 },
  { x: 400, z: 3400, r: 1200, h: 190 },
  { x: -800, z: -3600, r: 1500, h: 220 },
];

export function terrainHeight(x, z) {
  let h = -26; // sea floor
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isle.r;
    if (d < 1.6) {
      const dome = Math.max(0, 1 - d * d);
      h += isle.h * dome * dome;
    }
  }
  // Rolling detail so hills read as hills, not cones.
  h += 26 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 - 0.6);
  h += 13 * Math.sin(x * 0.0042 - z * 0.0031);
  h += 6 * Math.sin(x * 0.011 + z * 0.009);
  // Flatten the airfield plateau and the town shelf.
  const rw = TUNING.runway;
  const dField = Math.max(Math.abs(x - rw.x) / 420, Math.abs(z - rw.z) / 1500);
  h = mix(h, 14, smoothstep(1.25, 0.55, dField));
  const dTown = Math.hypot(x - 620, z - 260) / 620;
  h = mix(h, 22, smoothstep(1.2, 0.45, dTown) * 0.85);
  return h;
}
function mix(a, b, t) { return a + (b - a) * t; }

export function isWater(x, z) { return terrainHeight(x, z) < 1.5; }

// Colour for one terrain quad, by height, slope and a patchwork of fields.
export function terrainColour(x, z, h, slope, pal) {
  if (h < 1.5) return pal.water;
  if (h < 7) return pal.sand;
  const cell = hash2(Math.floor(x / 260), Math.floor(z / 260));
  if (h > 300) return pal.snow;
  if (h > 215 || slope > 0.55) return pal.rock;
  if (h > 130) return cell < 0.6 ? pal.forest : pal.grass;
  if (cell < 0.30) return pal.fieldA;
  if (cell < 0.48) return pal.fieldB;
  if (cell < 0.66) return pal.forest;
  return pal.grass;
}

// ---- Set dressing, placed once from the seed --------------------------------
export function buildFeatures(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const houses = [], trees = [], boats = [], lamps = [];

  // Harbour town east of the runway: streets of little gabled houses.
  for (let i = 0; i < 110; i++) {
    const gx = 380 + (i % 11) * 52 + (rng() - 0.5) * 22;
    const gz = -180 + Math.floor(i / 11) * 86 + (rng() - 0.5) * 30;
    const y = terrainHeight(gx, gz);
    if (y < 4) continue;
    houses.push({ x: gx, z: gz, y, w: 22 + rng() * 16, d: 20 + rng() * 14,
      h: 13 + rng() * 17, rot: (rng() - 0.5) * 0.5, tone: rng() });
  }
  // A church tower and the harbour warehouse row.
  houses.push({ x: 640, z: 330, y: terrainHeight(640, 330), w: 20, d: 20, h: 64, rot: 0.2, tone: 0.9, tower: true });
  for (let i = 0; i < 6; i++) {
    const gx = 980 + i * 8, gz = -260 + i * 95;
    houses.push({ x: gx, z: gz, y: Math.max(6, terrainHeight(gx, gz)), w: 44, d: 70, h: 20, rot: 0.12, tone: 0.25 });
  }

  // Pine woods wherever the ground is green and not too steep.
  let guard = 0;
  while (trees.length < 900 && guard++ < 9000) {
    const x = (rng() - 0.5) * 9000, z = (rng() - 0.5) * 9000;
    const y = terrainHeight(x, z);
    if (y < 9 || y > 240) continue;
    if (Math.abs(x) < 260 && Math.abs(z) < 820) continue;      // keep the strip clear
    if (Math.hypot(x - 620, z - 260) < 480) continue;          // keep the town clear
    trees.push({ x, z, y, s: 0.7 + rng() * 0.9, tone: rng() });
  }

  // Fishing boats riding at anchor off the harbour and the south isle.
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2, r = 250 + rng() * 700;
    const x = 1250 + Math.cos(a) * r, z = 100 + Math.sin(a) * r;
    if (!isWater(x, z)) continue;
    boats.push({ x, z, rot: rng() * Math.PI * 2, tone: rng() });
  }

  // Runway edge lamps, lit for the dawn and dusk sorties.
  const rw = TUNING.runway;
  for (let i = 0; i <= 14; i++) {
    const z = rw.z - rw.length / 2 + (i / 14) * rw.length;
    lamps.push({ x: rw.x - rw.width / 2 - 9, z }, { x: rw.x + rw.width / 2 + 9, z });
  }

  return {
    houses, trees, boats, lamps,
    lighthouse: { x: 2050, z: 1750, y: Math.max(10, terrainHeight(2050, 1750)) },
    windmill: { x: -720, z: 980, y: terrainHeight(-720, 980) },
    hangar: { x: -190, z: -330, y: terrainHeight(-190, -330) },
    tower: { x: -170, z: 240, y: terrainHeight(-170, 240) },
  };
}

// Clouds drift on the wind; each is a cluster of soft puffs.
export function buildClouds(seed) {
  const rng = makeRng(seed * 104729 + 7);
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rng() - 0.5) * 11000, z: (rng() - 0.5) * 11000,
      y: 480 + rng() * 420, s: 170 + rng() * 260, puffs: 4 + (rng() * 4 | 0), seed: rng() * 100,
    });
  }
  return clouds;
}
