"use client";

import { type FormEvent, useMemo, useState } from "react";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import type { JournalHapa } from "@/app/features/production/shared/mortalite-ui/types/mortalite.types";
import {
	CorrectionPartielleError,
	corrigerConsommation,
	enregistrerPeriode,
} from "@/app/features/production/shared/provende-ui/services/provendeApi";
import {
	CLE_BASSIN,
	cleCible,
	erreurPeriode,
	formatGrammes,
	jourLocal,
	lignesPeriode,
	nombreJours,
	type GroupeSaisies,
} from "@/app/features/production/shared/provende-ui/provende.logic";
import {
	formatKg,
	getProvendeHapaMode,
	type CumulCible,
	type PeriodePayload,
	type Provende,
} from "@/app/features/production/shared/provende-ui/types/provende.types";
import { formatDate } from "@/lib/formatters";

/** Clés d'erreur 400 affichées sous un champ ; les autres vont dans la carte des quantités. */
const CHAMPS_AFFICHES = ["id_provende", "date_debut", "date_fin", "observation", "motif"] as const;

export function ConsommationProvendeForm({
	bassinId,
	bassinReference,
	bassinCategorie,
	hapas,
	cumul,
	provendes,
	correction,
	onSaved,
	onCancel,
}: {
	bassinId: number;
	bassinReference: string;
	bassinCategorie: string | null;
	/** Hapas actifs de l'opération : une ligne chacun (bassin de traitement ou de stock). */
	hapas: JournalHapa[];
	/** Cumul du bassin : donne le lot présent de chaque ligne. */
	cumul: CumulCible[];
	/** Provendes proposées (déjà filtrées selon la catégorie du bassin). */
	provendes: Provende[];
	/** Saisie à corriger (toutes ses lignes) : elle sera annulée puis la période ressaisie. */
	correction?: GroupeSaisies | null;
	onSaved: (message: string) => void;
	onCancel: () => void;
}) {
	const aujourdhui = jourLocal();
	const avecHapas = getProvendeHapaMode(bassinCategorie) === "required";
	const cibles = useMemo(
		() =>
			avecHapas
				? hapas.map((hapa) => ({ id_hapa: hapa.id as number | null, nom: hapa.nom }))
				: [{ id_hapa: null as number | null, nom: "Bassin entier" }],
		[avecHapas, hapas],
	);

	const [mode, setMode] = useState<"create" | "correct">(correction ? "correct" : "create");
	const [provendeId, setProvendeId] = useState(() => {
		if (correction) return String(correction.id_provende);
		return provendes.length === 1 ? String(provendes[0].id) : "";
	});
	const [dateDebut, setDateDebut] = useState(correction?.date_debut ?? aujourdhui);
	const [dateFin, setDateFin] = useState(correction?.date_fin ?? aujourdhui);
	const [saisies, setSaisies] = useState<Record<string, string>>(() =>
		correction
			? Object.fromEntries(correction.lignes.map((ligne) => [cleCible(ligne.id_hapa), String(ligne.quantite_g)]))
			: {},
	);
	const [observation, setObservation] = useState(correction?.observation ?? "");
	const [motif, setMotif] = useState("");

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState("");
	const [erreursServeur, setErreursServeur] = useState<string[]>([]);
	const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

	const selectedProvende = provendes.find((provende) => String(provende.id) === provendeId) ?? null;
	const jours = nombreJours(dateDebut, dateFin);
	const erreurDates = erreurPeriode(dateDebut, dateFin, aujourdhui);
	const resultat = lignesPeriode(cibles, saisies);
	const lotParCible = new Map(cumul.map((cible) => [cleCible(cible.id_hapa), cible]));

	function lotPresent(cle: string) {
		const cible = lotParCible.get(cle);
		if (!cible) return "—";
		if (cible.partage) return "Partagé par plusieurs lots";
		return cible.lot?.reference ?? "Aucun lot";
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError("");
		setErreursServeur([]);
		setFieldErrors({});

		if (!selectedProvende) {
			setError("Sélectionnez une provende.");
			return;
		}
		if (!dateDebut || !dateFin) {
			setError("Indiquez la date de début et la date de fin.");
			return;
		}
		if (erreurDates) {
			setError(erreurDates);
			return;
		}
		if (dateDebut < selectedProvende.date_creation) {
			setError(`La période ne peut pas commencer avant la création de la provende (${formatDate(selectedProvende.date_creation)}).`);
			return;
		}
		if (Object.keys(resultat.erreurs).length > 0) {
			setError("Corrigez les quantités signalées.");
			return;
		}
		if (resultat.lignes.length === 0) {
			setError(avecHapas ? "Indiquez la quantité donnée à au moins un hapa." : "Indiquez la quantité donnée au bassin.");
			return;
		}
		if (mode === "correct" && !motif.trim()) {
			setError("Le motif de correction est obligatoire.");
			return;
		}

		const payload: PeriodePayload = {
			id_bassin: bassinId,
			id_provende: selectedProvende.id,
			date_debut: dateDebut,
			date_fin: dateFin,
			lignes: resultat.lignes,
			...(observation.trim() ? { observation: observation.trim() } : {}),
		};

		setIsSubmitting(true);
		try {
			if (mode === "correct" && correction) {
				await corrigerConsommation(correction.ids, motif.trim(), payload);
				onSaved("Saisie corrigée : l'ancienne est annulée et la nouvelle période est enregistrée.");
			} else {
				const creees = await enregistrerPeriode(payload);
				onSaved(
					creees.length > 1
						? `Provende enregistrée pour ${creees.length} hapas.`
						: "Provende enregistrée.",
				);
			}
		} catch (submitError) {
			const apiError = submitError instanceof CorrectionPartielleError ? submitError.cause : submitError;
			if (submitError instanceof CorrectionPartielleError) {
				// L'annulation est faite : la suite est une simple saisie.
				setMode("create");
				setError(submitError.message);
			}
			if (apiError instanceof ApiError) {
				setFieldErrors(apiError.fieldErrors);
				setErreursServeur(messagesHorsChamps(apiError, CHAMPS_AFFICHES));
			} else if (!(submitError instanceof CorrectionPartielleError)) {
				setError(submitError instanceof Error ? submitError.message : "Impossible d'enregistrer la saisie.");
			}
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<form className="provende-periode-form" onSubmit={handleSubmit} noValidate>
			<h3>{mode === "correct" ? "Corriger la saisie de provende" : "Saisir la provende donnée sur une période"}</h3>
			<p className="helper-text">
				{mode === "correct"
					? "Une saisie enregistrée n'est pas modifiable : elle sera annulée avec le motif ci-dessous, puis la période corrigée sera enregistrée."
					: avecHapas
						? "Une seule saisie pour plusieurs jours, au lieu d'une saisie à chaque distribution."
						: "Le bassin n'a pas de hapa : une seule quantité pour tout le bassin."}
			</p>

			<div className="form-card wide">
				{avecHapas && <h4>Commun à tous les hapas</h4>}
				<div className="form-grid">
					<label>
						Bassin
						<input type="text" value={bassinReference} readOnly />
					</label>
					<label>
						Provende
						<select
							value={provendeId}
							onChange={(event) => setProvendeId(event.target.value)}
							required
							disabled={isSubmitting || provendes.length === 0}
							aria-invalid={fieldErrors.id_provende ? true : undefined}
						>
							<option value="" disabled>
								{provendes.length === 0 ? "Aucune provende autorisée pour ce bassin" : "Sélectionner une provende"}
							</option>
							{provendes.map((provende) => (
								<option key={provende.id} value={provende.id}>
									{provende.reference} ({provende.type_provende_libelle})
								</option>
							))}
						</select>
						{provendes.length === 0 && (
							<small className="field-error">
								{bassinCategorie === "TRAITEMENT"
									? "Aucune provende de type « Traitement » dans le catalogue."
									: "Le catalogue ne contient que des provendes « Traitement », réservées aux bassins de traitement."}{" "}
								Ajoutez-en une depuis le catalogue des provendes.
							</small>
						)}
						<small className="field-hint">
							{bassinCategorie === "TRAITEMENT"
								? "Bassin de traitement : seules les provendes de type « Traitement » sont proposées."
								: "Les provendes « Traitement » ne sont pas proposées ici."}
						</small>
						<FieldError messages={fieldErrors.id_provende} />
					</label>
					<label>
						Date de début
						<input
							type="date"
							value={dateDebut}
							max={dateFin || aujourdhui}
							onChange={(event) => setDateDebut(event.target.value)}
							required
							disabled={isSubmitting}
							aria-invalid={fieldErrors.date_debut ? true : undefined}
						/>
						<FieldError messages={fieldErrors.date_debut} />
					</label>
					<label>
						Date de fin
						<input
							type="date"
							value={dateFin}
							min={dateDebut || undefined}
							max={aujourdhui}
							onChange={(event) => setDateFin(event.target.value)}
							required
							disabled={isSubmitting}
							aria-invalid={erreurDates || fieldErrors.date_fin ? true : undefined}
						/>
						{erreurDates ? (
							<small className="field-error">{erreurDates}</small>
						) : (
							<small className="field-hint">
								{jours !== null ? `Période de ${jours} jour${jours > 1 ? "s" : ""}. ` : ""}
								La date de fin ne peut pas être après aujourd&apos;hui.
							</small>
						)}
						<FieldError messages={fieldErrors.date_fin} />
					</label>
				</div>
			</div>

			<div className="form-card wide">
				<h4>{avecHapas ? "Par hapa : quantité réellement donnée sur la période" : "Bassin entier : quantité réellement donnée sur la période"}</h4>
				{avecHapas ? (
					cibles.length === 0 ? (
						<p className="list-empty-state">Aucun hapa actif dans ce bassin.</p>
					) : (
						<>
							<table className="provende-periode-table">
								<thead>
									<tr>
										<th scope="col">Hapa</th>
										<th scope="col">Lot présent</th>
										<th scope="col">Quantité donnée (en grammes)</th>
									</tr>
								</thead>
								<tbody>
									{cibles.map((cible) => {
										const cle = cleCible(cible.id_hapa);
										const erreurLigne = resultat.erreurs[cle];
										return (
											<tr key={cle}>
												<th scope="row">{cible.nom}</th>
												<td>{lotPresent(cle)}</td>
												<td>
													<QuantiteGrammes
														valeur={saisies[cle] ?? ""}
														label={`Quantité donnée à ${cible.nom} (en grammes)`}
														erreur={erreurLigne}
														disabled={isSubmitting}
														onChange={(valeur) => setSaisies((avant) => ({ ...avant, [cle]: valeur }))}
													/>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
							<p className="helper-text">Laisser vide un hapa qui n&apos;a rien reçu. Modifiez une quantité : le total change.</p>
						</>
					)
				) : (
					<>
						<QuantiteGrammes
							valeur={saisies[CLE_BASSIN] ?? ""}
							label="Quantité donnée au bassin (en grammes)"
							erreur={resultat.erreurs[CLE_BASSIN]}
							disabled={isSubmitting}
							suffixe={resultat.totalG > 0 ? `g (soit ${formatKg(resultat.totalG / 1000)})` : "g"}
							onChange={(valeur) => setSaisies({ [CLE_BASSIN]: valeur })}
						/>
						<div className="provende-periode-lots">
							<strong>Lots présents dans le bassin</strong>
							<span>{lotPresent(CLE_BASSIN)}</span>
							<small className="helper-text">
								S&apos;il y a plusieurs lots (par exemple un tilapia et une carpe), la provende est partagée par le
								bassin : on ne la répartit pas entre les lots.
							</small>
						</div>
					</>
				)}
				{erreursServeur.length > 0 && (
					<div className="form-error" role="alert">
						{erreursServeur.map((texte) => (
							<p key={texte}>{texte}</p>
						))}
					</div>
				)}
			</div>

			{avecHapas && (
				<div className="provende-periode-total" aria-live="polite">
					<div>
						<span>Total de cette saisie</span>
						<strong>{formatGrammes(resultat.totalG)}</strong>
					</div>
					<p>
						soit {formatKg(resultat.totalG / 1000)}
						{jours !== null && !erreurDates ? ` sur ${jours} jour${jours > 1 ? "s" : ""}` : ""}, pour{" "}
						{resultat.nombreCibles} hapa{resultat.nombreCibles > 1 ? "s" : ""}
					</p>
				</div>
			)}

			<div className="form-card wide">
				<label>
					Observation (facultative)
					<textarea
						value={observation}
						onChange={(event) => setObservation(event.target.value)}
						disabled={isSubmitting}
						placeholder="Ex. : appétit faible le 24/11"
					/>
					<FieldError messages={fieldErrors.observation} />
				</label>
				{mode === "correct" && (
					<label>
						Motif de la correction
						<input
							type="text"
							value={motif}
							onChange={(event) => setMotif(event.target.value)}
							required
							disabled={isSubmitting}
							placeholder="Ex. : erreur de saisie sur la quantité"
						/>
						<FieldError messages={fieldErrors.motif} />
					</label>
				)}
				{error && <p className="form-error" role="alert">{error}</p>}
				<div className="form-actions">
					<button className="button button-ghost" type="button" onClick={onCancel} disabled={isSubmitting}>
						Annuler
					</button>
					<button className="button button-primary" type="submit" disabled={isSubmitting}>
						{isSubmitting ? "Enregistrement…" : mode === "correct" ? "Enregistrer la correction" : "Enregistrer"}
					</button>
				</div>
			</div>
		</form>
	);
}

function QuantiteGrammes({
	valeur,
	label,
	erreur,
	disabled,
	suffixe = "g",
	onChange,
}: {
	valeur: string;
	label: string;
	erreur?: string;
	disabled: boolean;
	suffixe?: string;
	onChange: (valeur: string) => void;
}) {
	return (
		<span className="provende-periode-quantite">
			<span className="provende-periode-saisie">
				<input
					type="number"
					inputMode="numeric"
					min="0"
					step="1"
					value={valeur}
					onChange={(event) => onChange(event.target.value)}
					disabled={disabled}
					aria-label={label}
					aria-invalid={erreur ? true : undefined}
				/>
				<span>{suffixe}</span>
			</span>
			{erreur && <small className="field-error">{erreur}</small>}
		</span>
	);
}

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="field-error">{messages.join(" ")}</small>;
}
