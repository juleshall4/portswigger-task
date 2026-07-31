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
import {
	hashPdf,
	loadStoredPdfs,
	replaceStoredPdfs,
} from "../../storage/pdf-storage";
import { movePdf, type QueuedPdf } from "./types";

export function usePdfQueue() {
	const pdfUrls = useRef(new Set<string>());
	const storageWrites = useRef(Promise.resolve());
	const [pdfs, setPdfs] = useState<QueuedPdf[]>([]);
	const [openMenuId, setOpenMenuId] = useState<string | null>(null);
	const [renameValue, setRenameValue] = useState("");
	const [renamingId, setRenamingId] = useState<string | null>(null);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [storageError, setStorageError] = useState<string | null>(null);
	const [storageReady, setStorageReady] = useState(false);
	const selectedPdf = pdfs.find((pdf) => pdf.id === selectedId) ?? null;

	useEffect(() => {
		let cancelled = false;

		loadStoredPdfs()
			.then((storedPdfs) => {
				if (cancelled) {
					return;
				}

				const restoredPdfs = storedPdfs.map((pdf) => {
					const url = URL.createObjectURL(pdf.file);
					pdfUrls.current.add(url);

					return { ...pdf, url };
				});

				setPdfs((current) => {
					const currentIds = new Set(current.map((pdf) => pdf.id));
					return [
						...current,
						...restoredPdfs.filter((pdf) => !currentIds.has(pdf.id)),
					];
				});
				setSelectedId((current) => current ?? restoredPdfs[0]?.id ?? null);
				setStorageReady(true);
			})
			.catch(() => {
				if (!cancelled) {
					setStorageError("Local document storage is unavailable.");
					setStorageReady(true);
				}
			});

		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (!storageReady) {
			return;
		}

		storageWrites.current = storageWrites.current
			.then(() => replaceStoredPdfs(pdfs))
			.then(() => setStorageError(null))
			.catch(() => setStorageError("Document changes could not be saved."));
	}, [pdfs, storageReady]);

	useEffect(
		() => () => {
			for (const url of pdfUrls.current) {
				URL.revokeObjectURL(url);
			}
		},
		[]
	);

	const addPdf = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
		const input = event.currentTarget;
		const files = Array.from(input.files ?? []);
		input.value = "";

		if (!files.length) {
			return;
		}

		const addedOn = new Intl.DateTimeFormat(undefined, {
			day: "numeric",
			month: "short",
		}).format(new Date());
		const addedPdfs = await Promise.all(
			files.map(async (file) => {
				const contentHash = await hashPdf(file);
				const url = URL.createObjectURL(file);

				pdfUrls.current.add(url);

				return {
					addedOn,
					contentHash,
					file,
					id: crypto.randomUUID(),
					name: file.name,
					status: "active" as const,
					unread: true,
					url,
				};
			})
		);

		setPdfs((current) => [...addedPdfs, ...current]);
		setSelectedId(addedPdfs[0].id);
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
		storageError,
		togglePdfMenu,
		updateRenameValue,
	};
}
