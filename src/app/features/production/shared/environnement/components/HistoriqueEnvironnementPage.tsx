"use client";

import { PageHeader } from "@/components/PageHeader";
import { EnvironmentalParametersSection } from "@/app/features/production/shared/environnement/components/EnvironmentalParametersSection";

/**
 * Historique global des paramètres environnementaux : tous les bassins, filtre par bassin et par date.
 * Lecture pour tous ; modification et suppression : A, D. La saisie se fait depuis la fiche de l'opération.
 */
export function HistoriqueEnvironnementPage() {
	return (
		<div className="page">
			<PageHeader
				eyebrow="Production"
				title="Paramètres environnementaux"
				description="Historique des prélèvements de tous les bassins. La saisie se fait depuis la fiche du lot, pour son bassin."
			/>
			<EnvironmentalParametersSection saisie={false} />
		</div>
	);
}
