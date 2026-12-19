// main.js — Monsoon Freight boot and state machine.
// One floatplane, 3 island chains, 10 missions in 4 types, 7 systems:
// fuel transfer, engine heat, swell landings, cargo CG, radio nav,
// hull leaks and stall. Canvas 2D only, no assets, plays offline.

import { createAudio } from './audio-synth.js';
import { makeCamera } from './camera.js';
import { drawCockpit } from './cockpit-panel.js';
import {
  beaconNav, clamp, newFlight, stepFlight, totalFuelL,
} from './flight-model.js';
import {
  drawCrash, drawDebrief, drawHud, drawMenu, drawMissionBoard, drawPause,
} from './hud-tapes.js';
import { createInput, endFrame, pollControls, wasPressed } from './input.js';
import {
  buildArchipelago, distanceM, islandByName, mulberry32,
} from './island-world.js';
import { createLoop } from './loop.js';
import {
  MISSIONS, nextMissionAfter, scoreMission, startMissionState,
} from './missions.js';
import { drawFloatplaneChase, drawWorld } from './terrain-render.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261219;
const shot = params.get('shot');

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');

const game = {
  world: buildArchipelago(seed),
  flight: null,
  camera: null,
  cameraMode: 'cockpit',
  mode: 'menu', // menu | board | fly | pause | debrief | crash
  selectedMission: MISSIONS[0],
  missionState: null,
  targetIsland: null,
  ring: null,
  boat: null,
  crate: null,
  nav: null,
  completed: {},
  lastResult: null,
  timeSec: 0,
  message: '',
  messageUntil: 0,
  gradeCardUntil: 0,
  lightning: 0,
  lightningSeed: 1,
  palette: 'golden',
  input: null,
  audio: createAudio(),
  rand: mulberry32(seed ^ 0x9e3779b9),
  airborneOnce: false,
  warnedAt: 0,
};

game.input = createInput(canvas, {
  onFirstGesture: () => game.audio.unlock(),
});

function say(text, seconds = 3.2) {
  game.message = text;
  game.messageUntil = game.timeSec + seconds;
}

function ringForMission(mission, target) {
  if (mission.type === 'medical') {
    return {
      x: target.x + 420, y: target.y - 260, altFt: 0, radiusM: 130,
      flat: true, label: 'DROP RING',
    };
  }
  if (mission.type === 'photo') {
    return {
      x: target.x - 650, y: target.y + 300, altFt: 330, radiusM: 78,
      flat: false, label: 'PHOTO RING',
    };
  }
  if (mission.type === 'rescue') {
    return {
      x: target.x + 950, y: target.y - 700, altFt: 0, radiusM: 150,
      flat: true, label: 'THE BOAT',
    };
  }
  return {
    x: target.runway.threshold.x, y: target.runway.threshold.y,
    altFt: 130, radiusM: 95, flat: false, label: 'HARBOUR RING',
  };
}

function setupMission(mission, airborne) {
  const from = islandByName(game.world, mission.from);
  const target = islandByName(game.world, mission.to);
  game.selectedMission = mission;
  game.targetIsland = target;
  game.missionState = startMissionState(mission);
  game.ring = ringForMission(mission, target);
  game.boat = mission.type === 'rescue'
    ? { x: game.ring.x, y: game.ring.y } : null;
  game.crate = null;
  game.flight = newFlight(from, mission.cargoKg);
  game.airborneOnce = false;
  game.lastResult = null;
  if (airborne) {
    // Menu backdrop: already flying the lagoon at golden hour.
    const rad = (75 * Math.PI) / 180;
    game.flight.x = target.runway.cx - Math.sin(rad) * 2700;
    game.flight.y = target.runway.cy - Math.cos(rad) * 2700;
    game.flight.heading = 75;
    game.flight.altFt = 220;
    game.flight.speedKt = 118;
    game.flight.throttle = 0.68;
    game.flight.power = 0.68;
    game.flight.onWater = false;
    game.flight.pitch = 2;
    game.ring = {
      x: game.flight.x + Math.sin(rad) * 780,
      y: game.flight.y + Math.cos(rad) * 780,
      altFt: 225, radiusM: 95, flat: false, label: 'HARBOUR RING',
    };
  }
  refreshNav();
}

function refreshNav() {
  if (game.flight && game.targetIsland) {
    const lane = game.targetIsland.runway;
    game.nav = beaconNav(game.flight, { x: lane.cx, y: lane.cy });
  }
}

function startContract() {
  setupMission(game.selectedMission, false);
  game.mode = 'fly';
  game.audio.unlock();
  game.audio.bell();
  say(`${game.selectedMission.title} — throttle up (Shift), rotate at 58 kt`, 4.5);
}

