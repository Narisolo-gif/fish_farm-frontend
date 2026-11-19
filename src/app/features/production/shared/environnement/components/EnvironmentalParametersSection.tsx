"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { SectionHeading } from "@/components/ui";
import { Pagination } from "@/components/Pagination";
import { usePagination } from "@/app/hooks/usePagination";
import { ApiError } from "@/lib/apiErrors";
import { useCan } from "@/lib/currentUser";
import { todayIso } from "@/lib/formatters";
import { EnvironnementParametersForm } from "@/app/features/production/shared/environnement/components/EnvironnementParametersForm";
import { EnvironmentalParametersTable } from "@/app/features/production/shared/environnement/components/EnvironmentalParametersTable";
import { historiqueMesures } from "@/app/features/production/shared/environnement/environnement.logic";
import {
	creerMesure,
	getBassinsEnvironnement,
	getMesures,
	modifierMesure,
	supprimerMesure,
} from "@/app/features/production/shared/environnement/services/environnementApi";
import type {
	EnvironmentalBasin,
	EnvironmentalMeasurement,
	EnvironmentalMeasurementInput,
} from "@/app/features/production/shared/environnement/types/environment.types";
import { Squelette } from "@/components/Chargement";

const measurementsPerPage = 10;

function messageErreur(error: unknown, defaut: string) {
	if (error instanceof ApiError) {
		const textes = [error.generalMessage, ...Object.values(error.fieldErrors).flat()].filter(Boolean);
		return textes.length ? textes.join(" ") : error.message;
	}
	return error instanceof Error ? error.message : defaut;
}

/**
 * Paramètres environnementaux, en deux modes :
 *
 * - **Bassin imposé** (`basinId` fourni, fiches de lot et reproduction) : seulement les mesures
 *   du bassin de l'opération (`null` = aucun bassin), filtre par date.
 * - **Historique global** (`basinId` absent, page `/environnement`) : toutes les mesures,
 *   filtres par bassin et par date.
 *
 * Droits (matrice `environnement`) : lecture pour tous ; saisie A, D, E (si `saisie`) ;
 * modification et suppression A, D.
 */
export function EnvironmentalParametersSection({
	className = "ecloserie-section",
	basinId,
	saisie = true,
	initialFormOpen = false,
	onCancel,
}: {
	className?: string;
	basinId?: number | null;
	/** Bouton de saisie proposé (masqué sur l'historique global). */
	saisie?: boolean;
	initialFormOpen?: boolean;
	onCancel?: () => void;
}) {
	const isBasinControlled = basinId !== undefined;
	const dateFilterId = useId();
	const peutSaisir = useCan("environnement", "create") && saisie;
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

	// Saisie : seulement sur un bassin actif ; le bassin de l'opération quand il est imposé.
	const formBasins = useMemo(
		() =>
			basins.filter(
				(basin) =>
					basin.statut === "ACTIF" &&
					(!isBasinControlled || basin.id === basinId) &&
					(isBasinControlled || selectedBasinId === "all" || String(basin.id) === selectedBasinId),
			),
		[basinId, basins, isBasinControlled, selectedBasinId],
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

	const bassinAffiche = isBasinControlled ? basinId : selectedBasinId === "all" ? undefined : Number(selectedBasinId);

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
				const results = await getMesures({ bassin: bassinAffiche });
				if (isActive) setMeasurements(results);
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
	}, [bassinAffiche, basinId, isBasinControlled, reloadVersion]);

	const displayedMeasurements = historiqueMesures(measurements, selectedDate);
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
			setReloadVersion((version) => version + 1);
			setSuccessMessage("Le prélèvement a été supprimé.");
		} catch (deleteError) {
			setSubmitError(messageErreur(deleteError, "Impossible de supprimer le prélèvement."));
		} finally {
			setSuppression(null);
			setIsSubmitting(false);
		}
	}

	const canAddMeasurement = formBasins.length > 0;
	const formulaireOuvert = isFormOpen || edition !== null;
	const nombre = displayedMeasurements.length;

	return (
		<section id="environment" className={className} aria-label="Paramètres environnementaux">
			<SectionHeading
				title={isBasinControlled ? "Paramètres environnementaux du bassin" : "Paramètres environnementaux"}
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
							{formulaireOuvert ? "Annuler" : "+ Nouveau prélèvement"}
						</button>
					) : undefined
				}
			/>

			{basinsError && <p className="form-error" role="alert">{basinsError}</p>}
			{measurementsError && <p className="form-error" role="alert">{measurementsError}</p>}
			{submitError && <p className="form-error" role="alert">{submitError}</p>}
			{successMessage && <p className="form-success" role="status">{successMessage}</p>}

			<div className="list-content">
				<div className="list-toolbar lots-toolbar">
					{!isBasinControlled && (
						<label className="journal-filter">
							<span>Bassin</span>
							<select
								value={selectedBasinId}
								onChange={(event) => {
									setSelectedBasinId(event.target.value);
									goToPage(1);
								}}
							>
								<option value="all">Tous les bassins</option>
								{basins.map((basin) => (
									<option key={basin.id} value={basin.id}>
										{basin.reference}
										{basin.statut !== "ACTIF" ? " (inactif)" : ""}
									</option>
								))}
							</select>
						</label>
					)}
					<label className="journal-filter" htmlFor={dateFilterId}>
						<span>Date du prélèvement</span>
						<input
							id={dateFilterId}
							type="date"
							value={selectedDate}
							max={todayIso()}
							onChange={(event) => {
								setSelectedDate(event.target.value);
								goToPage(1);
							}}
							disabled={isBasinControlled && basinId === null}
						/>
					</label>
					{selectedDate && (
						<button className="filter-clear" type="button" onClick={() => setSelectedDate("")} aria-label="Effacer le filtre de date">
							Effacer
						</button>
					)}
					<span className="list-result-count" aria-live="polite">
						{nombre} relevé{nombre > 1 ? "s" : ""}
					</span>
				</div>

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
					<Squelette variante="section" label="Chargement des relevés environnementaux…" />
				) : nombre > 0 ? (
					<>
						<EnvironmentalParametersTable
							measurements={visibleMeasurements}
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
						<Pagination
							currentPage={currentPage}
							totalPages={totalPages}
							totalItems={nombre}
							startItem={startItem}
							endItem={endItem}
							onPageChange={goToPage}
						/>
					</>
				) : !measurementsError ? (
					<p className="list-empty-state">
						{isBasinControlled && basinId === null
							? "Aucun bassin sélectionné."
							: selectedDate
								? "Aucun prélèvement à cette date."
								: "Aucun prélèvement environnemental enregistré."}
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
