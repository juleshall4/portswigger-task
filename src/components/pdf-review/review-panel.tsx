import { RiRefreshLine, RiSparkling2Line } from "@remixicon/react";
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
			aria-label={getButtonLabel(review.status)}
			className="icon-tooltip absolute right-3 flex size-8 items-center justify-center rounded-md bg-white text-black transition hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-40"
			data-tooltip={getButtonLabel(review.status)}
			disabled={!canStart}
			onClick={review.start}
			type="button"
		>
			{review.status === "complete" ? (
				<RiRefreshLine aria-hidden="true" className="size-4" />
			) : (
				<RiSparkling2Line
					aria-hidden="true"
					className={`size-4 ${review.status === "analyzing" ? "animate-pulse" : ""}`}
				/>
			)}
		</button>
	);
}
