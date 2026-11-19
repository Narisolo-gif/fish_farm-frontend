"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { SectionHeading } from "@/components/ui";
import { Pagination } from "@/components/Pagination";
import { usePagination } from "@/app/hooks/usePagination";
import { ApiError } from "@/lib/apiErrors";
import { useCan } from "@/lib/currentUser";
import { EnvironnementParametersForm } from "@/app/features/production/shared/environnement/components/EnvironnementParametersForm";
import { EnvironmentalParametersTable } from "@/app/features/production/shared/environnement/components/EnvironmentalParametersTable";
import {
	creerMesure,
	getBassinsEnvironnement,
	getDernieresMesures,
	getMesures,
	modifierMesure,
	supprimerMesure,
} from "@/app/features/production/shared/environnement/services/environnementApi";
import type {
	EnvironmentalBasin,
	EnvironmentalMeasurement,
	EnvironmentalMeasurementInput,
} from "@/app/features/production/shared/environnement/types/environment.types";

const measurementsPerPage = 5;

function messageErreur(error: unknown, defaut: string) {
	if (error instanceof ApiError) {
		const textes = [error.generalMessage, ...Object.values(error.fieldErrors).flat()].filter(Boolean);
		return textes.length ? textes.join(" ") : error.message;
	}
	return error instanceof Error ? error.message : defaut;
}

/**
 * Section des paramètres environnementaux.
 *
 * - Sans `basinId` : filtre interne par bassin (comportement historique).
 * - Avec `basinId` : le bassin est imposé par la page parente (`null` = aucun bassin),
 *   le filtre par bassin est remplacé par un filtre par date de prélèvement.
 *
 * Droits (matrice `environnement`) : lecture pour tous ; saisie A, D, E ;
 * modification et suppression A, D.
 */
