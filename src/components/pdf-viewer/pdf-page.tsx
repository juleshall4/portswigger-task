import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import type { ContractFinding, TextSegment } from "../pdf-review/types";
import { FindingNotice } from "./finding-notice";

interface PdfPageProps {
	completedFindingIds: string[];
	document: PDFDocumentProxy;
	findings: ContractFinding[];
	onToggleFinding: (findingId: string) => void;
	pageNumber: number;
	segments: TextSegment[];
	zoom: number;
}

const highlightClass = {
	ignore: "bg-slate-300/70 ring-slate-400/15",
	look: "bg-amber-300/35 ring-amber-400/40",
} as const;

export function PdfPage({
	completedFindingIds,
	document,
	findings,
	onToggleFinding,
	pageNumber,
	segments,
	zoom,
}: PdfPageProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [failed, setFailed] = useState(false);
	const segmentsById = new Map(
		segments.map((segment) => [segment.id, segment])
	);
	const highlights = findings
		.map((finding) => ({
			finding,
			segments: finding.segmentIds
				.map((id) => segmentsById.get(id))
				.filter((segment): segment is TextSegment => Boolean(segment)),
		}))
		.filter((highlight) => highlight.segments.length);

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
			<div
				className="flex aspect-[3/4] shrink-0 items-center justify-center bg-white/5 text-sm text-white/45 transition-[width] duration-200 ease-[cubic-bezier(0.34,1.35,0.64,1)] motion-reduce:transition-none"
				style={{ width: `${42 * zoom}rem` }}
			>
				Page {pageNumber} could not be rendered.
			</div>
		);
	}

	return (
		<div
			className="relative shrink-0 bg-white shadow-xl transition-[width] duration-200 ease-[cubic-bezier(0.34,1.35,0.64,1)] motion-reduce:transition-none"
			style={{ width: `${42 * zoom}rem` }}
		>
			<canvas
				aria-label={`PDF page ${pageNumber}`}
				className="h-auto w-full"
				ref={canvasRef}
				role="img"
			/>
			<div className="pointer-events-none absolute inset-0">
				{highlights.map(({ finding, segments: findingSegments }) => {
					const completed = completedFindingIds.includes(finding.id);
					const [firstSegment] = findingSegments;
					return (
						<span className="group/highlight contents" key={finding.id}>
							{findingSegments.map((segment) => (
								<span
									aria-hidden="true"
									className={`absolute rounded-sm opacity-100 ring-1 transition-colors ${completed && finding.category === "look" ? "bg-emerald-300/25 ring-emerald-400/30" : highlightClass[finding.category]}`}
									key={segment.id}
									style={{
										height: `${segment.rect.height * 100}%`,
										left: `${segment.rect.left * 100}%`,
										top: `${segment.rect.top * 100}%`,
										width: `${segment.rect.width * 100}%`,
									}}
								/>
							))}
							{finding.category === "look" &&
							firstSegment.id === finding.segmentIds[0] ? (
								<FindingNotice
									className="absolute"
									completed={completed}
									finding={finding}
									onToggle={onToggleFinding}
									style={{
										left: "calc(100% + 0.75rem)",
										top: `${firstSegment.rect.top * 100}%`,
									}}
								/>
							) : null}
						</span>
					);
				})}
			</div>
		</div>
	);
}
