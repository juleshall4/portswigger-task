import { createFileRoute } from "@tanstack/react-router";
import { ContractReviewPage } from "../pages/contract-review-page";

export const Route = createFileRoute("/demo")({
	component: ContractReviewPage,
});
