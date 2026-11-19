"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ActionIcon } from "@/components/ActionIcon";
import { DataTable } from "@/components/DataTable";
import { SectionHeading } from "@/components/ui";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { useCan } from "@/lib/currentUser";
import { dernierAppelSeul } from "@/lib/dernierAppel";
import { formatDecimal, todayIso } from "@/lib/formatters";
import { AnnulationDialog } from "@/app/features/production/shared/mortalite-ui/components/AnnulationDialog";
import { dernierePeseeValide } from "@/app/features/production/grossissements/pesee.logic";
import { echantillonNonConforme } from "@/app/features/production/grossissements/sortie.logic";
import {
	annulerPesee,
	apercuPesee,
	corrigerPesee,
	creerPesee,
	getPesees,
	type PeseePayload,
} from "@/app/features/production/grossissements/services/peseeApi";
import type {
	ApercuPesee,
	LotGrossissementRecord,
	Pesee,
} from "@/app/features/production/grossissements/types/grossissement.types";
import { Squelette } from "@/components/Chargement";

const CHAMPS_AFFICHES = ["date", "nombre_poissons_peses", "poids_total_g", "observation"];

/** Aperçu à chaque changement, sans laisser un ancien aperçu écraser le plus récent. */
const apercuDernier = dernierAppelSeul(apercuPesee);

function formatDate(value: string | null) {
	if (!value) return "—";
	const [annee, mois, jour] = value.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : value;
}

function nombre(valeur: number | null | undefined) {
	return valeur === null || valeur === undefined ? "—" : valeur.toLocaleString("fr-FR");
}

function decimal(valeur: string | null | undefined, unite: string) {
	return valeur === null || valeur === undefined ? "—" : `${formatDecimal(valeur)} ${unite}`;
}

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

type Saisie = { date: string; nombre: string; poids: string; observation: string };

/**
 * Pesées du lot (guide § 4.7) : saisie (A, D, E) avec aperçu, correction et annulation
 * de la dernière pesée validée (A, D). Le pourcentage d'échantillon n'est pas saisi :
 * le pourcentage réel est affiché, le backend garde sa cible.
 */
