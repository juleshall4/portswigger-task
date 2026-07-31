import type { ChangeEvent, FormEvent, MouseEvent } from "react";
import type { QueuedPdf } from "./types";
import type { usePdfQueue } from "./use-pdf-queue";

interface PdfMenuProps {
	handleAction: (event: MouseEvent<HTMLButtonElement>) => void;
	onRenameChange: (event: ChangeEvent<HTMLInputElement>) => void;
	onRenameSubmit: (event: FormEvent<HTMLFormElement>) => void;
	pdf: QueuedPdf;
	renameValue: string;
	renaming: boolean;
}

function PdfMenu({
	handleAction,
	onRenameChange,
	onRenameSubmit,
	pdf,
	renameValue,
	renaming,
}: PdfMenuProps) {
	if (renaming) {
		return (
			<form className="p-1" onSubmit={onRenameSubmit}>
				<label className="sr-only" htmlFor={`rename-${pdf.id}`}>
					Rename PDF
				</label>
				<input
					className="w-full rounded border border-white/15 bg-surface-primary px-2 py-1.5 text-sm outline-none focus:border-white/40"
					id={`rename-${pdf.id}`}
					onChange={onRenameChange}
					value={renameValue}
				/>
				<button
					className="mt-1.5 w-full rounded bg-white px-2 py-1.5 font-medium text-black text-xs"
					type="submit"
				>
					Save
				</button>
			</form>
		);
	}

	const targetStatus = pdf.status === "active" ? "completed" : "active";

	return (
		<>
			<button
				className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-white/10"
				data-pdf-action="rename"
				data-pdf-id={pdf.id}
				onClick={handleAction}
				type="button"
			>
				Rename
			</button>
			<button
				className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-white/10"
				data-pdf-action="move"
				data-pdf-id={pdf.id}
				data-pdf-status={targetStatus}
				onClick={handleAction}
				type="button"
			>
				Move to {targetStatus}
			</button>
			<button
				className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-white/10"
				data-pdf-action="unread"
				data-pdf-id={pdf.id}
				onClick={handleAction}
				type="button"
			>
				Mark unread
			</button>
			<button
				className="w-full rounded px-2 py-1.5 text-left text-red-400 text-sm hover:bg-white/10"
				data-pdf-action="delete"
				data-pdf-id={pdf.id}
				onClick={handleAction}
				type="button"
			>
				Delete
			</button>
		</>
	);
}

interface PdfCardProps {
	pdf: QueuedPdf;
	queue: ReturnType<typeof usePdfQueue>;
}

export function PdfCard({ pdf, queue }: PdfCardProps) {
	const menuOpen = queue.openMenuId === pdf.id;

	return (
		<li className="group relative">
			<button
				aria-pressed={queue.selectedId === pdf.id}
				className={`flex min-h-10 w-full items-center gap-2.5 rounded-md py-2 pr-10 pl-3 text-left transition-colors ${
					queue.selectedId === pdf.id ? "bg-white/10" : "hover:bg-white/5"
				}`}
				data-pdf-id={pdf.id}
				draggable
				onClick={queue.selectPdf}
				onDragStart={queue.startPdfDrag}
				type="button"
			>
				<span
					aria-hidden="true"
					className={`size-1.5 shrink-0 rounded-full ${pdf.unread ? "bg-sky-400" : "bg-transparent"}`}
				/>
				{pdf.unread ? <span className="sr-only">Unread</span> : null}
				<span className="min-w-0 flex-1 truncate font-medium text-sm">
					{pdf.name}
				</span>
				<span className="shrink-0 text-white/35 text-xs">{pdf.addedOn}</span>
			</button>

			<button
				aria-expanded={menuOpen}
				aria-label={`Actions for ${pdf.name}`}
				className={`absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded text-lg text-white/50 transition hover:bg-white/10 hover:text-white focus-visible:opacity-100 ${
					menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
				}`}
				data-pdf-id={pdf.id}
				onClick={queue.togglePdfMenu}
				type="button"
			>
				<span aria-hidden="true">···</span>
			</button>

			{menuOpen ? (
				<div className="absolute top-9 right-1.5 z-10 w-40 rounded-md border border-white/10 bg-surface-tertiary p-1 shadow-xl">
					<PdfMenu
						handleAction={queue.handlePdfAction}
						onRenameChange={queue.updateRenameValue}
						onRenameSubmit={queue.saveRename}
						pdf={pdf}
						renameValue={queue.renameValue}
						renaming={queue.renamingId === pdf.id}
					/>
				</div>
			) : null}
		</li>
	);
}
