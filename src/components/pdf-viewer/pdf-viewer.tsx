import type { LenisOptions } from "lenis";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "lenis/dist/lenis.css";
import { ReactLenis } from "lenis/react";
import { useEffect, useState } from "react";
import type { QueuedPdf } from "../pdf-queue/types";
import { PdfPage } from "./pdf-page";

interface PdfViewerProps {
	pdf: QueuedPdf | null;
}

const smoothScrollOptions = {
	autoRaf: true,
	lerp: 0.2,
	overscroll: true,
	smoothWheel: true,
} satisfies LenisOptions;

export function PdfViewer({ pdf }: PdfViewerProps) {
	const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		let loadingTask: PDFDocumentLoadingTask | null = null;
		let loadedDocument: PDFDocumentProxy | null = null;

		setDocument(null);
		setError(null);

		if (pdf) {
			import("pdfjs-dist")
				.then((pdfjs) => {
					pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
					loadingTask = pdfjs.getDocument({ url: pdf.url });
					return loadingTask.promise;
				})
				.then((nextDocument) => {
					loadedDocument = nextDocument;

					if (!cancelled) {
						setDocument(nextDocument);
					}
				})
				.catch((reason: unknown) => {
					if (!cancelled) {
						setError(
							reason instanceof Error ? reason.message : "Unknown PDF error"
						);
					}
				});
		}

		return () => {
			cancelled = true;

			if (loadedDocument) {
				loadedDocument.destroy().catch(() => undefined);
			} else {
				loadingTask?.destroy().catch(() => undefined);
			}
		};
	}, [pdf]);

	if (!pdf) {
		return (
			<section className="flex min-h-0 min-w-0 items-center justify-center bg-surface-primary px-6 text-center">
				<div>
					<p className="font-medium text-sm">No document selected</p>
					<p className="mt-1 text-white/45 text-xs">
						Add a PDF to begin reviewing it.
					</p>
				</div>
			</section>
		);
	}

	if (error) {
		return (
			<section className="flex min-h-0 min-w-0 items-center justify-center bg-surface-primary px-6 text-center">
				<div>
					<p className="text-sm text-white/45">
						This PDF could not be previewed.
					</p>
					<p className="mt-1 text-white/30 text-xs">{error}</p>
				</div>
			</section>
		);
	}

	return (
		<ReactLenis
			className="min-h-0 min-w-0 overflow-y-auto bg-surface-primary px-6 py-8"
			options={smoothScrollOptions}
		>
			{document ? (
				<div className="mx-auto flex max-w-[42rem] flex-col items-center gap-6">
					{/* ponytail: eager rendering suits short contracts; virtualize if large PDFs become common */}
					{Array.from(
						{ length: document.numPages },
						(_, index) => index + 1
					).map((pageNumber) => (
						<PdfPage
							document={document}
							key={pageNumber}
							pageNumber={pageNumber}
						/>
					))}
				</div>
			) : (
				<div className="flex h-full items-center justify-center text-sm text-white/45">
					Loading PDF…
				</div>
			)}
		</ReactLenis>
	);
}
