import test from "node:test";
import assert from "node:assert/strict";
import { shiftView, displayedAzimuth } from "../src/exploration.js";

const home = Object.freeze({ azimuth: 270, altitude: 25, horizontalFov: 90, verticalFov: 55 });

test("exploration preserves calibrated field of view and never mutates the home window", () => {
  const moved = shiftView(home, 100, 20);
  assert.deepEqual(moved, { ...home, azimuth: 10, altitude: 45 });
  assert.deepEqual(home, { azimuth: 270, altitude: 25, horizontalFov: 90, verticalFov: 55 });
});

test("azimuth wraps in either direction and altitude stops at the horizon and zenith", () => {
  assert.equal(shiftView(home, -300, -100).azimuth, 330);
  assert.equal(shiftView(home, -300, -100).altitude, 0);
  assert.equal(shiftView(home, 810, 100).azimuth, 0);
  assert.equal(shiftView(home, 810, 100).altitude, 90);
  assert.equal(displayedAzimuth(359.8), 0);
});
