import { PageHeader } from "@/components/PageHeader";
import { TraitementFeatureNav } from "@/app/features/production/traitement/components/TraitementFeatureNav";
import {
	badgeDuree,
	libelleJour,
	libelleRestant,
	progressionDuree,
} from "@/app/features/production/traitement/duree.logic";
import type { DureeTraitement, TraitementSection } from "@/app/features/production/traitement/types/traitement.types";
import { SqueletteTexte } from "@/components/Chargement";
import { formatDate } from "@/lib/formatters";

export function TraitementDetailHeader({
	dateOuverture,
	referenceLot,
	referenceBassin,
	statut,
	duree,
	isLoading,
	activeFeature,
	onFeatureChange,
}: {
	dateOuverture: string | null;
	referenceLot: string | null;
	referenceBassin: string | null;
	statut: "EN_COURS" | "CLOTUREE" | null;
	/** Durée prévue (retour 3) ; absente d'un backend plus ancien. */
	duree: DureeTraitement | null;
	isLoading: boolean;
	activeFeature: TraitementSection;
	onFeatureChange: (feature: TraitementSection) => void;
}) {
	const isClosed = statut === "CLOTUREE";
	const avecDuree = duree !== null && typeof duree.duree_prevue_jours === "number" && statut !== null;
	const badge = avecDuree ? badgeDuree(duree.etat_duree) : null;
	const restant = avecDuree ? libelleRestant(duree, statut) : null;
	const progression = avecDuree ? progressionDuree(duree) : 0;
	const enRetard = avecDuree && duree.etat_duree === "EN_RETARD";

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
					<dt>Bassin</dt>
					<dd>{isLoading ? <SqueletteTexte /> : referenceBassin ?? "—"}</dd>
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
				{avecDuree && (
					<div className="treatment-duree">
						<dt>Durée prévue</dt>
						<dd>
							<span className="treatment-duree-ligne">
								<strong>{libelleJour(duree)}</strong>
								<span>Fin prévue le {formatDate(duree.date_fin_prevue)}</span>
								{restant && <span className={enRetard ? "treatment-duree-retard" : undefined}>{restant}</span>}
								{badge && <span className={`badge ${badge.classe}`}>{badge.libelle}</span>}
							</span>
							<span
								className={`progress treatment-duree-progress${enRetard ? " is-late" : ""}`}
								role="progressbar"
								aria-label="Avancement du traitement"
								aria-valuemin={0}
								aria-valuemax={100}
								aria-valuenow={progression}
								aria-valuetext={`${libelleJour(duree)} (${progression} %)`}
							>
								<span style={{ width: `${progression}%` }} />
							</span>
						</dd>
					</div>
				)}
			</dl>
			<TraitementFeatureNav activeFeature={activeFeature} onSelect={onFeatureChange} />
		</>
	);
}