"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { DetailIconLink } from "@/components/DetailIconLink";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { useDebouncedValue } from "@/app/hooks/useDebouncedValue";
import { usePagination } from "@/app/hooks/usePagination";
import { useCan } from "@/lib/currentUser";
import { formatDecimal } from "@/lib/formatters";
import { matchesSearch } from "@/lib/search";
import { FiltresLotsBarre } from "@/app/features/production/grossissements/components/FiltresLotsBarre";
import {
	filtresLots,
	getLotsGrossissement,
	type FiltresLots,
} from "@/app/features/production/grossissements/services/grossissementApi";
import type { LotGrossissementRecord } from "@/app/features/production/grossissements/types/grossissement.types";
import { especeLabel } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import { Squelette } from "@/components/Chargement";

const rowsPerPage = 10;

function formatDate(value: string | null | undefined) {
	if (!value) return "—";
	const [annee, mois, jour] = value.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : value;
}

/** Suivi : lots en cours de grossissement ; chaque ligne ouvre la fiche (onglet Dashboard pour les courbes). */
export function GrossissementLotsList() {
	const [lots, setLots] = useState<LotGrossissementRecord[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search);
	const [filtres, setFiltres] = useState<FiltresLots>({ espece: "", date_min: "", date_max: "" });
	const peutSortir = useCan("lots_grossissement", "create");

	useEffect(() => {
		let isActive = true;
		getLotsGrossissement(filtresLots("ACTIF", filtres))
			.then((loaded) => {
				if (isActive) setLots(loaded);
			})
			.catch((loadError: unknown) => {
				if (isActive) setError(loadError instanceof Error ? loadError.message : "Impossible de charger les lots de grossissement.");
			})
			.finally(() => {
				if (isActive) setIsLoading(false);
			});
		return () => {
			isActive = false;
		};
	}, [filtres]);

	const filteredLots = lots.filter((lot) =>
		matchesSearch(
			[lot.code, lot.reference_lot_origine, lot.reference_bassin, especeLabel(lot.espece), formatDate(lot.date_mise_en_place)],
			debouncedSearch,
		),
	);
	const { items: visibleLots, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(filteredLots, rowsPerPage);
	const filtreActif = Object.values(filtres).some(Boolean) || debouncedSearch.trim() !== "";

	return (
		<div className="page">
			<PageHeader
				eyebrow="Production · Grossissement"
				title="Suivi des lots en cours"
				description="Lots en grossissement : poids moyen actuel et prochaine pesée. Les courbes sont dans l'onglet Dashboard de chaque fiche."
				action={peutSortir ? <Button href="/production/grossissement/nouveau">+ Sortir un lot du stock</Button> : undefined}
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
					libelleDates="Mise en place"
					labelRecherche="Rechercher dans les lots en cours"
					placeholder="Code, lot d'origine, bassin..."
					total={filteredLots.length}
				/>

				<section className="ecloserie-section" aria-label="Lots en cours">
					{isLoading ? (
						<Squelette variante="liste" label="Chargement des lots de grossissement…" />
					) : visibleLots.length > 0 ? (
						<DataTable
							className="ecloserie-table table-with-actions"
							headers={["Code", "Lot d'origine", "Bassin", "Espèce", "Mise en place", "Effectif initial", "Poids moyen actuel", "Prochaine pesée", "Actions"]}
							rows={visibleLots.map((lot) => [
								<strong key={`${lot.id}-code`}>{lot.code}</strong>,
								lot.reference_lot_origine,
								lot.reference_bassin,
								especeLabel(lot.espece),
								formatDate(lot.date_mise_en_place),
								lot.effectif_initial.toLocaleString("fr-FR"),
								lot.poids_moyen_actuel ? `${formatDecimal(lot.poids_moyen_actuel)} g` : "—",
								<span key={`${lot.id}-pesee`}>
									{formatDate(lot.prochaine_echeance_pesee)}{" "}
									{lot.pesee_en_retard && <span className="badge badge-amber">En retard</span>}
								</span>,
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
								{filtreActif ? "Aucun lot ne correspond aux filtres ou à la recherche." : "Aucun lot en cours de grossissement."}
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
