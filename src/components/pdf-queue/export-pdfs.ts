import { zipSync } from "fflate";
import type { QueuedPdf } from "./types";

const pathSeparator = /[\\/]/g;
const pdfExtension = /\.pdf$/i;

function uniquePdfName(name: string, usedNames: Set<string>) {
	const safeName = name.replace(pathSeparator, "-");
	const fileName = pdfExtension.test(safeName) ? safeName : `${safeName}.pdf`;
	const baseName = fileName.slice(0, -4);
	let uniqueName = fileName;
	let copy = 2;

	while (usedNames.has(uniqueName.toLowerCase())) {
		uniqueName = `${baseName} (${copy}).pdf`;
		copy += 1;
	}
	usedNames.add(uniqueName.toLowerCase());
	return uniqueName;
}

export async function createPdfZip(pdfs: QueuedPdf[]) {
	const usedNames = new Set<string>();
	const entries = await Promise.all(
		pdfs.map(
			async (pdf) =>
				[
					uniquePdfName(pdf.name, usedNames),
					new Uint8Array(await pdf.file.arrayBuffer()),
				] as const
		)
	);

	return zipSync(Object.fromEntries(entries), { level: 0 });
}

export async function downloadPdfZip(pdfs: QueuedPdf[], archiveName: string) {
	const zip = await createPdfZip(pdfs);
	const url = URL.createObjectURL(
		new Blob([zip.buffer as ArrayBuffer], { type: "application/zip" })
	);
	const link = document.createElement("a");
	link.href = url;
	link.download = archiveName;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
