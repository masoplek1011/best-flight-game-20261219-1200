// camera.js — projection for the pseudo-3D view. One pinhole model:
// world metres + altitude feet in, canvas pixels + scale out. The
// cockpit and chase cameras differ only in where the eye sits.

import { angleDeltaDeg, bearingDeg, distanceM } from './island-world.js';
import { clamp } from './flight-model.js';

export const VIEW = { width: 1280, height: 720, horizonY: 330, focal: 620 };

export function makeCamera(flight, mode, lookYaw, lookPitch, timeSec) {
  const shake = flight.stalled ? Math.sin(timeSec * 31) * 3
    : flight.onWater && flight.speedKt > 25 ? Math.sin(timeSec * 17) * 1.6
      : flight.wind && flight.wind.storm > 0.4 ? Math.sin(timeSec * 9) * 2.4 : 0;
  return {
    mode,
    x: flight.x, y: flight.y, altFt: flight.altFt,
    heading: flight.heading + lookYaw,
    pitch: flight.pitch + lookPitch,
    roll: flight.roll,
    shakeY: shake,
    eyeHeightFt: mode === 'chase' ? 26 : 7,
  };
}

// Project a world point. Returns null behind the eye.
export function projectPoint(camera, wx, wy, altFt) {
  const dist = Math.max(1, distanceM(camera.x, camera.y, wx, wy));
  const bearing = bearingDeg(camera.x, camera.y, wx, wy);
  const relative = angleDeltaDeg(camera.heading, bearing);
  if (Math.abs(relative) > 86) return null;
  const relRad = (relative * Math.PI) / 180;
  const forward = dist * Math.cos(relRad);
  if (forward < 4) return null;
  const right = dist * Math.sin(relRad);
  const eyeFt = camera.altFt + camera.eyeHeightFt;
  const upM = (altFt - eyeFt) * 0.3048;
  const pitchRad = (camera.pitch * Math.PI) / 180;
  const sx = VIEW.width / 2 + (right / forward) * VIEW.focal;
  let sy = VIEW.horizonY - ((upM / forward) - Math.tan(pitchRad)) * VIEW.focal;
  sy += camera.shakeY;
  // Roll rotates the world around the screen centre.
  const rollRad = (-camera.roll * Math.PI) / 180;
  const cx = VIEW.width / 2; const cy = VIEW.horizonY;
  const dx = sx - cx; const dy = sy - cy;
  return {
    x: cx + dx * Math.cos(rollRad) - dy * Math.sin(rollRad),
    y: cy + dx * Math.sin(rollRad) + dy * Math.cos(rollRad),
    dist, forward, scale: VIEW.focal / forward, relative,
  };
}

export function horizonLine(camera) {
  const pitchRad = (camera.pitch * Math.PI) / 180;
  return VIEW.horizonY + Math.tan(pitchRad) * VIEW.focal + camera.shakeY;
}

// Screen size of an object of sizeM metres at a projected point.
export function screenSize(projected, sizeM) {
  return clamp(sizeM * projected.scale, 0, 2400);
}

export function compassPoint(headingDeg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(((headingDeg % 360) / 45)) % 8];
}

export function padHeading(headingDeg) {
  const h = Math.round(((headingDeg % 360) + 360) % 360);
  return String(h === 0 ? 360 : h).padStart(3, '0');
}
