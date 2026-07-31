import { RiSidebarFoldLine, RiSidebarUnfoldLine } from "@remixicon/react";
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
import { PdfViewer } from "../components/pdf-viewer/pdf-viewer";
import { ZoomControls } from "../components/pdf-viewer/zoom-controls";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	const [resizingSidebar, setResizingSidebar] = useState(false);
	const [sidebarOpen, setSidebarOpen] = useState(true);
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
	const toggleSidebar = useCallback(() => {
		setSidebarOpen((open) => !open);
	}, []);
	const zoomIn = useCallback(() => {
		setZoomTarget((current) => Math.min(2.5, current + 0.1));
	}, []);
	const zoomOut = useCallback(() => {
		setZoomTarget((current) => Math.max(0.6, current - 0.1));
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
				gridTemplateColumns: sidebarOpen
					? `${sidebarWidth}px minmax(0, 1fr)`
					: "0 minmax(0, 1fr)",
			}}
		>
			<PdfSidebar processingPdfIds={review.processingIds} queue={queue} />
			{sidebarOpen ? (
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
			) : null}
			<section className="relative flex min-h-0 min-w-0 flex-col">
				<header className="relative flex h-14 shrink-0 items-center justify-center bg-surface-tertiary px-5 text-center">
					<button
						aria-controls="pdf-sidebar"
						aria-expanded={sidebarOpen}
						aria-label={
							sidebarOpen ? "Collapse PDF sidebar" : "Open PDF sidebar"
						}
						className="icon-tooltip absolute left-3 rounded-md p-2 text-white/70 transition hover:bg-white/5 hover:text-white"
						data-tooltip={sidebarOpen ? "Collapse sidebar" : "Open sidebar"}
						onClick={toggleSidebar}
						type="button"
					>
						{sidebarOpen ? (
							<RiSidebarFoldLine aria-hidden="true" className="size-4" />
						) : (
							<RiSidebarUnfoldLine aria-hidden="true" className="size-4" />
						)}
					</button>
					{selectedPdf ? (
						<ZoomControls
							onZoomIn={zoomIn}
							onZoomOut={zoomOut}
							zoom={zoomTarget}
						/>
					) : null}
					<p className="truncate font-light text-sm">
						{selectedPdf?.name ?? "Document preview"}
					</p>
					{review.analysis ? (
						<ReviewButton
							disabled={progress.completedIds.length === 0}
							onReset={progress.clearCompleted}
						/>
					) : null}
					<div
						aria-hidden="true"
						className="absolute right-4 bottom-0 left-4 h-px bg-white/8"
					/>
				</header>
				<PdfViewer
					completedFindingIds={progress.completedIds}
					findings={progress.allFindings}
					hasReview={Boolean(review.analysis)}
					onTextError={review.failExtraction}
					onTextReady={review.prepare}
					onToggleFinding={progress.toggleComplete}
					pdf={selectedPdf ?? null}
					progressError={progressError ?? null}
					setZoomTarget={setZoomTarget}
					zoomTarget={zoomTarget}
				/>
				{processingSelectedPdf ? <AnalysisOverlay /> : null}
			</section>
		</main>
	);
}