function finishContract(done, reason) {
  const state = game.missionState;
  state.done = done;
  if (!done) state.failed = reason;
  game.lastResult = scoreMission(state, game.flight);
  if (done) {
    const medal = game.lastResult.total >= state.mission.pay + 150 ? 'GOLD'
      : game.lastResult.total >= state.mission.pay + 60 ? 'SILVER' : 'BRONZE';
    game.completed[state.mission.id] = { score: game.lastResult.total, medal };
    game.audio.chime();
  }
  game.mode = 'debrief';
}

function dropOrShoot() {
  const state = game.missionState;
  const f = game.flight;
  if (!state || f.onWater) return;
  if (state.mission.type === 'medical' && !state.dropped) {
    state.dropped = true;
    const rad = (f.heading * Math.PI) / 180;
    game.crate = {
      x: f.x, y: f.y, altFt: f.altFt, landed: false,
      vx: Math.sin(rad) * f.speedKt * 0.5144 * 0.55,
      vy: Math.cos(rad) * f.speedKt * 0.5144 * 0.55,
    };
    say('Crate away!', 2.4);
    game.audio.transferClick();
  } else if (state.mission.type === 'photo' && !state.photographed) {
    const dist = distanceM(f.x, f.y, game.ring.x, game.ring.y);
    if (state.ringPassed || dist < 620) {
      state.photographed = true;
      say('Frames exposed — deliver the film', 3);
      game.audio.shutter();
    } else {
      say('Too far from the ring for a frame', 2.4);
      game.audio.warning();
    }
  }
}

function toggleFuelTransfer() {
  const f = game.flight;
  if (f.transferring !== 0) {
    f.transferring = 0;
    say('Transfer pump off', 2);
  } else {
    f.transferring = f.fuelL < f.fuelR ? -1 : 1;
    say(f.transferring < 0 ? 'Pumping right tank → left' : 'Pumping left tank → right', 2.6);
  }
  game.audio.transferClick();
}

function updateObjectives(dt) {
  const state = game.missionState;
  const f = game.flight;
  if (!state || game.mode !== 'fly') return;
  state.elapsed += dt;
  if (!f.onWater) {
    game.airborneOnce = true;
    if (state.stage === 'depart') state.stage = 'enroute';
  }
  if (f.justLanded) {
    f.justLanded = false;
    game.gradeCardUntil = game.timeSec + 5;
    game.audio.splash();
    if (f.landingGrade < 45) game.audio.thump();
    say(`Touchdown ${f.landingGrade} — ${f.landingNote}`, 4);
  }
  updateCrate(dt);
  checkRingPass();
  checkCompletion();
  if (f.crashed && game.mode === 'fly') {
    game.mode = 'crash';
    game.audio.thump();
  }
  if (totalFuelL(f) <= 0.05 && f.onWater && f.speedKt < 4 && game.airborneOnce) {
    finishContract(false, 'Out of fuel, drifting. The mail is late.');
  }
}

function updateCrate(dt) {
  const crate = game.crate;
  if (!crate || crate.landed) return;
  crate.altFt -= 150 * dt; // under a small canopy
  crate.x += crate.vx * dt;
  crate.y += crate.vy * dt;
  crate.vx *= (1 - dt * 0.5);
  crate.vy *= (1 - dt * 0.5);
  if (crate.altFt <= 0) {
    crate.altFt = 0;
    crate.landed = true;
    const error = distanceM(crate.x, crate.y, game.ring.x, game.ring.y);
    game.missionState.dropErrorM = error;
    say(error < 130 ? `Crate in the ring — ${Math.round(error)} m!`
      : `Crate down ${Math.round(error)} m from the ring`, 4);
    game.audio.splash();
  }
}

function checkRingPass() {
  const state = game.missionState;
  const f = game.flight;
  if (!game.ring || state.ringPassed || f.onWater) return;
  const dist = distanceM(f.x, f.y, game.ring.x, game.ring.y);
  const altGap = Math.abs(f.altFt - game.ring.altFt);
  if (dist < game.ring.radiusM && altGap < 160) {
    state.ringPassed = true;
    say(state.mission.type === 'photo'
      ? 'Through the ring — shoot! (Space)' : 'Through the harbour ring', 3);
    game.audio.chime();
  }
}

function checkCompletion() {
  const state = game.missionState;
  const f = game.flight;
  if (!game.airborneOnce || !f.onWater || f.speedKt > 26 || state.elapsed < 8) return;
  const lane = game.targetIsland.runway;
  const distTarget = distanceM(f.x, f.y, lane.cx, lane.cy);
  switch (state.mission.type) {
    case 'mail':
      if (distTarget < 950) finishContract(true);
      break;
    case 'medical':
      if (state.dropped && game.crate && game.crate.landed) finishContract(true);
      break;
    case 'photo':
      if (state.photographed && distTarget < 1100) finishContract(true);
      break;
    case 'rescue': {
      const distBoat = distanceM(f.x, f.y, game.boat.x, game.boat.y);
      if (distBoat < 380) {
        say('Alongside her — crew coming aboard', 3);
        finishContract(true);
      }
      break;
    }
    default:
      break;
  }
}

