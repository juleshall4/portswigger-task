import { RiAddLine, RiArrowRightSLine } from "@remixicon/react";
import { useCallback, useState } from "react";
import { PdfCard } from "./pdf-card";
import type { usePdfQueue } from "./use-pdf-queue";

interface PdfSidebarProps {
	processingPdfIds: string[];
	queue: ReturnType<typeof usePdfQueue>;
}

export function PdfSidebar({ processingPdfIds, queue }: PdfSidebarProps) {
	const [completedOpen, setCompletedOpen] = useState(false);
	const toggleCompleted = useCallback(() => {
		setCompletedOpen((open) => !open);
	}, []);
	const groups = [
		{
			label: "In Progress",
			pdfs: queue.pdfs.filter((pdf) => pdf.status === "active"),
			status: "active",
		},
		{
			label: "Completed",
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
						<label
							aria-label="Add PDFs"
							className="icon-tooltip relative ml-auto flex size-7 cursor-pointer items-center justify-center rounded-md text-white/85 transition hover:bg-white/8 hover:text-white"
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
					<div className="m-2 h-px bg-white/8" />
					{queue.storageError ? (
						<p className="px-2 pb-2 text-red-300 text-xs">
							{queue.storageError}
						</p>
					) : null}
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
								{group.status === "completed" ? (
									<button
										aria-expanded={completedOpen}
										className="flex w-full items-center px-2 py-2 text-left"
										onClick={toggleCompleted}
										type="button"
									>
										<RiArrowRightSLine
											aria-hidden="true"
											className={`mr-1 size-3 text-white/30 transition-transform ${completedOpen ? "rotate-90" : ""}`}
										/>
										<span className="font-regular text-sm text-white/50">
											{group.label}
										</span>
										<span className="ml-auto font-light text-sm text-white/30">
											{group.pdfs.length}
										</span>
									</button>
								) : (
									<div className="flex items-center justify-between px-2 py-2">
										<p className="font-regular text-sm text-white/50">
											{group.label}
										</p>
										<span className="font-light text-sm text-white/30">
											{group.pdfs.length}
										</span>
									</div>
								)}

								<ul
									className={`space-y-1 rounded-md ${group.status === "completed" && !completedOpen ? "hidden" : ""}`}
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
