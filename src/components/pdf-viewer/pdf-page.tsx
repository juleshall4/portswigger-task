import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
	type MouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import type { ContractFinding, TextSegment } from "../pdf-review/types";
import { FindingCard } from "./finding-card";
import { FindingNotice } from "./finding-notice";

interface PdfPageProps {
	activeFindingId: string | null;
	completedFindingIds: string[];
	document: PDFDocumentProxy;
	findingNotes: Record<string, string>;
	findings: ContractFinding[];
	onApproveFinding: (findingId: string) => void;
	onNextFinding: () => void;
	onPreviousFinding: () => void;
	onSaveFindingNote: (findingId: string, note: string) => void;
	onSelectFinding: (findingId: string) => void;
	pageNumber: number;
	segments: TextSegment[];
	showHighlights: boolean;
	zoom: number;
}

const highlightClass = {
	ignore: "bg-slate-300/70 ring-slate-400/15",
	look: "bg-amber-200/25 ring-amber-300/30",
	selectedLook: "bg-amber-400/35 ring-amber-500/50",
} as const;

export function PdfPage({
	activeFindingId,
	completedFindingIds,
	document,
	findingNotes,
	findings,
	onApproveFinding,
	onNextFinding,
	onPreviousFinding,
	onSaveFindingNote,
	onSelectFinding,
	pageNumber,
	segments,
	showHighlights,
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
	const showFinding = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const { findingId } = event.currentTarget.dataset;
			if (findingId) {
				onSelectFinding(findingId);
			}
		},
		[onSelectFinding]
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
			<div
				className="flex aspect-[3/4] shrink-0 items-center justify-center bg-white/5 text-sm text-white/45"
				style={{ width: `${42 * zoom}rem` }}
			>
				Page {pageNumber} could not be rendered.
			</div>
		);
	}

	return (
		<div
			className="relative shrink-0 bg-white shadow-xl"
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
					const selected = activeFindingId === finding.id;
					const [firstSegment] = findingSegments;
					let lookClass: string = highlightClass.look;
					if (completed) {
						lookClass = "bg-emerald-300/25 ring-emerald-400/30";
					}
					if (selected) {
						lookClass = highlightClass.selectedLook;
					}
					return (
						<span className="group/highlight contents" key={finding.id}>
							{findingSegments.map((segment) => {
								const style = {
									height: `${segment.rect.height * 100}%`,
									left: `${segment.rect.left * 100}%`,
									top: `${segment.rect.top * 100}%`,
									width: `${segment.rect.width * 100}%`,
								};
								if (finding.category === "ignore") {
									return showHighlights ? (
										<span
											aria-hidden="true"
											className={`pointer-events-auto absolute rounded-sm opacity-100 ring-1 transition-opacity duration-150 group-hover/highlight:opacity-0 ${highlightClass.ignore}`}
											key={segment.id}
											style={style}
										/>
									) : null;
								}
								return showHighlights ? (
									<button
										aria-label={`Show details for ${finding.title}`}
										className={`pointer-events-auto absolute cursor-pointer rounded-sm ring-1 transition-colors ${lookClass}`}
										data-finding-id={finding.id}
										data-finding-interaction
										key={segment.id}
										onClick={showFinding}
										style={style}
										type="button"
									/>
								) : null;
							})}
							{showHighlights &&
							finding.category === "look" &&
							firstSegment.id === finding.segmentIds[0] ? (
								<>
									<FindingNotice
										className="absolute"
										completed={completed}
										finding={finding}
										onSelect={onSelectFinding}
										style={{
											left: "calc(100% + 0.75rem)",
											top: `${firstSegment.rect.top * 100}%`,
										}}
									/>
									{selected ? (
										<FindingCard
											completed={completed}
											finding={finding}
											note={findingNotes[finding.id] ?? ""}
											onApprove={onApproveFinding}
											onNext={onNextFinding}
											onPrevious={onPreviousFinding}
											onSaveNote={onSaveFindingNote}
											style={{
												left: "calc(100% + 2.5rem)",
												top: `${firstSegment.rect.top * 100}%`,
											}}
										/>
									) : null}
								</>
							) : null}
						</span>
					);
				})}
			</div>
		</div>
	);
}
