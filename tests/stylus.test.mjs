import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_STYLUS_PREFS,
  diagnoseStylusEvent,
  detectCrossBrandPen,
  resolvePointerAction,
} from "../src/lib/stylus.ts";

const narrowTouch = {
  pointerType: "touch",
  width: 2,
  height: 2,
  pressure: 0.35,
  isPrimary: true,
};

test("smart pen mode never turns touch heuristics into handwriting", () => {
  assert.equal(detectCrossBrandPen(narrowTouch).isPen, true);

  const result = resolvePointerAction(narrowTouch, {
    ...DEFAULT_STYLUS_PREFS,
    tool: "pen",
    inputMode: "smart-pen",
  });

  assert.equal(result.shouldDraw, false);
  assert.equal(result.effectiveTool, null);
});

test("automatic writing requires a native pen pointer", () => {
  const finger = resolvePointerAction(narrowTouch, {
    ...DEFAULT_STYLUS_PREFS,
    tool: "cursor",
    autoPenWrite: true,
  });
  const pen = resolvePointerAction(
    { pointerType: "pen", pressure: 0.7, isPrimary: true },
    { ...DEFAULT_STYLUS_PREFS, tool: "cursor", autoPenWrite: true }
  );

  assert.equal(finger.shouldDraw, false);
  assert.equal(pen.shouldDraw, true);
  assert.equal(pen.effectiveTool, "pen");
});

test("touch-writing modes accept only a primary touch pointer", () => {
  for (const inputMode of ["compat-touch", "all-input"]) {
    const primary = resolvePointerAction(narrowTouch, {
      ...DEFAULT_STYLUS_PREFS,
      tool: "pen",
      inputMode,
    });
    const secondary = resolvePointerAction(
      { ...narrowTouch, isPrimary: false },
      { ...DEFAULT_STYLUS_PREFS, tool: "pen", inputMode }
    );

    assert.equal(primary.shouldDraw, true, `${inputMode} should allow its selected single-touch fallback`);
    assert.equal(secondary.shouldDraw, false, `${inputMode} should leave multi-touch gestures available`);
  }
});

test("touch heuristics are not reported as a connected stylus", () => {
  const telemetry = diagnoseStylusEvent(narrowTouch);

  assert.equal(telemetry.isPenDetected, false);
  assert.equal(telemetry.detectionLayer, "cross-brand-heuristic");
});
