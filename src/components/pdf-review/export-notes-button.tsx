import { RiDownloadLine } from "@remixicon/react";

interface ExportNotesButtonProps {
	enabled: boolean;
	loading: boolean;
	onClick: () => void;
}

export function ExportNotesButton({
	enabled,
	loading,
	onClick,
}: ExportNotesButtonProps) {
	return (
		<button
			aria-busy={loading}
			aria-label="Export review notes"
			className={`ml-1 flex h-8 items-center gap-1.5 rounded-md px-2.5 font-medium text-xs transition ${enabled ? "cursor-pointer bg-white/10 text-white/80 shadow-sm hover:bg-white/15 hover:text-white" : "cursor-not-allowed bg-white/6 text-white/35"}`}
			disabled={!enabled}
			onClick={onClick}
			type="button"
		>
			{loading ? "Exporting..." : "Export Notes"}
			<RiDownloadLine aria-hidden="true" className="size-3.5" />
		</button>
	);
}
