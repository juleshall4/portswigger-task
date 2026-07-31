import type { QueuedPdf } from "../pdf-queue/types";
import type { FindingCategory } from "./types";
import type { useContractReview } from "./use-contract-review";

interface ReviewPanelProps {
	pdf: QueuedPdf | null;
	review: ReturnType<typeof useContractReview>;
}

const categoryStyle: Record<FindingCategory, string> = {
	attention: "bg-amber-400",
	boilerplate: "bg-slate-400",
	commercial: "bg-violet-400",
	common_variation: "bg-sky-400",
};

export function ReviewPanel({ pdf, review }: ReviewPanelProps) {
	if (!pdf) {
		return (
			<aside className="flex min-h-0 flex-col bg-surface-primary p-5">
				<p className="text-sm text-white/45">
					Select a document to review its findings.
				</p>
			</aside>
		);
	}

	if (review.status === "extracting" || review.status === "analyzing") {
		return (
			<aside className="flex min-h-0 flex-col bg-surface-primary p-5">
				<p className="font-medium text-sm">
					{review.status === "extracting"
						? "Reading document…"
						: "Reviewing clauses…"}
				</p>
				<p className="mt-2 text-sm text-white/45">
					The PDF stays usable while the review runs.
				</p>
			</aside>
		);
	}

	if (review.status === "error") {
		return (
			<aside className="flex min-h-0 flex-col bg-surface-primary p-5">
				<p className="font-medium text-sm">Analysis unavailable</p>
				<p className="mt-2 text-sm text-white/45">{review.error}</p>
				<button
					className="mt-4 w-fit rounded-md border border-white/15 px-3 py-2 font-medium text-sm transition hover:bg-white/10"
					onClick={review.retry}
					type="button"
				>
					Try again
				</button>
			</aside>
		);
	}

	if (!review.analysis) {
		return <aside className="min-h-0 bg-surface-primary" />;
	}
	const focusFindings = review.analysis.findings.filter(
		(finding) => finding.category !== "boilerplate"
	);

	return (
		<aside className="flex min-h-0 flex-col bg-surface-primary">
			<div className="min-h-0 flex-1 overflow-y-auto p-3">
				{review.storageError ? (
					<p className="mb-3 text-red-300 text-xs">{review.storageError}</p>
				) : null}
				<div className="space-y-2">
					{focusFindings.map((finding) => (
						<details
							className="group rounded-md border border-white/8 bg-white/[0.025]"
							key={finding.id}
						>
							<summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 marker:hidden">
								<span
									aria-hidden="true"
									className={`size-1.5 shrink-0 rounded-full ${categoryStyle[finding.category]}`}
								/>
								<h2 className="min-w-0 flex-1 font-medium text-sm leading-5">
									{finding.title}
								</h2>
								<span
									aria-hidden="true"
									className="text-white/35 transition-transform group-open:rotate-180"
								>
									⌄
								</span>
							</summary>
							<div className="border-white/8 border-t px-3 py-3">
								{finding.quote ? (
									<blockquote className="border-white/15 border-l-2 pl-3 text-white/45 text-xs leading-5">
										{finding.quote}
									</blockquote>
								) : null}
							</div>
						</details>
					))}
					{focusFindings.length ? null : (
						<p className="p-2 text-sm text-white/45">
							No clauses need focused review.
						</p>
					)}
				</div>
			</div>
		</aside>
	);
}
