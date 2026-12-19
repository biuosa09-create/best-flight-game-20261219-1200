// Deterministic screenshot poses (?shot=start|play|land|end&seed=1): the same
// frame every time, each showing the aircraft, lit instruments, terrain and
// a ring or the runway ahead with altitude, speed and heading on the HUD.
export function applyShot(game, name) {
  game.frozen = true;
  game.messageT = 0;
  game.time = 12.34;
  if (name === 'start') {
    game.startMission(0);
    Object.assign(game.flight, {
      x: -170, y: 205, z: 1120, heading: 0.28, pitch: 0.03, roll: 0.16,
      speed: 56, throttle: 0.78, airborne: true, vspeed: 1.7,
    });
    game.score = 0; game.fuel = 96; game.timeLeft = 287;
  } else if (name === 'play') {
    game.startMission(1);
    Object.assign(game.flight, {
      x: 1720, y: 360, z: 1120, heading: 0.99, pitch: 0.05, roll: 0.42,
      speed: 61, throttle: 0.82, airborne: true, vspeed: 3.0,
    });
    game.ringIndex = 1;
    game.score = 1450; game.streak = 2; game.fuel = 71; game.timeLeft = 356;
  } else if (name === 'land') {
    game.startMission(0);
    Object.assign(game.flight, {
      x: 215, y: 126, z: -1240, heading: -0.19, pitch: -0.055, roll: -0.13,
      speed: 39, throttle: 0.34, airborne: true, vspeed: -2.1,
    });
    game.ringIndex = game.rings.length;
    game.score = 3650; game.fuel = 58; game.timeLeft = 141;
  } else if (name === 'end') {
    game.startMission(2);
    Object.assign(game.flight, {
      x: -980, y: 225, z: -790, heading: -2.48, pitch: 0.04, roll: -0.30,
      speed: 58, throttle: 0.74, airborne: true, vspeed: 2.3,
    });
    game.ringIndex = 3;
    game.score = 2900; game.streak = 3; game.fuel = 44; game.timeLeft = 198;
  }
  game.messageT = 0;
  game.syncCamera(true);
  return game;
}
