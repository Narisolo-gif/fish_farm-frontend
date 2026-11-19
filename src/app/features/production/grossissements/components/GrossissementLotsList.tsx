"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { DetailIconLink } from "@/components/DetailIconLink";
import { ListSearch } from "@/components/ListSearch";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { useDebouncedValue } from "@/app/hooks/useDebouncedValue";
import { usePagination } from "@/app/hooks/usePagination";
import { useCan } from "@/lib/currentUser";
import { formatDecimal } from "@/lib/formatters";
import { matchesSearch } from "@/lib/search";
import {
	filtresLots,
	getLotsGrossissement,
	type FiltresLots,
} from "@/app/features/production/grossissements/services/grossissementApi";
import type { LotGrossissementRecord } from "@/app/features/production/grossissements/types/grossissement.types";
import { ESPECE_LABELS, especeLabel } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";

const rowsPerPage = 10;

function formatDate(value: string | null | undefined) {
	if (!value) return "—";
	const [annee, mois, jour] = value.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : value;
}

function grammes(valeur: string | null | undefined) {
	return valeur ? `${formatDecimal(valeur)} g` : "—";
}

const PAGES = {
	ACTIF: {
		titre: "Suivi des lots en cours",
		description: "Lots en grossissement : poids moyen actuel et prochaine pesée.",
		vide: "Aucun lot en cours de grossissement.",
		recherche: "Rechercher dans les lots en cours",
	},
	CLOTURE: {
		titre: "Historique des lots clôturés",
		description: "Lots dont le cycle de grossissement est terminé.",
		vide: "Aucun lot clôturé pour le moment.",
		recherche: "Rechercher dans l'historique des lots clôturés",
	},
} as const;

/** Liste des lots de grossissement d'un statut : en cours (suivi) ou clôturés (historique). */
export function GrossissementLotsList({ statut }: { statut: "ACTIF" | "CLOTURE" }) {
	const page = PAGES[statut];
	const enCours = statut === "ACTIF";
	const [lots, setLots] = useState<LotGrossissementRecord[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search);
	const [filtres, setFiltres] = useState<FiltresLots>({ espece: "", date_min: "", date_max: "" });
	const peutSortir = useCan("lots_grossissement", "create");

	useEffect(() => {
		let isActive = true;
		getLotsGrossissement(filtresLots(statut, filtres))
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
	}, [statut, filtres]);

	function changerFiltre(champ: keyof FiltresLots, valeur: string) {
		setIsLoading(true);
		setError("");
		setFiltres((courant) => ({ ...courant, [champ]: valeur }));
		goToPage(1);
	}

	const filteredLots = lots.filter((lot) =>
		matchesSearch(
			[lot.code, lot.reference_lot_origine, lot.reference_bassin, especeLabel(lot.espece), formatDate(lot.date_mise_en_place)],
			debouncedSearch,
		),
	);
	const { items: visibleLots, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(filteredLots, rowsPerPage);
	const filtreActif = Object.values(filtres).some(Boolean) || debouncedSearch.trim() !== "";

	const headers = enCours
		? ["Code", "Lot d'origine", "Bassin", "Espèce", "Mise en place", "Effectif initial", "Poids moyen actuel", "Prochaine pesée", "Actions"]
		: ["Code", "Lot d'origine", "Bassin", "Espèce", "Mise en place", "Clôture", "Effectif initial → final", "Poids moyen final", "Évacuation", "Actions"];

	return (
		<div className="page">
			<PageHeader
				eyebrow="Production · Grossissement"
				title={page.titre}
				description={page.description}
				action={enCours && peutSortir ? <Button href="/production/grossissement/nouveau">+ Sortir un lot du stock</Button> : undefined}
			/>

			<div className="list-content">
				{error && <p className="form-error" role="alert">{error}</p>}
				<div className="list-toolbar lots-toolbar">
					<ListSearch
						value={search}
						onChange={(value) => {
							setSearch(value);
							goToPage(1);
						}}
						placeholder="Code, lot d'origine, bassin..."
						label={page.recherche}
					/>
					<label className="journal-filter">
						<span>Espèce</span>
						<select value={filtres.espece} onChange={(event) => changerFiltre("espece", event.target.value)}>
							<option value="">Toutes</option>
							{Object.entries(ESPECE_LABELS).map(([code, libelle]) => (
								<option key={code} value={code}>{libelle}</option>
							))}
						</select>
					</label>
					<label className="journal-filter">
						<span>Mise en place du</span>
						<input
							type="date"
							value={filtres.date_min}
							max={filtres.date_max || undefined}
							onChange={(event) => changerFiltre("date_min", event.target.value)}
						/>
					</label>
					<label className="journal-filter">
						<span>au</span>
						<input
							type="date"
							value={filtres.date_max}
							min={filtres.date_min || undefined}
							onChange={(event) => changerFiltre("date_max", event.target.value)}
						/>
					</label>
					<span className="list-result-count" aria-live="polite">
						{filteredLots.length} lot{filteredLots.length > 1 ? "s" : ""}
					</span>
				</div>

				<section className="ecloserie-section" aria-label={page.titre}>
					{isLoading ? (
						<p className="list-empty-state" role="status">Chargement des lots de grossissement…</p>
					) : visibleLots.length > 0 ? (
						<DataTable
							className="ecloserie-table table-with-actions"
							headers={headers}
							rows={visibleLots.map((lot) => [
								<strong key={`${lot.id}-code`}>{lot.code}</strong>,
								lot.reference_lot_origine,
								lot.reference_bassin,
								especeLabel(lot.espece),
								formatDate(lot.date_mise_en_place),
								...(enCours
									? [
											lot.effectif_initial.toLocaleString("fr-FR"),
											grammes(lot.poids_moyen_actuel),
											<span key={`${lot.id}-pesee`}>
												{formatDate(lot.prochaine_echeance_pesee)}{" "}
												{lot.pesee_en_retard && <span className="badge badge-amber">En retard</span>}
											</span>,
										]
									: [
											formatDate(lot.date_cloture),
											`${lot.effectif_initial.toLocaleString("fr-FR")} → ${lot.effectif_final?.toLocaleString("fr-FR") ?? "—"}`,
											grammes(lot.poids_moyen_final),
											lot.evacue_le ? (
												`Évacué le ${formatDate(lot.evacue_le)}`
											) : lot.evacuation_requise ? (
												<span key={`${lot.id}-evac`} className="badge badge-amber">À faire</span>
											) : (
												"—"
											),
										]),
								<DetailIconLink
									key={`${lot.id}-actions`}
									href={`/production/grossissement/${lot.id}`}
									label={`Ouvrir la fiche du lot de grossissement ${lot.code}`}
								/>,
							])}
						/>
					) : (
						!error && (
							<p className="list-empty-state">{filtreActif ? "Aucun lot ne correspond aux filtres ou à la recherche." : page.vide}</p>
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
