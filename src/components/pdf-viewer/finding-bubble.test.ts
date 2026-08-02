import { test } from "bun:test";
import assert from "node:assert/strict";
import type { ContractFinding, TextSegment } from "../contract-review/types";
import { sortFindings } from "../contract-review/use-review-progress";
import {
	getBubbleAnchor,
	getBubbleFindings,
	isBubbleAnchor,
} from "./finding-bubble";
import {
	getBubbleAnchorLine,
	getBubblePanelPlacement,
	getHighlightBlocks,
} from "./pdf-page";

test("finding bubble layout", () => {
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
	assert.equal(
		getBubbleAnchor([segment("p1-s3", 0.12), segment("p1-s2", 0.1)])?.id,
		"p1-s2"
	);
	assert.equal(isBubbleAnchor(multi, [segment("p1-s2", 0.1)]), true);
	assert.equal(isBubbleAnchor(multi, [segment("p1-s3", 0.12)]), false);
	assert.equal(
		isBubbleAnchor({ ...multi, segmentIds: ["p1-s3", "p1-s2"] }, [
			segment("p1-s2", 0.1),
		]),
		true
	);

	const anchorSegment = segment("anchor", 0.4);
	const nearbyPlacement = getBubblePanelPlacement(
		anchorSegment,
		[anchorSegment],
		"3 / 4",
		0
	);
	assert.equal(nearbyPlacement.placement, "right");
	assert.equal(nearbyPlacement.side, "right");
	const blockedPlacement = getBubblePanelPlacement(
		anchorSegment,
		[
			anchorSegment,
			{
				id: "later-anchor",
				page: 1,
				rect: { height: 0.12, left: 0.31, top: 0.39, width: 0.5 },
				text: "later",
			},
		],
		"3 / 4",
		0
	);
	assert.equal(blockedPlacement.placement, "left");

	const partialLineSegment = {
		...anchorSegment,
		id: "partial-line",
		rect: { ...anchorSegment.rect, left: 0.42, width: 0.06 },
	};
	const lineStartSegment = {
		...anchorSegment,
		id: "line-start",
		rect: { ...anchorSegment.rect, left: 0.1, top: 0.401, width: 0.22 },
	};
	const line = getBubbleAnchorLine(partialLineSegment, [
		partialLineSegment,
		lineStartSegment,
	]);
	assert.equal(line.anchor.rect.left, 0.1);
	assert.equal(line.anchor.rect.width, 0.38);
	assert.deepEqual(
		line.segments.map(({ id }) => id),
		["partial-line", "line-start"]
	);

	const highlightBlocks = getHighlightBlocks([
		{
			...anchorSegment,
			id: "word-one",
			rect: { height: 0.02, left: 0.1, top: 0.2, width: 0.1 },
		},
		{
			...anchorSegment,
			id: "word-two",
			rect: { height: 0.02, left: 0.24, top: 0.2, width: 0.1 },
		},
		{
			...anchorSegment,
			id: "next-line",
			rect: { height: 0.02, left: 0.1, top: 0.23, width: 0.2 },
		},
	]);
	assert.deepEqual(
		highlightBlocks.map(({ id, rect }) => ({
			id,
			rect: {
				height: Number(rect.height.toFixed(2)),
				left: Number(rect.left.toFixed(2)),
				top: Number(rect.top.toFixed(2)),
				width: Number(rect.width.toFixed(2)),
			},
		})),
		[
			{
				id: "word-one",
				rect: { height: 0.02, left: 0.1, top: 0.2, width: 0.24 },
			},
			{
				id: "next-line",
				rect: { height: 0.02, left: 0.1, top: 0.23, width: 0.2 },
			},
		]
	);
});
