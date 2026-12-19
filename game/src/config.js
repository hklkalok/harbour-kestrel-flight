// Shared tuning for Harbour Kestrel: one small prop plane, one island, three sorties.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FOCAL = 760;

export const PLANE = {
  maxSpeed: 118,        // metres per second at full throttle, level
  stallSpeed: 34,
  cruiseThrottle: 0.62,
  turnRate: 0.85,       // radians per second at full bank
  pitchRate: 0.55,
  maxBank: 1.05,
  maxPitch: 0.62,
  fuelBurn: 0.55,       // percent per second at full throttle
};

export const WORLD = {
  islandRadius: 5200,
  seaLevel: 0,
  runway: { x: 0, z: -900, length: 1500, width: 90, heading: 0 },
  gridStep: 140,
  gridRadius: 20,
};

export const COLOURS = {
  skyTop: '#2e6fb7',
  skyMid: '#7db8dd',
  skyLow: '#dceef2',
  sea: '#1d6f8e',
  seaDeep: '#155a78',
  sand: '#e6d29a',
  grass: '#5d9c52',
  grassDry: '#8fae4e',
  forest: '#2f6b3c',
  rock: '#7d7a72',
  snow: '#f4f7f5',
  runway: '#3c4147',
  ink: '#10202e',
  amber: '#ffb340',
  ring: '#ffd23e',
  ringNext: '#ff7a3c',
};
