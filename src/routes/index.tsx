import { RiSidebarFoldLine, RiSidebarUnfoldLine } from "@remixicon/react";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { PdfSidebar } from "../components/pdf-queue/pdf-sidebar";
import { usePdfQueue } from "../components/pdf-queue/use-pdf-queue";
import { ReviewButton } from "../components/pdf-review/review-panel";
import { useContractReview } from "../components/pdf-review/use-contract-review";
import { useReviewProgress } from "../components/pdf-review/use-review-progress";
import { PdfViewer } from "../components/pdf-viewer/pdf-viewer";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	const [sidebarOpen, setSidebarOpen] = useState(true);
	const queue = usePdfQueue();
	const selectedPdf = queue.pdfs.find((pdf) => pdf.id === queue.selectedId);
	const review = useContractReview(selectedPdf ?? null);
	const progress = useReviewProgress(selectedPdf?.id, review.analysis);
	const toggleSidebar = useCallback(() => {
		setSidebarOpen((open) => !open);
	}, []);

	return (
		<main
			className={`grid h-screen overflow-hidden bg-surface-primary text-white/80 transition-[grid-template-columns] duration-200 ${sidebarOpen ? "grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)]" : "grid-cols-[0_minmax(0,1fr)]"}`}
		>
			<PdfSidebar queue={queue} />
			<section className="flex min-h-0 min-w-0 flex-col">
				<header className="relative flex h-14 shrink-0 items-center justify-center bg-surface-tertiary px-5 text-center">
					<button
						aria-controls="pdf-sidebar"
						aria-expanded={sidebarOpen}
						aria-label={
							sidebarOpen ? "Collapse PDF sidebar" : "Open PDF sidebar"
						}
						className="icon-tooltip absolute left-3 rounded-md p-2 text-white/55 transition hover:bg-white/5 hover:text-white"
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
					<p className="truncate font-light text-sm">
						{selectedPdf?.name ?? "Document preview"}
					</p>
					{selectedPdf ? <ReviewButton review={review} /> : null}
				</header>
				<PdfViewer
					completedFindingIds={progress.completedIds}
					findings={review.analysis?.findings ?? []}
					hasReview={Boolean(review.analysis)}
					onTextError={review.failExtraction}
					onTextReady={review.prepare}
					onToggleFinding={progress.toggleComplete}
					pdf={selectedPdf ?? null}
					progressError={
						progress.storageError ?? review.storageError ?? review.error
					}
				/>
			</section>
		</main>
	);
}