function handleKeys() {
  const input = game.input;
  if (wasPressed(input, ['m'])) {
    say(game.audio.toggleMute() ? 'Sound off' : 'Sound on', 1.8);
  }
  if (game.mode === 'menu' || game.mode === 'board') {
    const step = wasPressed(input, ['arrowright', 'arrowdown', 'd', 's']) ? 1
      : wasPressed(input, ['arrowleft', 'arrowup', 'a', 'w']) ? -1 : 0;
    if (step !== 0) {
      const idx = MISSIONS.indexOf(game.selectedMission);
      const next = MISSIONS[(idx + step + MISSIONS.length) % MISSIONS.length];
      setupMission(next, game.mode === 'menu');
      game.audio.transferClick();
    }
    if (wasPressed(input, ['b'])) {
      game.mode = game.mode === 'board' ? 'menu' : 'board';
      if (game.mode === 'menu') setupMission(game.selectedMission, true);
    }
    if (wasPressed(input, ['escape']) && game.mode === 'board') {
      game.mode = 'menu';
      setupMission(game.selectedMission, true);
    }
    if (wasPressed(input, ['enter'])) startContract();
    return;
  }
  if (game.mode === 'fly') {
    if (wasPressed(input, ['p', 'escape'])) game.mode = 'pause';
    if (wasPressed(input, ['b'])) game.mode = 'board';
    if (wasPressed(input, ['c'])) {
      game.cameraMode = game.cameraMode === 'cockpit' ? 'chase' : 'cockpit';
      say(game.cameraMode === 'chase' ? 'Chase camera' : 'Cockpit camera', 1.8);
    }
    if (wasPressed(input, ['t'])) toggleFuelTransfer();
    if (wasPressed(input, [' ', 'click'])) dropOrShoot();
    return;
  }
  if (game.mode === 'pause') {
    if (wasPressed(input, ['p', 'escape', 'enter'])) game.mode = 'fly';
    if (wasPressed(input, ['b'])) game.mode = 'board';
    return;
  }
  if (game.mode === 'debrief') {
    if (wasPressed(input, ['enter'])) {
      const next = nextMissionAfter(game.missionState.mission.id);
      if (next) {
        game.selectedMission = next;
        startContract();
      } else {
        game.mode = 'board';
      }
    }
    if (wasPressed(input, ['b'])) game.mode = 'board';
    return;
  }
  if (game.mode === 'crash') {
    if (wasPressed(input, ['enter'])) startContract();
    if (wasPressed(input, ['b'])) game.mode = 'board';
  }
}

function updateWeather(dt) {
  const storm = game.flight.wind ? game.flight.wind.storm : 0;
  game.lightning = Math.max(0, game.lightning - dt * 2.6);
  if (storm > 0.4 && game.rand() < dt * 0.55) {
    game.lightning = 0.85;
    game.lightningSeed = game.rand() * 20;
    game.audio.thunder();
  }
  if (game.flight.warnings.length && game.timeSec - game.warnedAt > 4) {
    game.warnedAt = game.timeSec;
    game.audio.warning();
  }
}

function update(dt) {
  handleKeys();
  if (game.mode === 'fly') {
    const controls = pollControls(game.input);
    stepFlight(game.flight, game.world, controls, dt);
    game.timeSec += dt;
    updateObjectives(dt);
    refreshNav();
  } else if (game.mode === 'menu') {
    // Gentle demo drift behind the menu so the lagoon feels alive.
    game.timeSec += dt;
    game.flight.heading = 75 + Math.sin(game.timeSec * 0.08) * 4;
    game.flight.roll = Math.sin(game.timeSec * 0.11) * 5;
    game.flight.spray = 0;
    refreshNav();
  } else {
    game.timeSec += dt * 0.25;
  }
  updateWeather(dt);
  game.audio.update(game.flight);
  endFrame(game.input);
}

function render() {
  const lookYaw = game.mode === 'fly' ? game.input.lookYaw : 0;
  const lookPitch = game.mode === 'fly' ? game.input.lookPitch : 0;
  game.camera = makeCamera(
    game.flight, game.cameraMode, lookYaw, lookPitch, game.timeSec);
  drawWorld(ctx, game);
  if (game.cameraMode === 'chase' && game.mode !== 'board') {
    drawFloatplaneChase(ctx, game);
  } else if (game.mode !== 'board') {
    drawCockpit(ctx, game);
  }
  if (game.mode === 'fly' || game.mode === 'pause') drawHud(ctx, game);
  if (game.mode === 'menu') drawMenu(ctx, game);
  if (game.mode === 'board') drawMissionBoard(ctx, game);
  if (game.mode === 'pause') drawPause(ctx, game);
  if (game.mode === 'debrief') drawDebrief(ctx, game);
  if (game.mode === 'crash') drawCrash(ctx, game);
}

