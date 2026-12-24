"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { IconeChargement } from "@/components/Chargement";
import {
	clicDeNavigation,
	demarrerNavigation,
	navigationEnCours,
	surNavigation,
	terminerNavigation,
} from "@/lib/navigationEnCours";

/**
 * Icône de chargement affichée dès le clic sur un lien interne, jusqu'à l'arrivée sur la nouvelle page
 * (où les squelettes prennent le relais). Les redirections par le code passent par `useRouteur`.
 */
export function IndicateurNavigation() {
	const pathname = usePathname();
	const enCours = useSyncExternalStore(surNavigation, navigationEnCours, () => false);

	useEffect(() => {
		terminerNavigation();
	}, [pathname]);

	useEffect(() => {
		function auClic(event: MouseEvent) {
			const lien = (event.target as Element | null)?.closest?.("a");
			if (!lien) return;
			const navigation = clicDeNavigation(
				{
					href: lien.getAttribute("href"),
					target: lien.getAttribute("target") ?? "",
					download: lien.hasAttribute("download"),
					button: event.button,
					modificateur: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
				},
				{ origin: window.location.origin, pathname: window.location.pathname },
			);
			if (navigation) demarrerNavigation();
		}
		// Phase de capture : avant que <Link> n'annule l'événement pour naviguer lui-même.
		document.addEventListener("click", auClic, true);
		return () => document.removeEventListener("click", auClic, true);
	}, []);

	if (!enCours) return null;
	return (
		<div className="navigation-en-cours" role="status">
			<div className="navigation-en-cours-boite">
				<IconeChargement grande />
				<span>Chargement de la page…</span>
			</div>
		</div>
	);
}
