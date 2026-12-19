// terrain-render.js — the golden-hour archipelago, drawn in painter's
// order: sky and sun, cloud deck, island silhouettes, lagoon water,
// buoy lanes, the white target ring, spray and storm weather.

import { horizonLine, projectPoint, screenSize, VIEW } from './camera.js';
import { CHAINS, distanceM } from './island-world.js';
import { clamp } from './flight-model.js';

export function drawWorld(ctx, game) {
  const { camera, world, flight } = game;
  const storm = flight.wind ? flight.wind.storm : 0;
  drawSky(ctx, camera, storm, game.palette);
  drawSun(ctx, camera, storm);
  drawClouds(ctx, game);
  drawWater(ctx, game);
  drawIslands(ctx, game);
  drawBuoyLane(ctx, game);
  drawTargetRing(ctx, game);
  drawRescueBoat(ctx, game);
  drawDroppedCrate(ctx, game);
  if (storm > 0.25) drawRain(ctx, game, storm);
  if (game.lightning > 0) drawLightning(ctx, game);
  if (flight.spray > 0.05) drawSpray(ctx, game);
}

function drawSky(ctx, camera, storm, palette) {
  const horizon = horizonLine(camera);
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(80, horizon + 160));
  if (storm > 0.45) {
    grad.addColorStop(0, '#2c3e50');
    grad.addColorStop(0.55, '#5a6b74');
    grad.addColorStop(1, '#c9a86a');
  } else if (palette === 'dusk') {
    grad.addColorStop(0, '#31456e');
    grad.addColorStop(0.5, '#b4636a');
    grad.addColorStop(0.85, '#f2a65a');
    grad.addColorStop(1, '#ffd98e');
  } else {
    grad.addColorStop(0, '#2f6d96');
    grad.addColorStop(0.42, '#6faec4');
    grad.addColorStop(0.72, '#f0a868');
    grad.addColorStop(0.92, '#ffc978');
    grad.addColorStop(1, '#ffe3a3');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawSun(ctx, camera, storm) {
  if (storm > 0.6) return;
  // The sun sits low in the west; its screen place follows the heading.
  const rel = ((262 - camera.heading + 540) % 360) - 180;
  if (Math.abs(rel) > 80) return;
  const x = VIEW.width / 2 + (rel / 55) * (VIEW.width / 2);
  const y = horizonLine(camera) - 118;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 190);
  glow.addColorStop(0, 'rgba(255,236,180,0.95)');
  glow.addColorStop(0.25, 'rgba(255,196,110,0.55)');
  glow.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 200, y - 200, 400, 400);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
}

