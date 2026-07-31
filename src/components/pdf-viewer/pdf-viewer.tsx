import { RiAddLine, RiSubtractLine } from "@remixicon/react";
import type { LenisOptions } from "lenis";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "lenis/dist/lenis.css";
import { type LenisRef, ReactLenis } from "lenis/react";
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import type { QueuedPdf } from "../pdf-queue/types";
import type { ContractFinding, ContractPage } from "../pdf-review/types";
import { FindingNotice } from "./finding-notice";
import { PdfPage } from "./pdf-page";
import { createTextSegments } from "./text-segments";
import { getAnchoredScroll, getNextZoom, getSmoothedZoom } from "./zoom";

interface PdfViewerProps {
	completedFindingIds: string[];
	findings: ContractFinding[];
	hasReview: boolean;
	onTextError: (message: string) => void;
	onTextReady: (pages: ContractPage[]) => void;
	onToggleFinding: (findingId: string) => void;
	pdf: QueuedPdf | null;
	progressError: string | null;
}

const smoothScrollOptions = {
	autoRaf: true,
	lerp: 0.2,
	overscroll: true,
	smoothWheel: true,
} satisfies LenisOptions;

export function PdfViewer({
	completedFindingIds,
	findings,
	hasReview,
	onToggleFinding,
	onTextError,
	onTextReady,
	pdf,
	progressError,
}: PdfViewerProps) {
	const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [pages, setPages] = useState<ContractPage[]>([]);
	const [viewer, setViewer] = useState<HTMLElement | null>(null);
	const [zoom, setZoom] = useState(1);
	const [zoomTarget, setZoomTarget] = useState(1);
	const lenisRef = useRef<LenisRef>(null);
	const scrollAnchorRef = useRef<number | null>(null);
	const zoomRef = useRef(1);
	const zoomIn = useCallback(() => {
		setZoomTarget((current) => Math.min(2.5, current + 0.1));
	}, []);
	const zoomOut = useCallback(() => {
		setZoomTarget((current) => Math.max(0.6, current - 0.1));
	}, []);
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
	}, [viewer]);

	useEffect(() => {
		let cancelled = false;
		let loadingTask: PDFDocumentLoadingTask | null = null;

		setDocument(null);
		setError(null);
		setPages([]);
		setZoom(1);
		setZoomTarget(1);
		zoomRef.current = 1;

		if (pdf) {
			import("pdfjs-dist")
				.then((pdfjs) => {
					pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
					loadingTask = pdfjs.getDocument({ url: pdf.url });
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
	}, [onTextError, onTextReady, pdf]);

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

	const reviewFindings = findings.filter(
		(finding) => finding.category === "look"
	);
	const documentFindings = reviewFindings.filter(
		(finding) => finding.segmentIds.length === 0
	);
	const progress = reviewFindings.length
		? (completedFindingIds.length / reviewFindings.length) * 100
		: 0;
	const progressLabel = reviewFindings.length
		? `${completedFindingIds.length} of ${reviewFindings.length}`
		: "No items to review";

	return (
		<section
			className="relative min-h-0 min-w-0 overflow-hidden"
			ref={setViewer}
		>
			<ReactLenis
				className="h-full overflow-auto bg-surface-primary px-6 py-8"
				options={smoothScrollOptions}
				ref={lenisRef}
			>
				{document ? (
					<div className="flex w-full flex-col items-center gap-6">
						{/* ponytail: eager rendering suits short contracts; virtualize if large PDFs become common */}
						{Array.from(
							{ length: document.numPages },
							(_, index) => index + 1
						).map((pageNumber) => (
							<PdfPage
								completedFindingIds={completedFindingIds}
								document={document}
								findings={findings}
								key={pageNumber}
								onToggleFinding={onToggleFinding}
								pageNumber={pageNumber}
								segments={
									pages.find((page) => page.pageNumber === pageNumber)
										?.segments ?? []
								}
								zoom={zoom}
							/>
						))}
					</div>
				) : (
					<div className="flex h-full items-center justify-center text-sm text-white/45">
						Loading PDF…
					</div>
				)}
			</ReactLenis>
			{document ? (
				<div className="absolute bottom-4 left-4 flex items-center rounded-lg bg-surface-tertiary/95 p-1 shadow-lg backdrop-blur">
					<button
						aria-label="Zoom out"
						className="icon-tooltip relative flex size-8 items-center justify-center rounded-md text-white/55 transition hover:bg-white/8 hover:text-white disabled:opacity-30"
						data-tooltip="Zoom out"
						data-tooltip-side="top"
						disabled={zoomTarget <= 0.6}
						onClick={zoomOut}
						type="button"
					>
						<RiSubtractLine aria-hidden="true" className="size-4" />
					</button>
					<span className="w-12 text-center text-white/70 text-xs">
						{Math.round(zoom * 100)}%
					</span>
					<button
						aria-label="Zoom in"
						className="icon-tooltip relative flex size-8 items-center justify-center rounded-md text-white/55 transition hover:bg-white/8 hover:text-white disabled:opacity-30"
						data-tooltip="Zoom in"
						data-tooltip-side="top"
						disabled={zoomTarget >= 2.5}
						onClick={zoomIn}
						type="button"
					>
						<RiAddLine aria-hidden="true" className="size-4" />
					</button>
				</div>
			) : null}
			{documentFindings.length ? (
				<div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2">
					{documentFindings.map((finding) => (
						<FindingNotice
							className="relative"
							completed={completedFindingIds.includes(finding.id)}
							finding={finding}
							key={finding.id}
							onToggle={onToggleFinding}
							opensLeft
						/>
					))}
				</div>
			) : null}
			{hasReview ? (
				<div className="absolute right-4 bottom-4 w-48 rounded-lg bg-surface-tertiary/95 p-3 shadow-lg backdrop-blur">
					<div className="flex items-center justify-between gap-3">
						<p className="text-white/45 text-xs">Review progress</p>
						<p className="text-white/70 text-xs">{progressLabel}</p>
					</div>
					<div className="mt-2 h-1 overflow-hidden rounded-full bg-white/8">
						<div
							className="h-full rounded-full bg-white/60 transition-[width]"
							style={{ width: `${progress}%` }}
						/>
					</div>
				</div>
			) : null}
			{progressError ? (
				<p
					className={`absolute right-4 rounded-md bg-red-950 px-3 py-2 text-red-200 text-xs shadow-lg ${hasReview ? "bottom-24" : "bottom-4"}`}
				>
					{progressError}
				</p>
			) : null}
		</section>
	);
}
