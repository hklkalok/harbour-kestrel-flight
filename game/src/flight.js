// Flight model: throttle, bank-to-turn, pitch, stall, fuel and damage.
// Arcade-honest: speed bleeds in climbs and turns, so discipline pays.
import { PLANE, WORLD } from './config.js';
import { terrainHeight, onRunway, RUNWAY_HEIGHT } from './world.js';

export function newFlight() {
  return {
    x: 0, y: RUNWAY_HEIGHT + 4, z: WORLD.runway.z - 620,
    heading: 0, pitch: 0, bank: 0,
    speed: 0, throttle: 0, verticalSpeed: 0,
    fuel: 100, damage: 0, airborne: false, crashed: false, landed: false,
    stall: false, gearDown: true, propAngle: 0,
  };
}

export function airborneStart() {
  const f = newFlight();
  f.y = 260; f.z = -350; f.speed = 74; f.throttle = PLANE.cruiseThrottle;
  f.airborne = true;
  return f;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function stepFlight(f, input, dt) {
  if (f.crashed) return;
  f.propAngle += dt * (6 + f.throttle * 46);

  if (input.throttleUp) f.throttle = clamp(f.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) f.throttle = clamp(f.throttle - dt * 0.55, 0, 1);
  if (f.fuel <= 0) f.throttle = 0;
  f.fuel = Math.max(0, f.fuel - PLANE.fuelBurn * f.throttle * dt);

  const authority = clamp(f.speed / 55, 0, 1);
  const targetBank = input.roll * PLANE.maxBank;
  f.bank += (targetBank - f.bank) * Math.min(1, dt * 3.2);
  const targetPitch = input.pitch * PLANE.maxPitch * authority;
  f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 2.6);

  f.stall = f.airborne && f.speed < PLANE.stallSpeed;
  if (f.stall) f.pitch = Math.max(f.pitch - dt * 0.9, -0.55);

  if (f.airborne) {
    f.heading += Math.sin(f.bank) * PLANE.turnRate * authority * dt;
  }

  // Energy: thrust pushes toward a throttle-set speed; climbs and hard turns cost speed.
  const thrustSpeed = f.throttle * PLANE.maxSpeed;
  let accel = (thrustSpeed - f.speed) * 0.22;
  accel -= Math.sin(f.pitch) * 26;
  accel -= Math.abs(Math.sin(f.bank)) * f.speed * 0.055;
  if (input.brake) accel -= 16;
  if (!f.airborne) accel -= f.speed * 0.05; // rolling resistance
  f.speed = clamp(f.speed + accel * dt, 0, 148);

  const climb = Math.sin(f.pitch) * f.speed - (f.stall ? 13 : 0);
  f.verticalSpeed = f.airborne ? climb : 0;

  f.x += Math.sin(f.heading) * Math.cos(f.pitch) * f.speed * dt;
  f.z += Math.cos(f.heading) * Math.cos(f.pitch) * f.speed * dt;
  if (f.airborne) f.y += climb * dt;

  // Lift-off and touchdown.
  const groundY = onRunway(f.x, f.z) ? RUNWAY_HEIGHT : terrainHeight(f.x, f.z);
  if (!f.airborne && f.speed > 46 && f.pitch > 0.06) {
    f.airborne = true;
    f.landed = false;
  }
  if (f.airborne && f.y <= groundY + 4) {
    f.y = groundY + 4;
    const gentle = f.verticalSpeed > -7 && Math.abs(f.bank) < 0.35;
    const onStrip = onRunway(f.x, f.z);
    if (gentle && onStrip && f.speed < 92) {
      f.airborne = false;
      f.landed = true;
      f.pitch = 0; f.bank = 0;
    } else if (gentle && f.speed < 58 && groundY > 2) {
      f.airborne = false;
      f.landed = true;
      f.damage += 18;
      f.pitch = 0; f.bank = 0;
    } else {
      f.crashed = true;
      f.damage = 100;
    }
  }
  if (!f.airborne) {
    f.y = (onRunway(f.x, f.z) ? RUNWAY_HEIGHT : terrainHeight(f.x, f.z)) + 4;
    if (f.speed < 2 && f.throttle < 0.05) f.speed = 0;
  }
  f.y = Math.min(f.y, 2600);
}

export function headingDegrees(f) {
  const deg = (f.heading * 180 / Math.PI) % 360;
  return (deg + 360) % 360;
}

export function compassPoint(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(deg / 45) % 8];
}
