// The island: deterministic hills, a harbour town, a runway and the ring courses.
// Everything is a pure function of position, so the world needs no asset files.
import { WORLD } from './config.js';

function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function terrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const falloff = Math.max(0, 1 - dist / WORLD.islandRadius);
  let h = Math.pow(falloff, 2.1) * 280;
  h += smoothNoise(x / 900, z / 900) * 95 * falloff;
  h += smoothNoise(x / 260, z / 260) * 42 * falloff;
  h += smoothNoise(x / 70, z / 70) * 8 * falloff;
  // Flatten the airfield plateau around the runway so landings are fair.
  const rw = WORLD.runway;
  const dx = Math.abs(x - rw.x);
  const dz = Math.abs(z - rw.z);
  const flat = Math.max(0, 1 - Math.max(dx / 760, dz / (rw.length * 1.05)));
  if (flat > 0) h = h * (1 - flat) + 26 * flat;
  // Flatten the harbour town shelf on the south-east shore.
  const town = Math.max(0, 1 - Math.hypot(x - 2100, z - 2300) / 900);
  if (town > 0) h = h * (1 - town * 0.85) + 18 * town * 0.85;
  return h - 14;
}

export function groundColour(h, x, z) {
  const n = hash2(Math.floor(x / 150), Math.floor(z / 150));
  if (h < 3) return n > 0.5 ? '#e6d29a' : '#dcc488';
  if (h < 60) return n > 0.45 ? '#5d9c52' : '#6da85a';
  if (h < 130) return n > 0.4 ? '#4c8a4a' : '#8fae4e';
  if (h < 300) return n > 0.45 ? '#2f6b3c' : '#3c7a45';
  if (h < 430) return n > 0.5 ? '#7d7a72' : '#6d6a62';
  return '#f4f7f5';
}

// Town blocks: a tidy grid of harbour buildings with lit windows at dusk.
export const BUILDINGS = [];
for (let i = 0; i < 64; i++) {
  const gx = (i % 8) - 3.5;
  const gz = Math.floor(i / 8) - 3.5;
  const x = 2100 + gx * 150 + hash2(i, 7) * 50;
  const z = 2300 + gz * 150 + hash2(i, 13) * 50;
  BUILDINGS.push({
    x, z,
    w: 44 + hash2(i, 3) * 30,
    d: 44 + hash2(i, 5) * 30,
    h: 26 + hash2(i, 11) * 74,
    tone: hash2(i, 17),
  });
}

// Pine trees scattered on the green slopes, kept off the airfield.
export const TREES = [];
for (let i = 0; i < 420; i++) {
  const a = hash2(i, 31) * Math.PI * 2;
  const r = 700 + hash2(i, 37) * 3800;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  const h = terrainHeight(x, z);
  if (h < 24 || h > 300) continue;
  if (Math.abs(x) < 500 && Math.abs(z + 900) < 1100) continue;
  TREES.push({ x, z, h, s: 0.8 + hash2(i, 41) * 0.9 });
}

// Clouds: soft billboards drifting slowly east.
export const CLOUDS = [];
for (let i = 0; i < 46; i++) {
  CLOUDS.push({
    x: (hash2(i, 51) - 0.5) * 11000,
    y: 780 + hash2(i, 53) * 420,
    z: (hash2(i, 57) - 0.5) * 11000,
    s: 170 + hash2(i, 59) * 260,
  });
}

function ringCourse(points, radius) {
  return points.map(([x, y, z], i) => ({
    x, y, z, radius,
    heading: i + 1 < points.length
      ? Math.atan2(points[i + 1][0] - x, points[i + 1][2] - z)
      : Math.atan2(x - points[i - 1][0], z - points[i - 1][2]),
  }));
}

export const COURSES = {
  rings: ringCourse([
    [0, 210, 250], [420, 300, 1150], [1150, 420, 1750], [1950, 330, 1500],
    [2400, 520, 600], [1850, 680, -350], [900, 760, -1150], [0, 560, -1900],
    [-950, 430, -1250], [-1500, 300, -150],
  ], 95),
  delivery: ringCourse([
    [0, 160, 350], [800, 190, 1250], [1650, 150, 1950], [2250, 130, 2450],
    [2750, 210, 1750], [2350, 320, 700], [1200, 380, -250], [250, 300, -700],
  ], 80),
  patrol: ringCourse([
    [0, 620, 600], [-1400, 880, 1500], [-2600, 1020, 300], [-2200, 900, -1400],
    [-700, 1080, -2300], [900, 940, -2100], [2300, 820, -900], [2600, 700, 700],
    [1400, 640, 1700],
  ], 120),
};

export function onRunway(x, z) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) < rw.width / 2 && Math.abs(z - rw.z) < rw.length / 2;
}

export const RUNWAY_HEIGHT = 12;
