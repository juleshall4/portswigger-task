import { RiDownloadLine, RiMarkPenFill } from "@remixicon/react";
import { createFileRoute } from "@tanstack/react-router";
import {
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useState,
} from "react";
import { PdfSidebar } from "../components/pdf-queue/pdf-sidebar";
import {
	getSidebarWidth,
	MIN_SIDEBAR_WIDTH,
} from "../components/pdf-queue/sidebar-width";
import { usePdfQueue } from "../components/pdf-queue/use-pdf-queue";
import { AnalysisOverlay } from "../components/pdf-review/analysis-overlay";
import { ReviewButton } from "../components/pdf-review/review-panel";
import { useContractReview } from "../components/pdf-review/use-contract-review";
import { useReviewProgress } from "../components/pdf-review/use-review-progress";
import { EditablePdfTitle } from "../components/pdf-viewer/editable-pdf-title";
import { PdfViewer } from "../components/pdf-viewer/pdf-viewer";
import { ZoomControls } from "../components/pdf-viewer/zoom-controls";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	const [resizingSidebar, setResizingSidebar] = useState(false);
	const [highlightsVisible, setHighlightsVisible] = useState(true);
	const [sidebarWidth, setSidebarWidth] = useState(MIN_SIDEBAR_WIDTH);
	const [zoomTarget, setZoomTarget] = useState(1);
	const queue = usePdfQueue();
	const selectedPdf = queue.pdfs.find((pdf) => pdf.id === queue.selectedId);
	const review = useContractReview(selectedPdf ?? null);
	const progress = useReviewProgress(selectedPdf?.id, review.analysis);
	const progressError = [
		progress.storageError,
		review.storageError,
		review.error,
	].find((error) => error !== null);
	const processingSelectedPdf = selectedPdf
		? review.processingIds.includes(selectedPdf.id)
		: false;
	const zoomIn = useCallback(() => {
		setZoomTarget((current) => Math.min(2.5, current + 0.1));
	}, []);
	const zoomOut = useCallback(() => {
		setZoomTarget((current) => Math.max(0.6, current - 0.1));
	}, []);
	const toggleHighlights = useCallback(() => {
		setHighlightsVisible((visible) => !visible);
	}, []);
	const startSidebarResize = useCallback(
		(event: PointerEvent<HTMLButtonElement>) => {
			event.preventDefault();
			setResizingSidebar(true);
		},
		[]
	);
	const resizeSidebarWithKeyboard = useCallback(
		(event: KeyboardEvent<HTMLButtonElement>) => {
			if (!(event.key === "ArrowLeft" || event.key === "ArrowRight")) {
				return;
			}
			event.preventDefault();
			const direction = event.key === "ArrowLeft" ? -16 : 16;
			setSidebarWidth((current) =>
				getSidebarWidth(current + direction, globalThis.innerWidth)
			);
		},
		[]
	);

	useEffect(() => {
		if (!resizingSidebar) {
			return;
		}

		const resize = (event: globalThis.PointerEvent) => {
			setSidebarWidth(getSidebarWidth(event.clientX, globalThis.innerWidth));
		};
		const stop = () => setResizingSidebar(false);
		const previousCursor = document.body.style.cursor;
		const previousSelection = document.body.style.userSelect;
		document.body.style.cursor = "col-resize";
		document.body.style.userSelect = "none";
		globalThis.addEventListener("pointermove", resize);
		globalThis.addEventListener("pointerup", stop, { once: true });

		return () => {
			document.body.style.cursor = previousCursor;
			document.body.style.userSelect = previousSelection;
			globalThis.removeEventListener("pointermove", resize);
			globalThis.removeEventListener("pointerup", stop);
		};
	}, [resizingSidebar]);

	return (
		<main
			className={`relative grid h-screen overflow-hidden bg-surface-primary text-white/80 ${resizingSidebar ? "" : "transition-[grid-template-columns] duration-200"}`}
			style={{
				gridTemplateColumns: `${sidebarWidth}px minmax(0, 1fr)`,
			}}
		>
			<PdfSidebar processingPdfIds={review.processingIds} queue={queue} />
			<button
				aria-label="Resize sidebar"
				className="absolute inset-y-0 z-40 w-2 -translate-x-1/2 cursor-col-resize touch-none"
				onKeyDown={resizeSidebarWithKeyboard}
				onPointerDown={startSidebarResize}
				style={{ left: sidebarWidth }}
				type="button"
			>
				<span
					aria-hidden="true"
					className={`absolute inset-y-0 left-1/2 w-px transition-colors ${resizingSidebar ? "bg-white/25" : "bg-transparent hover:bg-white/15"}`}
				/>
			</button>
			<section className="relative flex min-h-0 min-w-0 flex-col">
				<header className="relative flex h-14 shrink-0 items-center justify-center bg-surface-tertiary px-5 text-center">
					{selectedPdf ? (
						<div className="absolute left-3">
							<ZoomControls
								onZoomIn={zoomIn}
								onZoomOut={zoomOut}
								zoom={zoomTarget}
							/>
						</div>
					) : null}
					{selectedPdf ? (
						<EditablePdfTitle
							id={selectedPdf.id}
							name={selectedPdf.name}
							onRename={queue.renamePdf}
						/>
					) : (
						<p className="font-regular text-sm">Document preview</p>
					)}
					<div className="absolute right-3 flex items-center">
						{review.analysis ? (
							<>
								<button
									aria-label={
										highlightsVisible ? "Hide highlights" : "Show highlights"
									}
									aria-pressed={highlightsVisible}
									className={`icon-tooltip relative flex size-8 cursor-pointer items-center justify-center rounded-md transition hover:bg-white/15 ${highlightsVisible ? "text-amber-300" : "text-white/35"}`}
									data-tooltip={
										highlightsVisible ? "Hide highlights" : "Show highlights"
									}
									onClick={toggleHighlights}
									type="button"
								>
									<RiMarkPenFill aria-hidden="true" className="size-4" />
								</button>
								<ReviewButton
									disabled={progress.completedIds.length === 0}
									onReset={progress.clearCompleted}
								/>
							</>
						) : null}
						{selectedPdf ? (
							<button
								aria-label="Export review"
								className="ml-1 flex h-8 cursor-not-allowed items-center gap-1.5 rounded-md bg-white/6 px-2.5 text-white/45 text-xs"
								disabled
								type="button"
							>
								Export
								<RiDownloadLine aria-hidden="true" className="size-3.5" />
							</button>
						) : null}
					</div>
					<div
						aria-hidden="true"
						className="absolute right-4 bottom-0 left-4 h-px bg-white/8"
					/>
				</header>
				<PdfViewer
					completedFindingIds={progress.completedIds}
					findingNotes={progress.notes}
					findings={progress.allFindings}
					hasReview={Boolean(review.analysis)}
					onSaveFindingNote={progress.saveNote}
					onTextError={review.failExtraction}
					onTextReady={review.prepare}
					onToggleFinding={progress.toggleComplete}
					pdf={selectedPdf ?? null}
					progressError={progressError ?? null}
					reviewFindings={progress.findings}
					setZoomTarget={setZoomTarget}
					showHighlights={highlightsVisible}
					zoomTarget={zoomTarget}
				/>
				{processingSelectedPdf ? <AnalysisOverlay /> : null}
			</section>
		</main>
	);
}
