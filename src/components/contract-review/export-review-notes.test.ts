import { test } from "bun:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import {
	createReviewNotesPdf,
	getReviewNoteEntries,
} from "./export-review-notes";
import type { ContractFinding, ContractPage } from "./types";

test("review notes export", async () => {
	const finding = (
		id: string,
		category: ContractFinding["category"],
		segmentIds: string[]
	): ContractFinding => ({
		category,
		id,
		quote: `Source for ${id}`,
		segmentIds,
		summary: `Summary for ${id}`,
		title: `Title for ${id}`,
	});

	const pages: ContractPage[] = [
		{
			pageNumber: 1,
			segments: [
				{
					id: "p1-s1",
					page: 1,
					rect: { height: 0.02, left: 0.1, top: 0.1, width: 0.2 },
					text: "one",
				},
			],
		},
		{
			pageNumber: 2,
			segments: [
				{
					id: "p2-s1",
					page: 2,
					rect: { height: 0.02, left: 0.1, top: 0.1, width: 0.2 },
					text: "two",
				},
			],
		},
	];

	const entries = getReviewNoteEntries(
		[
			finding("ignored", "ignore", ["p1-s1"]),
			finding("later", "look", ["p2-s1"]),
			finding("first", "look", ["p1-s1"]),
		],
		pages,
		{ first: "Confirm this with the commercial team." }
	);
	assert.deepEqual(
		entries.map(({ note, number, pageLabel, title }) => ({
			note,
			number,
			pageLabel,
			title,
		})),
		[
			{
				note: "Confirm this with the commercial team.",
				number: 1,
				pageLabel: "Page 1",
				title: "Title for first",
			},
			{ note: "", number: 2, pageLabel: "Page 2", title: "Title for later" },
		]
	);

	const output = await createReviewNotesPdf({
		documentName: "Sample Contract.pdf",
		findings: [finding("first", "look", ["p1-s1"])],
		notes: { first: "Confirm this with the commercial team." },
		pages,
	});
	assert.equal(output.fileName, "sample-contract-ai-review-notes.pdf");
	const outputDocument = await PDFDocument.load(output.bytes);
	assert.equal(outputDocument.getPageCount(), 1);
	assert.equal(outputDocument.getPage(0).getWidth(), 595);
	assert.equal(outputDocument.getPage(0).getHeight(), 842);
});
