// flight-model.js — the floatplane and its 7 working systems:
// engine heat, twin fuel tanks with manual transfer, cargo CG, hull
// leaks, stall, swell landings and radio-beacon navigation.

import {
  angleDeltaDeg, bearingDeg, distanceM, swellAt, terrainHeightFt, windAt,
} from './island-world.js';

export const PLANE = {
  name: 'MF-1 Petrel',
  stallKt: 46,
  cruiseKt: 118,
  maxKt: 152,
  tankCapL: 90,
  emptyKg: 780,
};

export function newFlight(startIsland, cargoKg) {
  const hdg = startIsland.harbourHdg;
  const rad = (hdg * Math.PI) / 180;
  const threshold = startIsland.runway.threshold;
  return {
    x: threshold.x - Math.sin(rad) * 60,
    y: threshold.y - Math.cos(rad) * 60,
    altFt: 0,
    heading: hdg,
    pitch: 0,          // degrees, nose up positive
    roll: 0,           // degrees, right bank positive
    speedKt: 0,
    vsFpm: 0,
    throttle: 0,       // 0..1
    heat: 0.18,        // 0..1.15, redline at 0.92
    overheated: false,
    fuelL: 62, fuelR: 62,
    transferring: 0,   // -1 R->L, 0 off, 1 L->R
    cargoKg,
    cgAft: cargoKg / 220, // 0..~0.6, heavy cargo pulls the nose up
    hull: 100,
    leakPerMin: 0,
    onWater: true,
    stalled: false,
    crashed: null,
    landingGrade: null,
    landingNote: '',
    spray: 0,
    timeSec: 0,
    distanceFlownM: 0,
    maxAltFt: 0,
    warnings: [],
  };
}

export function totalFuelL(flight) {
  return flight.fuelL + flight.fuelR;
}

export function engineRunning(flight) {
  return totalFuelL(flight) > 0.05 && !flight.overheated && !flight.crashed;
}

// One fixed step. controls: {pitch, roll, throttleDelta} in -1..1.
export function stepFlight(flight, world, controls, dt) {
  if (flight.crashed) return flight;
  flight.timeSec += dt;
  const wind = windAt(world, flight.x, flight.y, flight.timeSec);
  flight.wind = wind;

  stepThrottleAndHeat(flight, controls, dt);
  stepFuel(flight, dt);
  stepAttitude(flight, controls, dt);
  stepSpeedAndClimb(flight, dt);
  stepPosition(flight, wind, dt);
  stepWaterContact(flight, world, dt);
  stepHullLeak(flight, dt);
  collectWarnings(flight, wind);
  flight.maxAltFt = Math.max(flight.maxAltFt, flight.altFt);
  return flight;
}

