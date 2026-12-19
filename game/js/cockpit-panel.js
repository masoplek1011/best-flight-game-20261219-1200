// cockpit-panel.js — the Petrel's cockpit: windscreen struts, wing and
// float in frame, and a lit amber instrument panel. Gauges are big and
// thick-stroked so they stay readable when the shot is shrunk.

import { VIEW } from './camera.js';
import { PLANE, totalFuelL } from './flight-model.js';

const AMBER = '#ffb347';
const CREAM = '#ffe9bd';
const PANEL = '#241a12';

export function drawCockpit(ctx, game) {
  drawWingAndFloat(ctx, game);
  drawStruts(ctx, game);
  drawPanel(ctx, game);
  drawYokeAndThrottle(ctx, game);
}

function drawWingAndFloat(ctx, game) {
  const { flight } = game;
  const dip = flight.roll * 1.1;
  // Left wing sweeping into frame, amber tip, dark outline so it reads
  // against sky and water alike.
  ctx.fillStyle = '#efe6d0';
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 252 + dip);
  ctx.lineTo(452, 332 + dip * 0.4);
  ctx.lineTo(452, 368 + dip * 0.4);
  ctx.lineTo(0, 338 + dip);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c8542e';
  ctx.beginPath();
  ctx.moveTo(0, 252 + dip); ctx.lineTo(104, 270 + dip * 0.85);
  ctx.lineTo(104, 352 + dip * 0.85); ctx.lineTo(0, 338 + dip);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,58,44,0.55)';
  ctx.lineWidth = 3;
  for (let i = 1; i <= 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(104 + i * 84, 270 + i * 15 + dip * (1 - i * 0.13));
    ctx.lineTo(104 + i * 84, 352 + i * 4 + dip * (1 - i * 0.13));
    ctx.stroke();
  }
  // Wing strut down to the fuselage.
  ctx.strokeStyle = '#4a4238';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(330, 352 + dip * 0.5); ctx.lineTo(468, 540); ctx.stroke();
  // Right float nose peeking at the lower corner.
  ctx.fillStyle = '#e2d8c2';
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(1132, 606, 168, 48, -0.16, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c8542e';
  ctx.beginPath();
  ctx.ellipse(1216, 590, 72, 34, -0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a4238';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(1036, 536); ctx.lineTo(1120, 598); ctx.stroke();
}

function drawStruts(ctx, game) {
  ctx.strokeStyle = '#2e2118';
  ctx.lineCap = 'round';
  ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(96, 720); ctx.lineTo(300, 60); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1184, 720); ctx.lineTo(980, 60); ctx.stroke();
  ctx.lineWidth = 20;
  ctx.beginPath(); ctx.moveTo(300, 60); ctx.lineTo(980, 60); ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(640, 60); ctx.lineTo(640, 168); ctx.stroke();
  // Rivets along the frame.
  ctx.fillStyle = '#8a6f4d';
  for (let i = 0; i < 7; i += 1) {
    const t = i / 6;
    ctx.beginPath(); ctx.arc(110 + t * 180, 690 - t * 600, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(1170 - t * 180, 690 - t * 600, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  // Compass card hanging from the centre post.
  const hdg = Math.round(game.flight.heading);
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(592, 168, 96, 44, 9); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = '800 25px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, 640, 200);
}

function drawPanel(ctx, game) {
  const top = 548;
  const grad = ctx.createLinearGradient(0, top, 0, VIEW.height);
  grad.addColorStop(0, '#3a2a1c');
  grad.addColorStop(0.18, PANEL);
  grad.addColorStop(1, '#17100b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  ctx.lineTo(0, top + 44);
  ctx.quadraticCurveTo(640, top - 26, VIEW.width, top + 44);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, top + 44);
  ctx.quadraticCurveTo(640, top - 26, VIEW.width, top + 44);
  ctx.stroke();

  const f = game.flight;
  drawAirspeedGauge(ctx, 238, 630, 64, f);
  drawAltimeterGauge(ctx, 404, 630, 64, f);
  drawHorizonGauge(ctx, 640, 626, 70, f);
  drawFuelGauges(ctx, 856, 630, 58, f);
  drawHeatGauge(ctx, 1014, 630, 58, f);
  drawHullAndCargo(ctx, 1140, 630, f);
  drawBeaconNeedle(ctx, 640, 548, game);
}

function gaugeFace(ctx, x, y, r, label) {
  ctx.fillStyle = '#120d09';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r - 12);
}

function needle(ctx, x, y, r, angleRad, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angleRad) * r * 0.18, y - Math.sin(angleRad) * r * 0.18);
  ctx.lineTo(x + Math.cos(angleRad) * r * 0.78, y + Math.sin(angleRad) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
}

function tickArc(ctx, x, y, r, from, to, count, colourFor) {
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const a = from + (to - from) * t;
    ctx.strokeStyle = colourFor ? colourFor(t) : CREAM;
    ctx.lineWidth = i % 2 === 0 ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
    ctx.lineTo(x + Math.cos(a) * r * 0.97, y + Math.sin(a) * r * 0.97);
    ctx.stroke();
  }
}

