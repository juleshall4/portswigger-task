import { createFileRoute } from "@tanstack/react-router";
import { PdfSidebar } from "../components/pdf-queue/pdf-sidebar";
import { usePdfQueue } from "../components/pdf-queue/use-pdf-queue";
import { ReviewPanel } from "../components/pdf-review/review-panel";
import { PdfViewer } from "../components/pdf-viewer/pdf-viewer";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	const queue = usePdfQueue();

	return (
		<main className="flex h-screen flex-col overflow-hidden bg-surface-primary text-white/80">
			<header className="flex h-14 shrink-0 items-center justify-center border-white/10 border-b-[0.5px] bg-surface-tertiary px-5 text-center">
				<p className="truncate font-light text-sm">
					{queue.selectedPdf?.name ?? "Document preview"}
				</p>
			</header>

			<div className="grid min-h-0 flex-1 grid-cols-[14rem_minmax(0,1fr)_20rem] xl:grid-cols-[16rem_minmax(0,1fr)_22rem]">
				<PdfSidebar queue={queue} />
				<PdfViewer pdf={queue.selectedPdf} />
				<ReviewPanel pdf={queue.selectedPdf} />
			</div>
		</main>
	);
}
