import {
	type ChangeEvent,
	type DragEvent,
	type MouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { clearSessionData } from "../../storage/pdf-storage";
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
	const [pdfs, setPdfs] = useState<QueuedPdf[]>([]);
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
		const input = event.currentTarget;
		const files = Array.from(input.files ?? []);
		input.value = "";

		if (!files.length) {
			return;
		}

		const addedPdfs = files.map((file) => {
			const url = URL.createObjectURL(file);

			pdfUrls.current.add(url);

			return {
				file,
				id: crypto.randomUUID(),
				name: getDisplayName(file.name),
				status: "active" as const,
				unread: true,
				url,
			};
		});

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
	const clearSession = useCallback(() => {
		for (const url of pdfUrls.current) {
			URL.revokeObjectURL(url);
		}
		pdfUrls.current.clear();
		clearSessionData();
		setPdfs([]);
		setSelectedId(null);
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
		clearSession,
		dropPdf,
		handlePdfAction,
		pdfs,
		renamePdf,
		selectedId,
		selectedPdf,
		selectPdf,
		selectPdfById,
		startPdfDrag,
	};
}