export function drawAirspeedGauge(ctx, x, y, r, flight) {
  gaugeFace(ctx, x, y, r, 'KNOTS');
  const from = Math.PI * 0.75; const to = Math.PI * 2.25;
  tickArc(ctx, x, y, r, from, to, 16, (t) => (t * 160 < flight.stallSpeedKt ? '#ff5d5d' : CREAM));
  const a = from + (to - from) * Math.min(1, flight.speedKt / 160);
  needle(ctx, x, y, r, a, '#ffffff');
  ctx.fillStyle = CREAM;
  ctx.font = '800 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(Math.round(flight.speedKt)), x, y + 30);
}

export function drawAltimeterGauge(ctx, x, y, r, flight) {
  gaugeFace(ctx, x, y, r, 'ALT FT');
  const from = -Math.PI / 2;
  tickArc(ctx, x, y, r, from, from + Math.PI * 2, 10, null);
  const a = from + ((flight.altFt % 1000) / 1000) * Math.PI * 2;
  needle(ctx, x, y, r, a, '#ffffff');
  const a2 = from + ((flight.altFt % 10000) / 10000) * Math.PI * 2;
  needle(ctx, x, y, r * 0.62, a2, AMBER);
  ctx.fillStyle = CREAM;
  ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(Math.round(flight.altFt)), x, y + 32);
}

export function drawHorizonGauge(ctx, x, y, r, flight) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate((-flight.roll * Math.PI) / 180);
  const pitchPx = flight.pitch * 2.4;
  ctx.fillStyle = '#4a90b8';
  ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 42, y); ctx.lineTo(x - 14, y); ctx.lineTo(x, y + 10);
  ctx.lineTo(x + 14, y); ctx.lineTo(x + 42, y);
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HORIZON', x, y + r - 12);
}

