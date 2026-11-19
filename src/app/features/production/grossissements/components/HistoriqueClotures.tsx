"use client";

import { useEffect, useState } from "react";
import { DataTable } from "@/components/DataTable";
import { DetailIconLink } from "@/components/DetailIconLink";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { useDebouncedValue } from "@/app/hooks/useDebouncedValue";
import { usePagination } from "@/app/hooks/usePagination";
import { formatDecimal } from "@/lib/formatters";
import { matchesSearch } from "@/lib/search";
import { FiltresLotsBarre } from "@/app/features/production/grossissements/components/FiltresLotsBarre";
import {
	getHistoriqueClotures,
	type FiltresLots,
} from "@/app/features/production/grossissements/services/grossissementApi";
import type { HistoriqueCloture } from "@/app/features/production/grossissements/types/grossissement.types";
import { especeLabel } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import { Squelette } from "@/components/Chargement";

const rowsPerPage = 10;

function formatDate(value: string | null | undefined) {
	if (!value) return "—";
	const [annee, mois, jour] = value.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : value;
}

function pourcentage(valeur: string | null) {
	return valeur === null ? "—" : `${formatDecimal(valeur)} %`;
}

/**
 * Historique des lots clôturés (`historique-clotures/`, guide § 4.7) : durée du cycle,
 * taux de survie et écart de poids sont calculés par le backend et affichés tels quels.
 */
export function HistoriqueClotures() {
	const [lots, setLots] = useState<HistoriqueCloture[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search);
	const [filtres, setFiltres] = useState<FiltresLots>({ espece: "", date_min: "", date_max: "" });

	useEffect(() => {
		let isActive = true;
		getHistoriqueClotures(filtres)
			.then((loaded) => {
				if (isActive) setLots(loaded);
			})
			.catch((loadError: unknown) => {
				if (isActive) setError(loadError instanceof Error ? loadError.message : "Impossible de charger l'historique des clôtures.");
			})
			.finally(() => {
				if (isActive) setIsLoading(false);
			});
		return () => {
			isActive = false;
		};
	}, [filtres]);

	const filteredLots = lots.filter((lot) =>
		matchesSearch([lot.code, lot.reference_bassin, especeLabel(lot.espece), formatDate(lot.date_cloture)], debouncedSearch),
	);
	const { items: visibleLots, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(filteredLots, rowsPerPage);
	const filtreActif = Object.values(filtres).some(Boolean) || debouncedSearch.trim() !== "";

	return (
		<div className="page">
			<PageHeader
				eyebrow="Production · Grossissement"
				title="Historique des lots clôturés"
				description="Cycles de grossissement terminés, du plus récent au plus ancien."
			/>

			<div className="list-content">
				{error && <p className="form-error" role="alert">{error}</p>}
				<FiltresLotsBarre
					recherche={search}
					onRecherche={(value) => {
						setSearch(value);
						goToPage(1);
					}}
					filtres={filtres}
					onFiltre={(champ, valeur) => {
						setIsLoading(true);
						setError("");
						setFiltres((courant) => ({ ...courant, [champ]: valeur }));
						goToPage(1);
					}}
					libelleDates="Clôture"
					labelRecherche="Rechercher dans l'historique des lots clôturés"
					placeholder="Code, bassin, espèce..."
					total={filteredLots.length}
				/>

				<section className="ecloserie-section" aria-label="Lots clôturés">
					{isLoading ? (
						<Squelette variante="liste" label="Chargement de l'historique…" />
					) : visibleLots.length > 0 ? (
						<DataTable
							className="ecloserie-table table-with-actions"
							headers={[
								"Code",
								"Bassin",
								"Espèce",
								"Entrée",
								"Clôture",
								"Durée du cycle",
								"Effectif initial → final",
								"Taux de survie",
								"Poids moyen initial → final",
								"Écart de poids",
								"Évacuation",
								"Actions",
							]}
							rows={visibleLots.map((lot) => [
								<strong key={`${lot.id}-code`}>{lot.code}</strong>,
								lot.reference_bassin,
								especeLabel(lot.espece),
								formatDate(lot.date_entree),
								formatDate(lot.date_cloture),
								`${lot.duree_cycle_jours.toLocaleString("fr-FR")} j`,
								`${lot.effectif_initial.toLocaleString("fr-FR")} → ${lot.effectif_final?.toLocaleString("fr-FR") ?? "—"}`,
								pourcentage(lot.taux_survie),
								`${lot.poids_moyen_initial ? formatDecimal(lot.poids_moyen_initial) : "—"} → ${lot.poids_moyen_final ? formatDecimal(lot.poids_moyen_final) : "—"} g`,
								pourcentage(lot.ecart_poids_pourcentage),
								lot.evacue ? (
									lot.evacue_le ? `Évacué le ${formatDate(lot.evacue_le)}` : "Évacué"
								) : (
									<span key={`${lot.id}-evac`} className="badge badge-amber">À faire</span>
								),
								<DetailIconLink
									key={`${lot.id}-actions`}
									href={`/production/grossissement/${lot.id}`}
									label={`Ouvrir la fiche du lot de grossissement ${lot.code}`}
								/>,
							])}
						/>
					) : (
						!error && (
							<p className="list-empty-state">
								{filtreActif ? "Aucun lot ne correspond aux filtres ou à la recherche." : "Aucun lot clôturé pour le moment."}
							</p>
						)
					)}

					<Pagination
						currentPage={currentPage}
						totalPages={totalPages}
						totalItems={filteredLots.length}
						startItem={startItem}
						endItem={endItem}
						onPageChange={goToPage}
					/>
				</section>
			</div>
		</div>
	);
}
