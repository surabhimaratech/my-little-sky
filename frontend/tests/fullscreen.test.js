import test from "node:test";
import assert from "node:assert/strict";
import { isDoubleTap } from "../src/fullscreen.js";

const tap = (time, x = 100, y = 100) => ({ time, x, y });

test("nearby taps within 350 ms count as a double tap", () => {
  assert.equal(isDoubleTap(tap(100), tap(450, 118, 124)), true);
});

test("first, slow, distant and out-of-order taps are not double taps", () => {
  assert.equal(isDoubleTap(null, tap(100)), false);
  assert.equal(isDoubleTap(tap(100), tap(451)), false);
  assert.equal(isDoubleTap(tap(100), tap(200, 130, 130)), false);
  assert.equal(isDoubleTap(tap(100), tap(99)), false);
});
