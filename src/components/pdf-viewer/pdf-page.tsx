import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";

interface PdfPageProps {
	document: PDFDocumentProxy;
	pageNumber: number;
}

export function PdfPage({ document, pageNumber }: PdfPageProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let cancelled = false;
		let renderTask: RenderTask | null = null;

		const renderPage = async () => {
			const canvas = canvasRef.current;

			if (!canvas) {
				return;
			}

			const page = await document.getPage(pageNumber);
			const viewport = page.getViewport({ scale: 2 });

			if (cancelled) {
				return;
			}

			canvas.width = Math.floor(viewport.width);
			canvas.height = Math.floor(viewport.height);
			renderTask = page.render({ canvas, viewport });
			await renderTask.promise;
		};

		setFailed(false);
		renderPage().catch((error: unknown) => {
			if (
				!(
					cancelled ||
					(error instanceof Error &&
						error.name === "RenderingCancelledException")
				)
			) {
				setFailed(true);
			}
		});

		return () => {
			cancelled = true;
			renderTask?.cancel();
		};
	}, [document, pageNumber]);

	if (failed) {
		return (
			<div className="flex aspect-[3/4] w-full max-w-4xl items-center justify-center bg-white/5 text-sm text-white/45">
				Page {pageNumber} could not be rendered.
			</div>
		);
	}

	return (
		<canvas
			aria-label={`PDF page ${pageNumber}`}
			className="h-auto w-full max-w-4xl bg-white shadow-xl"
			ref={canvasRef}
			role="img"
		/>
	);
}
