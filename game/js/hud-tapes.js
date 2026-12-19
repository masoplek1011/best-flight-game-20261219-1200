// hud-tapes.js — everything readable at a glance: ALT / SPD / HDG tapes,
// the objective card, warning lamps, the touchdown grade card, and the
// menu, mission board, pause and debrief overlays.

import { compassPoint, padHeading, VIEW } from './camera.js';
import { CONTROL_LINES } from './input.js';
import { MISSIONS, MISSION_TYPES, medalFor, objectiveText } from './missions.js';

const INK = 'rgba(8,24,30,0.66)';
const CREAM = '#ffe9bd';

export function drawHud(ctx, game) {
  drawTapes(ctx, game);
  drawObjectiveCard(ctx, game);
  drawWarnings(ctx, game);
  if (game.message && game.messageUntil > game.timeSec) drawMessage(ctx, game);
  if (game.gradeCardUntil > game.timeSec) drawGradeCard(ctx, game);
  drawCrosshair(ctx, game);
}

function tapeBox(ctx, x, y, w, label, value, sub) {
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(x, y, w, 74, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(label, x + w / 2, y + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(value, x + w / 2, y + 58);
  if (sub) {
    ctx.fillStyle = CREAM;
    ctx.font = '700 14px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(sub, x + w / 2, y + 92);
  }
}

function drawTapes(ctx, game) {
  const f = game.flight;
  tapeBox(ctx, 36, 26, 168, 'ALT · FT', String(Math.round(f.altFt)),
    f.onWater ? 'ON THE WATER' : `${f.vsFpm >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(f.vsFpm))} fpm`);
  tapeBox(ctx, 1076, 26, 168, 'SPD · KT', String(Math.round(f.speedKt)),
    f.stalled ? 'STALL' : `stall ${Math.round(f.stallSpeedKt || 46)} kt`);
  tapeBox(ctx, 556, 26, 168, 'HDG', `${padHeading(f.heading)}°`, null);
  // Heading ribbon under the HDG tape.
  ctx.save();
  ctx.beginPath(); ctx.roundRect(476, 112, 328, 30, 8); ctx.clip();
  ctx.fillStyle = INK;
  ctx.fillRect(476, 112, 328, 30);
  ctx.font = '800 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const h = ((Math.round(f.heading / 15) * 15 + d) % 360 + 360) % 360;
    const x = 640 + (d - (f.heading % 15)) * 4.4;
    ctx.fillStyle = h % 90 === 0 ? '#ffd166' : CREAM;
    ctx.fillText(h % 90 === 0 ? compassPoint(h) : String(h / 10), x, 133);
  }
  ctx.restore();
  ctx.fillStyle = '#ff5d5d';
  ctx.beginPath();
  ctx.moveTo(640, 108); ctx.lineTo(631, 96); ctx.lineTo(649, 96);
  ctx.closePath(); ctx.fill();
}

function drawObjectiveCard(ctx, game) {
  const state = game.missionState;
  if (!state) return;
  const m = state.mission;
  const type = MISSION_TYPES[m.type];
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(36, 128, 392, 134, 12); ctx.fill();
  ctx.strokeStyle = type.colour;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = type.colour;
  ctx.font = '800 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${type.label} · $${m.pay} · ${formatClock(state.elapsed)}`, 54, 154);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(m.title, 54, 182);
  ctx.fillStyle = CREAM;
  ctx.font = '600 16.5px "Trebuchet MS", Verdana, sans-serif';
  wrapText(ctx, objectiveText(state), 54, 206, 358, 20, 2);
  if (game.nav) {
    ctx.fillStyle = '#8be9d9';
    ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(
      `${game.targetIsland.name} ${game.nav.distanceNm.toFixed(1)} nm · steer ${padHeading(game.nav.bearingDeg)}°`,
      54, 252);
  }
}

function drawWarnings(ctx, game) {
  const warnings = game.flight.warnings || [];
  warnings.slice(0, 3).forEach(([text, colour], i) => {
    const blink = Math.sin(game.timeSec * 7) > -0.25;
    ctx.fillStyle = blink ? 'rgba(60,10,10,0.78)' : INK;
    const w = 330;
    const x = VIEW.width - w - 36;
    const y = 128 + i * 46;
    ctx.beginPath(); ctx.roundRect(x, y, w, 38, 9); ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = colour;
    ctx.font = '800 18px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, x + w / 2, y + 25);
  });
}

function drawMessage(ctx, game) {
  ctx.font = '800 27px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(game.message).width + 44;
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(640 - w / 2, 452, w, 50, 12); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(game.message, 640, 486);
}

export function drawGradeCard(ctx, game) {
  const f = game.flight;
  if (f.landingGrade === null) return;
  const x = 872; const y = 300; const w = 372; const h = 168;
  ctx.fillStyle = 'rgba(10,28,34,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('TOUCHDOWN', x + 26, y + 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 74px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(f.landingGrade), x + 24, y + 116);
  ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText('/ 100', x + 140, y + 116);
  ctx.font = '600 18px "Trebuchet MS", Verdana, sans-serif';
  wrapText(ctx, f.landingNote, x + 26, y + 146, w - 48, 21, 1);
}

function drawCrosshair(ctx, game) {
  if (game.mode !== 'fly') return;
  const x = game.input.mouseX * VIEW.width;
  const y = game.input.mouseY * VIEW.height;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 24, y); ctx.lineTo(x - 8, y);
  ctx.moveTo(x + 8, y); ctx.lineTo(x + 24, y);
  ctx.moveTo(x, y - 24); ctx.lineTo(x, y - 8);
  ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 24);
  ctx.stroke();
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = word;
      if (lines >= maxLines) return;
    } else {
      line = trial;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

// ---- overlays ---------------------------------------------------------

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(6,18,24,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawMenu(ctx, game) {
  dimScreen(ctx, 0.34);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,24,30,0.72)';
  ctx.beginPath(); ctx.roundRect(290, 84, 700, 210, 22); ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('✈  ISLAND MAIL · EST. 1962  ✈', 640, 132);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 84px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('MONSOON FREIGHT', 640, 214);
  ctx.fillStyle = CREAM;
  ctx.font = '600 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('1 floatplane · 3 island chains · 10 missions in 4 types · 7 systems', 640, 256);
  const m = game.selectedMission;
  ctx.fillStyle = 'rgba(8,24,30,0.78)';
  ctx.beginPath(); ctx.roundRect(340, 322, 600, 128, 16); ctx.fill();
  ctx.strokeStyle = MISSION_TYPES[m.type].colour; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = MISSION_TYPES[m.type].colour;
  ctx.font = '800 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`CONTRACT ${m.id} · ${MISSION_TYPES[m.type].label} · $${m.pay}`, 640, 356);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 31px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(m.title, 640, 394);
  ctx.fillStyle = CREAM;
  ctx.font = '600 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${m.from} → ${m.to} · cargo ${m.cargoKg} kg · ${m.brief}`, 640, 424);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 25px "Trebuchet MS", Verdana, sans-serif';
  const blink = Math.sin(game.timeSec * 3.4) > -0.4;
  if (blink) ctx.fillText('ENTER — start contract     ← → — choose     B — mission board', 640, 492);
  drawControlPanel(ctx, 340, 520, 600);
}

function drawControlPanel(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(8,24,30,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 172, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = '700 16.5px "Trebuchet MS", Verdana, sans-serif';
  CONTROL_LINES.slice(0, 8).forEach(([key, what], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = x + 26 + col * (w / 2);
    const cy = y + 34 + row * 36;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(key, cx, cy);
    ctx.fillStyle = CREAM;
    ctx.fillText(what, cx + 168, cy);
  });
}

export function drawMissionBoard(ctx, game) {
  dimScreen(ctx, 0.55);
  ctx.fillStyle = 'rgba(10,30,38,0.94)';
  ctx.beginPath(); ctx.roundRect(56, 44, 1168, 632, 20); ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('MISSION BOARD', 92, 102);
  ctx.fillStyle = CREAM;
  ctx.font = '600 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('10 contracts · 4 mail · 3 medical · 2 photo · 1 storm rescue · 3 island chains', 92, 132);
  drawChart(ctx, game, 700, 156, 488, 330);
  MISSIONS.forEach((m, i) => {
    const y = 166 + i * 47;
    const done = game.completed[m.id];
    const selected = game.selectedMission.id === m.id;
    if (selected) {
      ctx.fillStyle = 'rgba(255,209,102,0.16)';
      ctx.beginPath(); ctx.roundRect(84, y - 30, 590, 42, 9); ctx.fill();
    }
    ctx.fillStyle = MISSION_TYPES[m.type].colour;
    ctx.beginPath(); ctx.arc(108, y - 8, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#10222a';
    ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(m.id), 108, y - 3);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(m.title, 132, y - 2);
    ctx.fillStyle = CREAM;
    ctx.font = '600 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`${m.from} → ${m.to}`, 132, y + 17);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(done ? `${done.medal} $${done.score}` : `$${m.pay}`, 660, y + 2);
    ctx.textAlign = 'left';
  });
  drawCareerStrip(ctx, game, 92, 640);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('↑ ↓ choose · ENTER fly · B / Esc back', 700, 640);
}

// The chart: island dots on a sea-blue panel, pins per mission target.
function drawChart(ctx, game, x, y, w, h) {
  ctx.fillStyle = '#123c4a';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(139,233,217,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(139,233,217,0.16)';
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath(); ctx.moveTo(x + (w / 5) * i, y); ctx.lineTo(x + (w / 5) * i, y + h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + (h / 5) * i); ctx.lineTo(x + w, y + (h / 5) * i); ctx.stroke();
  }
  const toChart = (wx, wy) => [
    x + ((wx + 3000) / 28000) * w,
    y + h - ((wy + 11000) / 24000) * h,
  ];
  for (const isle of game.world.islands) {
    const [cx, cy] = toChart(isle.x, isle.y);
    const r = 7 + isle.radius / 130;
    ctx.fillStyle = '#2e6b52';
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.5, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8d29a';
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.1, r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#10222a';
    ctx.font = '700 12.5px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isle.name, cx, cy + r + 15);
  }
  MISSIONS.forEach((m) => {
    const target = game.world.islands.find((isle) => isle.name === m.to);
    if (!target) return;
    const [cx, cy] = toChart(target.x, target.y);
    const done = game.completed[m.id];
    ctx.fillStyle = done ? '#7fd18b' : MISSION_TYPES[m.type].colour;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 24);
    ctx.lineTo(cx + 9, cy - 8);
    ctx.lineTo(cx - 9, cy - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#10222a';
    ctx.font = '800 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(m.id), cx, cy - 11);
  });
  // The aeroplane, wherever she sits.
  const [px, py] = toChart(game.flight.x, game.flight.y);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✈', px, py + 6);
}

function drawCareerStrip(ctx, game, x, y) {
  const done = Object.values(game.completed);
  const earned = done.reduce((sum, entry) => sum + entry.score, 0);
  const medals = done.map((entry) => entry.medal);
  ctx.textAlign = 'left';
  ctx.fillStyle = CREAM;
  ctx.font = '700 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(
    `Career: ${done.length}/10 flown · $${earned} earned · `
    + `${medals.filter((m) => m === 'GOLD').length} gold · `
    + `${medals.filter((m) => m === 'SILVER').length} silver`,
    x, y);
}

export function drawPause(ctx, game) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 58px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PAUSED', 640, 240);
  ctx.fillStyle = CREAM;
  ctx.font = '600 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('The monsoon waits for no pilot. Well — except now.', 640, 282);
  drawControlPanel(ctx, 340, 330, 600);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 23px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('P / Esc — resume      B — mission board      M — mute', 640, 556);
}

