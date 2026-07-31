import {
	RiCheckboxBlankCircleLine,
	RiCheckboxCircleLine,
	RiDeleteBinLine,
	RiLoader4Line,
} from "@remixicon/react";
import type { QueuedPdf } from "./types";
import type { usePdfQueue } from "./use-pdf-queue";

interface PdfCardProps {
	pdf: QueuedPdf;
	processing: boolean;
	queue: ReturnType<typeof usePdfQueue>;
}

export function PdfCard({ pdf, processing, queue }: PdfCardProps) {
	return (
		<li className="group relative">
			<button
				aria-pressed={queue.selectedId === pdf.id}
				className={`flex w-full cursor-pointer items-center rounded-lg py-1.5 pr-16 pl-2.5 text-left transition-colors ${
					queue.selectedId === pdf.id
						? "bg-white/4 text-white"
						: "text-white/75 hover:bg-white/4 hover:text-white"
				}`}
				data-pdf-id={pdf.id}
				draggable
				onClick={queue.selectPdf}
				onDragStart={queue.startPdfDrag}
				type="button"
			>
				{pdf.unread ? <span className="sr-only">Unread</span> : null}
				<span className="min-w-0 flex-1 truncate font-regular text-[14px]">
					{pdf.name}
				</span>
			</button>
			{processing ? (
				<span
					aria-label="AI is filtering this document"
					className="icon-tooltip absolute top-0.5 right-1 flex size-7 items-center justify-center text-white/55"
					data-tooltip="AI is filtering"
					role="status"
				>
					<RiLoader4Line aria-hidden="true" className="size-4 animate-spin" />
				</span>
			) : (
				<>
					<button
						aria-label={
							pdf.status === "active"
								? `Mark ${pdf.name} completed`
								: `Move ${pdf.name} back to active`
						}
						className="icon-tooltip absolute top-0.5 right-8 flex size-7 cursor-pointer items-center justify-center rounded text-white/40 opacity-0 transition hover:bg-white/10 hover:text-white focus-visible:opacity-100 group-hover:opacity-100"
						data-pdf-action="move"
						data-pdf-id={pdf.id}
						data-pdf-status={pdf.status === "active" ? "completed" : "active"}
						data-tooltip={
							pdf.status === "active" ? "Mark complete" : "Move to active"
						}
						onClick={queue.handlePdfAction}
						type="button"
					>
						{pdf.status === "active" ? (
							<RiCheckboxCircleLine aria-hidden="true" className="size-4" />
						) : (
							<RiCheckboxBlankCircleLine
								aria-hidden="true"
								className="size-4"
							/>
						)}
					</button>

					<button
						aria-label={`Delete ${pdf.name}`}
						className="icon-tooltip absolute top-0.5 right-1 flex size-7 cursor-pointer items-center justify-center rounded text-red-300/60 opacity-0 transition hover:bg-red-400/10 hover:text-red-300 focus-visible:opacity-100 group-hover:opacity-100"
						data-pdf-action="delete"
						data-pdf-id={pdf.id}
						data-tooltip="Delete"
						onClick={queue.handlePdfAction}
						type="button"
					>
						<RiDeleteBinLine aria-hidden="true" className="size-4" />
					</button>
				</>
			)}
		</li>
	);
}
