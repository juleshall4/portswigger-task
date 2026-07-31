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
