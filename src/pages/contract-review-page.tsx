import { RiGithubLine, RiMarkPenFill } from "@remixicon/react";
import {
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { AnalysisOverlay } from "../components/contract-review/analysis-overlay";
import { DebugNotesButton } from "../components/contract-review/debug-notes-button";
import { ExportNotesButton } from "../components/contract-review/export-notes-button";
import { exportReviewNotes } from "../components/contract-review/export-review-notes";
import type { ContractPage } from "../components/contract-review/types";
import {
	analyzeQueuedPdf,
	useContractReview,
} from "../components/contract-review/use-contract-review";
import { useReviewProgress } from "../components/contract-review/use-review-progress";
import { PdfSidebar } from "../components/pdf-queue/pdf-sidebar";
import {
	getSidebarWidth,
	MIN_SIDEBAR_WIDTH,
} from "../components/pdf-queue/sidebar-width";
import { usePdfQueue } from "../components/pdf-queue/use-pdf-queue";
import { EditablePdfTitle } from "../components/pdf-viewer/editable-pdf-title";
import { PdfViewer } from "../components/pdf-viewer/pdf-viewer";
import { MAX_ZOOM, MIN_ZOOM } from "../components/pdf-viewer/zoom";
import { ZoomControls } from "../components/pdf-viewer/zoom-controls";

interface ExtractedPageState {
	pages: ContractPage[];
	pdfId: string;
}

export function ContractReviewPage() {
	const [highlightsVisible, setHighlightsVisible] = useState(true);
	const [resizingSidebar, setResizingSidebar] = useState(false);
	const [sidebarWidth, setSidebarWidth] = useState(MIN_SIDEBAR_WIDTH);
	const [zoomTarget, setZoomTarget] = useState(1);
	const [backgroundProcessingIds, setBackgroundProcessingIds] = useState<
		string[]
	>([]);
	const startedAnalysisIds = useRef(new Set<string>());
	const queue = usePdfQueue();
	const { selectedPdf } = queue;
	const review = useContractReview(selectedPdf ?? null);
	const progress = useReviewProgress(selectedPdf?.id, review.analysis);
	const [exportError, setExportError] = useState<string | null>(null);
	const [exportingNotes, setExportingNotes] = useState(false);
	const [extractedPageState, setExtractedPageState] =
		useState<ExtractedPageState | null>(null);
	const selectedPdfId = selectedPdf?.id;
	const extractedPages =
		extractedPageState?.pdfId === selectedPdfId
			? (extractedPageState?.pages ?? [])
			: [];
	const progressError = [
		exportError,
		progress.storageError,
		review.storageError,
		review.error,
		review.debugError,
	].find((error) => error !== null);
	const processingPdfIds = [
		...new Set([...backgroundProcessingIds, ...review.processingIds]),
	];
	const processingSelectedPdf = selectedPdf
		? processingPdfIds.includes(selectedPdf.id)
		: false;
	const zoomIn = useCallback(() => {
		setZoomTarget((current) => Math.min(MAX_ZOOM, current + 0.1));
	}, []);
	const zoomOut = useCallback(() => {
		setZoomTarget((current) => Math.max(MIN_ZOOM, current - 0.1));
	}, []);
	const toggleHighlights = useCallback(() => {
		setHighlightsVisible((visible) => !visible);
	}, []);
	const handleTextReady = useCallback(
		(nextPages: ContractPage[]) => {
			if (selectedPdfId) {
				setExtractedPageState({ pages: nextPages, pdfId: selectedPdfId });
			}
			setExportError(null);
			review.prepare(nextPages);
		},
		[review.prepare, selectedPdfId]
	);
	const exportNotes = useCallback(async () => {
		if (
			!(
				selectedPdf &&
				review.status === "complete" &&
				progress.findings.length &&
				extractedPages.length
			)
		) {
			return;
		}

		setExportError(null);
		setExportingNotes(true);
		try {
			await exportReviewNotes({
				documentName: selectedPdf.name,
				findings: progress.findings,
				notes: progress.notes,
				pages: extractedPages,
			});
		} catch {
			setExportError("Review notes could not be exported.");
		} finally {
			setExportingNotes(false);
		}
	}, [
		extractedPages,
		progress.findings,
		progress.notes,
		review.status,
		selectedPdf,
	]);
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
	useEffect(() => {
		if (selectedPdfId) {
			setExportError(null);
			setExportingNotes(false);
		}
	}, [selectedPdfId]);
	useEffect(() => {
		const pdfsToAnalyze = queue.pdfs.filter(
			(pdf) =>
				pdf.status === "active" &&
				pdf.id !== selectedPdfId &&
				!startedAnalysisIds.current.has(pdf.id)
		);
		if (!pdfsToAnalyze.length) {
			return;
		}

		for (const pdf of pdfsToAnalyze) {
			startedAnalysisIds.current.add(pdf.id);
		}
		const ids = pdfsToAnalyze.map((pdf) => pdf.id);
		setBackgroundProcessingIds((current) => [...current, ...ids]);
		Promise.all(
			pdfsToAnalyze.map(async (pdf) => {
				await analyzeQueuedPdf(pdf).catch(() => undefined);
				setBackgroundProcessingIds((current) =>
					current.filter((id) => id !== pdf.id)
				);
			})
		).catch(() => undefined);
	}, [queue.pdfs, selectedPdfId]);

	return (
		<main
			className={`relative grid h-screen overflow-hidden bg-surface-primary text-white/80 ${resizingSidebar ? "" : "transition-[grid-template-columns] duration-200"}`}
			style={{
				gridTemplateColumns: `${sidebarWidth}px minmax(0, 1fr)`,
			}}
		>
			<PdfSidebar processingPdfIds={processingPdfIds} queue={queue} />
			<a
				className="absolute bottom-4 z-50 inline-flex h-10 -translate-x-1/2 items-center justify-center gap-1.5 rounded-md border border-white/20 bg-[#010409] px-3.5 font-regular text-sm text-white transition hover:bg-white/1 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
				href="https://github.com/juleshall4/portswigger-task"
				rel="noreferrer"
				style={{ left: sidebarWidth / 2 }}
				target="_blank"
			>
				<RiGithubLine aria-hidden="true" className="size-4" />
				View GitHub Repository
			</a>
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
						{review.status === "complete" ? (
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
						) : null}
						<DebugNotesButton
							context={review.debugContext}
							documentName={selectedPdf?.name}
							onGenerate={review.generateDebugReport}
							report={review.debugReport}
						/>
						{selectedPdf ? (
							<ExportNotesButton
								enabled={Boolean(
									review.status === "complete" &&
										progress.findings.length &&
										extractedPages.length &&
										!exportingNotes
								)}
								loading={exportingNotes}
								onClick={exportNotes}
							/>
						) : null}
					</div>
					<div
						aria-hidden="true"
						className="absolute right-4 bottom-0 left-4 h-px bg-white/8"
					/>
				</header>
				<PdfViewer
					findings={progress.allFindings}
					notes={progress.notes}
					onSaveNote={progress.saveNote}
					onTextError={review.failExtraction}
					onTextReady={handleTextReady}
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
