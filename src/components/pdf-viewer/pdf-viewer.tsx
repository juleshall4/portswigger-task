import type { LenisOptions } from "lenis";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "lenis/dist/lenis.css";
import { RiArrowDownLine } from "@remixicon/react";
import { type LenisRef, ReactLenis } from "lenis/react";
import {
	type Dispatch,
	type SetStateAction,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import type { QueuedPdf } from "../pdf-queue/types";
import type { ContractFinding, ContractPage } from "../pdf-review/types";
import {
	getNextFindingId,
	getNextUnapprovedFindingId,
	getPreviousFindingId,
} from "../pdf-review/use-review-progress";
import { PdfPage } from "./pdf-page";
import { createTextSegments } from "./text-segments";
import {
	getAnchoredScroll,
	getFindingFitZoom,
	getFindingTargetZoom,
	getNextZoom,
	getSmoothedZoom,
} from "./zoom";

interface PdfViewerProps {
	completedFindingIds: string[];
	findings: ContractFinding[];
	hasReview: boolean;
	onTextError: (message: string) => void;
	onTextReady: (pages: ContractPage[]) => void;
	onToggleFinding: (findingId: string) => void;
	pdf: QueuedPdf | null;
	progressError: string | null;
	reviewFindings: ContractFinding[];
	setZoomTarget: Dispatch<SetStateAction<number>>;
	showHighlights: boolean;
	zoomTarget: number;
}

const smoothScrollOptions = {
	autoRaf: true,
	lerp: 0.2,
	overscroll: true,
	smoothWheel: true,
} satisfies LenisOptions;

function useTabNavigation(enabled: boolean, onNext: () => void) {
	useEffect(() => {
		if (!enabled) {
			return;
		}
		const handleTab = (event: KeyboardEvent) => {
			if (
				event.key === "Tab" &&
				!event.shiftKey &&
				!(
					event.target instanceof Element &&
					event.target.closest("input, textarea, [contenteditable='true']")
				)
			) {
				event.preventDefault();
				onNext();
			}
		};
		globalThis.document.addEventListener("keydown", handleTab);
		return () => globalThis.document.removeEventListener("keydown", handleTab);
	}, [enabled, onNext]);
}

export function PdfViewer({
	completedFindingIds,
	findings,
	hasReview,
	onToggleFinding,
	onTextError,
	onTextReady,
	pdf,
	progressError,
	reviewFindings,
	setZoomTarget,
	showHighlights,
	zoomTarget,
}: PdfViewerProps) {
	const [activeFindingId, setActiveFindingId] = useState<string | null>(null);
	const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [pages, setPages] = useState<ContractPage[]>([]);
	const [viewer, setViewer] = useState<HTMLElement | null>(null);
	const [zoom, setZoom] = useState(1);
	const pdfUrl = pdf?.url;
	const lenisRef = useRef<LenisRef>(null);
	const scrollAnchorRef = useRef<number | null>(null);
	const zoomRef = useRef(1);
	const canNavigateFindings = showHighlights && reviewFindings.length > 1;
	const fitFinding = useCallback(() => {
		if (viewer) {
			const rootFontSize = Number.parseFloat(
				globalThis.getComputedStyle(globalThis.document.documentElement)
					.fontSize
			);
			const fitZoom = getFindingFitZoom(viewer.clientWidth, rootFontSize);
			setZoomTarget((current) => getFindingTargetZoom(current, fitZoom));
		}
	}, [setZoomTarget, viewer]);
	const selectFinding = useCallback(
		(findingId: string) => {
			fitFinding();
			setActiveFindingId(findingId);
		},
		[fitFinding]
	);
	const approveFinding = useCallback(
		(findingId: string) => {
			if (!completedFindingIds.includes(findingId)) {
				onToggleFinding(findingId);
			}
			const nextFindingId = getNextUnapprovedFindingId(
				reviewFindings,
				completedFindingIds,
				findingId
			);
			if (nextFindingId) {
				fitFinding();
				setActiveFindingId(nextFindingId);
			}
		},
		[completedFindingIds, fitFinding, onToggleFinding, reviewFindings]
	);
	const skimNextFinding = useCallback(() => {
		const nextFindingId = getNextFindingId(reviewFindings, activeFindingId);
		fitFinding();
		setActiveFindingId(nextFindingId);
	}, [activeFindingId, fitFinding, reviewFindings]);
	const skimPreviousFinding = useCallback(() => {
		const previousFindingId = getPreviousFindingId(
			reviewFindings,
			activeFindingId
		);
		fitFinding();
		setActiveFindingId(previousFindingId);
	}, [activeFindingId, fitFinding, reviewFindings]);
	useTabNavigation(canNavigateFindings, skimNextFinding);
	useEffect(() => {
		if (activeFindingId && pages.length && showHighlights) {
			globalThis.document
				.getElementById(`finding-anchor-${activeFindingId}`)
				?.scrollIntoView({
					behavior: "smooth",
					block: "center",
					inline: "nearest",
				});
		}
	}, [activeFindingId, pages, showHighlights]);
	useEffect(() => {
		const firstFindingId = reviewFindings[0]?.id ?? null;
		setActiveFindingId(firstFindingId);
		if (firstFindingId) {
			fitFinding();
		}
	}, [fitFinding, reviewFindings]);
	const rememberScrollAnchor = useCallback(() => {
		const wrapper = lenisRef.current?.wrapper;
		if (wrapper?.scrollHeight) {
			scrollAnchorRef.current =
				(wrapper.scrollTop + wrapper.clientHeight / 2) / wrapper.scrollHeight;
		}
	}, []);

	useLayoutEffect(() => {
		const wrapper = lenisRef.current?.wrapper;
		const anchor = scrollAnchorRef.current;
		if (!(wrapper && anchor !== null)) {
			return;
		}

		const scrollTop = getAnchoredScroll(
			anchor,
			wrapper.scrollHeight,
			wrapper.clientHeight / 2
		);
		if (lenisRef.current?.lenis) {
			lenisRef.current.lenis.scrollTo(scrollTop, { immediate: true });
		} else {
			wrapper.scrollTop = scrollTop;
		}
		scrollAnchorRef.current = null;
	});

	useEffect(() => {
		if (globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			rememberScrollAnchor();
			zoomRef.current = zoomTarget;
			setZoom(zoomTarget);
			return;
		}

		let frame: number;
		const animate = () => {
			const next = getSmoothedZoom(zoomRef.current, zoomTarget);
			rememberScrollAnchor();
			zoomRef.current = next;
			setZoom(next);
			if (next !== zoomTarget) {
				frame = requestAnimationFrame(animate);
			}
		};
		frame = requestAnimationFrame(animate);
		return () => cancelAnimationFrame(frame);
	}, [rememberScrollAnchor, zoomTarget]);

	useEffect(() => {
		if (!viewer) {
			return;
		}

		const zoomPdf = (event: WheelEvent) => {
			if (!event.ctrlKey) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			setZoomTarget((current) => getNextZoom(current, event.deltaY));
		};

		viewer.addEventListener("wheel", zoomPdf, {
			capture: true,
			passive: false,
		});
		return () => viewer.removeEventListener("wheel", zoomPdf, true);
	}, [setZoomTarget, viewer]);

	useEffect(() => {
		let cancelled = false;
		let loadingTask: PDFDocumentLoadingTask | null = null;

		setDocument(null);
		setActiveFindingId(null);
		setError(null);
		setPages([]);
		setZoom(1);
		setZoomTarget(1);
		zoomRef.current = 1;

		if (pdfUrl) {
			import("pdfjs-dist")
				.then((pdfjs) => {
					pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
					loadingTask = pdfjs.getDocument({ url: pdfUrl });
					return loadingTask.promise;
				})
				.then((nextDocument) => {
					if (!cancelled) {
						setDocument(nextDocument);
					}

					return Promise.all(
						Array.from(
							{ length: nextDocument.numPages },
							(_, index) => index + 1
						).map(async (pageNumber) => {
							const page = await nextDocument.getPage(pageNumber);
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
						})
					);
				})
				.then((extractedPages) => {
					if (!cancelled) {
						setPages(extractedPages);
						onTextReady(extractedPages);
					}
				})
				.catch((reason: unknown) => {
					if (!cancelled) {
						const message =
							reason instanceof Error ? reason.message : "Unknown PDF error";

						setError(message);
						onTextError(message);
					}
				});
		}

		return () => {
			cancelled = true;
			loadingTask?.destroy().catch(() => undefined);
		};
	}, [onTextError, onTextReady, pdfUrl, setZoomTarget]);

	if (!pdf) {
		return (
			<section className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-surface-primary px-6 text-center">
				<div>
					<p className="font-medium text-sm">No documents yet</p>
					<p className="mt-1 text-white/45 text-xs">
						Add a PDF from the sidebar to get started.
					</p>
				</div>
			</section>
		);
	}

	if (error) {
		return (
			<section className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-surface-primary px-6 text-center">
				<div>
					<p className="text-sm text-white/45">
						This PDF could not be previewed.
					</p>
					<p className="mt-1 text-white/30 text-xs">{error}</p>
				</div>
			</section>
		);
	}

	const activeFinding =
		reviewFindings.find((finding) => finding.id === activeFindingId) ??
		reviewFindings[0] ??
		null;
	const reviewUiVisible = showHighlights && Boolean(activeFinding);
	const showReviewProgress = hasReview && showHighlights;
	const progress = reviewFindings.length
		? (completedFindingIds.length / reviewFindings.length) * 100
		: 0;
	const progressLabel = `${completedFindingIds.length} of ${reviewFindings.length}`;
	const findingsLabel = `${reviewFindings.length} ${reviewFindings.length === 1 ? "note" : "notes"} found`;

	return (
		<section
			className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
			ref={setViewer}
		>
			<ReactLenis
				className="pdf-scrollbar ml-2 h-full overflow-y-auto overflow-x-hidden bg-surface-primary px-6 py-8 [direction:rtl]"
				options={smoothScrollOptions}
				ref={lenisRef}
			>
				{document ? (
					<div
						className={`flex w-full flex-col items-center gap-6 transition-transform duration-200 [direction:ltr] ${reviewUiVisible ? "-translate-x-[8.375rem]" : ""}`}
					>
						{/* ponytail: eager rendering suits short contracts; virtualize if large PDFs become common */}
						{Array.from(
							{ length: document.numPages },
							(_, index) => index + 1
						).map((pageNumber) => (
							<PdfPage
								activeFindingId={activeFindingId}
								completedFindingIds={completedFindingIds}
								document={document}
								findings={findings}
								key={pageNumber}
								onApproveFinding={approveFinding}
								onNextFinding={skimNextFinding}
								onPreviousFinding={skimPreviousFinding}
								onSelectFinding={selectFinding}
								pageNumber={pageNumber}
								segments={
									pages.find((page) => page.pageNumber === pageNumber)
										?.segments ?? []
								}
								showHighlights={showHighlights}
								zoom={zoom}
							/>
						))}
					</div>
				) : (
					<div className="flex h-full items-center justify-center text-sm text-white/45 [direction:ltr]">
						Loading PDF…
					</div>
				)}
			</ReactLenis>
			{canNavigateFindings ? (
				<button
					aria-label="Next finding"
					className="icon-tooltip absolute right-4 bottom-24 z-30 flex size-9 items-center justify-center rounded-full bg-surface-secondary text-white/60 shadow-lg transition hover:bg-surface-tertiary hover:text-white"
					data-tooltip="Next finding"
					data-tooltip-side="top"
					onClick={skimNextFinding}
					type="button"
				>
					<RiArrowDownLine aria-hidden="true" className="size-4" />
				</button>
			) : null}
			{showReviewProgress ? (
				<div className="absolute top-4 right-4 z-40 w-48 rounded-lg bg-surface-tertiary/95 p-3 shadow-lg backdrop-blur">
					<p className="font-medium text-white/75 text-xs">{findingsLabel}</p>
					<div className="mt-2 flex items-center gap-2">
						<p className="shrink-0 text-[11px] text-white/45">
							{progressLabel}
						</p>
						<div className="h-1 flex-1 overflow-hidden rounded-full bg-white/8">
							<div
								className="h-full rounded-full bg-white/60 transition-[width]"
								style={{ width: `${progress}%` }}
							/>
						</div>
					</div>
				</div>
			) : null}
			{progressError ? (
				<p
					className={`absolute right-4 rounded-md bg-red-950 px-3 py-2 text-red-200 text-xs shadow-lg ${showReviewProgress ? "top-24" : "bottom-4"}`}
				>
					{progressError}
				</p>
			) : null}
		</section>
	);
}
