import { RiArrowRightSLine, RiDownloadLine } from "@remixicon/react";
import { useCallback, useState } from "react";
import { downloadPdfZip } from "./export-pdfs";
import type { QueuedPdf } from "./types";

interface PdfGroupHeaderProps {
	archiveName: string;
	canExport: boolean;
	label: string;
	onToggle: () => void;
	open: boolean;
	pdfs: QueuedPdf[];
}

export function PdfGroupHeader({
	archiveName,
	canExport,
	label,
	onToggle,
	open,
	pdfs,
}: PdfGroupHeaderProps) {
	const [error, setError] = useState<string | null>(null);
	const [exporting, setExporting] = useState(false);
	const exportAll = useCallback(async () => {
		setExporting(true);
		setError(null);
		try {
			await downloadPdfZip(pdfs, archiveName);
		} catch {
			setError("Documents could not be exported.");
		} finally {
			setExporting(false);
		}
	}, [archiveName, pdfs]);

	return (
		<div className="group/header relative">
			<button
				aria-expanded={open}
				className="flex w-full cursor-pointer items-center px-2 py-2 text-left"
				onClick={onToggle}
				type="button"
			>
				<span className="font-regular text-sm text-white/50">{label}</span>
				<RiArrowRightSLine
					aria-hidden="true"
					className={`ml-1 size-3 shrink-0 text-white/30 opacity-0 transition group-hover/header:opacity-100 ${open ? "rotate-90" : ""}`}
				/>
				<span className="ml-auto w-5 text-right font-light text-sm text-white/30">
					{pdfs.length}
				</span>
			</button>
			{canExport ? (
				<button
					aria-label={`Download ${label.toLowerCase()} documents as ZIP`}
					className="icon-tooltip absolute top-1.5 right-8 z-10 flex size-6 cursor-pointer items-center justify-center text-white/30 opacity-0 transition hover:text-white/70 focus-visible:opacity-100 disabled:cursor-not-allowed disabled:opacity-30 group-hover/header:opacity-100"
					data-tooltip={exporting ? "Downloading…" : "Download ZIP"}
					data-tooltip-side="top"
					disabled={exporting || !pdfs.length}
					onClick={exportAll}
					type="button"
				>
					<RiDownloadLine aria-hidden="true" className="size-3.5" />
				</button>
			) : null}
			{error ? <p className="px-2 pb-2 text-red-300 text-xs">{error}</p> : null}
		</div>
	);
}
