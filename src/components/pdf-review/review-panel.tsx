import type { AnalysisStatus } from "./types";
import type { useContractReview } from "./use-contract-review";

interface ReviewButtonProps {
	review: ReturnType<typeof useContractReview>;
}

function getButtonLabel(status: AnalysisStatus) {
	if (status === "extracting") {
		return "Reading PDF…";
	}
	if (status === "analyzing") {
		return "Reviewing…";
	}
	if (status === "complete") {
		return "Run review again";
	}
	if (status === "error") {
		return "Try again";
	}
	return "Start review";
}

export function ReviewButton({ review }: ReviewButtonProps) {
	const canStart =
		review.status === "ready" ||
		review.status === "error" ||
		review.status === "complete";

	return (
		<button
			className="absolute right-3 rounded-md bg-white px-3 py-2 font-medium text-black text-xs transition hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-40"
			disabled={!canStart}
			onClick={review.start}
			type="button"
		>
			{getButtonLabel(review.status)}
		</button>
	);
}
