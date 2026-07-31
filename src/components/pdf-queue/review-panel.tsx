import type { QueuedPdf } from "./types";

interface ReviewPanelProps {
	pdf: QueuedPdf | null;
}

export function ReviewPanel({ pdf }: ReviewPanelProps) {
	return (
		<aside className="flex min-h-0 flex-col border-white/10 border-l bg-black">
			<header className="flex h-14 shrink-0 items-center border-white/10 border-b px-5">
				<p className="font-medium text-sm">Review</p>
			</header>

			<div className="p-5">
				{pdf ? (
					<>
						<p className="font-medium text-sm">Ready for analysis</p>
						<p className="mt-2 text-sm text-white/45">
							Findings and suggested actions for {pdf.name} will appear here.
						</p>
					</>
				) : (
					<p className="text-sm text-white/45">
						Select a document to review its findings.
					</p>
				)}
			</div>
		</aside>
	);
}
