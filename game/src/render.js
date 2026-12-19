// Chase-view renderer: painter-sorted terrain polygons, town, trees, rings,
// runway markings and the aircraft herself, all projected by hand.
import { VIEW_W, VIEW_H, FOCAL, WORLD, COLOURS } from './config.js';
import { terrainHeight, groundColour, BUILDINGS, TREES, CLOUDS, RUNWAY_HEIGHT } from './world.js';

export function makeCamera(flight, cockpit) {
  const back = cockpit ? 2 : 46;
  const up = cockpit ? 5 : 15;
  return {
    x: flight.x - Math.sin(flight.heading) * back,
    y: flight.y + up - flight.pitch * 22,
    z: flight.z - Math.cos(flight.heading) * back,
    heading: flight.heading,
    pitch: flight.pitch * 0.72 - 0.1,
    bank: flight.bank * 0.55,
    cockpit,
  };
}

function projector(cam) {
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const sinP = Math.sin(cam.pitch), cosP = Math.cos(cam.pitch);
  const sinB = Math.sin(cam.bank), cosB = Math.cos(cam.bank);
  return (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    // Into camera space: right, up, forward.
    let right = dx * cosH - dz * sinH;
    let fwd = dx * sinH + dz * cosH;
    let up = dy;
    const up2 = up * cosP - fwd * sinP;
    const fwd2 = up * sinP + fwd * cosP;
    up = up2; fwd = fwd2;
    const right2 = right * cosB - up * sinB;
    const up3 = right * sinB + up * cosB;
    right = right2; up = up3;
    if (fwd < 6) return null;
    const scale = FOCAL / fwd;
    return {
      x: VIEW_W / 2 + right * scale,
      y: VIEW_H / 2 - up * scale,
      scale,
      depth: fwd,
    };
  };
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawSky(ctx, dusk) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  if (dusk > 0.7) {
    grad.addColorStop(0, '#2b3a6e');
    grad.addColorStop(0.45, '#8a5a8e');
    grad.addColorStop(0.72, '#e8845a');
    grad.addColorStop(1, '#f7c873');
  } else if (dusk > 0.25) {
    grad.addColorStop(0, '#3a6ea8');
    grad.addColorStop(0.55, '#8fc3dd');
    grad.addColorStop(0.82, '#f2d9a7');
    grad.addColorStop(1, '#f7e3b8');
  } else {
    grad.addColorStop(0, COLOURS.skyTop);
    grad.addColorStop(0.55, COLOURS.skyMid);
    grad.addColorStop(1, COLOURS.skyLow);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun, low in the west at dusk.
  const sunX = VIEW_W * (0.78 - dusk * 0.1);
  const sunY = VIEW_H * (0.16 + dusk * 0.34);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,240,200,0.95)');
  glow.addColorStop(0.18, 'rgba(255,214,140,0.55)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3cf';
  ctx.fill();
}

function drawTerrain(ctx, project, cam, dusk) {
  const step = WORLD.gridStep;
  const radius = WORLD.gridRadius;
  const cx = Math.round(cam.x / step) * step;
  const cz = Math.round(cam.z / step) * step;
  const cells = [];
  for (let i = -radius; i < radius; i++) {
    for (let j = -radius; j < radius; j++) {
      const x = cx + i * step;
      const z = cz + j * step;
      const corners = [
        [x, z], [x + step, z], [x + step, z + step], [x, z + step],
      ].map(([px, pz]) => {
        const h = Math.max(terrainHeight(px, pz), -2);
        return { px, pz, h, p: project(px, h, pz) };
      });
      if (corners.some((c) => !c.p || c.p.depth < 55)) continue;
      const depth = corners.reduce((s, c) => s + c.p.depth, 0) / 4;
      const avgH = corners.reduce((s, c) => s + c.h, 0) / 4;
      cells.push({ corners, depth, avgH, x, z });
    }
  }
  cells.sort((a, b) => b.depth - a.depth);
  const dim = Math.round(dusk * -34);
  for (const cell of cells) {
    const pts = cell.corners.map((c) => c.p);
    if (cell.avgH <= 0.5) {
      const sparkle = ((cell.x / step + cell.z / step) % 2 + 2) % 2 === 0;
      poly(ctx, pts, shade(sparkle ? COLOURS.sea : COLOURS.seaDeep, dim));
    } else {
      const base = groundColour(cell.avgH, cell.x, cell.z);
      const slope = cell.corners[1].h - cell.corners[3].h;
      poly(ctx, pts, shade(base, dim + Math.max(-16, Math.min(18, slope * 0.35))));
    }
  }
}

function drawRunway(ctx, project) {
  const rw = WORLD.runway;
  const y = RUNWAY_HEIGHT + 1.5;
  const half = rw.width / 2;
  const z0 = rw.z - rw.length / 2;
  const z1 = rw.z + rw.length / 2;
  const corners = [
    project(rw.x - half, y, z0), project(rw.x + half, y, z0),
    project(rw.x + half, y, z1), project(rw.x - half, y, z1),
  ];
  if (corners.some((p) => !p)) return;
  poly(ctx, corners, COLOURS.runway);
  // Threshold stripes and centreline dashes.
  ctx.fillStyle = '#e8ecec';
  for (let i = -3; i <= 3; i++) {
    const a = project(rw.x + i * 11 - 3, y + 0.4, z0 + 26);
    const b = project(rw.x + i * 11 + 3, y + 0.4, z0 + 26);
    const c = project(rw.x + i * 11 + 3, y + 0.4, z0 + 96);
    const d = project(rw.x + i * 11 - 3, y + 0.4, z0 + 96);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#e8ecec');
  }
  for (let z = z0 + 160; z < z1 - 80; z += 150) {
    const a = project(rw.x - 3, y + 0.4, z);
    const b = project(rw.x + 3, y + 0.4, z);
    const c = project(rw.x + 3, y + 0.4, z + 78);
    const d = project(rw.x - 3, y + 0.4, z + 78);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#f5d76e');
  }
  // Edge lights.
  for (let z = z0; z <= z1; z += 150) {
    for (const side of [-1, 1]) {
      const p = project(rw.x + side * (half + 8), y + 3, z);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 2.2), 0, Math.PI * 2);
      ctx.fillStyle = '#ffe9a3';
      ctx.fill();
    }
  }
  // Hangar and windsock beside the strip.
  drawBox(ctx, project, rw.x + 190, RUNWAY_HEIGHT, rw.z - 240, 120, 44, 90, '#8a4f3a', '#6e3e2d');
  drawBox(ctx, project, rw.x + 205, RUNWAY_HEIGHT, rw.z + 60, 84, 34, 70, '#5d7a8a', '#47616f');
}

