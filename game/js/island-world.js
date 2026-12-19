// island-world.js — the archipelago: 3 island chains, water runways,
// radio beacons, storm cells and the swell field the floatplane lands on.
// Everything is procedural from a seed; there are no image assets.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CHAINS = [
  { id: 'lagoon', name: 'Lagoon Chain', hue: '#1d5c4d', ridge: '#123c33' },
  { id: 'ridge', name: 'Volcanic Ridge', hue: '#2c4a3a', ridge: '#1a2e26' },
  { id: 'storm', name: 'Storm Belt', hue: '#24404a', ridge: '#152a33' },
];

// World units are metres east (x) and north (y). One island per harbour.
const ISLAND_TABLE = [
  // name, chain, x, y, radius m, peak ft, harbour heading deg
  ['Port Sable', 0, 0, 0, 900, 260, 75],
  ['Tern Cay', 0, 5200, 1400, 620, 180, 60],
  ['Glasswater', 0, 9800, -600, 780, 320, 90],
  ['Mango Reef', 0, 14200, 2600, 540, 150, 45],
  ['Kettle Rock', 1, 3600, 7200, 980, 720, 110],
  ['Ashfall', 1, 9200, 8600, 1150, 980, 80],
  ['Bell Tower Isle', 1, 14800, 6800, 700, 540, 130],
  ['North Lantern', 1, 19600, 10200, 860, 640, 70],
  ['Gull Skerry', 2, 2400, -6400, 480, 120, 100],
  ['Rainmother', 2, 8600, -8200, 1020, 460, 65],
  ['Widow Shoal', 2, 15400, -5600, 640, 210, 95],
  ['Last Post', 2, 21400, -2600, 820, 380, 55],
];

export function buildArchipelago(seed) {
  const rand = mulberry32(seed);
  const islands = ISLAND_TABLE.map((row, index) => {
    const [name, chain, x, y, radius, peakFt, harbourHdg] = row;
    const ridge = [];
    const points = 14;
    for (let i = 0; i < points; i += 1) {
      const t = i / (points - 1);
      const dome = Math.sin(t * Math.PI);
      ridge.push(0.25 + dome * (0.55 + rand() * 0.45));
    }
    const palms = [];
    for (let i = 0; i < 26; i += 1) {
      palms.push({ t: rand(), lean: (rand() - 0.5) * 0.7, tall: 0.6 + rand() * 0.7 });
    }
    return {
      index, name, chain, x, y, radius, peakFt, harbourHdg, ridge, palms,
      beacon: name.slice(0, 3).toUpperCase(),
      // The buoy lane floats beside the island, never across its ridge.
      runway: waterRunwayAt(x, y, harbourHdg, radius + 300),
    };
  });
  const storms = [
    { x: 11800, y: -4200, radius: 3400, strength: 0.8 },
    { x: 17800, y: 2400, radius: 3000, strength: 0.65 },
    { x: 6200, y: 11200, radius: 2600, strength: 0.5 },
  ];
  const clouds = [];
  for (let i = 0; i < 90; i += 1) {
    clouds.push({
      x: -4000 + rand() * 30000, y: -12000 + rand() * 26000,
      altFt: 900 + rand() * 1600, size: 260 + rand() * 620, shade: rand(),
    });
  }
  return { islands, storms, clouds, seed };
}

// A buoy-marked water runway: 900 m of lane in the harbour heading,
// offset sideways from the island centre by offsetM metres of water.
export function waterRunwayAt(x, y, headingDeg, offsetM = 0) {
  const rad = (headingDeg * Math.PI) / 180;
  const dx = Math.sin(rad); const dy = Math.cos(rad);
  const px = dy; const py = -dx;
  const cx = x + px * offsetM;
  const cy = y + py * offsetM;
  const buoys = [];
  for (let i = 0; i <= 6; i += 1) {
    const along = -450 + i * 150;
    buoys.push({ x: cx + dx * along + px * 46, y: cy + dy * along + py * 46 });
    buoys.push({ x: cx + dx * along - px * 46, y: cy + dy * along - py * 46 });
  }
  return {
    cx, cy, headingDeg, lengthM: 900, widthM: 92, buoys,
    threshold: { x: cx - dx * 450, y: cy - dy * 450 },
    farEnd: { x: cx + dx * 450, y: cy + dy * 450 },
  };
}

export function islandByName(world, name) {
  return world.islands.find((isle) => isle.name === name) || world.islands[0];
}

export function distanceM(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function bearingDeg(ax, ay, bx, by) {
  const deg = (Math.atan2(bx - ax, by - ay) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export function angleDeltaDeg(from, to) {
  let d = (to - from) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

// Terrain height under a point, feet. Water is 0; island domes rise to peak.
export function terrainHeightFt(world, x, y) {
  let best = 0;
  for (const isle of world.islands) {
    const d = distanceM(x, y, isle.x, isle.y);
    if (d < isle.radius) {
      const t = 1 - d / isle.radius;
      best = Math.max(best, isle.peakFt * t * t * (3 - 2 * t));
    }
  }
  return best;
}

export function nearestIsland(world, x, y) {
  let best = null; let bestD = Infinity;
  for (const isle of world.islands) {
    const d = distanceM(x, y, isle.x, isle.y);
    if (d < bestD) { bestD = d; best = isle; }
  }
  return { island: best, distanceM: bestD };
}

// Swell: a travelling wave field. Height and slope drive landing grades.
export function swellAt(x, y, timeSec, storminess) {
  const amp = 0.35 + storminess * 1.5;
  const phase = (x * 0.011 + y * 0.017) - timeSec * 0.9;
  const height = Math.sin(phase) * amp + Math.sin(phase * 0.37 + 1.7) * amp * 0.6;
  const slope = Math.cos(phase) * amp * 0.011;
  return { heightM: height, slope, crest: height > amp * 0.75 };
}

export function storminessAt(world, x, y) {
  let worst = 0;
  for (const cell of world.storms) {
    const d = distanceM(x, y, cell.x, cell.y);
    if (d < cell.radius) worst = Math.max(worst, cell.strength * (1 - d / cell.radius));
  }
  return worst;
}

// Wind blows from the monsoon quarter; stronger inside storm cells.
export function windAt(world, x, y, timeSec) {
  const storm = storminessAt(world, x, y);
  const gust = Math.sin(timeSec * 0.7 + x * 0.001) * (2 + storm * 9);
  return { fromDeg: 235 + Math.sin(timeSec * 0.05) * 18, knots: 7 + storm * 22 + gust, storm };
}

export function chainName(chainIndex) {
  return CHAINS[chainIndex].name;
}
