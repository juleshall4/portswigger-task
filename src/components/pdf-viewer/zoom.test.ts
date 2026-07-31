import assert from "node:assert/strict";
import { getAnchoredScroll, getNextZoom, getSmoothedZoom } from "./zoom";

assert.ok(getNextZoom(1, -10) > 1);
assert.ok(getNextZoom(1, 10) < 1);
assert.equal(getNextZoom(2.5, -100), 2.5);
assert.equal(getNextZoom(0.6, 100), 0.6);
assert.equal(getSmoothedZoom(1, 2), 1.2);
assert.equal(getSmoothedZoom(1.999, 2), 2);
assert.equal(getAnchoredScroll(0.75, 2000, 400), 1100);
