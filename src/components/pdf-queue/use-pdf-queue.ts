import {
	type ChangeEvent,
	type DragEvent,
	type FormEvent,
	type MouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { movePdf, type QueuedPdf } from "./types";

export function usePdfQueue() {
	const pdfUrls = useRef(new Set<string>());
	const [pdfs, setPdfs] = useState<QueuedPdf[]>([]);
	const [openMenuId, setOpenMenuId] = useState<string | null>(null);
	const [renameValue, setRenameValue] = useState("");
	const [renamingId, setRenamingId] = useState<string | null>(null);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const selectedPdf = pdfs.find((pdf) => pdf.id === selectedId) ?? null;

	useEffect(
		() => () => {
			for (const url of pdfUrls.current) {
				URL.revokeObjectURL(url);
			}
		},
		[]
	);

	const addPdf = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(event.target.files ?? []);

		if (!files.length) {
			return;
		}

		const addedOn = new Intl.DateTimeFormat(undefined, {
			day: "numeric",
			month: "short",
		}).format(new Date());
		const addedPdfs = files.map((file) => {
			const url = URL.createObjectURL(file);

			pdfUrls.current.add(url);

			return {
				addedOn,
				id: crypto.randomUUID(),
				name: file.name,
				status: "active" as const,
				unread: true,
				url,
			};
		});

		setPdfs((current) => [...addedPdfs, ...current]);
		setSelectedId(addedPdfs[0].id);
		event.target.value = "";
	}, []);

	const selectPdf = useCallback((event: MouseEvent<HTMLButtonElement>) => {
		const id = event.currentTarget.dataset.pdfId ?? null;

		setSelectedId(id);
		setOpenMenuId(null);
		setPdfs((current) =>
			current.map((pdf) => (pdf.id === id ? { ...pdf, unread: false } : pdf))
		);
	}, []);

	const togglePdfMenu = useCallback((event: MouseEvent<HTMLButtonElement>) => {
		const id = event.currentTarget.dataset.pdfId ?? null;

		setOpenMenuId((current) => (current === id ? null : id));
		setRenamingId(null);
	}, []);

	const handlePdfAction = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const {
				pdfAction: action,
				pdfId: id,
				pdfStatus: status,
			} = event.currentTarget.dataset;

			if (!id) {
				return;
			}

			if (action === "rename") {
				setRenameValue(pdfs.find((pdf) => pdf.id === id)?.name ?? "");
				setRenamingId(id);
				return;
			}

			if (action === "unread") {
				setPdfs((current) =>
					current.map((pdf) => (pdf.id === id ? { ...pdf, unread: true } : pdf))
				);
			}

			if (
				action === "move" &&
				(status === "active" || status === "completed")
			) {
				setPdfs((current) => movePdf(current, id, status));
			}

			if (action === "delete") {
				const deletedPdf = pdfs.find((pdf) => pdf.id === id);
				const remainingPdfs = pdfs.filter((pdf) => pdf.id !== id);

				if (deletedPdf) {
					URL.revokeObjectURL(deletedPdf.url);
					pdfUrls.current.delete(deletedPdf.url);
				}

				setPdfs(remainingPdfs);

				if (selectedId === id) {
					setSelectedId(remainingPdfs[0]?.id ?? null);
				}
			}

			setOpenMenuId(null);
		},
		[pdfs, selectedId]
	);

	const updateRenameValue = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			setRenameValue(event.target.value);
		},
		[]
	);

	const saveRename = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();

			const name = renameValue.trim();

			if (name && renamingId) {
				setPdfs((current) =>
					current.map((pdf) => (pdf.id === renamingId ? { ...pdf, name } : pdf))
				);
				setOpenMenuId(null);
				setRenamingId(null);
			}
		},
		[renameValue, renamingId]
	);

	const startPdfDrag = useCallback((event: DragEvent<HTMLButtonElement>) => {
		const id = event.currentTarget.dataset.pdfId;

		if (id) {
			event.dataTransfer.effectAllowed = "move";
			event.dataTransfer.setData("text/plain", id);
		}
	}, []);

	const allowPdfDrop = useCallback((event: DragEvent<HTMLElement>) => {
		event.preventDefault();
		event.dataTransfer.dropEffect = "move";
	}, []);

	const dropPdf = useCallback((event: DragEvent<HTMLElement>) => {
		event.preventDefault();

		const id = event.dataTransfer.getData("text/plain");
		const status = event.currentTarget.dataset.pdfStatus;

		if (id && (status === "active" || status === "completed")) {
			setPdfs((current) => movePdf(current, id, status));
		}
	}, []);

	return {
		addPdf,
		allowPdfDrop,
		dropPdf,
		handlePdfAction,
		openMenuId,
		pdfs,
		renameValue,
		renamingId,
		saveRename,
		selectedId,
		selectedPdf,
		selectPdf,
		startPdfDrag,
		togglePdfMenu,
		updateRenameValue,
	};
}
