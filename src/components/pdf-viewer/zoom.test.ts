import { test } from "bun:test";
import assert from "node:assert/strict";
import {
	getAnchoredScroll,
	getFindingFitZoom,
	getFindingTargetZoom,
	getNextZoom,
	getSmoothedZoom,
} from "./zoom";

test("zoom helpers", () => {
	assert.ok(getNextZoom(1, -10) > 1);
	assert.ok(getNextZoom(1, 10) < 1);
	assert.equal(getNextZoom(2.5, -100), 2.5);
	assert.equal(getNextZoom(0.6, 100), 0.6);
	assert.equal(getSmoothedZoom(1, 2), 1.28);
	assert.equal(getSmoothedZoom(1.999, 2), 2);
	assert.equal(getAnchoredScroll(0.75, 2000, 400), 1100);
	assert.equal(getFindingFitZoom(1024, 16), 42.25 / 42);
	assert.equal(getFindingFitZoom(320, 16), 0.6);
	assert.equal(getFindingTargetZoom(0.6, 1), 1);
	assert.equal(getFindingTargetZoom(0.9, 1), 0.9);
	assert.equal(getFindingTargetZoom(1.5, 1), 1);
});
