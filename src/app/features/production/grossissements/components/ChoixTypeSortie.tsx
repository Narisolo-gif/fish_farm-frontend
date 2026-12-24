"use client";

import Link from "next/link";
import { useCan } from "@/lib/currentUser";

function IconeGrossissement() {
	return (
		<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d="M3 17l6-6 4 4 8-8" />
			<path d="M15 7h6v6" />
		</svg>
	);
}

function IconeVente() {
	return (
		<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2" />
			<circle cx="9" cy="20" r="1.4" />
			<circle cx="17" cy="20" r="1.4" />
		</svg>
	);
}

/**
 * « Nouvelle sortie de stock » : choix du type (maquette retour 6). Chaque type ne montre ensuite
 * que les hapas de sa destination. La vente n'est proposée qu'à qui peut l'enregistrer (A, D).
 */
export function ChoixTypeSortie({ stockId }: { stockId?: string }) {
	const peutVendre = useCan("sorties_stock", "vente");
	const suffixe = stockId ? `&stock=${encodeURIComponent(stockId)}` : "";

	return (
		<div className="sortie-type-cartes">
			<Link className="sortie-type-carte is-grossissement" href={`/production/grossissement/nouveau?type=grossissement${suffixe}`}>
				<IconeGrossissement />
				<h2>Vers le grossissement</h2>
				<p>
					Transfère tous les hapas « Grossissement » du lot vers un bassin de grossissement et crée le lot de
					grossissement (pesée initiale incluse).
				</p>
				<p className="sortie-type-note">Effectif initial = effectif vivant de ces hapas.</p>
				<span className="sortie-type-continuer">Continuer →</span>
			</Link>
			{peutVendre && (
				<Link className="sortie-type-carte is-vente" href={`/production/grossissement/nouveau?type=vente${suffixe}`}>
					<IconeVente />
					<h2>Vente</h2>
					<p>
						Enregistre les poissons vendus depuis les hapas « Vente ». Ils sortent du registre et les hapas se
						libèrent.
					</p>
					<p className="sortie-type-note">Pas de lot à suivre, pas de prix ni de client.</p>
					<span className="sortie-type-continuer">Continuer →</span>
				</Link>
			)}
		</div>
	);
}
