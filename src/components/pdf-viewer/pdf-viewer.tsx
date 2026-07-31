import type { QueuedPdf } from "./types";

interface PdfViewerProps {
	pdf: QueuedPdf | null;
}

export function PdfViewer({ pdf }: PdfViewerProps) {
	return (
		<section className="flex min-h-0 min-w-0 flex-col bg-surface-primary">
			<div className="min-h-0 flex-1">
				{pdf ? (
					<iframe
						className="h-full w-full border-0 bg-surface-primary"
						src={`${pdf.url}#toolbar=0&navpanes=0`}
						title={`Preview of ${pdf.name}`}
					/>
				) : (
					<div className="flex h-full items-center justify-center px-6 text-center">
						<div>
							<p className="font-medium text-sm">No document selected</p>
							<p className="mt-1 text-white/45 text-xs">
								Add a PDF to begin reviewing it.
							</p>
						</div>
					</div>
				)}
			</div>
		</section>
	);
}
