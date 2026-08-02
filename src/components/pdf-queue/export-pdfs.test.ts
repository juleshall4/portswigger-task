import { test } from "bun:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { createPdfZip } from "./export-pdfs";
import type { QueuedPdf } from "./types";

test("PDF export", async () => {
	const pdf = (id: string, name: string, content: string): QueuedPdf => ({
		file: new Blob([content]),
		id,
		name,
		status: "completed",
		unread: false,
		url: id,
	});

	const files = unzipSync(
		await createPdfZip([
			pdf("one", "Review.pdf", "one"),
			pdf("two", "Review.pdf", "two"),
		])
	);

	assert.equal(strFromU8(files["Review.pdf"]), "one");
	assert.equal(strFromU8(files["Review (2).pdf"]), "two");
});
