import { RiCheckLine } from "@remixicon/react";
import {
	type ChangeEvent,
	type KeyboardEvent,
	useCallback,
	useState,
} from "react";

interface FindingNoteEditorProps {
	note: string;
	onClose: () => void;
	onSave: (note: string) => void;
}

export function FindingNoteEditor({
	note,
	onClose,
	onSave,
}: FindingNoteEditorProps) {
	const [draftNote, setDraftNote] = useState(note);
	const saveNote = useCallback(() => {
		onSave(draftNote);
		onClose();
	}, [draftNote, onClose, onSave]);
	const changeNote = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		setDraftNote(event.currentTarget.value);
	}, []);
	const handleKeyDown = useCallback(
		(event: KeyboardEvent<HTMLInputElement>) => {
			if (event.key === "Enter") {
				event.preventDefault();
				saveNote();
				return;
			}
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				onClose();
			}
		},
		[onClose, saveNote]
	);

	return (
		<div className="mt-2 grid grid-rows-[1fr] transition-[grid-template-rows,margin] duration-200 ease-out">
			<div className="min-h-0 overflow-hidden">
				<div className="flex items-center gap-1">
					<input
						aria-label="Human note"
						autoFocus
						className="min-w-0 flex-1 rounded bg-white/5 px-2 py-1.5 text-[11px] text-white/80 outline-none placeholder:text-white/30 focus:bg-white/8"
						maxLength={500}
						onChange={changeNote}
						onKeyDown={handleKeyDown}
						placeholder="Add a note…"
						value={draftNote}
					/>
					<button
						aria-label="Save note"
						className="icon-tooltip relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded bg-white/5 text-white/55 transition hover:bg-white/10 hover:text-white"
						data-tooltip="Save"
						data-tooltip-side="top"
						onClick={saveNote}
						type="button"
					>
						<RiCheckLine aria-hidden="true" className="size-3.5" />
					</button>
				</div>
			</div>
		</div>
	);
}