function stepThrottleAndHeat(flight, controls, dt) {
  flight.throttle = clamp(flight.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  if (!engineRunning(flight) && flight.throttle > 0) {
    // A dead or cooked engine makes no power however far the lever goes.
    flight.power = 0;
  } else {
    flight.power = flight.throttle;
  }
  // Heat: full throttle climbs fast, cruise settles, idle cools.
  const target = 0.16 + flight.power * flight.power * 1.02;
  const rate = flight.power > 0.82 ? 0.055 : 0.028;
  flight.heat += (target - flight.heat) * Math.min(1, rate * dt * 8);
  if (flight.heat >= 1.02 && !flight.overheated) {
    flight.overheated = true;
    flight.heat = 1.02;
  }
  if (flight.overheated && flight.heat < 0.55) flight.overheated = false;
  if (flight.overheated) flight.power = 0;
}

function stepFuel(flight, dt) {
  // The engine drinks from the left tank; the right is reserve until
  // the pilot transfers it across (T). Burn rises with power squared.
  const burnPerSec = (0.012 + flight.power * flight.power * 0.16) * dt;
  if (flight.fuelL > 0) flight.fuelL = Math.max(0, flight.fuelL - burnPerSec);
  if (flight.transferring !== 0) {
    const rate = 2.4 * dt; // litres per second through the hand pump
    if (flight.transferring > 0) {
      const moved = Math.min(rate, flight.fuelL, PLANE.tankCapL - flight.fuelR);
      flight.fuelL -= moved; flight.fuelR += moved;
    } else {
      const moved = Math.min(rate, flight.fuelR, PLANE.tankCapL - flight.fuelL);
      flight.fuelR -= moved; flight.fuelL += moved;
    }
  }
  // A lopsided aeroplane rolls toward the heavy wing.
  flight.fuelImbalance = (flight.fuelR - flight.fuelL) / PLANE.tankCapL;
}

function stepAttitude(flight, controls, dt) {
  const authority = clamp(flight.speedKt / 70, 0.25, 1.15);
  // Cargo CG: aft load makes the nose wander up and pitch touchy.
  const cgPitch = flight.cgAft * 2.4 * authority;
  const targetPitch = controls.pitch * 16 + cgPitch + (flight.stalled ? -9 : 0);
  flight.pitch += (targetPitch - flight.pitch) * Math.min(1, dt * (2.6 - flight.cgAft));
  const targetRoll = controls.roll * 42 + (flight.fuelImbalance || 0) * 9;
  flight.roll += (targetRoll - flight.roll) * Math.min(1, dt * 3.2);
  if (!flight.onWater) {
    const turnRate = (flight.roll / 42) * 17 * authority; // deg per second
    flight.heading = (flight.heading + turnRate * dt + 360) % 360;
  } else if (flight.speedKt > 8) {
    flight.heading = (flight.heading + controls.roll * 9 * dt + 360) % 360;
  }
}

function stepSpeedAndClimb(flight, dt) {
  const drag = 0.00042 * flight.speedKt * flight.speedKt
    + Math.abs(flight.roll) * 0.012
    + Math.max(0, flight.pitch) * 0.05;
  const thrust = flight.power * 30;
  const gravityAlong = -Math.sin((flight.pitch * Math.PI) / 180) * 19;
  const waterDrag = flight.onWater ? flight.speedKt * 0.16 : 0;
  flight.speedKt = Math.max(0, flight.speedKt + (thrust - drag + gravityAlong - waterDrag) * dt);
  if (flight.onWater && flight.speedKt > 58 && flight.pitch > 4) {
    flight.onWater = false; // the floats unstick
    flight.altFt = Math.max(flight.altFt, 2);
  }
  // Stall: below the wing's speed at this weight, lift lets go.
  const stallSpeed = PLANE.stallKt + flight.cargoKg * 0.045;
  flight.stallSpeedKt = stallSpeed;
  flight.stalled = !flight.onWater && flight.speedKt < stallSpeed && flight.altFt > 4;
  if (flight.onWater) {
    flight.vsFpm = 0;
  } else {
    const lift = clamp((flight.speedKt - stallSpeed) / 55, -1.4, 1.6);
    flight.vsFpm = (flight.pitch * 62 * lift) - (flight.stalled ? 780 : 0)
      + (flight.power - 0.45) * 260;
    flight.altFt += (flight.vsFpm / 60) * dt;
  }
}

function stepPosition(flight, wind, dt) {
  const rad = (flight.heading * Math.PI) / 180;
  const ms = flight.speedKt * 0.5144;
  const windRad = ((wind.fromDeg + 180) * Math.PI) / 180;
  const windMs = wind.knots * 0.5144 * (flight.onWater ? 0.25 : 1);
  const vx = Math.sin(rad) * ms + Math.sin(windRad) * windMs;
  const vy = Math.cos(rad) * ms + Math.cos(windRad) * windMs;
  flight.x += vx * dt;
  flight.y += vy * dt;
  flight.distanceFlownM += Math.hypot(vx, vy) * dt;
  flight.groundKt = Math.hypot(vx, vy) / 0.5144;
}

function stepWaterContact(flight, world, dt) {
  const groundFt = terrainHeightFt(world, flight.x, flight.y);
  if (groundFt > 25 && flight.altFt < groundFt) {
    crash(flight, 'You flew into the island ridge.');
    return;
  }
  if (flight.altFt > 0 || flight.onWater) {
    if (flight.onWater) flight.altFt = 0;
    flight.spray = flight.onWater && flight.speedKt > 18
      ? Math.min(1, flight.speedKt / 70) : Math.max(0, flight.spray - dt * 2);
    return;
  }
  // Touchdown: grade the arrival on sink, speed, bank and swell angle.
  const swell = swellAt(flight.x, flight.y, flight.timeSec, flight.wind ? flight.wind.storm : 0);
  const grade = gradeTouchdown(flight, swell);
  flight.altFt = 0;
  flight.onWater = true;
  flight.landingGrade = grade.score;
  flight.landingNote = grade.note;
  flight.spray = 1;
  if (grade.score < 28) {
    damageHull(flight, 34, 'hard arrival');
    if (flight.hull <= 0) crash(flight, 'The hull split on the swell.');
  } else if (grade.score < 55) {
    damageHull(flight, 12, 'firm arrival');
  }
  flight.justLanded = true;
}

export function gradeTouchdown(flight, swell) {
  let score = 100;
  const notes = [];
  const sink = Math.abs(Math.min(0, flight.vsFpm));
  score -= Math.max(0, (sink - 140) / 9);
  if (sink > 420) notes.push('dropped in');
  if (flight.speedKt > 78) { score -= (flight.speedKt - 78) * 0.9; notes.push('too fast'); }
  if (flight.speedKt < 48) { score -= (48 - flight.speedKt) * 1.1; notes.push('mushing'); }
  if (Math.abs(flight.roll) > 7) { score -= (Math.abs(flight.roll) - 7) * 2.2; notes.push('wing low'); }
  if (swell.crest) { score -= 14; notes.push('caught a crest'); }
  if (flight.pitch < 1) { score -= 16; notes.push('nose first'); }
  if (flight.pitch > 13) { score -= 12; notes.push('tail heavy'); }
  score = Math.round(clamp(score, 0, 100));
  const word = score >= 85 ? 'Greased it' : score >= 65 ? 'Clean arrival'
    : score >= 45 ? 'Firm, floats complaining' : 'A arrival to apologise for';
  return { score, note: notes.length ? `${word} — ${notes.join(', ')}` : word };
}

function damageHull(flight, amount, cause) {
  flight.hull = Math.max(0, flight.hull - amount);
  if (amount >= 10) flight.leakPerMin = Math.min(6, flight.leakPerMin + amount * 0.09);
  flight.lastDamage = cause;
}

function stepHullLeak(flight, dt) {
  if (flight.leakPerMin > 0 && flight.onWater) {
    // Taking water on the step: the hull sits lower and drags.
    flight.hull = Math.max(0, flight.hull - flight.leakPerMin * (dt / 60) * 4);
    if (flight.hull <= 0) crash(flight, 'She swamped and settled by the floats.');
  }
}

function crash(flight, reason) {
  flight.crashed = reason;
  flight.speedKt = 0;
  flight.spray = 1;
}

function collectWarnings(flight, wind) {
  const w = [];
  if (flight.stalled) w.push(['STALL', '#ff5d5d']);
  if (flight.overheated) w.push(['ENGINE COOKED — COOLING', '#ff5d5d']);
  else if (flight.heat > 0.86) w.push(['ENGINE HOT', '#ffb347']);
  if (flight.fuelL < 8 && flight.fuelR > 8) w.push(['LEFT TANK LOW — TRANSFER (T)', '#ffb347']);
  else if (totalFuelL(flight) < 14) w.push(['FUEL CRITICAL', '#ff5d5d']);
  if (flight.leakPerMin > 0.4) w.push(['HULL LEAK', '#ffb347']);
  if (wind.storm > 0.45) w.push(['STORM CELL', '#c3a6ff']);
  if (!flight.onWater && flight.altFt < 90 && flight.vsFpm < -500) w.push(['SINK RATE', '#ff5d5d']);
  flight.warnings = w;
}

// Radio beacon navigation: bearing, distance and needle deflection.
export function beaconNav(flight, target) {
  const dist = distanceM(flight.x, flight.y, target.x, target.y);
  const bearing = bearingDeg(flight.x, flight.y, target.x, target.y);
  const relative = angleDeltaDeg(flight.heading, bearing);
  return {
    distanceM: dist,
    distanceNm: dist / 1852,
    bearingDeg: bearing,
    relativeDeg: relative,
    needle: clamp(relative / 45, -1, 1),
    signal: clamp(1 - dist / 26000, 0.08, 1),
  };
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
