// Perspective projection onto the plane of an upright rectangular window.
// Angles are degrees, azimuth clockwise from true north.
const rad = degrees => degrees * Math.PI / 180;
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

function direction(azimuth, altitude) {
  const a = rad(azimuth), e = rad(altitude);
  return [Math.cos(e) * Math.sin(a), Math.cos(e) * Math.cos(a), Math.sin(e)];
}

export function projectStar(star, view) {
  if (star.altitude < 0) return null;
  const a = rad(view.azimuth), e = rad(view.altitude);
  const forward = direction(view.azimuth, view.altitude);
  const right = [Math.cos(a), -Math.sin(a), 0];
  const up = [-Math.sin(e) * Math.sin(a), -Math.sin(e) * Math.cos(a), Math.cos(e)];
  const unit = direction(star.azimuth, star.altitude);
  const depth = dot(unit, forward);
  if (depth <= 0) return null;

  const x = dot(unit, right) / (depth * Math.tan(rad(view.horizontalFov / 2)));
  const y = dot(unit, up) / (depth * Math.tan(rad(view.verticalFov / 2)));
  if (Math.abs(x) > 1 + 1e-10 || Math.abs(y) > 1 + 1e-10) return null;
  return { ...star, x: (1 + x) / 2, y: (1 - y) / 2 };
}

// The ideal horizon is straight for an upright perspective projection.
export function horizonY(view) {
  return (1 + Math.tan(rad(view.altitude)) / Math.tan(rad(view.verticalFov / 2))) / 2;
}

export function compass(azimuth) {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(azimuth / 45) % 8];
}
