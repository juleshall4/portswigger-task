import assert from "node:assert/strict";
import type { ContractFinding, TextSegment } from "../pdf-review/types";
import { sortFindings } from "../pdf-review/use-review-progress";
import {
	getBubbleAnchor,
	getBubbleFindings,
	isBubbleAnchor,
} from "./finding-bubble";
import { getBubblePanelPlacement } from "./pdf-page";

const finding = (
	id: string,
	category: ContractFinding["category"],
	segmentIds: string[]
): ContractFinding => ({
	category,
	id,
	quote: "",
	segmentIds,
	summary: id,
	title: id,
});

const segment = (id: string, top: number): TextSegment => ({
	id,
	page: 1,
	rect: { height: 0.02, left: 0.1, top, width: 0.2 },
	text: id,
});

const multi = finding("multi", "look", ["p1-s2", "p1-s3"]);
const later = finding("later", "look", ["p2-s1"]);
const ignored = finding("ignored", "ignore", ["p1-s4"]);
const ordered = sortFindings([later, multi, ignored]);
const numbers = new Map(ordered.map((item, index) => [item.id, index + 1]));
const bubbles = getBubbleFindings(
	[
		{ finding: later, segments: [segment("p2-s1", 0.4)] },
		{ finding: ignored, segments: [segment("p1-s4", 0.2)] },
		{
			finding: multi,
			segments: [segment("p1-s2", 0.1), segment("p1-s3", 0.12)],
		},
	],
	numbers
);

assert.deepEqual(
	bubbles.map(({ finding: item }) => item.id),
	["multi", "later"]
);
assert.equal(new Set(bubbles.map(({ finding: item }) => item.id)).size, 2);
assert.equal(getBubbleAnchor(bubbles[0]?.segments)?.id, "p1-s2");
assert.equal(isBubbleAnchor(multi, [segment("p1-s2", 0.1)]), true);
assert.equal(isBubbleAnchor(multi, [segment("p1-s3", 0.12)]), false);

const occupiedPage: TextSegment = {
	id: "occupied-page",
	page: 1,
	rect: { height: 1, left: 0, top: 0, width: 1 },
	text: "occupied",
};
const anchorSegment = segment("anchor", 0.4);
const placementLeft = (
	placement: ReturnType<typeof getBubblePanelPlacement>
) =>
	"left" in placement.panelStyle
		? Number.parseFloat(placement.panelStyle.left)
		: 100 - Number.parseFloat(placement.panelStyle.right);
const nearbyPlacement = getBubblePanelPlacement(
	anchorSegment,
	[anchorSegment],
	"3 / 4",
	0
);
const nearbyLeft = placementLeft(nearbyPlacement);
assert.ok(nearbyLeft >= 0 && nearbyLeft <= 100);
const blockedPlacement = getBubblePanelPlacement(
	anchorSegment,
	[occupiedPage],
	"3 / 4",
	0
);
const blockedLeft = placementLeft(blockedPlacement);
assert.ok(blockedLeft < 0 || blockedLeft > 100);
