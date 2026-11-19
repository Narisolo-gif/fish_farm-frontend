"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouteur } from "@/lib/useRouteur";
import { Button } from "@/components/ui";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { todayIso } from "@/lib/formatters";
import {
	createStock,
	getStockFormOptions,
	type FinaliteStock,
	type StockBassin,
	type StockLot,
	type StockTreatment,
} from "@/app/features/production/stocks/services/stockApi";
import {
	dateMinimale,
	justificationRequise,
	referenceEffectif,
} from "@/app/features/production/stocks/stock.logic";
import { Squelette } from "@/components/Chargement";

const CHAMPS_AFFICHES = ["id_lot", "id_bassin", "finalite", "date_mise_en_stock", "hapas", "justification_ecart", "observation"];

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

function formatDate(date: string) {
	const [annee, mois, jour] = date.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : date;
}

/** Traitement clôturé du lot, s'il existe. */
function traitementCloture(lot: StockLot, treatments: StockTreatment[]) {
	return treatments.find((item) => item.id_lot === lot.id && item.statut === "CLOTUREE") ?? null;
}

/**
 * Mise en stock (guide § 4.3) : un lot sans traitement, ou dont le traitement est clôturé.
 * Pas de modification ni de suppression ensuite.
 */
export function StockForm({ initialLotId }: { initialLotId?: string } = {}) {
	const router = useRouteur();
	const [lots, setLots] = useState<StockLot[]>([]);
	const [basins, setBasins] = useState<StockBassin[]>([]);
	const [treatments, setTreatments] = useState<StockTreatment[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [lotId, setLotId] = useState(initialLotId ?? "");
	const [basinId, setBasinId] = useState("");
	const [finalite, setFinalite] = useState<FinaliteStock | "">("");
	const [dateMiseEnStock, setDateMiseEnStock] = useState(todayIso);
	const [hapaEffectifs, setHapaEffectifs] = useState<Record<number, string>>({});
	const [justification, setJustification] = useState("");
	const [observation, setObservation] = useState("");
	const [errors, setErrors] = useState<string[]>([]);
	const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
	const [isSubmitting, setIsSubmitting] = useState(false);

	useEffect(() => {
		let isActive = true;
		getStockFormOptions()
			.then((options) => {
				if (isActive) {
					setLots(options.lots);
					setBasins(options.basins);
					setTreatments(options.treatments);
				}
			})
			.catch((loadError: unknown) => {
				if (isActive) {
					setErrors([
						loadError instanceof Error ? loadError.message : "Impossible de charger les lots et bassins disponibles.",
					]);
				}
			})
			.finally(() => {
				if (isActive) setIsLoading(false);
			});
		return () => {
			isActive = false;
		};
	}, []);

	// Lot éligible : sans traitement (stade « Créé »), ou traitement clôturé avec un effectif final positif.
	const eligibleLots = useMemo(
		() =>
			lots.filter((lot) => {
				const traitement = traitementCloture(lot, treatments);
				if (traitement) {
					return lot.stade === "EN_TRAITEMENT" && (traitement.effectif_final ?? 0) > 0;
				}
				return lot.stade === "CREEE" && referenceEffectif(lot, null) !== null;
			}),
		[lots, treatments],
	);
	const selectedLot = eligibleLots.find((lot) => String(lot.id) === lotId);
	const selectedTreatment = selectedLot ? traitementCloture(selectedLot, treatments) : null;
	const reference = selectedLot ? referenceEffectif(selectedLot, selectedTreatment) : null;
	const dateMin = dateMinimale(selectedTreatment);
	const lotDemandeIndisponible = !isLoading && Boolean(initialLotId) && lotId === initialLotId && !selectedLot;

	const selectedBasin = basins.find((basin) => String(basin.id) === basinId);
	const activeHapas = selectedBasin?.hapas.filter((hapa) => hapa.actif && hapa.statut === "ACTIF") ?? [];
	const hapaLines = activeHapas.flatMap((hapa) => {
		const quantity = hapaEffectifs[hapa.id]?.trim();
		return quantity ? [{ id_hapa: hapa.id, effectif_entrant: Number(quantity) }] : [];
	});
	const total = hapaLines.reduce((sum, line) => sum + line.effectif_entrant, 0);
	const depasse = reference !== null && total > reference;
	const ecartAJustifier = total > 0 && justificationRequise(total, reference);

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrors([]);
		setFieldErrors({});

		if (!selectedLot || !selectedBasin || !finalite || reference === null) {
			setErrors(["Sélectionnez un lot éligible, un bassin de stock et une finalité."]);
			return;
		}
		if (hapaLines.length === 0 || hapaLines.some((line) => !Number.isInteger(line.effectif_entrant) || line.effectif_entrant <= 0)) {
			setFieldErrors({ hapas: ["Saisissez un effectif entier positif pour au moins un hapa."] });
			return;
		}
		if (depasse) {
			setFieldErrors({ hapas: [`L'effectif entrant ne peut pas dépasser l'effectif de référence (${reference.toLocaleString("fr-FR")}).`] });
			return;
		}
		if (ecartAJustifier && !justification.trim()) {
			setFieldErrors({ justification_ecart: ["Une justification est obligatoire en cas d'écart avec l'effectif de référence."] });
			return;
		}

		setIsSubmitting(true);
		createStock({
			id_lot: selectedLot.id,
			id_bassin: selectedBasin.id,
			finalite,
			date_mise_en_stock: dateMiseEnStock,
			justification_ecart: justification.trim(),
			observation: observation.trim(),
			hapas: hapaLines,
		})
			.then(() => router.push("/production/stock"))
			.catch((submitError: unknown) => {
				if (submitError instanceof ApiError) {
					setFieldErrors(submitError.fieldErrors);
					setErrors(messagesHorsChamps(submitError, CHAMPS_AFFICHES));
				} else {
					setErrors(["Impossible d'enregistrer la mise en stock."]);
				}
			})
			.finally(() => setIsSubmitting(false));
	}

	return (
		<form className="form-card wide" onSubmit={handleSubmit}>
			{errors.map((texte) => (
				<p key={texte} className="form-error" role="alert">{texte}</p>
			))}
			{isLoading ? (
				<Squelette variante="formulaire" label="Chargement des lots et bassins disponibles…" />
			) : (
				<>
					{lotDemandeIndisponible && (
						<p className="form-error" role="alert">
							Ce lot ne peut pas être mis en stock : il est déjà en stock, ou son traitement n&apos;est pas clôturé.
						</p>
					)}
					<div className="form-grid stock-details-grid">
						<label>
							Lot
							<select
								value={selectedLot ? lotId : ""}
								onChange={(event) => {
									setLotId(event.target.value);
									setJustification("");
									setHapaEffectifs({});
									setDateMiseEnStock(todayIso());
								}}
								required
							>
								<option value="" disabled>Sélectionner un lot</option>
								{eligibleLots.map((lot) => (
									<option key={lot.id} value={lot.id}>{lot.reference}</option>
								))}
							</select>
							<FieldError messages={fieldErrors.id_lot} />
						</label>
						<label>
							Bassin de stock
							<select
								value={basinId}
								onChange={(event) => {
									setBasinId(event.target.value);
									setHapaEffectifs({});
								}}
								required
							>
								<option value="" disabled>Sélectionner un bassin actif</option>
								{basins.map((basin) => (
									<option key={basin.id} value={basin.id}>{basin.reference}</option>
								))}
							</select>
							<FieldError messages={fieldErrors.id_bassin} />
						</label>
						<label>
							Finalité
							<select
								value={finalite}
								onChange={(event) => setFinalite(event.target.value as FinaliteStock)}
								required
							>
								<option value="" disabled>Sélectionner la finalité</option>
								<option value="GROSSISSEMENT">Grossissement</option>
								<option value="VENTE">Vente</option>
							</select>
							<FieldError messages={fieldErrors.finalite} />
						</label>
						<label>
							Date de mise en stock
							<input
								type="date"
								value={dateMiseEnStock}
								min={dateMin ?? undefined}
								max={todayIso()}
								onChange={(event) => setDateMiseEnStock(event.target.value)}
								required
							/>
							{dateMin && <small className="field-hint">Au plus tôt le {formatDate(dateMin)}, date de clôture du traitement.</small>}
							<FieldError messages={fieldErrors.date_mise_en_stock} />
						</label>
					</div>

					{selectedLot && reference !== null && (
						<p className="helper-text" role="status">
							Effectif de référence : <strong>{reference.toLocaleString("fr-FR")}</strong>
							{selectedTreatment ? " (effectif final du traitement)." : " (quantité initiale du lot, sans traitement)."}
							{" "}L&apos;effectif entrant ne peut pas le dépasser ; tout écart doit être justifié.
						</p>
					)}

					{selectedBasin && activeHapas.length === 0 && (
						<p className="form-error" role="alert">Aucun hapa actif dans ce bassin : créez d&apos;abord des hapas.</p>
					)}
					{activeHapas.length > 0 && (
						<fieldset className="stock-hapas-section">
							<legend>Effectif entrant par hapa</legend>
							<div className="stock-hapas-grid">
								{activeHapas.map((hapa) => (
									<label key={hapa.id}>
										{hapa.nom}
										<input
											type="number"
											min="1"
											step="1"
											value={hapaEffectifs[hapa.id] ?? ""}
											onChange={(event) =>
												setHapaEffectifs((current) => ({ ...current, [hapa.id]: event.target.value }))
											}
										/>
									</label>
								))}
								<label className="stock-total-field">
									Effectif entrant total
									<input type="text" value={total > 0 ? total.toLocaleString("fr-FR") : ""} readOnly disabled aria-live="polite" />
								</label>
							</div>
							{depasse && reference !== null && (
								<small className="form-error">Dépasse l&apos;effectif de référence ({reference.toLocaleString("fr-FR")}).</small>
							)}
							<FieldError messages={fieldErrors.hapas} />
						</fieldset>
					)}

					{ecartAJustifier && !depasse && reference !== null && (
						<label>
							Justification de l&apos;écart ({(total - reference).toLocaleString("fr-FR")})
							<textarea value={justification} onChange={(event) => setJustification(event.target.value)} required />
							<FieldError messages={fieldErrors.justification_ecart} />
						</label>
					)}

					<label>
						Observation
						<textarea
							rows={3}
							value={observation}
							onChange={(event) => setObservation(event.target.value)}
							placeholder="Ajouter une observation"
						/>
						<FieldError messages={fieldErrors.observation} />
					</label>
				</>
			)}
			{!isLoading && eligibleLots.length === 0 && errors.length === 0 && (
				<p className="list-empty-state">Aucun lot n&apos;est actuellement éligible à une mise en stock.</p>
			)}
			{!isLoading && basins.length === 0 && errors.length === 0 && (
				<p className="list-empty-state">Aucun bassin actif de catégorie Stocks n&apos;est disponible.</p>
			)}
			<div className="form-actions">
				<Button variant="ghost" href="/production/stock">Annuler</Button>
				<button
					className="button button-primary"
					type="submit"
					disabled={isLoading || isSubmitting || !selectedLot || activeHapas.length === 0 || depasse}
				>
					{isSubmitting ? "Enregistrement..." : "Mettre en stock"}
				</button>
			</div>
		</form>
	);
}
