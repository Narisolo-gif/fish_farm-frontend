"use client";

import { useCallback, useEffect, useState } from "react";
import { ActionIcon } from "@/components/ActionIcon";
import { Button } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { ListSearch } from "@/components/ListSearch";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { usePagination } from "@/app/hooks/usePagination";
import { ApiError } from "@/lib/apiErrors";
import { useCan } from "@/lib/currentUser";
import { matchesSearch } from "@/lib/search";
import { ProvendeForm, TYPE_PROVENDE_LABELS } from "@/app/features/production/shared/provende-ui/components/ProvendeForm";
import {
	getProvendes,
	getTypesProvende,
	modifierProvende,
	supprimerProvende,
} from "@/app/features/production/shared/provende-ui/services/provendeApi";
import type { Provende, TypeProvende } from "@/app/features/production/shared/provende-ui/types/provende.types";
import { Squelette } from "@/components/Chargement";

const rowsPerPage = 10;

function formatDate(value: string) {
	const [annee, mois, jour] = value.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : value;
}

/**
 * Provenderies : catalogue des provendes (types et références). Le backend ne tient pas de stock
 * de provende ; les quantités distribuées sont dans les journaux de consommation des fiches.
 * Écran réservé à A et D (`provendes.create`).
 */
export default function ProvenderiesPage() {
	const [provendes, setProvendes] = useState<Provende[]>([]);
	const [types, setTypes] = useState<TypeProvende[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [message, setMessage] = useState("");
	const [actionError, setActionError] = useState("");
	const [search, setSearch] = useState("");
	const [typeFiltre, setTypeFiltre] = useState("");
	const [edition, setEdition] = useState<Provende | null>(null);
	const [suppression, setSuppression] = useState<Provende | null>(null);
	const [isDeleting, setIsDeleting] = useState(false);

	const peutCreer = useCan("provendes", "create");
	const peutModifier = useCan("provendes", "partial_update");
	const peutSupprimer = useCan("provendes", "destroy");

	const charger = useCallback(async () => {
		try {
			const [listeProvendes, listeTypes] = await Promise.all([getProvendes(), getTypesProvende()]);
			setProvendes(listeProvendes);
			setTypes(listeTypes);
			setError("");
		} catch (loadError) {
			setError(loadError instanceof Error ? loadError.message : "Impossible de charger le catalogue des provendes.");
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		void Promise.resolve().then(charger);
	}, [charger]);

	const typeCode = new Map(types.map((type) => [type.id, type.type]));
	const filtrees = provendes
		.filter(
			(provende) =>
				(!typeFiltre || String(provende.type_provende) === typeFiltre) &&
				matchesSearch([provende.reference, provende.type_provende_libelle, provende.remarques, formatDate(provende.date_creation)], search),
		)
		.sort((a, b) => b.date_creation.localeCompare(a.date_creation) || a.reference.localeCompare(b.reference));
	const { items: visibles, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(filtrees, rowsPerPage);
	const avecActions = peutModifier || peutSupprimer;

	async function confirmerSuppression() {
		if (!suppression) return;
		setIsDeleting(true);
		setActionError("");
		try {
			await supprimerProvende(suppression.id);
			setMessage(`Provende ${suppression.reference} supprimée.`);
			await charger();
		} catch (deleteError) {
			setActionError(
				deleteError instanceof ApiError
					? deleteError.generalMessage || deleteError.message
					: "Impossible de supprimer la provende.",
			);
		} finally {
			setSuppression(null);
			setIsDeleting(false);
		}
	}

	return (
		<div className="page">
			<PageHeader
				eyebrow="Production"
				title="Provenderies"
				description="Catalogue des provendes utilisées dans les distributions. Les quantités distribuées sont dans les journaux des fiches."
				action={peutCreer ? <Button href="/provende/new">+ Nouvelle provende</Button> : undefined}
			/>
			{error && <p className="form-error" role="alert">{error}</p>}
			{message && <p className="form-success" role="status">{message}</p>}
			{actionError && <p className="form-error" role="alert">{actionError}</p>}

			{edition && (
				<ProvendeForm
					key={edition.id}
					types={types}
					provende={edition}
					onCancel={() => setEdition(null)}
					onSubmit={async (payload) => {
						await modifierProvende(edition.id, payload);
						setEdition(null);
						setMessage(`Provende ${payload.reference} modifiée.`);
						await charger();
					}}
				/>
			)}

			{isLoading ? (
				<Squelette variante="liste" label="Chargement du catalogue…" />
			) : (
				<div className="list-content">
					<div className="list-toolbar lots-toolbar">
						<ListSearch
							value={search}
							onChange={(value) => {
								setSearch(value);
								goToPage(1);
							}}
							placeholder="Référence, remarques..."
							label="Rechercher une provende"
						/>
						<label className="journal-filter">
							<span>Type</span>
							<select
								value={typeFiltre}
								onChange={(event) => {
									setTypeFiltre(event.target.value);
									goToPage(1);
								}}
							>
								<option value="">Tous</option>
								{types.map((type) => (
									<option key={type.id} value={type.id}>{TYPE_PROVENDE_LABELS[type.type] ?? type.type}</option>
								))}
							</select>
						</label>
						<span className="list-result-count">
							{filtrees.length} provende{filtrees.length > 1 ? "s" : ""}
						</span>
					</div>
					<section className="ecloserie-section" aria-label="Catalogue des provendes">
						{visibles.length > 0 ? (
							<DataTable
								className={`ecloserie-table${avecActions ? " table-with-actions" : ""}`}
								headers={["Référence", "Type", "Date de création", "Remarques", ...(avecActions ? ["Actions"] : [])]}
								rows={visibles.map((provende) => [
									<strong key={`${provende.id}-ref`}>{provende.reference}</strong>,
									provende.type_provende_libelle ||
										TYPE_PROVENDE_LABELS[typeCode.get(provende.type_provende) ?? ""] ||
										"—",
									formatDate(provende.date_creation),
									provende.remarques || "—",
									...(avecActions
										? [
												<div key={`${provende.id}-actions`} className="lot-actions">
													{peutModifier && (
														<button
															type="button"
															className="button button-ghost icon-button"
															onClick={() => {
																setMessage("");
																setActionError("");
																setEdition(provende);
															}}
															aria-label={`Modifier la provende ${provende.reference}`}
															title="Modifier"
														>
															<ActionIcon name="edit" />
														</button>
													)}
													{peutSupprimer && (
														<button
															type="button"
															className="button button-danger icon-button"
															onClick={() => {
																setMessage("");
																setActionError("");
																setSuppression(provende);
															}}
															aria-label={`Supprimer la provende ${provende.reference}`}
															title="Supprimer"
														>
															<ActionIcon name="delete" />
														</button>
													)}
												</div>,
											]
										: []),
								])}
							/>
						) : (
							!error && (
								<p className="list-empty-state">
									{provendes.length === 0 ? "Aucune provende dans le catalogue." : "Aucune provende ne correspond aux filtres."}
								</p>
							)
						)}
						<Pagination
							currentPage={currentPage}
							totalPages={totalPages}
							totalItems={filtrees.length}
							startItem={startItem}
							endItem={endItem}
							onPageChange={goToPage}
						/>
					</section>
				</div>
			)}

			{suppression && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isDeleting && setSuppression(null)}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="suppression-provende-title"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="suppression-provende-title">Supprimer la provende {suppression.reference} ?</h2>
						<p className="helper-text">
							La suppression est définitive. Elle est refusée si la provende est déjà utilisée (traitement, distribution).
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setSuppression(null)} disabled={isDeleting}>
								Annuler
							</button>
							<button className="button button-danger" type="button" onClick={() => void confirmerSuppression()} disabled={isDeleting}>
								{isDeleting ? "Suppression..." : "Supprimer"}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
