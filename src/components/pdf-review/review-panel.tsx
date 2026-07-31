import type { QueuedPdf } from "../pdf-queue/types";
import type { FindingCategory } from "./types";
import type { useContractReview } from "./use-contract-review";

interface ReviewPanelProps {
	pdf: QueuedPdf | null;
	review: ReturnType<typeof useContractReview>;
}

const categoryStyle: Record<FindingCategory, string> = {
	boilerplate: "bg-slate-400",
	commercial: "bg-sky-400",
	missing: "bg-rose-400",
	review: "bg-amber-400",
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

	return (
		<aside className="flex min-h-0 flex-col bg-surface-primary">
			<div className="border-white/10 border-b p-5">
				<div className="flex items-center justify-between gap-4">
					<p className="font-medium text-sm">
						{review.cached ? "Saved review" : "Review complete"}
					</p>
					<span className="rounded-full bg-white/5 px-2 py-1 text-white/45 text-xs">
						{review.analysis.findings.length} findings
					</span>
				</div>
				<p className="mt-3 text-sm text-white/55 leading-6">
					{review.analysis.summary}
				</p>
				{review.storageError ? (
					<p className="mt-3 text-red-300 text-xs">{review.storageError}</p>
				) : null}
			</div>

			<div className="min-h-0 flex-1 overflow-y-auto p-3">
				<div className="space-y-2">
					{review.analysis.findings.map((finding) => (
						<article
							className="rounded-lg border border-white/8 bg-white/[0.025] p-4"
							key={finding.id}
						>
							<div className="flex items-center gap-2">
								<span
									aria-hidden="true"
									className={`size-2 rounded-full ${categoryStyle[finding.category]}`}
								/>
								<span className="text-[10px] text-white/40 uppercase tracking-wide">
									{finding.category} · {finding.severity}
								</span>
							</div>
							<h2 className="mt-2 font-medium text-sm">{finding.title}</h2>
							<p className="mt-2 text-white/55 text-xs leading-5">
								{finding.explanation}
							</p>
							{finding.quote ? (
								<blockquote className="mt-3 border-white/15 border-l-2 pl-3 text-white/35 text-xs leading-5">
									{finding.quote}
								</blockquote>
							) : null}
							{finding.suggestion ? (
								<p className="mt-3 rounded-md bg-white/5 px-3 py-2 text-white/65 text-xs leading-5">
									{finding.suggestion}
								</p>
							) : null}
						</article>
					))}
				</div>
			</div>
		</aside>
	);
}
