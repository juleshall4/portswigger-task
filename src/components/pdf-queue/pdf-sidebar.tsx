import { RiAddLine, RiDeleteBinLine } from "@remixicon/react";
import { useCallback, useState } from "react";
import { PdfCard } from "./pdf-card";
import { PdfGroupHeader } from "./pdf-group-header";
import type { usePdfQueue } from "./use-pdf-queue";

interface PdfSidebarProps {
	onClearSession: () => void;
	processingPdfIds: string[];
	queue: ReturnType<typeof usePdfQueue>;
}

export function PdfSidebar({
	onClearSession,
	processingPdfIds,
	queue,
}: PdfSidebarProps) {
	const [archivedOpen, setArchivedOpen] = useState(false);
	const [inReviewOpen, setInReviewOpen] = useState(true);
	const toggleArchived = useCallback(() => {
		if (archivedOpen) {
			queue.selectPdfById(
				queue.pdfs.find((pdf) => pdf.status === "active")?.id ?? null
			);
		}
		setArchivedOpen((open) => !open);
	}, [archivedOpen, queue]);
	const toggleInReview = useCallback(() => {
		setInReviewOpen((open) => !open);
	}, []);
	const groups = [
		{
			archiveName: "review-queue-documents.zip",
			canExport: true,
			label: "Active",
			onToggle: toggleInReview,
			open: inReviewOpen,
			pdfs: queue.pdfs.filter((pdf) => pdf.status === "active"),
			status: "active",
		},
		{
			archiveName: "archived-documents.zip",
			canExport: false,
			label: "Archived",
			onToggle: toggleArchived,
			open: archivedOpen,
			pdfs: queue.pdfs.filter((pdf) => pdf.status === "completed"),
			status: "completed",
		},
	] as const;
	return (
		<aside
			className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-surface-secondary"
			id="pdf-sidebar"
		>
			<div className="flex min-h-0 flex-1 flex-col">
				<nav
					aria-label="PDF queue"
					className="min-h-0 flex-1 overflow-y-auto p-2"
				>
					<div className="flex items-center px-2 py-1.5">
						<p className="font-regular text-sm text-white/85">Documents</p>
						<div className="ml-auto flex items-center">
							<button
								aria-label="Clear session"
								className="icon-tooltip relative flex size-7 cursor-pointer items-center justify-center rounded-md text-white/45 transition hover:bg-white/8 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
								data-tooltip="Clear session"
								disabled={!queue.pdfs.length}
								onClick={onClearSession}
								type="button"
							>
								<RiDeleteBinLine aria-hidden="true" className="size-3.5" />
							</button>
							<label
								aria-label="Add PDFs"
								className="icon-tooltip relative flex size-7 cursor-pointer items-center justify-center rounded-md text-white/85 transition hover:bg-white/8 hover:text-white"
								data-tooltip="Add PDFs"
							>
								<RiAddLine aria-hidden="true" className="size-4" />
								<input
									accept=".pdf,application/pdf"
									className="sr-only"
									multiple
									onChange={queue.addPdf}
									type="file"
								/>
							</label>
						</div>
					</div>
					<div className="m-2 h-px bg-white/8" />
					<div className="space-y-4">
						{groups.map((group) => (
							// biome-ignore lint/a11y/noNoninteractiveElementInteractions: the menu provides a keyboard-accessible move action
							// biome-ignore lint/a11y/noStaticElementInteractions: native drag and drop is an optional shortcut
							<section
								data-pdf-status={group.status}
								key={group.status}
								onDragOver={queue.allowPdfDrop}
								onDrop={queue.dropPdf}
							>
								<PdfGroupHeader
									archiveName={group.archiveName}
									canExport={group.canExport}
									label={group.label}
									onToggle={group.onToggle}
									open={group.open}
									pdfs={group.pdfs}
								/>

								<ul
									className={`space-y-1 rounded-md ${group.open ? "" : "hidden"}`}
								>
									{group.pdfs.map((pdf) => (
										<PdfCard
											key={pdf.id}
											pdf={pdf}
											processing={processingPdfIds.includes(pdf.id)}
											queue={queue}
										/>
									))}
								</ul>
							</section>
						))}
					</div>
				</nav>
			</div>
		</aside>
	);
}
