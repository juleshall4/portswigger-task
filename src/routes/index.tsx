import { createFileRoute } from "@tanstack/react-router";
import { PdfSidebar } from "../components/pdf-queue/pdf-sidebar";
import { PdfViewer } from "../components/pdf-queue/pdf-viewer";
import { ReviewPanel } from "../components/pdf-queue/review-panel";
import { usePdfQueue } from "../components/pdf-queue/use-pdf-queue";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	const queue = usePdfQueue();

	return (
		<main className="h-screen overflow-hidden bg-black text-white">
			<div className="grid h-full grid-cols-[14rem_minmax(0,1fr)_20rem] xl:grid-cols-[16rem_minmax(0,1fr)_22rem]">
				<PdfSidebar queue={queue} />
				<PdfViewer pdf={queue.selectedPdf} />
				<ReviewPanel pdf={queue.selectedPdf} />
			</div>
		</main>
	);
}
