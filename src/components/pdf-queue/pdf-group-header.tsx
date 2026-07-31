import { RiArrowRightSLine, RiMoreLine } from "@remixicon/react";
import { useCallback, useEffect, useState } from "react";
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
	const [menuOpen, setMenuOpen] = useState(false);
	const toggleMenu = useCallback(() => setMenuOpen((current) => !current), []);
	const exportAll = useCallback(async () => {
		setExporting(true);
		setError(null);
		try {
			await downloadPdfZip(pdfs, archiveName);
			setMenuOpen(false);
		} catch {
			setError("Documents could not be exported.");
		} finally {
			setExporting(false);
		}
	}, [archiveName, pdfs]);
	useEffect(() => {
		if (!menuOpen) {
			return;
		}

		const closeMenu = (event: PointerEvent) => {
			if (
				!(
					event.target instanceof Element &&
					event.target.closest("[data-export-menu]")
				)
			) {
				setMenuOpen(false);
			}
		};
		globalThis.document.addEventListener("pointerdown", closeMenu);
		return () =>
			globalThis.document.removeEventListener("pointerdown", closeMenu);
	}, [menuOpen]);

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
				<>
					<button
						aria-expanded={menuOpen}
						aria-haspopup="menu"
						aria-label={`${label} document actions`}
						className={`icon-tooltip absolute top-1.5 right-8 z-10 flex size-6 cursor-pointer items-center justify-center text-white/30 opacity-0 transition hover:text-white/70 focus-visible:opacity-100 group-hover/header:opacity-100 ${menuOpen ? "text-white/70 opacity-100" : ""}`}
						data-export-menu
						data-tooltip="More"
						data-tooltip-side="top"
						onClick={toggleMenu}
						type="button"
					>
						<RiMoreLine aria-hidden="true" className="size-3.5" />
					</button>
					{menuOpen ? (
						<div
							className="absolute top-9 right-8 z-50 w-40 rounded-md bg-surface-primary p-1 shadow-xl"
							data-export-menu
							role="menu"
						>
							<button
								className="flex w-full cursor-pointer items-center justify-between rounded px-2 py-1.5 text-left text-white/65 text-xs transition hover:bg-white/6 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
								disabled={exporting || !pdfs.length}
								onClick={exportAll}
								role="menuitem"
								type="button"
							>
								<span>{exporting ? "Exporting…" : "Export all"}</span>
								<span className="text-white/30">.zip</span>
							</button>
						</div>
					) : null}
				</>
			) : null}
			{error ? <p className="px-2 pb-2 text-red-300 text-xs">{error}</p> : null}
		</div>
	);
}
