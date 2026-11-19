import { PageHeader } from "@/components/PageHeader";
import { TraitementFeatureNav } from "@/app/features/production/traitement/components/TraitementFeatureNav";
import type { TraitementSection } from "@/app/features/production/traitement/types/traitement.types";
import { SqueletteTexte } from "@/components/Chargement";

function formatDate(date: string) {
	const [annee, mois, jour] = date.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : date;
}

export function TraitementDetailHeader({
	dateOuverture,
	referenceLot,
	statut,
	isLoading,
	activeFeature,
	onFeatureChange,
}: {
	dateOuverture: string | null;
	referenceLot: string | null;
	statut: "EN_COURS" | "CLOTUREE" | null;
	isLoading: boolean;
	activeFeature: TraitementSection;
	onFeatureChange: (feature: TraitementSection) => void;
}) {
	const isClosed = statut === "CLOTUREE";

	return (
		<>
			<PageHeader title={referenceLot ? `Traitement du lot ${referenceLot}` : "Traitement"} />
			<dl className="treatment-meta">
				<div>
					<dt>Date d&apos;ouverture</dt>
					<dd>{isLoading ? <SqueletteTexte /> : dateOuverture ? formatDate(dateOuverture) : "—"}</dd>
				</div>
				<div>
					<dt>Lot</dt>
					<dd>{isLoading ? <SqueletteTexte /> : referenceLot ?? "—"}</dd>
				</div>
				<div>
					<dt>Statut</dt>
					<dd>
						{isLoading ? <SqueletteTexte /> : statut ? (
							<span className={`badge${isClosed ? " badge-amber" : " badge-green"}`}>
								{isClosed ? "Clôturé" : "En cours"}
							</span>
						) : "—"}
					</dd>
				</div>
			</dl>
			<TraitementFeatureNav activeFeature={activeFeature} onSelect={onFeatureChange} />
		</>
	);
}