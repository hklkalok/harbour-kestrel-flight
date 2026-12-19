// Three sorties with different goals: rings, a low delivery run, a high patrol.
import { COURSES } from './world.js';

export const MISSIONS = [
  {
    id: 'rings',
    name: 'Ring Run',
    brief: 'Thread all 10 harbour rings, then land back on the strip.',
    course: COURSES.rings,
    par: 240,
    dusk: 0,
  },
  {
    id: 'delivery',
    name: 'Harbour Delivery',
    brief: 'Stay low over the town gates with the mail, then bring her home.',
    course: COURSES.delivery,
    par: 210,
    dusk: 0.45,
  },
  {
    id: 'patrol',
    name: 'Sunset Patrol',
    brief: 'Climb to the high checkpoints and watch the light go.',
    course: COURSES.patrol,
    par: 300,
    dusk: 1,
  },
];

export function newMissionState(mission) {
  return {
    mission,
    nextRing: 0,
    time: 0,
    score: 0,
    finished: false,
    message: mission.brief,
    messageTime: 6,
    ringFlash: 0,
  };
}

export function stepMission(state, flight, dt) {
  if (state.finished) return;
  state.time += dt;
  if (state.messageTime > 0) state.messageTime -= dt;
  if (state.ringFlash > 0) state.ringFlash -= dt;
  const ring = state.mission.course[state.nextRing];
  if (ring && flight.airborne) {
    const dist = Math.hypot(flight.x - ring.x, flight.y - ring.y, flight.z - ring.z);
    if (dist < ring.radius) {
      state.nextRing += 1;
      state.ringFlash = 0.8;
      const left = state.mission.course.length - state.nextRing;
      state.score += 500;
      state.message = left > 0
        ? `Ring clear! ${left} to go.`
        : 'All rings clear — bring her home and land on the strip.';
      state.messageTime = 4;
    }
  }
  if (!ring && flight.landed && !flight.airborne && flight.speed < 3) {
    state.finished = true;
    const timeBonus = Math.max(0, Math.round((state.mission.par - state.time) * 4));
    const fuelBonus = Math.round(flight.fuel * 3);
    const damagePenalty = Math.round(flight.damage * 6);
    state.score += 1000 + timeBonus + fuelBonus - damagePenalty;
    state.message = `Sortie complete. Time bonus ${timeBonus}, fuel bonus ${fuelBonus}` +
      (damagePenalty ? `, damage -${damagePenalty}.` : ', clean airframe.');
    state.messageTime = 999;
  }
  if (flight.crashed) {
    state.finished = true;
    state.message = 'She went in hard. Press R to fly the sortie again.';
    state.messageTime = 999;
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
