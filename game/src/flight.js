// Flight model: a forgiving little mail plane. Throttle, pitch and bank are
// the whole story — speed is life, the stall bites, and the ground is final.
import { DEG, TUNING } from './config.js';
import { angleDelta, clamp } from './random.js';
import { terrainHeight } from './terrain.js';

export function newFlight(mission) {
  const rw = TUNING.runway;
  if (mission.start === 'runway') {
    return {
      x: rw.x, y: terrainHeight(rw.x, rw.z - rw.length / 2 + 60) + 3, z: rw.z - rw.length / 2 + 60,
      heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0,
      airborne: false, stalled: false, vspeed: 0, damage: 0,
    };
  }
  // Air start south of the field, already trimmed for cruise.
  return {
    x: 0, y: 330, z: -2100, heading: 0, pitch: 0.02, roll: 0,
    speed: 52, throttle: TUNING.cruiseThrottle,
    airborne: true, stalled: false, vspeed: 0, damage: 0,
  };
}

// input: {pitch:-1..1 (pull +), roll:-1..1 (right +), throttleDelta, brake}
export function stepFlight(f, input, dt, wind, time) {
  const T = TUNING;
  f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);

  // Pitch and roll answer the stick, more weakly when slow.
  const authority = clamp(f.speed / 42, 0.25, 1);
  f.pitch = clamp(f.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.55);
  f.roll = clamp(f.roll + input.roll * dt * 2.1 * authority, -1.15, 1.15);
  if (Math.abs(input.roll) < 0.05) f.roll -= f.roll * dt * 0.55;      // dihedral self-levels
  if (Math.abs(input.pitch) < 0.05) f.pitch -= (f.pitch - 0.015) * dt * 0.35; // trim

  // Bank turns the nose; gusts shove it around on the dusk sortie.
  const turnRate = f.airborne ? Math.tan(f.roll) * 9.81 / Math.max(18, f.speed) : 0;
  f.heading += turnRate * dt;
  if (wind > 0 && f.airborne) {
    f.heading += Math.sin(time * 0.7) * wind * 0.0016 * dt * 10;
    f.roll += Math.sin(time * 1.9 + 1.3) * wind * 0.006 * dt * 10;
  }

  // Energy: engine, drag, and gravity trading speed for height.
  const thrust = f.throttle * 15.5;
  const drag = 0.0034 * f.speed * f.speed + Math.abs(f.roll) * 2.2;
  let accel = thrust - drag - Math.sin(f.pitch) * 9.81;
  if (input.brake) accel -= f.airborne ? 3.5 : 11;
  if (!f.airborne) accel -= 1.1; // rolling friction
  f.speed = clamp(f.speed + accel * dt, 0, T.maxSpeed + 14);

  f.stalled = f.airborne && f.speed < T.stallSpeed;
  if (f.stalled) f.pitch = clamp(f.pitch - dt * 0.75, -0.62, 0.55); // nose drops

  const groundY = terrainHeight(f.x, f.z) + 3;
  if (!f.airborne) {
    // Rolling on the strip: steer a little with the rudder, rotate at speed.
    f.heading += input.roll * dt * 0.22 * clamp(f.speed / 20, 0, 1);
    f.y = groundY;
    f.vspeed = 0;
    if (f.speed > T.rotateSpeed && f.pitch > 0.10) {
      f.airborne = true;
      f.y += 1.5;
    }
  } else {
    const sink = f.speed < T.stallSpeed ? (T.stallSpeed - f.speed) * 0.55 : 0;
    f.vspeed = Math.sin(f.pitch) * f.speed - sink;
    f.y += f.vspeed * dt;
  }

  const flat = Math.cos(f.pitch) * f.speed;
  f.x += Math.sin(f.heading) * flat * dt + wind * dt * 0.9; // crosswind drift
  f.z += Math.cos(f.heading) * flat * dt;
  return f;
}

// What happens when the wheels meet the world. Returns 'flying' | 'landed' | 'crashed'.
export function groundContact(f) {
  // The sea surface counts as ground you cannot land on.
  const groundY = Math.max(terrainHeight(f.x, f.z), 0) + 3;
  if (!f.airborne || f.y > groundY) return 'flying';
  const rw = TUNING.runway;
  const onStrip = Math.abs(f.x - rw.x) < rw.width / 2 + 6 &&
    Math.abs(f.z - rw.z) < rw.length / 2 + 30;
  const aligned = Math.abs(angleDelta(f.heading, 0)) < 22 * DEG ||
    Math.abs(angleDelta(f.heading, Math.PI)) < 22 * DEG;
  const gentle = f.vspeed > -6.5 && Math.abs(f.roll) < 0.38 && f.pitch < 0.34;
  if (onStrip && aligned && gentle && f.speed < 62) {
    f.y = groundY;
    f.airborne = false;
    f.pitch = Math.max(0, f.pitch - 0.08);
    f.damage += f.vspeed < -4 ? 12 : 0; // a thump the mechanic will hear about
    return 'landed';
  }
  return 'crashed';
}

export function headingDeg(f) {
  const d = ((f.heading / DEG) % 360 + 360) % 360;
  return d;
}
export function speedKt(f) { return f.speed * 1.944; }
export function altitudeFt(f) { return Math.max(0, (f.y - 14) * 3.281); }
