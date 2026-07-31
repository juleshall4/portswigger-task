export interface QueuedPdf {
	addedOn: string;
	contentHash: string;
	file: Blob;
	id: string;
	name: string;
	status: "active" | "completed";
	unread: boolean;
	url: string;
}

export function movePdf(
	pdfs: QueuedPdf[],
	id: string,
	status: QueuedPdf["status"]
) {
	return pdfs.map((pdf) => (pdf.id === id ? { ...pdf, status } : pdf));
}

export function renamePdf(pdfs: QueuedPdf[], id: string, nextName: string) {
	const name = nextName.trim();
	return name
		? pdfs.map((pdf) => (pdf.id === id ? { ...pdf, name } : pdf))
		: pdfs;
}
