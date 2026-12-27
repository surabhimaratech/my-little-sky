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
