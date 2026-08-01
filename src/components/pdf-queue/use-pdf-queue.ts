import {
	type ChangeEvent,
	type DragEvent,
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
import {
	movePdf,
	type QueuedPdf,
	renamePdf as renamePdfInQueue,
} from "./types";

const pdfExtensionPattern = /\.pdf$/i;

function getDisplayName(fileName: string) {
	return fileName.replace(pdfExtensionPattern, "");
}

export function usePdfQueue() {
	const pdfUrls = useRef(new Set<string>());
	const storageWrites = useRef(Promise.resolve());
	const [pdfs, setPdfs] = useState<QueuedPdf[]>([]);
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

					return { ...pdf, name: getDisplayName(pdf.name), url };
				});

				setPdfs((current) => {
					const currentIds = new Set(current.map((pdf) => pdf.id));
					return [
						...current,
						...restoredPdfs.filter((pdf) => !currentIds.has(pdf.id)),
					];
				});
				setSelectedId(
					(current) =>
						current ??
						restoredPdfs.find((pdf) => pdf.status === "active")?.id ??
						null
				);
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
					name: getDisplayName(file.name),
					status: "active" as const,
					unread: true,
					url,
				};
			})
		);

		setPdfs((current) => [...addedPdfs, ...current]);
		setSelectedId(addedPdfs[0].id);
	}, []);

	const selectPdfById = useCallback((id: string | null) => {
		setSelectedId(id);
		if (!id) {
			return;
		}
		setPdfs((current) =>
			current.map((pdf) => (pdf.id === id ? { ...pdf, unread: false } : pdf))
		);
	}, []);
	const selectPdf = useCallback(
		(event: MouseEvent<HTMLButtonElement>) =>
			selectPdfById(event.currentTarget.dataset.pdfId ?? null),
		[selectPdfById]
	);
	const renamePdf = useCallback((id: string, nextName: string) => {
		setPdfs((current) => renamePdfInQueue(current, id, nextName));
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

			if (
				action === "move" &&
				(status === "active" || status === "completed")
			) {
				setPdfs((current) => movePdf(current, id, status));
				if (selectedId === id && status === "completed") {
					selectPdfById(
						pdfs.find((pdf) => pdf.id !== id && pdf.status === "active")?.id ??
							null
					);
				}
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
					selectPdfById(
						remainingPdfs.find((pdf) => pdf.status === "active")?.id ?? null
					);
				}
			}
		},
		[pdfs, selectPdfById, selectedId]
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
		pdfs,
		renamePdf,
		selectedId,
		selectedPdf,
		selectPdf,
		selectPdfById,
		startPdfDrag,
		storageError,
	};
}
