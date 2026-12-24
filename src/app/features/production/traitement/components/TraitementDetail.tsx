"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { TraitementDetailHeader } from "@/app/features/production/traitement/components/TraitementDetailHeader";
import type {
	TraitementDetailData,
	TraitementSection,
} from "@/app/features/production/traitement/types/traitement.types";
import { getTraitement } from "@/app/features/production/traitement/services/traitementApi";
import { Squelette } from "@/components/Chargement";

const MortalitePerteJournal = dynamic(
	() =>
		import("@/app/features/production/shared/mortalite-ui/components/MortalitePerteJournal").then(
			(module) => module.MortalitePerteJournal,
		),
	{ loading: () => <Squelette variante="section" label="Chargement de la mortalité…" /> },
);

const ConsommationProvendeJournal = dynamic(
	() =>
		import("@/app/features/production/shared/provende-ui/components/ConsommationProvendeJournal").then(
			(module) => module.ConsommationProvendeJournal,
		),
	{ loading: () => <Squelette variante="section" label="Chargement de la provende…" /> },
);

const ParamEnvSection = dynamic(
	() => import("@/app/features/production/traitement/components/ParamEnvSection").then((module) => module.ParamEnvSection),
	{ loading: () => <Squelette variante="section" label="Chargement des paramètres environnementaux…" /> },
);

const ClotureSection = dynamic(
	() => import("@/app/features/production/traitement/components/ClotureSection").then((module) => module.ClotureSection),
	{ loading: () => <Squelette variante="section" label="Chargement du récapitulatif…" /> },
);

const PlanHapasSection = dynamic(
	() =>
		import("@/app/features/production/shared/plan-ui/components/PlanHapasSection").then(
			(module) => module.PlanHapasSection,
		),
	{ loading: () => <Squelette variante="section" label="Chargement du plan…" /> },
);

const TraitementSortieHistorySection = dynamic(
	() =>
		import("@/app/features/production/traitement/components/TraitementSortieHistorySection").then(
			(module) => module.TraitementSortieHistorySection,
		),
	{ loading: () => <Squelette variante="section" label="Chargement de l'historique de sortie…" /> },
);

export function TraitementDetail({ traitementId }: { traitementId: string }) {
	const [activeSection, setActiveSection] = useState<TraitementSection>("mortalite");
	const [visitedSections, setVisitedSections] = useState<TraitementSection[]>(["mortalite"]);
	const [isClosed, setIsClosed] = useState(false);
	const [traitementDetail, setTraitementDetail] = useState<TraitementDetailData | null>(null);
	const [isLoadingDetail, setIsLoadingDetail] = useState(true);
	const [detailError, setDetailError] = useState("");
	const [reloadVersion, setReloadVersion] = useState(0);

	useEffect(() => {
		let isActive = true;

		async function loadTraitementDetail() {
			setIsLoadingDetail(true);
			setDetailError("");

			try {
				const detail = await getTraitement(traitementId);

				if (isActive) {
					setTraitementDetail(detail);
					setIsClosed(detail.statut === "CLOTUREE");
				}
			} catch (loadError) {
				if (isActive) {
					setDetailError(
						loadError instanceof Error
							? loadError.message
							: "Impossible de charger les données du traitement.",
					);
				}
			} finally {
				if (isActive) {
					setIsLoadingDetail(false);
				}
			}
		}

		void loadTraitementDetail();

		return () => {
			isActive = false;
		};
	}, [traitementId, reloadVersion]);

	function selectSection(section: TraitementSection) {
		setActiveSection(section);
		setVisitedSections((visited) => visited.includes(section) ? visited : [...visited, section]);
	}

	return (
		<div className="page">
			<TraitementDetailHeader
				dateOuverture={traitementDetail?.date_ouverture ?? null}
				referenceLot={traitementDetail?.reference_lot ?? null}
				referenceBassin={traitementDetail?.reference_bassin ?? null}
				statut={traitementDetail?.statut ?? null}
				duree={traitementDetail ?? null}
				isLoading={isLoadingDetail}
				activeFeature={activeSection}
				onFeatureChange={selectSection}
			/>
			{detailError && <p role="alert">{detailError}</p>}
			{visitedSections.includes("mortalite") && (
				<div hidden={activeSection !== "mortalite"}>
					{traitementDetail ? (
						<MortalitePerteJournal
							bassinId={traitementDetail.id_bassin}
							bassinCategorie="TRAITEMENT"
							hapas={traitementDetail.hapas.map((hapa) => ({ id: hapa.id_hapa, nom: hapa.nom_hapa }))}
							restrictToHapas
							lotId={traitementDetail.id_lot}
							readOnly={isClosed}
							readOnlyReason="Traitement clôturé : les hapas sont bloqués, les écarts se justifient à la mise en stock."
						/>
					) : isLoadingDetail ? (
						<Squelette variante="section" label="Chargement de la mortalité…" />
					) : null}
				</div>
			)}
			{visitedSections.includes("provende") && (
				<div hidden={activeSection !== "provende"}>
					{traitementDetail ? (
						<ConsommationProvendeJournal
							bassinId={traitementDetail.id_bassin}
							bassinCategorie="TRAITEMENT"
							hapas={traitementDetail.hapas.map((hapa) => ({ id: hapa.id_hapa, nom: hapa.nom_hapa }))}
							restrictToHapas
							dateMin={traitementDetail.date_ouverture.slice(0, 10)}
							bassinReference={traitementDetail.reference_bassin}
						/>
					) : isLoadingDetail ? (
						<Squelette variante="section" label="Chargement de la provende…" />
					) : null}
				</div>
			)}
			{/* Monté à chaque ouverture : l'effectif reflète les saisies faites dans les autres onglets. */}
			{activeSection === "plan" && (
				<div>
					{traitementDetail ? (
						<PlanHapasSection
							bassinId={traitementDetail.id_bassin}
							hapas={traitementDetail.hapas.map((hapa) => ({ id: hapa.id_hapa, nom: hapa.nom_hapa }))}
						/>
					) : isLoadingDetail ? (
						<Squelette variante="section" label="Chargement du plan…" />
					) : null}
				</div>
			)}
			{visitedSections.includes("environnement") && (
				<div hidden={activeSection !== "environnement"}>
					<ParamEnvSection basinId={traitementDetail?.id_bassin ?? null} />
				</div>
			)}
			{visitedSections.includes("cloture") && (
				<div hidden={activeSection !== "cloture"}>
					{traitementDetail ? (
						<ClotureSection
							traitement={traitementDetail}
							onCloture={() => setReloadVersion((version) => version + 1)}
						/>
					) : isLoadingDetail ? (
						<Squelette variante="section" label="Chargement du récapitulatif…" />
					) : null}
				</div>
			)}
			{visitedSections.includes("historique-sortie") && (
				<div hidden={activeSection !== "historique-sortie"}>
					{traitementDetail ? (
						<TraitementSortieHistorySection traitement={traitementDetail} isClosed={isClosed} />
					) : isLoadingDetail ? (
						<Squelette variante="section" label="Chargement de l'historique de sortie…" />
					) : null}
				</div>
			)}
		</div>
	);
}