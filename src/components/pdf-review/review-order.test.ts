import assert from "node:assert/strict";
import type { ContractFinding } from "./types";
import {
	getNextFindingId,
	getNextUnapprovedFindingId,
	getPreviousFindingId,
	sortFindings,
} from "./use-review-progress";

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

assert.deepEqual(
	sortFindings([
		finding("missing", "look", []),
		finding("later", "look", ["p2-s1"]),
		finding("boilerplate", "ignore", ["p1-s1"]),
		finding("earlier", "look", ["p1-s8"]),
	]).map(({ id }) => id),
	["earlier", "later"]
);

const ordered = [
	finding("one", "look", ["p1-s1"]),
	finding("two", "look", ["p1-s2"]),
	finding("three", "look", ["p1-s3"]),
];
assert.equal(getNextUnapprovedFindingId(ordered, ["two"], "one"), "three");
assert.equal(
	getNextUnapprovedFindingId(ordered, ["one", "two"], "three"),
	null
);
assert.equal(getNextFindingId(ordered, "one"), "two");
assert.equal(getNextFindingId(ordered, "three"), "one");
assert.equal(getNextFindingId([], null), null);
assert.equal(getPreviousFindingId(ordered, "two"), "one");
assert.equal(getPreviousFindingId(ordered, "one"), "three");
