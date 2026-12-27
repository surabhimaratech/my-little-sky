// Perspective projection onto the plane of an upright rectangular window.
// Angles are degrees, azimuth clockwise from true north.
const rad = degrees => degrees * Math.PI / 180;
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

function direction(azimuth, altitude) {
  const a = rad(azimuth), e = rad(altitude);
  return [Math.cos(e) * Math.sin(a), Math.cos(e) * Math.cos(a), Math.sin(e)];
}

function cameraFrame(view) {
  const a = rad(view.azimuth), e = rad(view.altitude);
  return {
    forward: direction(view.azimuth, view.altitude),
    right: [Math.cos(a), -Math.sin(a), 0],
    up: [-Math.sin(e) * Math.sin(a), -Math.sin(e) * Math.cos(a), Math.cos(e)],
    tanH: Math.tan(rad(view.horizontalFov / 2)),
    tanV: Math.tan(rad(view.verticalFov / 2)),
  };
}

function cameraCoordinates(unit, frame) {
  return [dot(unit, frame.right), dot(unit, frame.up), dot(unit, frame.forward)];
}

const clamp = value => Math.max(0, Math.min(1, value));
function windowPoint([x, y, depth], frame) {
  return { x: clamp((1 + x / (depth * frame.tanH)) / 2), y: clamp((1 - y / (depth * frame.tanV)) / 2) };
}

export function projectStar(star, view) {
  if (star.altitude < 0) return null;
  const frame = cameraFrame(view);
  const camera = cameraCoordinates(direction(star.azimuth, star.altitude), frame);
  const [x, y, depth] = camera;
  if (depth <= 0) return null;
  if (Math.abs(x / (depth * frame.tanH)) > 1 + 1e-10 ||
      Math.abs(y / (depth * frame.tanV)) > 1 + 1e-10) return null;
  return { ...star, ...windowPoint(camera, frame) };
}

// A short great-circle arc is the normalized linear interpolation of its
// two unit vectors. All clip planes pass through the observer, so we can
// clip the unnormalized chord against their half-spaces before dividing
// by camera depth. This also handles edges whose two endpoints are outside.
export function projectSegment(a, b, view) {
  const frame = cameraFrame(view);
  const units = [direction(a.azimuth, a.altitude), direction(b.azimuth, b.altitude)];
  const coords = units.map(unit => cameraCoordinates(unit, frame));
  const signedDistances = ([x, y, z], i) => [
    units[i][2], z - 1e-10, z * frame.tanH + x, z * frame.tanH - x,
    z * frame.tanV + y, z * frame.tanV - y,
  ];
  const [first, second] = coords.map(signedDistances);
  let lo = 0, hi = 1;
  for (let i = 0; i < first.length; i++) {
    const d0 = first[i], d1 = second[i];
    if (d0 < 0 && d1 < 0) return null;
    if (d0 < 0 || d1 < 0) {
      const cross = d0 / (d0 - d1);
      if (d0 < 0) lo = Math.max(lo, cross);
      else hi = Math.min(hi, cross);
    }
    if (lo > hi) return null;
  }
  const point = t => windowPoint(coords[0].map((v, i) => v + t * (coords[1][i] - v)), frame);
  const start = point(lo), end = point(hi);
  if (Math.hypot(end.x - start.x, end.y - start.y) < 1e-9) return null;
  return { start, end };
}

// Render geometry, not just visible catalog stars. The anchor membership
// is independent of the brightness filter and includes below-horizon stars.
export function projectConstellations(sky, view) {
  const anchors = new Map((sky?.constellation_anchors ?? []).map(a => [a.catalog_id, a]));
  return (sky?.constellations ?? []).map(pattern => {
    const members = [...new Set(pattern.edges.flat())].map(id => anchors.get(id)).filter(Boolean)
      .map(anchor => ({ ...anchor, inView: Boolean(projectStar(anchor, view)) }));
    const segments = pattern.edges.map(([a, b]) =>
      anchors.has(a) && anchors.has(b) ? projectSegment(anchors.get(a), anchors.get(b), view) : null
    ).filter(Boolean);
    const longest = segments.reduce((best, line) => {
      const length = Math.hypot(line.end.x - line.start.x, line.end.y - line.start.y);
      return !best || length > best.length ? { ...line, length } : best;
    }, null);
    const label = longest ? {
      x: (longest.start.x + longest.end.x) / 2,
      y: (longest.start.y + longest.end.y) / 2,
    } : null;
    return { ...pattern, members, segments, label, visibleCount: members.filter(m => m.inView).length };
  });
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
