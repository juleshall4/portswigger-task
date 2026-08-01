import { createFileRoute } from "@tanstack/react-router";
import { PdfReviewApp } from "../components/pdf-review-app";

export const Route = createFileRoute("/demo")({ component: PdfReviewApp });
