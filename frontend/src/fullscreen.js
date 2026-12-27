// A double tap must be close in both time and position.
export function isDoubleTap(previous, current) {
  if (!previous) return false;
  const elapsed = current.time - previous.time;
  return elapsed >= 0 && elapsed <= 350 &&
    Math.hypot(current.x - previous.x, current.y - previous.y) <= 30;
}
