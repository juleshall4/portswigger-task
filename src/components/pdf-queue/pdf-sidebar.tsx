import { RiAddLine, RiArrowRightSLine } from "@remixicon/react";
import { useCallback, useState } from "react";
import { PdfCard } from "./pdf-card";
import type { usePdfQueue } from "./use-pdf-queue";

interface PdfSidebarProps {
	queue: ReturnType<typeof usePdfQueue>;
}

export function PdfSidebar({ queue }: PdfSidebarProps) {
	const [completedOpen, setCompletedOpen] = useState(false);
	const toggleCompleted = useCallback(() => {
		setCompletedOpen((open) => !open);
	}, []);
	const groups = [
		{
			label: "Active",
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
			<div className="p-3">
				<label className="flex w-full cursor-pointer items-center justify-center bg-white/10 gap-2 rounded-lg px-3 py-2 font-regular text-sm text-white transition-colors hover:bg-white/15">
					<RiAddLine aria-hidden="true" className="size-4" />
					Insert file
					<input
						accept=".pdf,application/pdf"
						className="sr-only"
						multiple
						onChange={queue.addPdf}
						type="file"
					/>
				</label>
				{queue.storageError ? (
					<p className="mt-2 text-red-300 text-xs">{queue.storageError}</p>
				) : null}
			</div>

			<div className="flex min-h-0 flex-1 flex-col">
				<nav
					aria-label="PDF queue"
					className="min-h-0 flex-1 overflow-y-auto p-2"
				>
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
										<span className="font-regular text-white/50 text-sm">
											{group.label}
										</span>
										<span className="ml-auto text-white/30 font-light text-sm">
											{group.pdfs.length}
										</span>
									</button>
								) : (
									<div className="flex items-center justify-between px-2 py-2">
										<p className="font-regular text-white/50 text-sm">
											{group.label}
										</p>
										<span className="text-white/30 font-light text-sm">
											{group.pdfs.length}
										</span>
									</div>
								)}

								<ul
									className={`space-y-1 rounded-md ${group.status === "completed" && !completedOpen ? "hidden" : ""}`}
								>
									{group.pdfs.map((pdf) => (
										<PdfCard key={pdf.id} pdf={pdf} queue={queue} />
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
