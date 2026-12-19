// Instruments: compass tape, speed and altitude tapes, attitude ball,
// throttle / fuel / damage gauges, and the next-ring pointer.
import { VIEW_W, VIEW_H, COLOURS } from './config.js';
import { headingDegrees, compassPoint } from './flight.js';
import { formatTime } from './missions.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,26,38,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 13, colour = '#cfe6ef', align = 'center') {
  ctx.fillStyle = colour;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function drawCompass(ctx, flight) {
  const deg = headingDegrees(flight);
  const cx = VIEW_W / 2;
  panel(ctx, cx - 210, 14, 420, 52);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 200, 18, 400, 44);
  ctx.clip();
  for (let d = -60; d <= 60; d += 15) {
    const shown = ((Math.round((deg + d) / 15) * 15) % 360 + 360) % 360;
    const offset = ((shown - deg + 540) % 360) - 180;
    const x = cx + offset * 3.1;
    const major = shown % 45 === 0;
    ctx.strokeStyle = major ? '#ffd23e' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x, major ? 38 : 32);
    ctx.stroke();
    if (major) label(ctx, compassPoint(shown), x, 58, 15, '#ffffff');
  }
  ctx.restore();
  ctx.fillStyle = COLOURS.ringNext;
  ctx.beginPath();
  ctx.moveTo(cx - 8, 14); ctx.lineTo(cx + 8, 14); ctx.lineTo(cx, 26);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(deg)).padStart(3, '0')}°`, cx - 168, 48, 16, '#ffd23e');
}

function drawTape(ctx, x, title, value, unit, step, colour) {
  panel(ctx, x, 150, 104, 330);
  label(ctx, title, x + 52, 178, 13, '#9fc6d8');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 6, 190, 92, 240);
  ctx.clip();
  const base = Math.round(value / step) * step;
  for (let i = -3; i <= 3; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const y = 310 - (v - value) * (120 / (step * 2));
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(x + 14, y);
    ctx.lineTo(x + 34, y);
    ctx.stroke();
    label(ctx, String(v), x + 62, y + 5, 15, '#e8f4f8');
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x + 10, 292, 84, 38, 8);
  ctx.fill();
  label(ctx, `${Math.round(value)}`, x + 52, 318, 22, '#10202e');
  label(ctx, unit, x + 52, 458, 12, '#9fc6d8');
}

function drawAttitude(ctx, flight) {
  const cx = 150, cy = VIEW_H - 118, r = 66;
  panel(ctx, cx - 82, cy - 82, 164, 164);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-flight.bank);
  const pitchPx = flight.pitch * 90;
  ctx.fillStyle = '#3d84b8';
  ctx.fillRect(-r - 30, -r - 30 + pitchPx, (r + 30) * 2, r + 30);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r - 30, pitchPx, (r + 30) * 2, r + 30);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  for (const off of [-36, -18, 18, 36]) {
    ctx.beginPath();
    ctx.moveTo(-22, pitchPx + off);
    ctx.lineTo(22, pitchPx + off);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 42, cy);
  ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + r + 22, 11, '#9fc6d8');
}

function drawGauges(ctx, flight) {
  const x = VIEW_W - 252, y = VIEW_H - 196;
  panel(ctx, x, y, 228, 172);
  const rows = [
    ['THROTTLE', flight.throttle * 100, '#ffb340'],
    ['FUEL', flight.fuel, flight.fuel < 22 ? '#ff5a4e' : '#57c785'],
    ['DAMAGE', flight.damage, flight.damage > 40 ? '#ff5a4e' : '#8fb6c6'],
  ];
  rows.forEach(([name, value, colour], i) => {
    const ry = y + 34 + i * 46;
    label(ctx, name, x + 16, ry, 12, '#9fc6d8', 'left');
    label(ctx, `${Math.round(value)}%`, x + 212, ry, 14, '#ffffff', 'right');
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(x + 16, ry + 8, 196, 12, 6);
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(x + 16, ry + 8, 196 * Math.max(0, Math.min(1, value / 100)), 12, 6);
    ctx.fill();
  });
  const vs = flight.verticalSpeed;
  label(ctx, `VERTICAL ${vs >= 0 ? '+' : ''}${vs.toFixed(1)} m/s`, x + 114, y + 160, 13,
    Math.abs(vs) > 9 ? '#ffb340' : '#cfe6ef');
}

function drawMission(ctx, state) {
  const { missionState } = state;
  const total = missionState.mission.course.length;
  panel(ctx, 24, 14, 300, 96);
  label(ctx, missionState.mission.name.toUpperCase(), 42, 42, 17, '#ffd23e', 'left');
  label(ctx, `Rings ${Math.min(missionState.nextRing, total)} / ${total}`, 42, 68, 15, '#ffffff', 'left');
  label(ctx, `Time ${formatTime(missionState.time)}   Score ${missionState.score}`, 42, 92, 14, '#cfe6ef', 'left');
  // Ring pips.
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(196 + i * 12, 62, 4.4, 0, Math.PI * 2);
    ctx.fillStyle = i < missionState.nextRing ? '#57c785'
      : i === missionState.nextRing ? COLOURS.ringNext : 'rgba(255,255,255,0.35)';
    ctx.fill();
  }
}

function drawRingPointer(ctx, state, project) {
  const { flight, missionState } = state;
  const ring = missionState.mission.course[missionState.nextRing];
  if (!ring) return;
  const dist = Math.hypot(flight.x - ring.x, flight.y - ring.y, flight.z - ring.z);
  const p = project(ring.x, ring.y, ring.z);
  const onScreen = p && p.x > 60 && p.x < VIEW_W - 60 && p.y > 80 && p.y < VIEW_H - 60;
  if (onScreen) {
    label(ctx, `${Math.round(dist)} m`, p.x, p.y + ring.radius * p.scale + 26, 15, '#ffffff');
    return;
  }
  // Off-screen: an edge arrow pointing the way to turn.
  const bearing = Math.atan2(ring.x - flight.x, ring.z - flight.z);
  let rel = bearing - flight.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const cx = VIEW_W / 2, cy = VIEW_H / 2 - 30;
  const ax = cx + Math.sin(rel) * 330;
  const ay = cy - Math.cos(rel) * 190;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rel);
  ctx.fillStyle = COLOURS.ringNext;
  ctx.beginPath();
  ctx.moveTo(0, -26); ctx.lineTo(17, 14); ctx.lineTo(0, 4); ctx.lineTo(-17, 14);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, `NEXT RING ${Math.round(dist)} m`, ax, ay + 44, 14, '#ffffff');
}

export function drawHud(ctx, state, project) {
  const { flight, missionState } = state;
  drawCompass(ctx, flight);
  drawMission(ctx, state);
  drawTape(ctx, 24, 'SPEED', flight.speed * 1.94, 'knots', 20, '#ffd23e');
  drawTape(ctx, VIEW_W - 128, 'ALTITUDE', Math.max(0, flight.y * 3.28), 'feet', 200, '#9fd8ef');
  drawAttitude(ctx, flight);
  drawGauges(ctx, flight);
  drawRingPointer(ctx, state, project);
  if (flight.stall) {
    ctx.fillStyle = 'rgba(190,40,30,0.88)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 120, 96, 240, 44, 10);
    ctx.fill();
    label(ctx, 'STALL — NOSE DOWN', VIEW_W / 2, 125, 19, '#ffffff');
  }
  if (missionState.ringFlash > 0) {
    ctx.strokeStyle = `rgba(87,199,133,${missionState.ringFlash})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, VIEW_W - 10, VIEW_H - 10);
  }
  if (missionState.messageTime > 0 && missionState.message) {
    panel(ctx, VIEW_W / 2 - 360, VIEW_H - 74, 720, 52);
    label(ctx, missionState.message, VIEW_W / 2, VIEW_H - 41, 17, '#ffffff');
  }
}