function drawClouds(ctx, game) {
  const { camera, world } = game;
  const sorted = [...world.clouds]
    .map((cloud) => ({ cloud, p: projectPoint(camera, cloud.x, cloud.y, cloud.altFt) }))
    .filter((entry) => entry.p && entry.p.dist < 30000)
    .sort((a, b) => b.p.dist - a.p.dist);
  for (const { cloud, p } of sorted) {
    const w = Math.min(430, screenSize(p, cloud.size));
    if (w < 14 || p.y < -80 || p.y > VIEW.height) continue;
    const warm = cloud.shade > 0.6;
    ctx.fillStyle = warm ? 'rgba(255,214,170,0.75)' : 'rgba(240,246,248,0.8)';
    for (let i = 0; i < 4; i += 1) {
      const ox = (i - 1.5) * w * 0.24;
      const oy = Math.sin(i * 2.1 + cloud.shade * 9) * w * 0.05;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, w * (0.3 - i * 0.03), w * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(90,110,130,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.07, w * 0.42, w * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWater(ctx, game) {
  const { camera, flight } = game;
  const horizon = horizonLine(camera);
  const top = clamp(horizon, 60, VIEW.height);
  const grad = ctx.createLinearGradient(0, top, 0, VIEW.height);
  const storm = flight.wind ? flight.wind.storm : 0;
  if (storm > 0.45) {
    grad.addColorStop(0, '#3d5a63');
    grad.addColorStop(0.4, '#2b4a52');
    grad.addColorStop(1, '#17323a');
  } else {
    grad.addColorStop(0, '#7fd1c8');
    grad.addColorStop(0.25, '#3fa8a8');
    grad.addColorStop(0.7, '#1d7a86');
    grad.addColorStop(1, '#14586b');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, top);
  ctx.lineTo(VIEW.width, top);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.lineTo(0, VIEW.height);
  ctx.closePath();
  ctx.fill();

  drawSunGlitter(ctx, game, top);
  drawSwellLines(ctx, game, top);
  drawShallows(ctx, game);
}

function drawSunGlitter(ctx, game, top) {
  const { camera } = game;
  const rel = ((262 - camera.heading + 540) % 360) - 180;
  if (Math.abs(rel) > 70) return;
  const cx = VIEW.width / 2 + (rel / 55) * (VIEW.width / 2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i += 1) {
    const t = i / 46;
    const y = top + 6 + t * t * (VIEW.height - top - 10);
    const spread = 26 + t * 300;
    const wobble = Math.sin(i * 12.9898 + game.timeSec * 1.4) * spread * 0.5;
    ctx.fillStyle = `rgba(255,214,140,${0.34 * (1 - t) + 0.05})`;
    ctx.fillRect(cx + wobble - spread * 0.16, y, spread * 0.32, 2.4);
  }
  ctx.restore();
}

function drawSwellLines(ctx, game, top) {
  const { flight } = game;
  const speedScroll = (game.timeSec * (6 + flight.speedKt * 0.35)) % 1;
  ctx.strokeStyle = 'rgba(230,255,250,0.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i += 1) {
    const t = ((i + speedScroll) / 16) ** 1.7;
    const y = top + 8 + t * (VIEW.height - top);
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 64) {
      const wave = Math.sin(x * 0.012 + i * 1.7 + game.timeSec * 1.2) * (2 + t * 7);
      if (x === 0) ctx.moveTo(x, y + wave); else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
}

// Pale sand shallows ringing each island, drawn before the land itself.
function drawShallows(ctx, game) {
  const { camera, world } = game;
  for (const isle of world.islands) {
    const p = projectPoint(camera, isle.x, isle.y, 0);
    if (!p || p.dist > 26000) continue;
    const w = screenSize(p, isle.radius * 2.5);
    if (w < 8) continue;
    ctx.fillStyle = 'rgba(168,230,205,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w / 2, Math.max(3, w * 0.055), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawIslands(ctx, game) {
  const { camera, world } = game;
  const sorted = [...world.islands]
    .map((isle) => ({ isle, p: projectPoint(camera, isle.x, isle.y, 0) }))
    .filter((entry) => entry.p && entry.p.dist < 30000)
    .sort((a, b) => b.p.dist - a.p.dist);
  for (const { isle, p } of sorted) drawOneIsland(ctx, game, isle, p);
}

function drawOneIsland(ctx, game, isle, base) {
  const chain = CHAINS[isle.chain];
  const width = screenSize(base, isle.radius * 2);
  if (width < 10) return;
  // Peaks are exaggerated 4.5x: true scale reads as a sandbar at range.
  const peakPx = screenSize(base, isle.peakFt * 0.3048 * 4.5);
  const left = base.x - width / 2;
  const haze = clamp(base.dist / 24000, 0, 0.72);

  // Ridge silhouette from the island's procedural profile.
  ctx.beginPath();
  ctx.moveTo(left, base.y);
  isle.ridge.forEach((h, i) => {
    const t = i / (isle.ridge.length - 1);
    ctx.lineTo(left + t * width, base.y - h * peakPx);
  });
  ctx.lineTo(left + width, base.y);
  ctx.closePath();
  ctx.fillStyle = mixColour(chain.ridge, '#c8d8dc', haze);
  ctx.fill();

  // Sunlit slope, offset toward the light.
  ctx.beginPath();
  ctx.moveTo(left + width * 0.18, base.y);
  isle.ridge.forEach((h, i) => {
    const t = i / (isle.ridge.length - 1);
    ctx.lineTo(left + width * 0.18 + t * width * 0.72, base.y - h * peakPx * 0.82);
  });
  ctx.lineTo(left + width * 0.9, base.y);
  ctx.closePath();
  ctx.fillStyle = mixColour(chain.hue, '#d8e2e0', haze);
  ctx.fill();

  // Beach rim.
  ctx.fillStyle = mixColour('#e8d29a', '#d8e2e0', haze);
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, width / 2, Math.max(2.5, width * 0.028), 0, 0, Math.PI * 2);
  ctx.fill();

  if (base.dist < 9000) drawPalmsAndHuts(ctx, game, isle, base, width, peakPx);
  if (base.dist < 6500 && width > 110) drawIslandLabel(ctx, isle, base, peakPx);
}

function drawPalmsAndHuts(ctx, game, isle, base, width, peakPx) {
  const left = base.x - width / 2;
  ctx.strokeStyle = 'rgba(18,52,40,0.9)';
  ctx.lineWidth = Math.max(1.4, width * 0.004);
  for (const palm of isle.palms) {
    const x = left + palm.t * width;
    const groundY = base.y - Math.sin(palm.t * Math.PI) * peakPx * 0.34;
    const topY = groundY - palm.tall * Math.min(48, Math.max(9, peakPx * 0.16));
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.quadraticCurveTo(x + palm.lean * 8, (groundY + topY) / 2, x + palm.lean * 16, topY);
    ctx.stroke();
    for (let f = -2; f <= 2; f += 1) {
      ctx.beginPath();
      ctx.moveTo(x + palm.lean * 16, topY);
      ctx.quadraticCurveTo(
        x + palm.lean * 16 + f * 9, topY - 7,
        x + palm.lean * 16 + f * 15, topY + 4);
      ctx.stroke();
    }
  }
  // Harbour huts with lit windows near the water runway.
  const hutCount = 5;
  for (let i = 0; i < hutCount; i += 1) {
    const t = 0.36 + i * 0.07;
    const x = left + t * width;
    const w = Math.max(7, width * 0.022);
    const h = w * 0.62;
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(x - w / 2, base.y - h, w, h);
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.62, base.y - h);
    ctx.lineTo(x, base.y - h * 1.55);
    ctx.lineTo(x + w * 0.62, base.y - h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd98e';
    ctx.fillRect(x - w * 0.14, base.y - h * 0.66, w * 0.28, h * 0.34);
  }
}

function drawIslandLabel(ctx, isle, base, peakPx) {
  ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  const label = `${isle.name} · ${isle.beacon}`;
  const y = base.y - peakPx - 34;
  ctx.fillStyle = 'rgba(8,24,30,0.55)';
  const w = ctx.measureText(label).width + 18;
  ctx.beginPath();
  ctx.roundRect(base.x - w / 2, y - 19, w, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText(label, base.x, y);
}

// The destination buoy lane: two rows of orange buoys + threshold bar.
function drawBuoyLane(ctx, game) {
  const target = game.targetIsland;
  if (!target) return;
  const { camera } = game;
  const runway = target.runway;
  const near = projectPoint(camera, runway.threshold.x, runway.threshold.y, 0);
  const far = projectPoint(camera, runway.farEnd.x, runway.farEnd.y, 0);
  if (near && far && near.dist < 16000) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 12]);
    ctx.beginPath(); ctx.moveTo(near.x, near.y); ctx.lineTo(far.x, far.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const buoy of runway.buoys) {
    const p = projectPoint(camera, buoy.x, buoy.y, 0);
    if (!p || p.dist > 16000) continue;
    const r = clamp(screenSize(p, 4.5), 2.5, 26);
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.5, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.85, r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + r * 0.4, r * 1.5, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The white target ring every objective points at, pulsing gently.
export function drawTargetRing(ctx, game) {
  const ring = game.ring;
  if (!ring) return;
  const p = projectPoint(game.camera, ring.x, ring.y, ring.altFt);
  if (!p || p.dist > 22000) return;
  const r = clamp(screenSize(p, ring.radiusM), 14, 340);
  const pulse = 1 + Math.sin(game.timeSec * 2.6) * 0.045;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, ring.flat ? 0.34 : 1);
  ctx.lineWidth = clamp(r * 0.09, 4, 18);
  ctx.strokeStyle = 'rgba(10,40,50,0.45)';
  ctx.beginPath(); ctx.arc(3, 5, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = clamp(r * 0.045, 2.5, 9);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.78 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (p.dist > 700) {
    ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,24,30,0.6)';
    const text = `${ring.label} ${(p.dist / 1852).toFixed(1)} nm`;
    const w = ctx.measureText(text).width + 20;
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - r - 44, w, 28, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, p.x, p.y - r - 24);
  }
}

function drawRescueBoat(ctx, game) {
  if (!game.boat) return;
  const p = projectPoint(game.camera, game.boat.x, game.boat.y, 0);
  if (!p || p.dist > 14000) return;
  const w = clamp(screenSize(p, 26), 10, 220);
  const bob = Math.sin(game.timeSec * 1.6) * w * 0.03;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.fillStyle = '#274b63';
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0);
  ctx.lineTo(w * 0.36, w * 0.2); ctx.lineTo(-w * 0.36, w * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e2d2';
  ctx.fillRect(-w * 0.14, -w * 0.3, w * 0.3, w * 0.3);
  ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.beginPath(); ctx.moveTo(0, -w * 0.3); ctx.lineTo(0, -w * 0.95); ctx.stroke();
  ctx.fillStyle = '#ff5d5d';
  ctx.beginPath();
  ctx.moveTo(0, -w * 0.95); ctx.lineTo(w * 0.3, -w * 0.84); ctx.lineTo(0, -w * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawDroppedCrate(ctx, game) {
  const crate = game.crate;
  if (!crate || crate.landed) return;
  const p = projectPoint(game.camera, crate.x, crate.y, crate.altFt);
  if (!p) return;
  const s = clamp(screenSize(p, 3), 4, 60);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 1.6, s * 1.5, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - s * 1.5, p.y - s * 1.6); ctx.lineTo(p.x, p.y);
  ctx.moveTo(p.x + s * 1.5, p.y - s * 1.6); ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = '#7a4a22';
  ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
}

function drawRain(ctx, game, storm) {
  ctx.strokeStyle = `rgba(210,230,240,${0.16 + storm * 0.3})`;
  ctx.lineWidth = 1.6;
  const drops = Math.round(60 + storm * 160);
  ctx.beginPath();
  for (let i = 0; i < drops; i += 1) {
    const seed = i * 2654435761 % 1000 / 1000;
    const x = ((seed * VIEW.width + game.timeSec * 260) % (VIEW.width + 80)) - 40;
    const y = ((seed * 7919 + game.timeSec * 780) % (VIEW.height + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
}

function drawLightning(ctx, game) {
  ctx.fillStyle = `rgba(235,242,255,${game.lightning * 0.5})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 880 + Math.sin(game.lightningSeed) * 180;
  ctx.strokeStyle = 'rgba(255,255,240,0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  let y = 30; let cx = x;
  ctx.moveTo(cx, y);
  while (y < 360) {
    y += 42 + (Math.sin(y * 1.7 + game.lightningSeed) + 1) * 22;
    cx += Math.sin(y * 2.3) * 34;
    ctx.lineTo(cx, y);
  }
  ctx.stroke();
}

// Bow spray and the rooster tail off the floats.
function drawSpray(ctx, game) {
  const { flight } = game;
  const baseY = VIEW.height - 132;
  const amount = flight.spray;
  for (let i = 0; i < 150; i += 1) {
    const seed = (i * 40503 % 1000) / 1000;
    const side = i % 2 === 0 ? -1 : 1;
    const t = (seed + game.timeSec * (0.7 + amount)) % 1;
    const x = VIEW.width / 2 + side * (70 + t * 500) + Math.sin(i * 7.3) * 30;
    const y = baseY + t * 96 - Math.sin(t * Math.PI) * 215 * amount;
    const r = 4 + t * 26 * amount;
    ctx.fillStyle = `rgba(245,255,255,${0.62 * (1 - t) * amount})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

// The Petrel herself, for the chase camera: high wing, twin floats,
// amber cheatline, spinning prop disc.
export function drawFloatplaneChase(ctx, game) {
  const { flight } = game;
  const cx = VIEW.width / 2;
  const cy = 400 + Math.sin(game.timeSec * 1.8) * 5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((flight.roll * Math.PI) / 180 * 0.8);
  const s = 1.55;
  ctx.scale(s, s);

  // Wing
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath();
  ctx.moveTo(-215, -38); ctx.lineTo(215, -38); ctx.lineTo(196, -16); ctx.lineTo(-196, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c8542e';
  ctx.fillRect(-215, -38, 34, 22); ctx.fillRect(181, -38, 34, 22);
  // Fuselage
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.moveTo(-34, 66);
  ctx.quadraticCurveTo(-40, -6, -20, -52);
  ctx.quadraticCurveTo(0, -66, 20, -52);
  ctx.quadraticCurveTo(40, -6, 34, 66);
  ctx.quadraticCurveTo(0, 80, -34, 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c8542e';
  ctx.fillRect(-36, 26, 72, 13);
  // Cabin glass
  ctx.fillStyle = '#2b4a5a';
  ctx.beginPath();
  ctx.roundRect(-23, -46, 46, 34, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,220,160,0.75)';
  ctx.fillRect(-19, -42, 15, 26);
  // Tail
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath();
  ctx.moveTo(-88, 58); ctx.lineTo(88, 58); ctx.lineTo(72, 74); ctx.lineTo(-72, 74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c8542e';
  ctx.beginPath();
  ctx.moveTo(-7, 62); ctx.lineTo(0, 8); ctx.lineTo(9, 62);
  ctx.closePath(); ctx.fill();
  // Floats and struts
  ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 18, 44); ctx.lineTo(side * 62, 96);
    ctx.moveTo(side * 30, 20); ctx.lineTo(side * 62, 96);
    ctx.stroke();
    ctx.fillStyle = '#d8cfba';
    ctx.beginPath();
    ctx.roundRect(side * 62 - 17, 92, 34, 58, 14);
    ctx.fill();
    ctx.fillStyle = '#c8542e';
    ctx.fillRect(side * 62 - 17, 118, 34, 9);
  }
  // Prop disc ahead of the nose (seen edge-on from behind as a shimmer)
  if ((flight.power || 0) > 0.02) {
    ctx.fillStyle = 'rgba(40,36,30,0.20)';
    ctx.beginPath();
    ctx.ellipse(0, -58, 88, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function mixColour(hexA, hexB, t) {
  const a = parseHex(hexA); const b = parseHex(hexB);
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function parseHex(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function distanceToRing(game) {
  if (!game.ring) return Infinity;
  return distanceM(game.flight.x, game.flight.y, game.ring.x, game.ring.y);
}
