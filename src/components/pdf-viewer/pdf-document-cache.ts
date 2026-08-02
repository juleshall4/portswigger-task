import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { ContractPage } from "../contract-review/types";
import type { QueuedPdf } from "../pdf-queue/types";
import { createTextSegments } from "./text-segments";

export interface CachedPdfDocument {
	document: PDFDocumentProxy;
	pages: ContractPage[];
}

const cachedDocuments = new Map<string, Promise<CachedPdfDocument>>();
const resolvedDocuments = new Map<string, CachedPdfDocument>();
let pdfJsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

function loadPdfJs() {
	pdfJsPromise ??= import("pdfjs-dist").then((pdfjs) => {
		pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
		return pdfjs;
	});
	return pdfJsPromise;
}

export function loadCachedPdf(
	pdf: Pick<QueuedPdf, "id" | "url">
): Promise<CachedPdfDocument> {
	const existing = cachedDocuments.get(pdf.id);
	if (existing) {
		return existing;
	}

	const request = loadPdfJs()
		.then((pdfjs) => pdfjs.getDocument({ url: pdf.url }).promise)
		.then(async (document) => {
			const pages = await Promise.all(
				Array.from({ length: document.numPages }, (_, index) => index + 1).map(
					async (pageNumber) => {
						const page = await document.getPage(pageNumber);
						const text = await page.getTextContent();
						const viewport = page.getViewport({ scale: 1 });

						return {
							pageNumber,
							segments: createTextSegments(
								pageNumber,
								text.items.map((item) => ("str" in item ? item : {})),
								viewport
							),
						};
					}
				)
			);

			return { document, pages };
		});

	cachedDocuments.set(pdf.id, request);
	request.then(
		(cached) => resolvedDocuments.set(pdf.id, cached),
		() => resolvedDocuments.delete(pdf.id)
	);
	request.catch(() => {
		if (cachedDocuments.get(pdf.id) === request) {
			cachedDocuments.delete(pdf.id);
		}
	});
	return request;
}

export function getCachedPdf(id: string) {
	return resolvedDocuments.get(id) ?? null;
}