export function EnvironmentalParametersSection({
	className = "ecloserie-section",
	basinCategory,
	basinId,
	initialFormOpen = false,
	onCancel,
}: {
	className?: string;
	basinCategory?: EnvironmentalBasin["categorie"];
	basinId?: number | null;
	initialFormOpen?: boolean;
	onCancel?: () => void;
}) {
	const isBasinControlled = basinId !== undefined;
	const dateFilterId = useId();
	const peutSaisir = useCan("environnement", "create");
	const peutModifier = useCan("environnement", "partial_update");
	const peutSupprimer = useCan("environnement", "destroy");

	const [basins, setBasins] = useState<EnvironmentalBasin[]>([]);
	const [measurements, setMeasurements] = useState<EnvironmentalMeasurement[]>([]);
	const [selectedBasinId, setSelectedBasinId] = useState("all");
	const [selectedDate, setSelectedDate] = useState("");
	const [isFormOpen, setIsFormOpen] = useState(initialFormOpen);
	const [edition, setEdition] = useState<EnvironmentalMeasurement | null>(null);
	const [suppression, setSuppression] = useState<EnvironmentalMeasurement | null>(null);
	const [isLoadingMeasurements, setIsLoadingMeasurements] = useState(true);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [reloadVersion, setReloadVersion] = useState(0);
	const [basinsError, setBasinsError] = useState("");
	const [measurementsError, setMeasurementsError] = useState("");
	const [submitError, setSubmitError] = useState("");
	const [successMessage, setSuccessMessage] = useState("");
	const [lastBasinId, setLastBasinId] = useState(basinId);

	// Changement de bassin imposé par la page : on repart d'un état propre.
	if (lastBasinId !== basinId) {
		setLastBasinId(basinId);
		setSelectedDate("");
		setSuccessMessage("");
		setSubmitError("");
		setEdition(null);
	}

	const activeBasins = useMemo(
		() => basins.filter((basin) => basin.statut === "ACTIF" && (!basinCategory || basin.categorie === basinCategory)),
		[basinCategory, basins],
	);
	const formBasins = useMemo(
		() => (isBasinControlled ? activeBasins.filter((basin) => basin.id === basinId) : activeBasins),
		[activeBasins, basinId, isBasinControlled],
	);

	useEffect(() => {
		let isActive = true;
		getBassinsEnvironnement()
			.then((loaded) => {
				if (isActive) setBasins(loaded);
			})
			.catch((loadError: unknown) => {
				if (isActive) setBasinsError(messageErreur(loadError, "Impossible de charger la liste des bassins."));
			});
		return () => {
			isActive = false;
		};
	}, []);

	useEffect(() => {
		let isActive = true;

		async function loadMeasurements() {
			if (isBasinControlled && basinId === null) {
				setMeasurements([]);
				setMeasurementsError("");
				setIsLoadingMeasurements(false);
				return;
			}

			setIsLoadingMeasurements(true);
			setMeasurementsError("");

			try {
				const results = isBasinControlled
					? await getMesures({ bassin: basinId })
					: selectedBasinId === "all"
						? await getDernieresMesures()
						: await getMesures({ bassin: Number(selectedBasinId) });

				if (!isActive) return;

				if (isBasinControlled) {
					setMeasurements(
						[...results].sort((first, second) => second.date_heure_prelevement.localeCompare(first.date_heure_prelevement)),
					);
					return;
				}

				const filteredResults = basinCategory
					? results.filter((measurement) => activeBasins.some((basin) => basin.id === measurement.bassin))
					: results;
				setMeasurements(selectedBasinId === "all" ? filteredResults : filteredResults.slice(0, 1));
			} catch (loadError) {
				if (isActive) {
					setMeasurements([]);
					setMeasurementsError(messageErreur(loadError, "Impossible de charger les paramètres environnementaux."));
				}
			} finally {
				if (isActive) setIsLoadingMeasurements(false);
			}
		}

		void Promise.resolve().then(loadMeasurements);

		return () => {
			isActive = false;
		};
	}, [activeBasins, basinCategory, basinId, isBasinControlled, reloadVersion, selectedBasinId]);

	const displayedMeasurements =
		isBasinControlled && selectedDate
			? measurements.filter((measurement) => getLocalDate(measurement.date_heure_prelevement) === selectedDate)
			: measurements;
	const { items: visibleMeasurements, currentPage, totalPages, goToPage, startItem, endItem } = usePagination(
		displayedMeasurements,
		measurementsPerPage,
	);

	function fermerFormulaire() {
		setIsFormOpen(false);
		setEdition(null);
	}

	async function saveMeasurement(measurement: EnvironmentalMeasurementInput) {
		setIsSubmitting(true);
		setSubmitError("");
		setSuccessMessage("");

		try {
			if (edition) {
				await modifierMesure(edition.id, measurement);
			} else {
				await creerMesure(measurement);
				if (!isBasinControlled) setSelectedBasinId(String(measurement.bassin));
			}
			fermerFormulaire();
			setReloadVersion((version) => version + 1);
			setSuccessMessage(edition ? "Le prélèvement a été modifié." : "Le prélèvement environnemental a été enregistré.");
		} catch (saveError) {
			setSubmitError(messageErreur(saveError, "Impossible d'enregistrer le prélèvement environnemental."));
		} finally {
			setIsSubmitting(false);
		}
	}

	async function confirmerSuppression() {
		if (!suppression) return;
		setIsSubmitting(true);
		setSubmitError("");
		try {
			await supprimerMesure(suppression.id);
			setSuppression(null);
			setReloadVersion((version) => version + 1);
			setSuccessMessage("Le prélèvement a été supprimé.");
		} catch (deleteError) {
			setSubmitError(messageErreur(deleteError, "Impossible de supprimer le prélèvement."));
			setSuppression(null);
		} finally {
			setIsSubmitting(false);
		}
	}

	const canAddMeasurement = formBasins.length > 0;
	const formulaireOuvert = isFormOpen || edition !== null;

	return (
		<section id="environment" className={className} aria-label="Paramètres environnementaux">
			<SectionHeading
				title="Paramètres environnementaux"
				action={
					peutSaisir ? (
						<button
							className="button button-primary"
							type="button"
							aria-expanded={formulaireOuvert}
							disabled={!formulaireOuvert && !canAddMeasurement}
							title={!canAddMeasurement ? "Aucun bassin actif disponible pour un relevé" : undefined}
							onClick={() => {
								setSubmitError("");
								if (formulaireOuvert) fermerFormulaire();
								else setIsFormOpen(true);
							}}
						>
							{formulaireOuvert ? "Annuler" : "Mise à jour paramètre"}
						</button>
					) : undefined
				}
			/>

			{basinsError && <p className="form-error" role="alert">{basinsError}</p>}
			{measurementsError && <p className="form-error" role="alert">{measurementsError}</p>}
			{submitError && <p className="form-error" role="alert">{submitError}</p>}
			{successMessage && <p className="form-success" role="status">{successMessage}</p>}

			<div className="list-content">
				{isBasinControlled ? (
					<div className="list-toolbar">
						<div className="date-filter">
							<label htmlFor={dateFilterId}>Date du prélèvement</label>
							<input
								id={dateFilterId}
								type="date"
								value={selectedDate}
								max={getLocalDate(new Date().toISOString())}
								onChange={(event) => setSelectedDate(event.target.value)}
								disabled={basinId === null}
							/>
							{selectedDate && (
								<button className="filter-clear" type="button" onClick={() => setSelectedDate("")} aria-label="Effacer le filtre de date">
									Effacer
								</button>
							)}
						</div>
						<span className="list-result-count" aria-live="polite">
							{displayedMeasurements.length} relevé{displayedMeasurements.length > 1 ? "s" : ""}
							{selectedDate ? ` le ${new Date(`${selectedDate}T00:00:00`).toLocaleDateString("fr-FR")}` : ""}
						</span>
					</div>
				) : (
					<label className="reproduction-control environment-basin-filter">
						<span>Filtrer par bassin</span>
						<select
							value={selectedBasinId}
							onChange={(event) => setSelectedBasinId(event.target.value)}
							disabled={activeBasins.length === 0}
						>
							<option value="all">Tous les bassins</option>
							{activeBasins.map((basin) => (
								<option key={basin.id} value={basin.id}>{basin.reference}</option>
							))}
						</select>
					</label>
				)}

				{formulaireOuvert && (
					<EnvironnementParametersForm
						key={edition?.id ?? "nouveau"}
						basins={edition ? basins : formBasins}
						initialBasinId={isBasinControlled ? String(basinId ?? "") : selectedBasinId}
						mesure={edition}
						isSubmitting={isSubmitting}
						onCancel={() => {
							const etaitEdition = edition !== null;
							fermerFormulaire();
							if (!etaitEdition) onCancel?.();
						}}
						onSubmit={saveMeasurement}
					/>
				)}

				{isLoadingMeasurements ? (
					<p className="list-empty-state" role="status">Chargement des relevés environnementaux...</p>
				) : displayedMeasurements.length > 0 ? (
					<>
						<EnvironmentalParametersTable
							measurements={isBasinControlled ? visibleMeasurements : displayedMeasurements}
							basins={basins}
							onEdit={
								peutModifier
									? (measurement) => {
											setSubmitError("");
											setSuccessMessage("");
											setIsFormOpen(false);
											setEdition(measurement);
										}
									: undefined
							}
							onDelete={peutSupprimer ? (measurement) => setSuppression(measurement) : undefined}
						/>
						{isBasinControlled && (
							<Pagination
								currentPage={currentPage}
								totalPages={totalPages}
								totalItems={displayedMeasurements.length}
								startItem={startItem}
								endItem={endItem}
								onPageChange={goToPage}
							/>
						)}
					</>
				) : !measurementsError ? (
					<p className="list-empty-state">
						{isBasinControlled && selectedDate
							? "Aucun prélèvement environnemental à cette date pour ce bassin."
							: "Aucun prélèvement environnemental enregistré pour ce filtre."}
					</p>
				) : null}
			</div>

			{suppression && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isSubmitting && setSuppression(null)}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="suppression-mesure-title"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="suppression-mesure-title">Supprimer le prélèvement ?</h2>
						<p className="helper-text">
							Prélèvement du{" "}
							{new Date(suppression.date_heure_prelevement).toLocaleString("fr-FR", {
								timeZone: "Indian/Antananarivo",
								dateStyle: "short",
								timeStyle: "short",
							})}{" "}
							({basins.find((basin) => basin.id === suppression.bassin)?.reference ?? `bassin ${suppression.bassin}`}). La
							suppression est définitive.
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setSuppression(null)} disabled={isSubmitting}>
								Annuler
							</button>
							<button className="button button-danger" type="button" onClick={() => void confirmerSuppression()} disabled={isSubmitting}>
								{isSubmitting ? "Suppression..." : "Supprimer"}
							</button>
						</div>
					</div>
				</div>
			)}
		</section>
	);
}

function getLocalDate(isoDateTime: string) {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "Indian/Antananarivo",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(new Date(isoDateTime));
}
