"use client";

import { EnvironmentalParametersSection } from "@/app/features/production/shared/environnement/components/EnvironmentalParametersSection";

/** Paramètres environnementaux d'une fiche : seulement le bassin de l'opération (`null` tant qu'il n'est pas chargé). */
export function ParamEnvSection({ basinId }: { basinId: number | null }) {
	return <EnvironmentalParametersSection basinId={basinId} />;
}