// ---- deterministic screenshot staging ---------------------------------
// ?shot=cover|touchdown|storm|board&seed=20261219 freezes a rich frame:
// clock, RNG and weather are pinned, so two captures are byte-identical.

function stageShot(name) {
  game.timeSec = 42;
  if (name === 'cover') {
    setupMission(MISSIONS[0], true);
    game.mode = 'fly';
    game.missionState.stage = 'enroute';
    game.missionState.elapsed = 96;
    game.flight.heat = 0.62;
    game.flight.fuelL = 48; game.flight.fuelR = 55;
    game.flight.wind = { fromDeg: 235, knots: 9, storm: 0.05 };
    game.flight.warnings = [];
    say('Harbour ring ahead — land in the buoy lane', 99);
  } else if (name === 'touchdown') {
    setupMission(MISSIONS[1], false);
    const target = game.targetIsland;
    const rad = (target.harbourHdg * Math.PI) / 180;
    game.flight.x = target.runway.cx - Math.sin(rad) * 150;
    game.flight.y = target.runway.cy - Math.cos(rad) * 150;
    game.flight.heading = target.harbourHdg;
    game.flight.onWater = true;
    game.flight.altFt = 0;
    game.flight.speedKt = 54;
    game.flight.pitch = 7;
    game.flight.throttle = 0.24;
    game.flight.power = 0.24;
    game.flight.heat = 0.91;
    game.flight.spray = 1;
    game.flight.landingGrade = 82;
    game.flight.landingNote = 'Clean arrival — floats singing';
    game.flight.wind = { fromDeg: 235, knots: 11, storm: 0.12 };
    game.flight.warnings = [['ENGINE HOT', '#ffb347']];
    game.mode = 'fly';
    game.missionState.stage = 'enroute';
    game.missionState.elapsed = 141;
    game.gradeCardUntil = 999;
    game.ring = {
      x: target.runway.cx + Math.sin(rad) * 520,
      y: target.runway.cy + Math.cos(rad) * 520,
      altFt: 90, radiusM: 85, flat: false, label: 'HARBOUR RING',
    };
    say('Touchdown 82 — clean arrival', 99);
  } else if (name === 'storm') {
    setupMission(MISSIONS[7], false);
    const rad = (214 * Math.PI) / 180;
    game.flight.x = 11200; game.flight.y = -4300;
    game.flight.heading = 214;
    game.flight.altFt = 340;
    game.flight.speedKt = 96;
    game.flight.pitch = 3;
    game.flight.roll = -9;
    game.flight.onWater = false;
    game.flight.throttle = 0.88;
    game.flight.power = 0.88;
    game.flight.heat = 0.93;
    game.flight.fuelL = 6; game.flight.fuelR = 41;
    game.flight.hull = 71;
    game.flight.leakPerMin = 1.8;
    game.flight.cargoKg = 110;
    game.flight.wind = { fromDeg: 235, knots: 31, storm: 0.85 };
    game.flight.warnings = [
      ['LEFT TANK LOW — TRANSFER (T)', '#ffb347'],
      ['HULL LEAK', '#ffb347'],
      ['STORM CELL', '#c3a6ff'],
    ];
    game.mode = 'fly';
    game.missionState.stage = 'enroute';
    game.missionState.elapsed = 187;
    game.lightning = 0.75;
    game.lightningSeed = 4.2;
    game.ring = {
      x: game.flight.x + Math.sin(rad) * 1050,
      y: game.flight.y + Math.cos(rad) * 1050,
      altFt: 350, radiusM: 95, flat: false, label: 'RAINMOTHER RING',
    };
    say('Storm cell — transfer fuel, watch the hull', 99);
  } else if (name === 'board') {
    setupMission(MISSIONS[3], true);
    game.mode = 'board';
    game.completed = {
      1: { score: 268, medal: 'GOLD' },
      2: { score: 244, medal: 'SILVER' },
      3: { score: 331, medal: 'GOLD' },
    };
  } else {
    setupMission(MISSIONS[0], true);
    game.mode = 'menu';
  }
  refreshNav();
  render();
  window.__ready = true;
}

setupMission(MISSIONS[0], true);
window.__game = game;
if (shot) {
  stageShot(shot);
} else {
  const loop = createLoop(update, render);
  loop.start();
  window.__ready = true;
}

export { clamp };
