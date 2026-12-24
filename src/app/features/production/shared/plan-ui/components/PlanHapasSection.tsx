"use client";

import { useEffect, useMemo, useState } from "react";
import { StatCard } from "@/components/ui";
import { getMouvements } from "@/app/features/production/shared/mortalite-ui/services/mortaliteApi";
import {
	sommeEffectif,
	type JournalHapa,
	type MouvementEffectif,
} from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import { Squelette } from "@/components/Chargement";

type HapaPlan = { hapa: JournalHapa; effectif: number };

/**
 * Plan : effectif vivant actuel de chaque hapa de l'opération (somme du registre du hapa).
 */
export function PlanHapasSection({
	bassinId,
	hapas,
}: {
	bassinId: number;
	hapas: JournalHapa[];
}) {
	const [mouvements, setMouvements] = useState<MouvementEffectif[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");

	useEffect(() => {
		let isActive = true;
		getMouvements({ bassin: bassinId })
			.then((result) => {
				if (isActive) setMouvements(result);
			})
			.catch((error: unknown) => {
				if (isActive) setLoadError(error instanceof Error ? error.message : "Impossible de charger les effectifs.");
			})
			.finally(() => {
				if (isActive) setIsLoading(false);
			});
		return () => {
			isActive = false;
		};
	}, [bassinId]);

	const plan = useMemo<HapaPlan[]>(
		() =>
			hapas.map((hapa) => ({
				hapa,
				effectif: sommeEffectif(mouvements.filter((mouvement) => mouvement.hapa === hapa.id)),
			})),
		[hapas, mouvements],
	);

	if (loadError) return <p className="form-error" role="alert">{loadError}</p>;
	if (isLoading) return <Squelette variante="section" label="Chargement des effectifs…" />;
	if (hapas.length === 0) return <p className="list-empty-state">Aucun hapa associé à ce lot.</p>;

	return (
		<section className="treatment-mortality" aria-label="Plan des hapas">
			<div className="treatment-mortality-heading">
				<h2>Effectif vivant actuel par hapa</h2>
			</div>
			<div className="stats-grid three">
				{plan.map(({ hapa, effectif }) => (
					<StatCard
						key={hapa.id}
						label={hapa.nom}
						value={effectif.toLocaleString("fr-FR")}
						detail={effectif > 0 ? "poissons vivants" : "hapa vide"}
					/>
				))}
			</div>
		</section>
	);
}
