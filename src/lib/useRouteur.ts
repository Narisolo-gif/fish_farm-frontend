"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { clicDeNavigation, demarrerNavigation } from "./navigationEnCours";

function annoncer(href: string) {
	const ici = { origin: window.location.origin, pathname: window.location.pathname };
	if (clicDeNavigation({ href, target: "", download: false, button: 0, modificateur: false }, ici)) {
		demarrerNavigation();
	}
}

/** `useRouter` de Next, qui affiche l'indicateur de navigation dès une redirection vers une autre page. */
export function useRouteur() {
	const router = useRouter();
	return useMemo(
		() => ({
			...router,
			push: (href: string, options?: Parameters<typeof router.push>[1]) => {
				annoncer(href);
				router.push(href, options);
			},
			replace: (href: string, options?: Parameters<typeof router.replace>[1]) => {
				annoncer(href);
				router.replace(href, options);
			},
		}),
		[router],
	);
}
