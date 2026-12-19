// Dawn Patrol — shared constants: canvas, palettes per time of day, flight tuning.
export const W = 1280;
export const H = 720;
export const DEG = Math.PI / 180;

export const PALETTES = {
  dawn: {
    skyTop: '#2e4470', skyMid: '#7d86b8', skyLow: '#f2b183', sun: '#ffd9a0',
    fog: 'rgba(242,177,131,', water: '#2e6f8e', waterHi: '#57a7c4',
    sand: '#e8cf9a', grass: '#6fa653', fieldA: '#87b45e', fieldB: '#c9b458',
    forest: '#3f7a44', rock: '#8a7a6d', snow: '#f4f0e6', town: '#e8dcc4',
    roof: '#b4552f', panel: '#23262e', panelEdge: '#3a3f4c', brass: '#d9a84e',
    cream: '#f6ecd7', ink: '#1d2129',
  },
  noon: {
    skyTop: '#2f6fb8', skyMid: '#7db8e8', skyLow: '#d8f0f2', sun: '#fff6d8',
    fog: 'rgba(216,240,242,', water: '#1f7fa8', waterHi: '#4fc0d8',
    sand: '#f0dda6', grass: '#5da24e', fieldA: '#79b356', fieldB: '#d8c25e',
    forest: '#35703e', rock: '#94826f', snow: '#ffffff', town: '#f2e6cc',
    roof: '#c05a33', panel: '#23262e', panelEdge: '#3a3f4c', brass: '#d9a84e',
    cream: '#f6ecd7', ink: '#1d2129',
  },
  dusk: {
    skyTop: '#2a2450', skyMid: '#6d4a7a', skyLow: '#f28a5e', sun: '#ffb37a',
    fog: 'rgba(242,138,94,', water: '#2c4f78', waterHi: '#5e86b8',
    sand: '#ddb98a', grass: '#557f46', fieldA: '#6d9450', fieldB: '#b89a4e',
    forest: '#335e3a', rock: '#77655c', snow: '#efe4da', town: '#e2d0b2',
    roof: '#9c4a30', panel: '#1f222b', panelEdge: '#363c4a', brass: '#e0aa52',
    cream: '#f6ecd7', ink: '#1d2129',
  },
};

export const TUNING = {
  maxSpeed: 78,          // m/s, about 152 kt
  stallSpeed: 23,        // m/s, about 45 kt
  rotateSpeed: 27,       // takeoff rotation
  cruiseThrottle: 0.62,
  fuelBurn: 0.55,        // percent per second at full throttle
  ringRadius: 34,        // metres
  runway: { x: 0, z: 0, heading: 0, length: 980, width: 64 }, // heading 0 = north (+z)
};

export const MISSIONS = [
  {
    id: 'dawn-mail', name: 'Sortie 1 · Dawn Mail Run', palette: 'dawn',
    brief: 'Thread six golden rings over the home island, then bring her home to Runway 36.',
    start: 'runway', fuel: 100, timeLimit: 300, wind: 0,
    rings: [
      [0, 190, 1500], [-700, 260, 2300], [-1500, 330, 1700],
      [-1600, 300, 500], [-900, 240, -500], [0, 200, -1400],
    ],
  },
  {
    id: 'archipelago', name: 'Sortie 2 · Archipelago Tour', palette: 'noon',
    brief: 'Nine rings around the whole chain — lighthouse, harbour and the high ridge. Watch the fuel gauge.',
    start: 'air', fuel: 78, timeLimit: 420, wind: 2.2,
    rings: [
      [900, 300, 1900], [2100, 380, 1300], [2800, 460, 200],
      [2300, 520, -1100], [1100, 420, -1900], [-300, 360, -2300],
      [-1700, 430, -1500], [-2400, 380, -100], [-1500, 300, 1100],
    ],
  },
  {
    id: 'dusk-express', name: 'Sortie 3 · Dusk Express', palette: 'dusk',
    brief: 'Eight low rings in a gusting crosswind, and the light is going. Land before dark.',
    start: 'air', fuel: 62, timeLimit: 300, wind: 5.5,
    rings: [
      [-600, 170, 1600], [-1400, 200, 900], [-1900, 230, -100],
      [-1300, 190, -1100], [-200, 170, -1700], [900, 210, -1300],
      [1500, 260, -200], [900, 220, 900],
    ],
  },
];
