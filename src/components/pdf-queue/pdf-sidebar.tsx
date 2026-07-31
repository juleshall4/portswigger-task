import { RiAddLine } from "@remixicon/react";
import { PdfCard } from "./pdf-card";
import type { usePdfQueue } from "./use-pdf-queue";

interface PdfSidebarProps {
	queue: ReturnType<typeof usePdfQueue>;
}

export function PdfSidebar({ queue }: PdfSidebarProps) {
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
		<aside className="flex min-h-0 flex-col border-white/10 border-r bg-[#080808]">
			<header className="flex h-14 shrink-0 items-center border-white/10 border-b px-4">
				<p className="font-medium text-sm">Contract review</p>
			</header>

			<div className="border-white/10 border-b p-3">
				<label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-white px-3 py-2.5 font-medium text-black text-sm transition-colors focus-within:outline-2 focus-within:outline-white focus-within:outline-offset-2 hover:bg-white/85">
					<RiAddLine aria-hidden="true" className="size-4" />
					Add PDFs
					<input
						accept=".pdf,application/pdf"
						className="sr-only"
						multiple
						onChange={queue.addPdf}
						type="file"
					/>
				</label>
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
								<div className="flex items-center justify-between px-2 pb-1.5">
									<p className="font-medium text-white/55 text-xs">
										{group.label}
									</p>
									<span className="text-white/30 text-xs">
										{group.pdfs.length}
									</span>
								</div>

								<ul className="min-h-11 space-y-1 rounded-md">
									{group.pdfs.map((pdf) => (
										<PdfCard key={pdf.id} pdf={pdf} queue={queue} />
									))}
									{group.pdfs.length ? null : (
										<li className="flex h-11 items-center justify-center rounded-md border border-white/5 border-dashed text-white/25 text-xs">
											Drop PDFs here
										</li>
									)}
								</ul>
							</section>
						))}
					</div>
				</nav>
			</div>
		</aside>
	);
}
