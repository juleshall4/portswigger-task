import { test } from "bun:test";
import assert from "node:assert/strict";
import { shouldRestoreStoredPdfQueue } from "../../storage/pdf-queue-storage";
import { movePdf, renamePdf } from "./types";

test("PDF queue helpers", () => {
	const pdfs = [
		{
			file: new Blob(),
			id: "one",
			name: "One.pdf",
			status: "active" as const,
			unread: true,
			url: "one",
		},
		{
			file: new Blob(),
			id: "two",
			name: "Two.pdf",
			status: "active" as const,
			unread: true,
			url: "two",
		},
	];

	assert.deepEqual(
		movePdf(pdfs, "one", "completed").map((pdf) => pdf.status),
		["completed", "active"]
	);
	assert.equal(renamePdf(pdfs, "one", " Renamed.pdf ")[0]?.name, "Renamed.pdf");
	assert.equal(renamePdf(pdfs, "one", "   "), pdfs);
});

test("PDF queue restores only after a reload", () => {
	assert.equal(shouldRestoreStoredPdfQueue("reload"), true);
	assert.equal(shouldRestoreStoredPdfQueue("navigate"), false);
	assert.equal(shouldRestoreStoredPdfQueue("back_forward"), false);
});
