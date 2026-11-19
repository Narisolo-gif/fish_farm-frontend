import type { ReactNode } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { formatDecimal } from "@/lib/formatters";
import { GrossissementFeatureNav } from "@/app/features/production/grossissements/components/GrossissementFeatureNav";
import type {
	GrossissementSection,
	LotGrossissementRecord,
} from "@/app/features/production/grossissements/types/grossissement.types";
import { especeLabel } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import { SqueletteTexte } from "@/components/Chargement";

function formatDate(value: string | null | undefined) {
	if (!value) return "—";
	const [annee, mois, jour] = value.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : value;
}

/** En-tête de la fiche : valeurs calculées par le backend (guide § 4.7), affichées sans recalcul. */
export function GrossissementDetailHeader({
	lot,
	isLoading,
	activeFeature,
	onFeatureChange,
	actions,
}: {
	lot: LotGrossissementRecord | null;
	isLoading: boolean;
	activeFeature: GrossissementSection;
	onFeatureChange: (feature: GrossissementSection) => void;
	/** Actions de pilotage (clôture, évacuation), déjà filtrées par les droits. */
	actions?: ReactNode;
}) {
	const pending = isLoading ? <SqueletteTexte /> : "—";
	const isClosed = lot?.statut === "CLOTURE";

	return (
		<>
			<PageHeader eyebrow="Production" title={lot ? `Lot de grossissement ${lot.code}` : "Suivi du grossissement"} action={actions} />
			<dl className="treatment-meta">
				<div>
					<dt>Lot d&apos;origine</dt>
					<dd>
						{lot ? <Link href={`/production/lots/${lot.id_lot_origine}`}>{lot.reference_lot_origine}</Link> : pending}
					</dd>
				</div>
				<div>
					<dt>Statut</dt>
					<dd>
						{lot ? (
							<span className={`badge ${isClosed ? "badge-amber" : "badge-green"}`}>
								{isClosed ? `Clôturé le ${formatDate(lot.date_cloture)}` : "En cours"}
							</span>
						) : pending}
					</dd>
				</div>
				<div>
					<dt>Bassin · espèce</dt>
					<dd>{lot ? `${lot.reference_bassin} · ${especeLabel(lot.espece)}` : pending}</dd>
				</div>
				<div>
					<dt>Mise en place</dt>
					<dd>
						{lot ? formatDate(lot.date_mise_en_place) : pending}
						{lot?.jour_de_cycle != null && ` (jour ${lot.jour_de_cycle})`}
					</dd>
				</div>
				<div>
					<dt>{isClosed ? "Effectif initial → final" : "Effectif initial"}</dt>
					<dd>
						{lot
							? isClosed && lot.effectif_final != null
								? `${lot.effectif_initial.toLocaleString("fr-FR")} → ${lot.effectif_final.toLocaleString("fr-FR")}`
								: lot.effectif_initial.toLocaleString("fr-FR")
							: pending}
					</dd>
				</div>
				<div>
					<dt>{isClosed ? "Poids moyen final" : "Poids moyen actuel"}</dt>
					<dd>
						{lot
							? (() => {
									const poids = isClosed ? lot.poids_moyen_final : lot.poids_moyen_actuel;
									return poids ? `${formatDecimal(poids)} g` : "—";
								})()
							: pending}
						{lot && !isClosed && lot.date_derniere_pesee && ` (pesée du ${formatDate(lot.date_derniere_pesee)})`}
					</dd>
				</div>
				{lot && !isClosed && (
					<div>
						<dt>Prochaine pesée</dt>
						<dd>
							{formatDate(lot.prochaine_echeance_pesee)}{" "}
							{lot.pesee_en_retard && <span className="badge badge-amber">En retard</span>}
						</dd>
					</div>
				)}
				{lot && isClosed && (
					<div>
						<dt>Bassin</dt>
						<dd>
							{lot.evacue_le ? (
								`Évacué le ${formatDate(lot.evacue_le)}`
							) : lot.evacuation_requise ? (
								<span className="badge badge-amber">Évacuation à faire</span>
							) : (
								"—"
							)}
						</dd>
					</div>
				)}
			</dl>
			<GrossissementFeatureNav activeFeature={activeFeature} onSelect={onFeatureChange} />
		</>
	);
}
