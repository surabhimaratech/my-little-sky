// Move the camera, not the stars or the saved physical window. Azimuth wraps
// around true north; an upright view is limited to horizon through zenith.
export function shiftView(view, azimuthDelta, altitudeDelta) {
  return {
    ...view,
    azimuth: ((view.azimuth + azimuthDelta) % 360 + 360) % 360,
    altitude: Math.max(0, Math.min(90, view.altitude + altitudeDelta)),
  };
}

export const displayedAzimuth = azimuth => Math.round(azimuth) % 360;

// Convert a screen pan into angular movement relative to the current field
// of view. This controls camera sensitivity; projection still uses 3D geometry.
export function panAngles(view, deltaX, deltaY, width, height) {
  if (width <= 0 || height <= 0) return [0, 0];
  return [deltaX / width * view.horizontalFov, -deltaY / height * view.verticalFov];
}

export function wheelPixels(deltaX, deltaY, mode, width, height) {
  if (mode === 1) return [deltaX * 16, deltaY * 16]; // line deltas
  if (mode === 2) return [deltaX * width, deltaY * height]; // page deltas
  return [deltaX, deltaY];
}
