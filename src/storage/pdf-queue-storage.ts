import type { QueuedPdf } from "../components/pdf-queue/types";

const storageKey = "portswigger-task:pdf-queue";

export interface StoredPdf {
	dataUrl: string;
	fileName: string;
	id: string;
	name: string;
	status: QueuedPdf["status"];
	unread: boolean;
}

export interface StoredPdfQueue {
	pdfs: StoredPdf[];
	selectedId: string | null;
}

export function shouldRestoreStoredPdfQueue(
	navigationType: PerformanceNavigationTiming["type"] | undefined
) {
	return navigationType === "reload";
}

function readFileAsDataUrl(file: Blob) {
	return new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.addEventListener("load", () => {
			if (typeof reader.result === "string") {
				resolve(reader.result);
				return;
			}
			reject(new Error("PDF could not be stored."));
		});
		reader.addEventListener("error", () => {
			reject(reader.error ?? new Error("PDF could not be stored."));
		});
		reader.readAsDataURL(file);
	});
}

function getFileName(file: Blob, fallback: string) {
	return "name" in file && typeof file.name === "string"
		? file.name
		: `${fallback}.pdf`;
}

function isStoredPdf(value: unknown): value is StoredPdf {
	if (!value || typeof value !== "object") {
		return false;
	}
	const pdf = value as Partial<StoredPdf>;
	return (
		typeof pdf.dataUrl === "string" &&
		pdf.dataUrl.startsWith("data:") &&
		typeof pdf.fileName === "string" &&
		typeof pdf.id === "string" &&
		typeof pdf.name === "string" &&
		(pdf.status === "active" || pdf.status === "completed") &&
		typeof pdf.unread === "boolean"
	);
}

function isStoredPdfQueue(value: unknown): value is StoredPdfQueue {
	if (!value || typeof value !== "object") {
		return false;
	}
	const queue = value as Partial<StoredPdfQueue>;
	return (
		Array.isArray(queue.pdfs) &&
		queue.pdfs.every(isStoredPdf) &&
		(queue.selectedId === null || typeof queue.selectedId === "string")
	);
}

export async function serializePdfQueue(
	pdfs: QueuedPdf[],
	selectedId: string | null
) {
	return {
		pdfs: await Promise.all(
			pdfs.map(async (pdf) => ({
				dataUrl: await readFileAsDataUrl(pdf.file),
				fileName: getFileName(pdf.file, pdf.name),
				id: pdf.id,
				name: pdf.name,
				status: pdf.status,
				unread: pdf.unread,
			}))
		),
		selectedId,
	} satisfies StoredPdfQueue;
}

export function loadStoredPdfQueue() {
	try {
		const value = globalThis.sessionStorage.getItem(storageKey);
		if (!value) {
			return null;
		}
		const queue: unknown = JSON.parse(value);
		return isStoredPdfQueue(queue) ? queue : null;
	} catch {
		return null;
	}
}

export function saveStoredPdfQueue(queue: StoredPdfQueue) {
	try {
		globalThis.sessionStorage.setItem(storageKey, JSON.stringify(queue));
	} catch {
		return false;
	}
	return true;
}

export function clearStoredPdfQueue() {
	try {
		globalThis.sessionStorage.removeItem(storageKey);
	} catch {
		return false;
	}
	return true;
}

export async function restoreStoredPdfs(
	pdfs: StoredPdf[]
): Promise<QueuedPdf[]> {
	const restoredFiles = await Promise.all(
		pdfs.map(async (pdf) => {
			const response = await fetch(pdf.dataUrl);
			const blob = await response.blob();
			return {
				file: new File([blob], pdf.fileName, {
					type: blob.type || "application/pdf",
				}),
				pdf,
			};
		})
	);
	return restoredFiles.map(({ file, pdf }) => ({
		file,
		id: pdf.id,
		name: pdf.name,
		status: pdf.status,
		unread: pdf.unread,
		url: URL.createObjectURL(file),
	}));
}
