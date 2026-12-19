// missions.js — the contract board: 10 missions in 4 types across the
// 3 island chains. Mail and rescue end on the water; medical is a drop;
// photo is a ring pass with the shutter. Each mission is data + stages.

export const MISSION_TYPES = {
  mail: { label: 'MAIL RUN', verb: 'Land at the harbour', colour: '#ffd166' },
  medical: { label: 'MEDICAL DROP', verb: 'Drop the crate (Space)', colour: '#ff8fa3' },
  photo: { label: 'PHOTO SURVEY', verb: 'Thread the ring, shoot (Space)', colour: '#8be9d9' },
  rescue: { label: 'STORM RESCUE', verb: 'Land beside the boat', colour: '#c3a6ff' },
};

// from/to are island names in island-world.js; cargoKg shifts the CG.
export const MISSIONS = [
  { id: 1, type: 'mail', title: 'First Post to Tern Cay', from: 'Port Sable', to: 'Tern Cay',
    cargoKg: 60, pay: 120, parSec: 150, brief: 'Letters, seed packets, one wedding cake.' },
  { id: 2, type: 'mail', title: 'Glasswater Ledger', from: 'Tern Cay', to: 'Glasswater',
    cargoKg: 90, pay: 150, parSec: 170, brief: 'The harbour ledger must beat the tide.' },
  { id: 3, type: 'medical', title: 'Serum for Mango Reef', from: 'Glasswater', to: 'Mango Reef',
    cargoKg: 45, pay: 210, parSec: 170, brief: 'Drop the serum crate inside the white ring.' },
  { id: 4, type: 'photo', title: 'Survey the Kettle', from: 'Port Sable', to: 'Kettle Rock',
    cargoKg: 15, pay: 180, parSec: 200, brief: 'Photograph the crater rim through the ring.' },
  { id: 5, type: 'mail', title: 'Ashfall Parcels', from: 'Kettle Rock', to: 'Ashfall',
    cargoKg: 130, pay: 240, parSec: 210, brief: 'Heavy parcels. Mind the aft CG on climb-out.' },
  { id: 6, type: 'medical', title: 'Bell Tower Insulin', from: 'Ashfall', to: 'Bell Tower Isle',
    cargoKg: 40, pay: 260, parSec: 200, brief: 'A low drop, a soft crate, no second pass.' },
  { id: 7, type: 'photo', title: 'Lantern Light Study', from: 'Bell Tower Isle', to: 'North Lantern',
    cargoKg: 15, pay: 240, parSec: 210, brief: 'Golden-hour frames of the lighthouse rock.' },
  { id: 8, type: 'mail', title: 'Rainmother Post', from: 'Port Sable', to: 'Rainmother',
    cargoKg: 110, pay: 300, parSec: 260, brief: 'South into the storm belt with the mail.' },
  { id: 9, type: 'medical', title: 'Widow Shoal Antibiotics', from: 'Rainmother', to: 'Widow Shoal',
    cargoKg: 55, pay: 320, parSec: 220, brief: 'Swell is up. Drop early, drop true.' },
  { id: 10, type: 'rescue', title: 'Last Post Rescue', from: 'Widow Shoal', to: 'Last Post',
    cargoKg: 25, pay: 500, parSec: 280, brief: 'A fishing boat is taking water. Land beside her.' },
];

export function missionCounts() {
  const byType = { mail: 0, medical: 0, photo: 0, rescue: 0 };
  for (const m of MISSIONS) byType[m.type] += 1;
  return { total: MISSIONS.length, byType };
}

// Stage machine per type. checkObjective reads the live flight state and
// returns an event string when a stage completes, else null.
export function startMissionState(mission) {
  return {
    mission, stage: 'depart', startedAt: 0, elapsed: 0,
    dropped: false, dropErrorM: null, photographed: false,
    ringPassed: false, landed: false, done: false, failed: null,
    score: 0, events: [],
  };
}

export function objectiveText(state) {
  const m = state.mission;
  if (state.done) return 'Contract complete — debrief on the board (B).';
  if (state.failed) return state.failed;
  switch (m.type) {
    case 'mail':
      return state.stage === 'depart'
        ? `Take off, follow the ${m.to} beacon, land in the buoy lane.`
        : `Land in the ${m.to} buoy lane, slow and flat.`;
    case 'medical':
      return state.dropped
        ? 'Crate away. Land anywhere safe to close the contract.'
        : `Fly low over ${m.to} and drop the crate (Space) in the ring.`;
    case 'photo':
      return state.photographed
        ? 'Frames exposed. Land at the harbour to deliver the film.'
        : `Thread the white ring at ${m.to}, then shoot (Space).`;
    case 'rescue':
      return `Find the boat off ${m.to} and land beside her, into the swell.`;
    default:
      return m.brief;
  }
}

// Score: pay, minus time over par, plus landing and accuracy bonuses,
// minus hull damage. Pure function so the debrief can show the working.
export function scoreMission(state, flight) {
  const m = state.mission;
  const lines = [];
  let total = m.pay;
  lines.push(['Contract pay', m.pay]);
  const overPar = Math.max(0, state.elapsed - m.parSec);
  if (overPar > 0) {
    const dock = Math.min(120, Math.round(overPar * 0.8));
    total -= dock; lines.push(['Over par time', -dock]);
  } else if (state.done) {
    total += 40; lines.push(['Beat the par time', 40]);
  }
  if (flight.landingGrade !== null && flight.landingGrade !== undefined) {
    const bonus = Math.round(flight.landingGrade * 1.2);
    total += bonus; lines.push([`Landing grade ${flight.landingGrade}`, bonus]);
  }
  if (state.dropErrorM !== null) {
    const acc = Math.max(0, 90 - Math.round(state.dropErrorM * 0.35));
    total += acc; lines.push([`Drop accuracy ${Math.round(state.dropErrorM)} m`, acc]);
  }
  if (state.photographed) { total += 70; lines.push(['Survey frames', 70]); }
  const damage = Math.round((100 - flight.hull) * 1.5);
  if (damage > 0) { total -= damage; lines.push(['Hull repairs', -damage]); }
  const fuelLeft = Math.round(flight.fuelL + flight.fuelR);
  if (state.done && fuelLeft > 30) { total += 25; lines.push(['Fuel in reserve', 25]); }
  return { total: Math.max(0, total), lines };
}

export function medalFor(score, mission) {
  if (score >= mission.pay + 150) return 'GOLD';
  if (score >= mission.pay + 60) return 'SILVER';
  if (score >= mission.pay - 40) return 'BRONZE';
  return 'FLOWN';
}

export function nextMissionAfter(id) {
  return MISSIONS.find((m) => m.id === id + 1) || null;
}