export function drawFuelGauges(ctx, x, y, r, flight) {
  gaugeFace(ctx, x, y, r, 'FUEL L · R');
  const from = Math.PI * 0.8; const to = Math.PI * 2.2;
  const drawOne = (litres, colour, radiusScale) => {
    tickArc(ctx, x, y, r * radiusScale, from, to, 8,
      (t) => (t < 0.18 ? '#ff5d5d' : 'rgba(255,233,189,0.65)'));
    const a = from + (to - from) * Math.min(1, litres / PLANE.tankCapL);
    needle(ctx, x, y, r * radiusScale, a, colour);
  };
  drawOne(flight.fuelR, '#8be9d9', 0.72);
  drawOne(flight.fuelL, '#ffffff', 1);
  if (flight.transferring !== 0) {
    ctx.fillStyle = AMBER;
    ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(flight.transferring > 0 ? 'L → R' : 'R → L', x, y - r + 24);
  }
  ctx.fillStyle = CREAM;
  ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${Math.round(totalFuelL(flight))} L`, x, y + 30);
}

export function drawHeatGauge(ctx, x, y, r, flight) {
  gaugeFace(ctx, x, y, r, 'ENG HEAT');
  const from = Math.PI * 0.8; const to = Math.PI * 2.2;
  tickArc(ctx, x, y, r, from, to, 10,
    (t) => (t > 0.8 ? '#ff5d5d' : t > 0.62 ? '#ffb347' : CREAM));
  const a = from + (to - from) * Math.min(1, flight.heat / 1.1);
  needle(ctx, x, y, r, a, flight.heat > 0.86 ? '#ff5d5d' : '#ffffff');
  ctx.fillStyle = flight.overheated ? '#ff5d5d' : CREAM;
  ctx.font = '800 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(flight.overheated ? 'COOKED' : `${Math.round(flight.heat * 100)}%`, x, y + 30);
}

function drawHullAndCargo(ctx, x, y, flight) {
  ctx.textAlign = 'left';
  ctx.font = '800 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText('HULL', x - 52, y - 34);
  bar(ctx, x - 52, y - 26, 104, 15, flight.hull / 100,
    flight.hull > 55 ? '#7fd18b' : flight.hull > 28 ? '#ffb347' : '#ff5d5d');
  ctx.fillStyle = CREAM;
  ctx.fillText(`CARGO ${flight.cargoKg} kg`, x - 52, y + 24);
  ctx.fillText(flight.leakPerMin > 0.4 ? 'LEAKING' : 'DRY', x - 52, y + 50);
  ctx.fillStyle = flight.leakPerMin > 0.4 ? '#ff5d5d' : '#7fd18b';
  ctx.beginPath(); ctx.arc(x + 34, y + 44, 8, 0, Math.PI * 2); ctx.fill();
}

function bar(ctx, x, y, w, h, frac, colour) {
  ctx.fillStyle = 'rgba(255,233,189,0.18)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(6, w * Math.min(1, Math.max(0, frac))), h, 5);
  ctx.fill();
}

// Radio direction finder needle on the glareshield.
function drawBeaconNeedle(ctx, x, y, game) {
  if (!game.nav) return;
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x - 118, y - 8, 236, 40, 9); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = '800 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`RDF ${game.targetIsland ? game.targetIsland.beacon : '---'}`, x - 106, y + 18);
  const cx = x + 44;
  ctx.strokeStyle = 'rgba(255,233,189,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 44, y + 12); ctx.lineTo(cx + 44, y + 12); ctx.stroke();
  const nx = cx + game.nav.needle * 44;
  ctx.strokeStyle = '#8be9d9';
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(nx, y + 2); ctx.lineTo(nx, y + 22); ctx.stroke();
}

function drawYokeAndThrottle(ctx, game) {
  const { flight } = game;
  // Yoke, turning with the roll input.
  ctx.save();
  ctx.translate(640, 700);
  ctx.rotate((flight.roll * Math.PI) / 180 * 0.55);
  ctx.strokeStyle = '#17100b';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-104, -34);
  ctx.quadraticCurveTo(-96, 26, 0, 30);
  ctx.quadraticCurveTo(96, 26, 104, -34);
  ctx.stroke();
  ctx.fillStyle = '#2e2118';
  ctx.beginPath(); ctx.arc(0, 22, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MF', 0, 28);
  ctx.restore();
  // Throttle quadrant on the left of the panel.
  const qx = 92; const qTop = 556; const qH = 88;
  ctx.fillStyle = '#120d09';
  ctx.beginPath(); ctx.roundRect(qx - 26, qTop - 14, 52, qH + 34, 10); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,233,189,0.6)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(qx, qTop); ctx.lineTo(qx, qTop + qH); ctx.stroke();
  const leverY = qTop + qH - flight.throttle * qH;
  ctx.strokeStyle = '#17100b';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(qx, qTop + qH); ctx.lineTo(qx, leverY); ctx.stroke();
  ctx.fillStyle = flight.throttle > 0.85 ? '#ff5d5d' : '#ffd166';
  ctx.beginPath(); ctx.arc(qx, leverY, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.font = '800 14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('THR', qx, qTop + qH + 30);
}
