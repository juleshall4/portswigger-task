import { RiUpload2Line } from "@remixicon/react";
import { createFileRoute } from "@tanstack/react-router";
import {
	type ChangeEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	const pdfUrl = useRef<string | null>(null);
	const [pdf, setPdf] = useState<{ name: string; url: string } | null>(null);

	useEffect(
		() => () => {
			if (pdfUrl.current) {
				URL.revokeObjectURL(pdfUrl.current);
			}
		},
		[]
	);

	const importPdf = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];

		if (!file) {
			return;
		}

		if (pdfUrl.current) {
			URL.revokeObjectURL(pdfUrl.current);
		}

		pdfUrl.current = URL.createObjectURL(file);
		setPdf({ name: file.name, url: pdfUrl.current });
	}, []);

	return (
		<main className="min-h-screen bg-black text-white">
			<header className="flex h-14 items-center justify-between border-white/10 border-b px-5">
				<div className="flex min-w-0 items-center gap-3">
					<span className="font-medium text-sm">Contract review</span>
					{pdf ? (
						<span className="truncate text-white/45 text-xs">{pdf.name}</span>
					) : null}
				</div>

				<label className="flex cursor-pointer items-center gap-2 rounded-md bg-white px-3 py-2 font-medium text-black text-sm transition-colors focus-within:outline-2 focus-within:outline-white focus-within:outline-offset-2 hover:bg-white/85">
					<RiUpload2Line aria-hidden="true" className="size-4" />
					{pdf ? "Replace PDF" : "Import PDF"}
					<input
						accept=".pdf,application/pdf"
						className="sr-only"
						onChange={importPdf}
						type="file"
					/>
				</label>
			</header>

			<div className="grid h-[calc(100vh-3.5rem)] grid-cols-1 md:grid-cols-2">
				<section className="min-h-0 border-white/10 bg-zinc-950 md:border-r">
					{pdf ? (
						<iframe
							className="h-full w-full border-0"
							src={pdf.url}
							title={`Preview of ${pdf.name}`}
						/>
					) : (
						<div className="flex h-full items-center justify-center px-6 text-center">
							<div>
								<p className="font-medium text-sm">No document imported</p>
								<p className="mt-1 text-white/45 text-xs">
									Import a PDF to preview it here.
								</p>
							</div>
						</div>
					)}
				</section>

				<aside className="border-white/10 border-t p-6 md:border-t-0">
					<p className="font-medium text-sm">Review</p>
					<p className="mt-2 max-w-sm text-sm text-white/45">
						Findings and suggested actions will appear here.
					</p>
				</aside>
			</div>
		</main>
	);
}