function drawBox(ctx, project, x, baseY, z, w, h, d, wall, roof) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  const top = [
    project(x0, baseY + h, z0), project(x1, baseY + h, z0),
    project(x1, baseY + h, z1), project(x0, baseY + h, z1),
  ];
  const front = [
    project(x0, baseY, z0), project(x1, baseY, z0),
    project(x1, baseY + h, z0), project(x0, baseY + h, z0),
  ];
  const side = [
    project(x1, baseY, z0), project(x1, baseY, z1),
    project(x1, baseY + h, z1), project(x1, baseY + h, z0),
  ];
  if (front.every(Boolean)) poly(ctx, front, wall);
  if (side.every(Boolean)) poly(ctx, side, shade(wall, -22));
  if (top.every(Boolean)) poly(ctx, top, roof);
}

function drawTown(ctx, project, dusk, cam) {
  if (Math.hypot(2100 - cam.x, 2300 - cam.z) > 3400) return;
  const sorted = [...BUILDINGS].sort((a, b) =>
    Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
  for (const b of sorted) {
    const baseY = Math.max(terrainHeight(b.x, b.z), 4);
    const wall = b.tone > 0.6 ? '#d9c8a8' : b.tone > 0.3 ? '#b8c4c9' : '#c99a7a';
    drawBox(ctx, project, b.x, baseY, b.z, b.w, b.h, b.d, wall, '#5a4a42');
    if (dusk > 0.2) {
      const p = project(b.x, baseY + b.h * 0.62, b.z - b.d / 2);
      if (p && p.scale > 0.12) {
        ctx.fillStyle = 'rgba(255,214,120,0.9)';
        const s = Math.max(2, p.scale * 9);
        ctx.fillRect(p.x - s, p.y - s / 2, s * 0.7, s * 0.7);
        ctx.fillRect(p.x + s * 0.4, p.y + s * 0.4, s * 0.7, s * 0.7);
      }
    }
  }
}

function drawTrees(ctx, project, cam) {
  const near = TREES
    .map((t) => ({ t, d: Math.hypot(t.x - cam.x, t.z - cam.z) }))
    .filter((e) => e.d < 2600)
    .sort((a, b) => b.d - a.d);
  for (const { t } of near) {
    const base = project(t.x, t.h, t.z);
    const top = project(t.x, t.h + 34 * t.s, t.z);
    if (!base || !top) continue;
    const w = Math.max(1.5, base.scale * 13 * t.s);
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath();
    ctx.fillStyle = '#265434';
    ctx.fill();
  }
}

function drawClouds(ctx, project, time) {
  for (const cloud of CLOUDS) {
    const drift = ((cloud.x + time * 14 + 6000) % 12000) - 6000;
    const p = project(drift, cloud.y, cloud.z);
    if (!p) continue;
    const r = cloud.s * p.scale * 0.5;
    if (r < 6) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const [ox, oy, s] of [[0, 0, 1], [-0.55, 0.12, 0.7], [0.55, 0.1, 0.75], [0.1, -0.22, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * r, p.y + oy * r * 0.4, r * s, r * s * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, project, course, nextRing, time) {
  course.forEach((ring, i) => {
    if (i < nextRing) return;
    const centre = project(ring.x, ring.y, ring.z);
    if (!centre) return;
    const isNext = i === nextRing;
    const pulse = isNext ? 1 + Math.sin(time * 4) * 0.045 : 1;
    const r = ring.radius * centre.scale * pulse;
    if (r < 3) return;
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.strokeStyle = isNext ? COLOURS.ringNext : 'rgba(255,210,62,0.75)';
    ctx.lineWidth = Math.max(2, r * 0.075);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, r * 0.86, r * 0.79, 0, 0, Math.PI * 2);
    ctx.strokeStyle = isNext ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = Math.max(1, r * 0.028);
    ctx.stroke();
    if (isNext) {
      ctx.fillStyle = COLOURS.ringNext;
      ctx.font = `700 ${Math.max(13, Math.min(30, r * 0.34))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), centre.x, centre.y - r - 10);
    }
  });
}

// The Kestrel herself: cream fuselage, teal wings, red stripe, spinning prop.
function drawPlane(ctx, flight, cockpit) {
  if (cockpit) {
    // Nose and instrument coaming over the bottom of the frame.
    ctx.fillStyle = '#17303c';
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    ctx.lineTo(0, VIEW_H - 92);
    ctx.quadraticCurveTo(VIEW_W / 2, VIEW_H - 168, VIEW_W, VIEW_H - 92);
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c94f38';
    ctx.beginPath();
    ctx.ellipse(VIEW_W / 2, VIEW_H - 128, 92, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const cx = VIEW_W / 2;
  const cy = VIEW_H * 0.63 + flight.pitch * -46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-flight.bank * 0.82);
  const s = 1.22;
  ctx.scale(s, s);
  // Prop blur disc ahead of the nose (seen edge-on from behind as a shimmer).
  ctx.fillStyle = 'rgba(30,40,50,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -6, 74, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Main wing.
  ctx.fillStyle = '#1f7a7d';
  ctx.beginPath();
  ctx.moveTo(-172, 16); ctx.lineTo(-38, -8); ctx.lineTo(38, -8); ctx.lineTo(172, 16);
  ctx.lineTo(160, 34); ctx.lineTo(36, 14); ctx.lineTo(-36, 14); ctx.lineTo(-160, 34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2e3c2';
  ctx.fillRect(-172, 16, 34, 7);
  ctx.fillRect(138, 16, 34, 7);
  // Tailplane.
  ctx.fillStyle = '#1f7a7d';
  ctx.beginPath();
  ctx.moveTo(-64, 62); ctx.lineTo(0, 48); ctx.lineTo(64, 62); ctx.lineTo(56, 76); ctx.lineTo(-56, 76);
  ctx.closePath(); ctx.fill();
  // Fuselage, tapering to the tail.
  const body = ctx.createLinearGradient(0, -34, 0, 78);
  body.addColorStop(0, '#fdf3d8');
  body.addColorStop(0.55, '#f2dfae');
  body.addColorStop(1, '#d9b978');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.quadraticCurveTo(30, -30, 30, 8);
  ctx.quadraticCurveTo(28, 44, 12, 72);
  ctx.lineTo(-12, 72);
  ctx.quadraticCurveTo(-28, 44, -30, 8);
  ctx.quadraticCurveTo(-30, -30, 0, -40);
  ctx.closePath(); ctx.fill();
  // Red cheatline.
  ctx.fillStyle = '#c94f38';
  ctx.beginPath();
  ctx.moveTo(-29, 2); ctx.quadraticCurveTo(0, 12, 29, 2); ctx.lineTo(27, 14);
  ctx.quadraticCurveTo(0, 24, -27, 14); ctx.closePath(); ctx.fill();
  // Canopy with a lit instrument glow.
  const glass = ctx.createLinearGradient(0, -34, 0, 4);
  glass.addColorStop(0, '#bfe6f2');
  glass.addColorStop(1, '#2c5d74');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -14, 19, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,209,102,0.85)';
  ctx.beginPath();
  ctx.arc(-6, -4, 2.6, 0, Math.PI * 2);
  ctx.arc(6, -4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Fin and rudder.
  ctx.fillStyle = '#c94f38';
  ctx.beginPath();
  ctx.moveTo(-4, 44); ctx.lineTo(2, 12); ctx.lineTo(14, 44); ctx.lineTo(10, 74); ctx.lineTo(-8, 74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fdf3d8';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('K', 2, 58);
  // Wheels.
  ctx.fillStyle = '#22282e';
  ctx.beginPath();
  ctx.ellipse(-34, 34, 9, 13, 0, 0, Math.PI * 2);
  ctx.ellipse(34, 34, 9, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderScene(ctx, state) {
  const { flight, missionState, cockpit, time } = state;
  const dusk = missionState.mission.dusk;
  const cam = makeCamera(flight, cockpit);
  const project = projector(cam);
  drawSky(ctx, dusk);
  // Sea plane to the horizon, projected like everything else.
  const seaCorners = [[-9000, 60], [9000, 60], [9000, 14000], [-9000, 14000]]
    .map(([right, fwd]) => project(
      cam.x + Math.sin(cam.heading) * fwd + Math.cos(cam.heading) * right,
      0,
      cam.z + Math.cos(cam.heading) * fwd - Math.sin(cam.heading) * right));
  if (seaCorners.every(Boolean)) poly(ctx, seaCorners, dusk > 0.7 ? '#274b6e' : COLOURS.sea);
  drawTerrain(ctx, project, cam, dusk);
  drawRunway(ctx, project);
  drawTown(ctx, project, dusk, cam);
  drawTrees(ctx, project, cam);
  drawRings(ctx, project, missionState.mission.course, missionState.nextRing, time);
  drawClouds(ctx, project, time);
  drawPlane(ctx, flight, cockpit);
  return { cam, project };
}
