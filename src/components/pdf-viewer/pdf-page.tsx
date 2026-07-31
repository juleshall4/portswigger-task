import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import type { ContractFinding, TextSegment } from "../pdf-review/types";

interface PdfPageProps {
	document: PDFDocumentProxy;
	findings: ContractFinding[];
	pageNumber: number;
	segments: TextSegment[];
}

const highlightClass = {
	boilerplate: "bg-slate-400/20 ring-slate-400/30",
	commercial: "bg-sky-400/25 ring-sky-400/40",
	missing: "bg-transparent ring-transparent",
	review: "bg-amber-400/30 ring-amber-400/50",
} as const;

export function PdfPage({
	document,
	findings,
	pageNumber,
	segments,
}: PdfPageProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [failed, setFailed] = useState(false);
	const segmentsById = new Map(
		segments.map((segment) => [segment.id, segment])
	);
	const highlights = findings.flatMap((finding) =>
		finding.segmentIds
			.map((id) => segmentsById.get(id))
			.filter((segment): segment is TextSegment => Boolean(segment))
			.map((segment) => ({ finding, segment }))
	);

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
		<div className="relative w-full max-w-4xl bg-white shadow-xl">
			<canvas
				aria-label={`PDF page ${pageNumber}`}
				className="h-auto w-full"
				ref={canvasRef}
				role="img"
			/>
			<div aria-hidden="true" className="pointer-events-none absolute inset-0">
				{highlights.map(({ finding, segment }) => (
					<span
						className={`absolute rounded-sm ring-1 ${highlightClass[finding.category]}`}
						key={`${finding.id}-${segment.id}`}
						style={{
							height: `${segment.rect.height * 100}%`,
							left: `${segment.rect.left * 100}%`,
							top: `${segment.rect.top * 100}%`,
							width: `${segment.rect.width * 100}%`,
						}}
					/>
				))}
			</div>
		</div>
	);
}
