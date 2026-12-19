// Harbour Kestrel — a ring-runner flight game over one small island.
// Take off from the strip, thread the rings, mind fuel and damage, land home.
import { VIEW_W, VIEW_H } from './config.js';
import { newFlight, airborneStart, stepFlight } from './flight.js';
import { MISSIONS, newMissionState, stepMission } from './missions.js';
import { renderScene } from './render.js';
import { drawHud } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  screen: 'title',
  missionIndex: 0,
  flight: airborneStart(),
  missionState: null,
  cockpit: false,
  paused: false,
  time: 0,
  muted: false,
};
state.missionState = newMissionState(MISSIONS[0]);

function startSortie(index, airborne) {
  state.missionIndex = index;
  state.missionState = newMissionState(MISSIONS[index]);
  state.flight = airborne ? airborneStart() : newFlight();
  state.screen = 'flying';
  state.paused = false;
}

// Deterministic poses for the entry screenshots: real gameplay states, frozen.
function applyShot(name) {
  if (name === 'cover') {
    startSortie(0, true);
    Object.assign(state.flight, {
      x: -60, y: 310, z: 420, heading: 0.38, pitch: 0.1, bank: -0.38,
      speed: 82, throttle: 0.74, fuel: 88,
    });
    state.missionState.nextRing = 1;
    state.missionState.time = 38;
    state.missionState.score = 500;
    state.missionState.message = 'Ring 2 ahead — bank right and climb through it.';
    state.missionState.messageTime = 99;
  } else if (name === 'town') {
    startSortie(1, true);
    Object.assign(state.flight, {
      x: 1180, y: 330, z: 1280, heading: 0.78, pitch: 0.04, bank: 0.3,
      speed: 76, throttle: 0.66, fuel: 71,
    });
    state.missionState.nextRing = 2;
    state.missionState.time = 74;
    state.missionState.score = 1000;
    state.missionState.message = 'Low over the harbour — mail gate ahead.';
    state.missionState.messageTime = 99;
  } else if (name === 'landing') {
    startSortie(0, true);
    Object.assign(state.flight, {
      x: 6, y: 150, z: -2380, heading: 0.02, pitch: -0.08, bank: 0.05,
      speed: 58, throttle: 0.34, fuel: 43,
    });
    state.missionState.nextRing = MISSIONS[0].course.length;
    state.missionState.time = 226;
    state.missionState.score = 5000;
    state.missionState.message = 'All rings clear — bring her home and land on the strip.';
    state.missionState.messageTime = 99;
  } else if (name === 'sunset') {
    startSortie(2, true);
    Object.assign(state.flight, {
      x: -1900, y: 940, z: -900, heading: 2.25, pitch: 0.06, bank: -0.44,
      speed: 88, throttle: 0.8, fuel: 64,
    });
    state.missionState.nextRing = 3;
    state.missionState.time = 118;
    state.missionState.score = 1500;
    state.missionState.message = 'Sunset patrol — checkpoint over the west ridge.';
    state.missionState.messageTime = 99;
  }
  state.time = 12;
}

function drawTitle() {
  state.flight.heading += 0.0006;
  const { project } = renderScene(ctx, state);
  drawHud(ctx, state, project);
  ctx.fillStyle = 'rgba(8,22,34,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 76px system-ui, sans-serif';
  ctx.fillText('HARBOUR KESTREL', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 25px system-ui, sans-serif';
  ctx.fillText('Ring-runner flight over one small island', VIEW_W / 2, 232);
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillStyle = '#cfe6ef';
  const lines = [
    '1  Ring Run — 10 rings, then land',
    '2  Harbour Delivery — low gates over the town',
    '3  Sunset Patrol — high checkpoints at dusk',
    '',
    'Shift / Ctrl throttle · Arrows or WASD fly (pull back to climb)',
    'Space brake · C cockpit view · P pause · R restart · M mute',
    'Mouse drag steers too. Watch fuel, damage and the stall warning.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 310 + i * 36));
  ctx.fillStyle = '#ffb340';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('Press 1, 2 or 3 to take off', VIEW_W / 2, 612);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  input.poll();

  if (state.screen === 'title') {
    drawTitle();
    for (let i = 0; i < 3; i++) {
      if (input.takePressed(String(i + 1))) {
        audio.unlock();
        startSortie(i, false);
      }
    }
  } else {
    if (input.takePressed('p')) state.paused = !state.paused;
    if (input.takePressed('c')) state.cockpit = !state.cockpit;
    if (input.takePressed('m')) state.muted = audio.toggleMute();
    if (input.takePressed('r')) startSortie(state.missionIndex, false);
    for (let i = 0; i < 3; i++) {
      if (input.takePressed(String(i + 1))) startSortie(i, false);
    }
    if (!state.paused && !shot) {
      state.time += dt;
      const wasAirborne = state.flight.airborne;
      const ringsBefore = state.missionState.nextRing;
      stepFlight(state.flight, input, dt);
      stepMission(state.missionState, state.flight, dt);
      if (state.missionState.nextRing > ringsBefore) audio.chime();
      if (wasAirborne && !state.flight.airborne) audio.thud();
      audio.engine(state.flight.throttle, state.flight.speed);
    }
    const { project } = renderScene(ctx, state);
    drawHud(ctx, state, project);
    if (state.paused) {
      ctx.fillStyle = 'rgba(8,22,34,0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — press P to fly on', VIEW_W / 2, VIEW_H / 2);
    }
    if (state.missionState.finished && !shot) {
      ctx.fillStyle = '#ffb340';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press R to fly again, or 1 / 2 / 3 for another sortie', VIEW_W / 2, 150);
    }
  }
  input.clearPressed();
  requestAnimationFrame(frame);
}

if (shot) applyShot(shot);
requestAnimationFrame(frame);
