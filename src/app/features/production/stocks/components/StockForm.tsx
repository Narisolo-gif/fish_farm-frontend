"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouteur } from "@/lib/useRouteur";
import { Button } from "@/components/ui";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { formatDate, todayIso } from "@/lib/formatters";
import {
	createStock,
	getStockFormOptions,
	type DestinationHapa,
	type FinaliteStock,
	type StockBassin,
	type StockLot,
	type StockTreatment,
} from "@/app/features/production/stocks/services/stockApi";
import {
	dateMinimale,
	justificationRequise,
	referenceEffectif,
	resumeDestinations,
} from "@/app/features/production/stocks/stock.logic";
import { Squelette } from "@/components/Chargement";

const CHAMPS_AFFICHES = ["id_lot", "id_bassin", "date_mise_en_stock", "hapas", "justification_ecart", "observation"];

const DESTINATIONS: { valeur: DestinationHapa; libelle: string }[] = [
	{ valeur: "GROSSISSEMENT", libelle: "Grossissement" },
	{ valeur: "VENTE", libelle: "Vente" },
];

const FINALITE_LIBELLES: Record<FinaliteStock, string> = {
	GROSSISSEMENT: "Grossissement",
	VENTE: "Vente",
	MIXTE: "Mixte",
};

/** Conséquence de la finalité calculée, affichée sous le résumé. */
const FINALITE_EXPLICATIONS: Record<FinaliteStock, string> = {
	GROSSISSEMENT: "Le lot passe « En stock ». Tous les hapas partiront à la sortie vers le grossissement.",
	VENTE: "Pas de lot de grossissement ni de suivi biologique. Le lot restera en stock jusqu'à sa clôture manuelle.",
	MIXTE: "Le lot passe « En stock ». Seuls les hapas « Grossissement » partiront à la sortie vers le grossissement.",
};

function nombre(valeur: number) {
	return valeur.toLocaleString("fr-FR");
}

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

/** Traitement clôturé du lot, s'il existe. */
function traitementCloture(lot: StockLot, treatments: StockTreatment[]) {
	return treatments.find((item) => item.id_lot === lot.id && item.statut === "CLOTUREE") ?? null;
}

/**
 * Mise en stock (guide § 4.3) : un lot sans traitement, ou dont le traitement est clôturé.
 * Chaque hapa reçoit une destination (grossissement ou vente) ; la finalité du lot en est déduite.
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
	const [dateMiseEnStock, setDateMiseEnStock] = useState(todayIso);
	const [hapaEffectifs, setHapaEffectifs] = useState<Record<number, string>>({});
	const [hapaDestinations, setHapaDestinations] = useState<Record<number, DestinationHapa>>({});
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
		const destination = hapaDestinations[hapa.id] ?? "GROSSISSEMENT";
		return quantity ? [{ id_hapa: hapa.id, effectif_entrant: Number(quantity), destination }] : [];
	});
	const resume = resumeDestinations(hapaLines);
	const total = resume.total;
	const depasse = reference !== null && total > reference;
	const ecartAJustifier = total > 0 && justificationRequise(total, reference);

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrors([]);
		setFieldErrors({});

		if (!selectedLot || !selectedBasin || reference === null) {
			setErrors(["Sélectionnez un lot éligible et un bassin de stock."]);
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
									setHapaDestinations({});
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

					{selectedLot && reference !== null && activeHapas.length === 0 && (
						<p className="helper-text" role="status">
							Effectif de référence : <strong>{nombre(reference)}</strong>
							{selectedTreatment ? " (effectif final du traitement)." : " (quantité initiale du lot, sans traitement)."}
						</p>
					)}

					{selectedBasin && activeHapas.length === 0 && (
						<p className="form-error" role="alert">Aucun hapa actif dans ce bassin : créez d&apos;abord des hapas.</p>
					)}
					{activeHapas.length > 0 && (
						<fieldset className="stock-hapas-section">
							<legend>Effectif entrant et destination par hapa</legend>
							{selectedLot && reference !== null && (
								<p className="stock-hapas-reference">
									Effectif de référence ({selectedTreatment ? "fin de traitement" : "quantité initiale, sans traitement"}) :{" "}
									<strong>{nombre(reference)}</strong>
								</p>
							)}
							<table className="stock-destination-table">
								<thead>
									<tr>
										<th scope="col">Hapa</th>
										<th scope="col">Effectif entrant</th>
										<th scope="col">Destination</th>
									</tr>
								</thead>
								<tbody>
									{activeHapas.map((hapa) => {
										const destination = hapaDestinations[hapa.id] ?? "GROSSISSEMENT";
										return (
											<tr key={hapa.id}>
												<th scope="row">{hapa.nom}</th>
												<td>
													<input
														type="number"
														min="1"
														step="1"
														aria-label={`Effectif entrant du hapa ${hapa.nom}`}
														value={hapaEffectifs[hapa.id] ?? ""}
														onChange={(event) =>
															setHapaEffectifs((current) => ({ ...current, [hapa.id]: event.target.value }))
														}
													/>
												</td>
												<td>
													<div className="destination-toggle" role="group" aria-label={`Destination du hapa ${hapa.nom}`}>
														{DESTINATIONS.map((option) => (
															<button
																key={option.valeur}
																type="button"
																className={`destination-option is-${option.valeur.toLowerCase()}`}
																aria-pressed={destination === option.valeur}
																onClick={() =>
																	setHapaDestinations((current) => ({ ...current, [hapa.id]: option.valeur }))
																}
															>
																{option.libelle}
															</button>
														))}
													</div>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
							<p className="helper-text">Cliquez sur Grossissement ou Vente pour voir le résumé changer.</p>
							{depasse && reference !== null && (
								<small className="form-error">Dépasse l&apos;effectif de référence ({nombre(reference)}).</small>
							)}
							<FieldError messages={fieldErrors.hapas} />
						</fieldset>
					)}

					{activeHapas.length > 0 && (
						<>
							<div className="resume-cartes" aria-live="polite">
								<div className="resume-carte">
									<span>Total mis en stock</span>
									<strong>{nombre(resume.total)}</strong>
								</div>
								<div className="resume-carte is-grossissement">
									<span>Vers le grossissement (suivi biologique)</span>
									<strong>{nombre(resume.grossissement)}</strong>
								</div>
								<div className="resume-carte is-vente">
									<span>Pour la vente (stock temporaire, pas de suivi)</span>
									<strong>{nombre(resume.vente)}</strong>
								</div>
							</div>
							{resume.finalite && (
								<div className={`finalite-calculee is-${resume.finalite.toLowerCase()}`} role="status">
									<strong>Finalité du lot (calculée) : {FINALITE_LIBELLES[resume.finalite]}</strong>
									<p>{FINALITE_EXPLICATIONS[resume.finalite]}</p>
								</div>
							)}
						</>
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
					{isSubmitting ? "Enregistrement…" : "Enregistrer la mise en stock"}
				</button>
			</div>
		</form>
	);
}
