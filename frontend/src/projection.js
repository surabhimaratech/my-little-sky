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

// The same window projection applies to every celestial object. Prefix IDs
// so catalog IDs and the stable solar-system identifiers cannot collide.
export function projectObjects(sky, view) {
  const stars = (sky?.stars ?? []).map(star => ({
    ...star, type: "star", key: "star:" + star.catalog_id,
  }));
  const bodies = (sky?.solar_system ?? []).map(body => ({
    ...body, key: "body:" + body.id,
  }));
  return [...stars, ...bodies].map(object => projectStar(object, view)).filter(Boolean);
}

// Label planets and Moon first, followed by bright named stars. Suppress
// nearby labels and cap their number to keep a small window readable.
export function prominentLabels(objects) {
  const candidates = objects.filter(o => o.name && (o.type !== "star" || o.magnitude <= 2.5))
    .sort((a, b) => (a.type === "star" ? a.magnitude : -10) - (b.type === "star" ? b.magnitude : -10));
  const placed = [];
  for (const object of candidates) {
    if (placed.length >= 12) break;
    if (!placed.some(other => Math.abs(object.x - other.x) < 0.18 && Math.abs(object.y - other.y) < 0.08)) {
      placed.push(object);
    }
  }
  return new Set(placed.map(o => o.key));
}
