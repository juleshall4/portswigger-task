export function AnalysisOverlay() {
	return (
		<div className="absolute inset-0 z-40 flex items-center justify-center bg-black/35 px-6">
			<div
				aria-live="polite"
				className="w-64 rounded-lg bg-surface-secondary p-4 shadow-xl"
				role="status"
			>
				<p className="text-sm text-white/75">Filtering document…</p>
				<div className="mt-3 h-1 overflow-hidden rounded-full bg-white/8">
					<div className="filtering-progress h-full w-1/2 rounded-full bg-white/65" />
				</div>
			</div>
		</div>
	);
}