export function drawDebrief(ctx, game) {
  dimScreen(ctx, 0.5);
  const state = game.missionState;
  const result = game.lastResult;
  if (!state || !result) return;
  const x = 350; const y = 110; const w = 580;
  ctx.fillStyle = 'rgba(10,30,38,0.95)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 500, 20); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = '800 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.done ? 'CONTRACT COMPLETE' : 'CONTRACT ENDED', 640, y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.mission.title, 640, y + 100);
  const medal = medalFor(result.total, state.mission);
  ctx.fillStyle = medal === 'GOLD' ? '#ffd166' : medal === 'SILVER' ? '#dfe6ea' : '#e0a370';
  ctx.font = '800 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`★ ${medal} · $${result.total} ★`, 640, y + 148);
  ctx.font = '600 20px "Trebuchet MS", Verdana, sans-serif';
  result.lines.forEach(([label, value], i) => {
    const ly = y + 196 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = CREAM;
    ctx.fillText(label, x + 56, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = value >= 0 ? '#7fd18b' : '#ff8fa3';
    ctx.fillText(`${value >= 0 ? '+' : ''}$${value}`, x + w - 56, ly);
  });
  const statsY = y + 196 + result.lines.length * 34 + 22;
  ctx.textAlign = 'center';
  ctx.fillStyle = CREAM;
  ctx.font = '600 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(
    `Time ${formatClock(state.elapsed)} · landing ${game.flight.landingGrade ?? '—'} · `
    + `fuel left ${Math.round(game.flight.fuelL + game.flight.fuelR)} L · hull ${Math.round(game.flight.hull)}%`,
    640, statsY);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 23px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('ENTER — next contract      B — mission board', 640, y + 462);
}

export function drawCrash(ctx, game) {
  dimScreen(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(40,12,10,0.88)';
  ctx.beginPath(); ctx.roundRect(340, 210, 600, 270, 20); ctx.fill();
  ctx.strokeStyle = '#ff5d5d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ff8fa3';
  ctx.font = '800 52px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('DOWN IN THE LAGOON', 640, 292);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 23px "Trebuchet MS", Verdana, sans-serif';
  wrapText(ctx, game.flight.crashed || '', 640 - 250, 342, 500, 30, 2);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('ENTER — refloat and retry      B — mission board', 640, 438);
}