export function PeseesSection({ lot, onPeseeChanged }: { lot: LotGrossissementRecord; onPeseeChanged: () => void }) {
	const actif = lot.statut === "ACTIF";
	const peutSaisir = useCan("pesees", "create") && actif;
	const peutCorriger = useCan("pesees", "partial_update") && actif;
	const peutAnnuler = useCan("pesees", "annuler") && actif;

	const [pesees, setPesees] = useState<Pesee[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [message, setMessage] = useState("");

	const [mode, setMode] = useState<"ferme" | "creation" | "correction">("ferme");
	const [saisie, setSaisie] = useState<Saisie>({ date: todayIso(), nombre: "", poids: "", observation: "" });
	const [apercu, setApercu] = useState<ApercuPesee | null>(null);
	const [erreurs, setErreurs] = useState<string[]>([]);
	const [champErreurs, setChampErreurs] = useState<Record<string, string[]>>({});
	const [confirmation, setConfirmation] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [annulation, setAnnulation] = useState<Pesee | null>(null);

	const load = useCallback(async () => {
		try {
			setPesees(await getPesees({ lot: lot.id }));
			setLoadError("");
		} catch (error) {
			setLoadError(error instanceof Error ? error.message : "Impossible de charger les pesées.");
		} finally {
			setIsLoading(false);
		}
	}, [lot.id]);

	useEffect(() => {
		void Promise.resolve().then(load);
	}, [load]);

	const derniere = dernierePeseeValide(pesees);

	// Aperçu de la nouvelle pesée : effectif vivant, cible, poids moyen, date minimale.
	const cle =
		mode === "creation"
			? JSON.stringify({
					id_lot_grossissement: lot.id,
					...(saisie.date ? { date: saisie.date } : {}),
					...(saisie.nombre.trim() ? { nombre_poissons_peses: Number(saisie.nombre) } : {}),
					...(saisie.poids.trim() ? { poids_total_g: saisie.poids.trim().replace(",", ".") } : {}),
				})
			: "";

	useEffect(() => {
		if (!cle) return;
		const minuterie = setTimeout(() => {
			apercuDernier(JSON.parse(cle) as PeseePayload)
				.then((resultat) => {
					if (resultat === undefined) return;
					setApercu(resultat);
					setChampErreurs({});
				})
				.catch((error: unknown) => {
					if (error instanceof ApiError) setChampErreurs(error.fieldErrors);
				});
		}, 300);
		return () => clearTimeout(minuterie);
	}, [cle]);

	function ouvrir(nouveauMode: "creation" | "correction", pesee?: Pesee) {
		setMessage("");
		setErreurs([]);
		setChampErreurs({});
		setApercu(null);
		setConfirmation(false);
		setMode(nouveauMode);
		setSaisie(
			pesee
				? {
						date: pesee.date,
						nombre: String(pesee.nombre_poissons_peses),
						poids: pesee.poids_total_g,
						observation: pesee.observation,
					}
				: { date: todayIso(), nombre: "", poids: "", observation: "" },
		);
	}

	function enregistrer(confirmer: boolean) {
		setIsSubmitting(true);
		setErreurs([]);
		const mesure = {
			nombre_poissons_peses: Number(saisie.nombre),
			poids_total_g: saisie.poids.trim().replace(",", "."),
			observation: saisie.observation.trim(),
		};
		const envoi =
			mode === "correction" && derniere
				? corrigerPesee(derniere.id, mesure, { confirmer })
				: creerPesee({ id_lot_grossissement: lot.id, date: saisie.date, ...mesure }, { confirmer });
		envoi
			.then(async () => {
				setMessage(mode === "correction" ? "Pesée corrigée." : "Pesée enregistrée.");
				setMode("ferme");
				setConfirmation(false);
				await load();
				onPeseeChanged();
			})
			.catch((error: unknown) => {
				if (echantillonNonConforme(error)) {
					setConfirmation(true);
				} else if (error instanceof ApiError) {
					setChampErreurs(error.fieldErrors);
					setErreurs(messagesHorsChamps(error, CHAMPS_AFFICHES));
				} else {
					setErreurs(["Impossible d'enregistrer la pesée."]);
				}
			})
			.finally(() => setIsSubmitting(false));
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		enregistrer(false);
	}

	return (
		<section className="ecloserie-section" aria-label="Pesées">
			<SectionHeading
				title="Pesées"
				action={
					peutSaisir && mode === "ferme" ? (
						<button className="button button-primary" type="button" onClick={() => ouvrir("creation")}>
							+ Nouvelle pesée
						</button>
					) : undefined
				}
			/>
			{!actif && <p className="helper-text">Lot clôturé : les pesées sont en lecture seule.</p>}
			{message && <p className="form-success" role="status">{message}</p>}

			{mode !== "ferme" && (
				<form className="form-card wide" onSubmit={handleSubmit}>
					<h3>{mode === "correction" ? `Corriger la pesée du ${formatDate(saisie.date)}` : "Nouvelle pesée"}</h3>
					{erreurs.map((texte) => (
						<p key={texte} className="form-error" role="alert">{texte}</p>
					))}
					<div className="form-grid">
						<label>
							Date
							<input
								type="date"
								value={saisie.date}
								min={apercu?.date_min}
								max={todayIso()}
								onChange={(event) => setSaisie((s) => ({ ...s, date: event.target.value }))}
								disabled={mode === "correction"}
								required
							/>
							{mode === "creation" && apercu?.date_derniere_pesee && (
								<small className="field-hint">Dernière pesée le {formatDate(apercu.date_derniere_pesee)}.</small>
							)}
							<FieldError messages={champErreurs.date} />
						</label>
						<label>
							Poissons pesés
							<input
								type="number"
								min="1"
								step="1"
								value={saisie.nombre}
								onChange={(event) => setSaisie((s) => ({ ...s, nombre: event.target.value }))}
								required
							/>
							<FieldError messages={champErreurs.nombre_poissons_peses} />
						</label>
						<label>
							Poids total (g)
							<input
								type="number"
								min="0.01"
								step="0.01"
								value={saisie.poids}
								onChange={(event) => setSaisie((s) => ({ ...s, poids: event.target.value }))}
								required
							/>
							<FieldError messages={champErreurs.poids_total_g} />
						</label>
					</div>
					<label>
						Observation
						<textarea
							rows={2}
							value={saisie.observation}
							onChange={(event) => setSaisie((s) => ({ ...s, observation: event.target.value }))}
						/>
						<FieldError messages={champErreurs.observation} />
					</label>

					{mode === "creation" && apercu && (
						<div className="closure-bilan">
							<section className="closure-bilan-bloc" aria-label="Échantillon">
								<h4>Échantillon</h4>
								<dl>
									<div><dt>Effectif vivant</dt><dd>{nombre(apercu.effectif_vivant)}</dd></div>
									<div><dt>Poissons pesés</dt><dd>{nombre(apercu.nombre_poissons_peses)}</dd></div>
									<div className="is-total"><dt>Pourcentage de l&apos;effectif</dt><dd>{decimal(apercu.pourcentage_reel, "%")}</dd></div>
									<div>
										<dt>Échantillon recommandé</dt>
										<dd>
											{nombre(apercu.taille_echantillon_cible)} ({decimal(apercu.pourcentage_echantillon, "%")})
										</dd>
									</div>
								</dl>
							</section>
							<section className="closure-bilan-bloc" aria-label="Poids">
								<h4>Poids</h4>
								<dl>
									<div><dt>Poids total</dt><dd>{decimal(apercu.poids_total_g, "g")}</dd></div>
									<div className="is-resultat"><dt>Poids moyen</dt><dd>{decimal(apercu.poids_moyen, "g")}</dd></div>
								</dl>
							</section>
						</div>
					)}
					{mode === "creation" && apercu?.echantillon_conforme === false && (
						<p className="helper-text" role="status">
							Échantillon sous la taille recommandée : l&apos;enregistrement demandera une confirmation.
						</p>
					)}

					<div className="form-actions">
						<button className="button button-ghost" type="button" onClick={() => setMode("ferme")} disabled={isSubmitting}>
							Annuler
						</button>
						<button className="button button-primary" type="submit" disabled={isSubmitting}>
							{isSubmitting ? "Enregistrement..." : mode === "correction" ? "Corriger" : "Enregistrer"}
						</button>
					</div>
				</form>
			)}

			{loadError ? (
				<p className="form-error" role="alert">{loadError}</p>
			) : isLoading ? (
				<Squelette variante="section" label="Chargement des pesées…" />
			) : pesees.length === 0 ? (
				<p className="list-empty-state">Aucune pesée enregistrée depuis la pesée initiale.</p>
			) : (
				<DataTable
					className="ecloserie-table table-with-actions"
					headers={["Date", "Poissons pesés", "% de l'effectif", "Poids total", "Poids moyen", "Échantillon", "Statut", "Actions"]}
					rows={pesees.map((pesee) => {
						const estDerniere = derniere?.id === pesee.id;
						return [
							formatDate(pesee.date),
							nombre(pesee.nombre_poissons_peses),
							decimal(pesee.pourcentage_reel, "%"),
							decimal(pesee.poids_total_g, "g"),
							decimal(pesee.poids_moyen, "g"),
							pesee.echantillon_conforme ? "conforme" : "sous la cible",
							<span
								key={`${pesee.id}-statut`}
								className={`badge ${pesee.statut === "VALIDEE" ? "badge-green" : "badge-amber"}`}
								title={pesee.motif_annulation ? `Motif : ${pesee.motif_annulation}` : undefined}
							>
								{pesee.statut === "VALIDEE" ? "Validée" : "Annulée"}
							</span>,
							estDerniere && (peutCorriger || peutAnnuler) ? (
								<div key={`${pesee.id}-actions`} className="lot-actions">
									{peutCorriger && (
										<button
											type="button"
											className="button button-ghost icon-button"
											onClick={() => ouvrir("correction", pesee)}
											aria-label={`Corriger la pesée du ${formatDate(pesee.date)}`}
											title="Corriger"
										>
											<ActionIcon name="edit" />
										</button>
									)}
									{peutAnnuler && (
										<button
											type="button"
											className="button button-danger icon-button"
											onClick={() => {
												setMessage("");
												setAnnulation(pesee);
											}}
											aria-label={`Annuler la pesée du ${formatDate(pesee.date)}`}
											title="Annuler"
										>
											<ActionIcon name="cancel" />
										</button>
									)}
								</div>
							) : (
								"—"
							),
						];
					})}
				/>
			)}

			{confirmation && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isSubmitting && setConfirmation(false)}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="pesee-echantillon-title"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="pesee-echantillon-title">Échantillon sous la taille recommandée</h2>
						<p className="helper-text">
							{apercu
								? `${nombre(apercu.nombre_poissons_peses)} poissons pesés pour ${nombre(apercu.taille_echantillon_cible)} recommandés. `
								: ""}
							Confirmer quand même la pesée ?
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setConfirmation(false)} disabled={isSubmitting}>
								Revenir au formulaire
							</button>
							<button className="button button-primary" type="button" onClick={() => enregistrer(true)} disabled={isSubmitting}>
								{isSubmitting ? "Enregistrement..." : "Confirmer la pesée"}
							</button>
						</div>
					</div>
				</div>
			)}

			{annulation && (
				<AnnulationDialog
					title="Annuler la pesée"
					description={`Pesée du ${formatDate(annulation.date)} (${decimal(annulation.poids_moyen, "g")} de poids moyen). Le poids moyen actuel reviendra à la pesée précédente.`}
					onClose={() => setAnnulation(null)}
					onConfirm={async (motif) => {
						await annulerPesee(annulation.id, motif);
						setAnnulation(null);
						setMessage("Pesée annulée.");
						await load();
						onPeseeChanged();
					}}
				/>
			)}
		</section>
	);
}
