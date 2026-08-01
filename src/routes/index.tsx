import { createFileRoute } from "@tanstack/react-router";
import { SplashPage } from "../components/splash-page";

export const Route = createFileRoute("/")({ component: SplashPage });
