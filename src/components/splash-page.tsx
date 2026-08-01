import { RiArrowRightLine, RiGithubLine, RiPlayLine } from "@remixicon/react";
import { useCallback, useState } from "react";

const demoVideoSource = "/demo.mp4";
const repositoryUrl = "https://github.com/juleshall4/portswigger-task";

export function SplashPage() {
	const [videoAvailable, setVideoAvailable] = useState(true);
	const handleVideoError = useCallback(() => setVideoAvailable(false), []);

	return (
		<main className="min-h-screen bg-surface-secondary text-white/80">
			<div className="mx-auto grid min-h-screen w-full max-w-6xl items-center px-6 py-10 sm:px-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(24rem,0.9fr)] lg:gap-16 lg:px-14">
				<section>
					<div className="aspect-video overflow-hidden rounded-md border border-white/8 bg-surface-primary shadow-xl">
						{videoAvailable ? (
							<video
								aria-label="Product demo"
								className="size-full object-cover"
								controls
								onError={handleVideoError}
								preload="metadata"
								src={demoVideoSource}
							>
								<track
									kind="captions"
									label="English"
									src="/demo.vtt"
									srcLang="en"
								/>
							</video>
						) : (
							<div className="flex size-full flex-col items-center justify-center gap-3 px-6 text-center text-white/45">
								<div className="flex size-8 items-center justify-center rounded-md bg-white/5 text-white/55">
									<RiPlayLine aria-hidden="true" className="size-4" />
								</div>
								<div>
									<p className="text-sm text-white/75">Product demo</p>
									<p className="mt-1 text-xs">
										Add your recording at public/demo.mp4
									</p>
								</div>
							</div>
						)}
					</div>
				</section>

				<section className="max-w-2xl">
					<h1 className="max-w-md font-regular text-2xl text-white/85 leading-tight tracking-tight sm:text-3xl">
						A small experiment in making contract review easier.
					</h1>
					<p className="mt-3 max-w-sm font-regular text-sm text-white/55 leading-5">
						A prototype exploring how AI could help legal teams get to the
						unusual clauses faster while leaving the important decisions with a
						person.
					</p>
					<div className="mt-6 flex flex-wrap items-center gap-2">
						<a
							className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-white/10 px-3.5 font-regular text-sm text-white/90 transition hover:bg-white/16 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
							href="/demo"
						>
							Access live demo
							<RiArrowRightLine aria-hidden="true" className="size-4" />
						</a>
						<a
							className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-white/20 bg-[#010409] px-3.5 font-regular text-sm text-white transition hover:border-white/35 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
							href={repositoryUrl}
							rel="noreferrer"
							target="_blank"
						>
							<RiGithubLine aria-hidden="true" className="size-4" />
							View GitHub repository
						</a>
					</div>
				</section>
			</div>
		</main>
	);
}
