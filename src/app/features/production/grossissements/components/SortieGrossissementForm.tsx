"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouteur } from "@/lib/useRouteur";
import { Button } from "@/components/ui";
import { ApiError, messagesHorsChamps } from "@/lib/apiErrors";
import { dernierAppelSeul } from "@/lib/dernierAppel";
import { formatDecimal, todayIso } from "@/lib/formatters";
import {
	echantillonNonConforme,
	etapeComplete,
	libelleCourt,
	nettoyerPayload,
	pourcentageEchantillon,
	stocksSortables,
	type EtapeSortie,
} from "@/app/features/production/grossissements/sortie.logic";
import {
	apercuSortie,
	creerLotGrossissement,
	getOptionsSortie,
	type ApercuSortie,
	type BassinGrossissement,
} from "@/app/features/production/grossissements/services/sortieGrossissementApi";
import type { StockRecord } from "@/app/features/production/stocks/services/stockApi";
import { apercuVente } from "@/app/features/production/stocks/services/sortieStockApi";
import type { ApercuVente } from "@/app/features/production/stocks/types/sortieStock.types";
import { Squelette } from "@/components/Chargement";

const ETAPES: { numero: EtapeSortie; libelle: string; champs: string[] }[] = [
	{ numero: 1, libelle: "Sortie du stock", champs: ["id_lot", "id_bassin_destination"] },
	{
		numero: 2,
		libelle: "Pesée initiale",
		champs: ["date_pesee_initiale", "pourcentage_echantillon", "nombre_poissons_peses", "poids_total_g"],
	},
	{
		numero: 3,
		libelle: "Lot de grossissement",
		champs: ["code", "date_mise_en_place", "effectif_entrant", "justification_ecart", "observation"],
	},
];
const CHAMPS_AFFICHES = ETAPES.flatMap((etape) => etape.champs);

/** Aperçu à chaque changement, sans laisser un ancien aperçu écraser le plus récent. */
const apercuDernier = dernierAppelSeul(apercuSortie);

function FieldError({ messages }: { messages?: string[] }) {
	if (!messages || messages.length === 0) return null;
	return <small className="form-error">{messages.join(" ")}</small>;
}

function nombre(valeur: number | null | undefined) {
	return valeur === null || valeur === undefined ? "—" : valeur.toLocaleString("fr-FR");
}

function grammes(valeur: string | null) {
	return valeur === null ? "—" : `${formatDecimal(valeur)} g`;
}

function Ligne({ libelle, valeur, style }: { libelle: string; valeur: string; style?: "total" | "resultat" }) {
	return (
		<div className={style ? `is-${style}` : undefined}>
			<dt>{libelle}</dt>
			<dd>{valeur}</dd>
		</div>
	);
}

/**
 * Sortie du stock et création du lot de grossissement (guide § 4.7), en trois étapes :
 * sortie, pesée initiale, lot. L'aperçu (`apercu-sortie/`) calcule tout ; « Valider » crée le lot.
 * Seuls les hapas « grossissement » sortent ; les hapas « vente » d'un lot mixte restent en stock (retour 6).
 * Le pourcentage d'échantillon n'est pas saisi : le pourcentage réel est affiché, le backend garde sa cible.
 */
export function SortieGrossissementForm({ initialStockId }: { initialStockId?: string } = {}) {
	const router = useRouteur();
	const [stocks, setStocks] = useState<StockRecord[]>([]);
	const [bassins, setBassins] = useState<BassinGrossissement[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");

	const [etape, setEtape] = useState<EtapeSortie>(1);
	const [stockId, setStockId] = useState(initialStockId ?? "");
	const [valeurs, setValeurs] = useState<Record<string, string>>(() => ({
		id_bassin_destination: "",
		date_pesee_initiale: todayIso(),
		nombre_poissons_peses: "",
		poids_total_g: "",
		date_mise_en_place: todayIso(),
		justification_ecart: "",
		observation: "",
	}));
	// `code` et `effectif_entrant` suivent l'aperçu tant que l'utilisateur ne les a pas saisis.
	const [code, setCode] = useState<string | null>(null);
	const [effectifEntrant, setEffectifEntrant] = useState<string | null>(null);

	const [apercu, setApercu] = useState<ApercuSortie | null>(null);
	const [apercuErreurs, setApercuErreurs] = useState<Record<string, string[]>>({});
	const [erreurs, setErreurs] = useState<string[]>([]);
	const [champErreurs, setChampErreurs] = useState<Record<string, string[]>>({});
	const [confirmation, setConfirmation] = useState<{ message: string; lignes: unknown[] } | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	// Hapas « vente » du lot choisi, qui restent en stock (affichés en grisé).
	const [hapasVente, setHapasVente] = useState<ApercuVente | null>(null);

	useEffect(() => {
		let actif = true;
		getOptionsSortie()
			.then((options) => {
				if (!actif) return;
				setStocks(stocksSortables(options.stocks, options.lots));
				setBassins(options.bassins);
			})
			.catch((error: unknown) => {
				if (actif) setLoadError(error instanceof Error ? error.message : "Impossible de charger les stocks et bassins.");
			})
			.finally(() => {
				if (actif) setIsLoading(false);
			});
		return () => {
			actif = false;
		};
	}, []);

	const stock = stocks.find((item) => String(item.id) === stockId) ?? null;
	const stockDemandeIndisponible = !isLoading && Boolean(initialStockId) && stockId === initialStockId && !stock;
	const lotId = stock?.id_lot ?? null;

	useEffect(() => {
		if (lotId === null) return;
		let actif = true;
		apercuVente(lotId)
			.then((resultat) => {
				if (actif) setHapasVente(resultat);
			})
			.catch(() => {
				// Panneau informatif : en cas d'échec, on ne l'affiche pas.
				if (actif) setHapasVente({ id_lot: lotId, lignes: [] });
			});
		return () => {
			actif = false;
		};
	}, [lotId]);
	const lignesVente = hapasVente && hapasVente.id_lot === lotId ? hapasVente.lignes : [];

	const payload = useMemo(
		() =>
			stock
				? nettoyerPayload({
						...valeurs,
						id_lot: String(stock.id_lot),
						code: code ?? "",
						effectif_entrant: effectifEntrant ?? (apercu ? String(apercu.quantite_sortie) : ""),
					})
				: null,
		[stock, valeurs, code, effectifEntrant, apercu],
	);
	const cle = payload && payload.id_bassin_destination ? JSON.stringify(payload) : "";

	useEffect(() => {
		if (!cle) return;
		const minuterie = setTimeout(() => {
			apercuDernier(JSON.parse(cle))
				.then((resultat) => {
					if (resultat === undefined) return;
					setApercu(resultat);
					setApercuErreurs({});
				})
				.catch((error: unknown) => {
					setApercuErreurs(error instanceof ApiError ? error.fieldErrors : {});
				});
		}, 300);
		return () => clearTimeout(minuterie);
	}, [cle]);

	function changer(champ: string, valeur: string) {
		setValeurs((courant) => ({ ...courant, [champ]: valeur }));
		setChampErreurs((courant) => ({ ...courant, [champ]: [] }));
	}

	const toutesErreurs = { ...apercuErreurs, ...Object.fromEntries(Object.entries(champErreurs).filter(([, m]) => m.length > 0)) };
	const err = (champ: string) => toutesErreurs[champ];
	const etapeOk = (numero: 1 | 2) => Boolean(payload) && etapeComplete(numero, payload ?? {}, toutesErreurs, apercu !== null);
	const pourcentage = pourcentageEchantillon(apercu?.nombre_poissons_peses, apercu?.quantite_sortie);

	function creer(confirmer: boolean) {
		if (!payload) return;
		setIsSubmitting(true);
		setErreurs([]);
		setChampErreurs({});
		creerLotGrossissement(payload, { confirmer })
			.then((lot) => router.push(`/production/grossissement/${lot.id}`))
			.catch((error: unknown) => {
				const nonConforme = echantillonNonConforme(error);
				if (nonConforme) {
					setConfirmation(nonConforme);
				} else if (error instanceof ApiError) {
					setChampErreurs(error.fieldErrors);
					setErreurs(messagesHorsChamps(error, CHAMPS_AFFICHES));
					// Revenir à la première étape qui porte une erreur.
					const fautive = ETAPES.find((item) => item.champs.some((champ) => error.fieldErrors[champ]?.length));
					if (fautive) setEtape(fautive.numero);
				} else {
					setErreurs(["Impossible de créer le lot de grossissement."]);
				}
				setIsSubmitting(false);
			});
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (etape === 1 && etapeOk(1)) setEtape(2);
		else if (etape === 2 && etapeOk(2)) setEtape(3);
		else if (etape === 3) {
			setConfirmation(null);
			creer(false);
		}
	}

	if (isLoading) return <Squelette variante="formulaire" label="Chargement des stocks et bassins de grossissement…" />;
	if (loadError) return <p className="form-error" role="alert">{loadError}</p>;

	return (
		<form className="form-card wide sortie-grossissement" onSubmit={handleSubmit}>
			<ol className="lot-stepper" aria-label="Étapes de la sortie">
				{ETAPES.map(({ numero, libelle }) => {
					const etat = numero < etape ? "is-done" : numero === etape ? "is-current" : "is-todo";
					return (
						<li key={numero} className={`lot-step ${etat}`} aria-current={etat === "is-current" ? "step" : undefined}>
							<span className="lot-step-marker">{numero < etape ? "✓" : numero}</span>
							<span className="lot-step-label">{libelle}</span>
						</li>
					);
				})}
			</ol>

			{erreurs.map((texte) => (
				<p key={texte} className="form-error" role="alert">{texte}</p>
			))}
			{stockDemandeIndisponible && (
				<p className="form-error" role="alert">
					Ce stock ne peut pas sortir vers le grossissement : il n&apos;a aucun hapa « Grossissement », ou le lot est déjà sorti.
				</p>
			)}

			{etape === 1 && (
				<fieldset className="stock-hapas-section">
					<legend>Sortie du stock</legend>
					<div className="form-grid">
						<label>
							Lot en stock
							<select
								value={stock ? stockId : ""}
								title={stock ? `${stock.reference_lot} — ${stock.reference_bassin}` : undefined}
								onChange={(event) => {
									setStockId(event.target.value);
									setApercu(null);
									setApercuErreurs({});
									setCode(null);
									setEffectifEntrant(null);
								}}
								required
							>
								<option value="" disabled>Sélectionner un lot en stock</option>
								{stocks.map((item) => (
									<option key={item.id} value={item.id} title={`${item.reference_lot} — ${item.reference_bassin}`}>
										{libelleCourt(item.reference_lot)} — {item.reference_bassin}
										{item.finalite === "MIXTE" ? " (Mixte)" : ""}
									</option>
								))}
							</select>
							<small className="field-hint">Seuls les lots qui ont au moins un hapa « Grossissement » sont proposés.</small>
							<FieldError messages={err("id_lot")} />
						</label>
						<label>
							Bassin de grossissement
							<select
								value={valeurs.id_bassin_destination}
								onChange={(event) => changer("id_bassin_destination", event.target.value)}
								required
							>
								<option value="" disabled>Sélectionner un bassin actif</option>
								{bassins.map((bassin) => (
									<option key={bassin.id} value={bassin.id} title={bassin.reference}>
										{libelleCourt(bassin.reference)}
									</option>
								))}
							</select>
							<FieldError messages={err("id_bassin_destination")} />
						</label>
					</div>
					{(apercu || lignesVente.length > 0) && (
						<div className="sortie-panneaux">
							{apercu && (
								<section className="sortie-panneau is-grossissement" aria-label="Hapas transférés">
									<h4>Hapas transférés (destination Grossissement)</h4>
									<dl>
										{apercu.lignes.map((ligne) => (
											<Ligne key={ligne.id_hapa} libelle={ligne.nom_hapa} valeur={nombre(ligne.quantite)} />
										))}
										<Ligne
											libelle="Effectif initial du lot de grossissement"
											valeur={nombre(apercu.quantite_sortie)}
											style="total"
										/>
									</dl>
									<p className="sortie-panneau-note">
										Effectif vivant lu dans le registre à la date de sortie (morts déjà déduits).
									</p>
								</section>
							)}
							{lignesVente.length > 0 && (
								<section className="sortie-panneau is-reste" aria-label="Hapas qui restent en stock">
									<h4>Hapas qui restent en stock (destination Vente)</h4>
									<dl>
										{lignesVente.map((ligne) => (
											<Ligne key={ligne.id_hapa} libelle={ligne.nom_hapa} valeur={nombre(ligne.effectif)} />
										))}
									</dl>
									<p className="sortie-panneau-note">
										Non concernés par cette sortie. Ils sortiront par une « Sortie vente ».
									</p>
								</section>
							)}
						</div>
					)}
					{apercu && (
						<p className="sortie-apres-validation">
							<strong>Après validation :</strong> le lot {apercu.reference_lot_origine} passe « En grossissement ». Il
							sera clôturé à la clôture de son lot de grossissement.
						</p>
					)}
				</fieldset>
			)}

			{etape === 2 && (
				<fieldset className="stock-hapas-section">
					<legend>Pesée initiale</legend>
					<div className="form-grid">
						<label>
							Date de la pesée
							<input
								type="date"
								value={valeurs.date_pesee_initiale}
								max={valeurs.date_mise_en_place || todayIso()}
								onChange={(event) => changer("date_pesee_initiale", event.target.value)}
								required
							/>
							<FieldError messages={err("date_pesee_initiale")} />
						</label>
						<label>
							Poissons pesés
							<input
								type="number"
								min="1"
								step="1"
								value={valeurs.nombre_poissons_peses}
								onChange={(event) => changer("nombre_poissons_peses", event.target.value)}
								required
							/>
							<FieldError messages={err("nombre_poissons_peses")} />
						</label>
						<label>
							Poids total (g)
							<input
								type="number"
								min="0.01"
								step="0.01"
								value={valeurs.poids_total_g}
								onChange={(event) => changer("poids_total_g", event.target.value)}
								required
							/>
							<FieldError messages={err("poids_total_g")} />
						</label>
					</div>
					{apercu && (
						<div className="closure-bilan">
							<section className="closure-bilan-bloc" aria-label="Échantillon">
								<h4>Échantillon</h4>
								<dl>
									<Ligne libelle="Effectif sortant" valeur={nombre(apercu.quantite_sortie)} />
									<Ligne libelle="Poissons pesés" valeur={nombre(apercu.nombre_poissons_peses)} />
									<Ligne
										libelle="Pourcentage de l'effectif"
										valeur={pourcentage === null ? "—" : `${formatDecimal(pourcentage)} %`}
										style="total"
									/>
									<Ligne
										libelle="Échantillon recommandé"
										valeur={
											apercu.taille_echantillon_cible === null
												? "—"
												: `${nombre(apercu.taille_echantillon_cible)} poissons (${formatDecimal(apercu.pourcentage_echantillon ?? "10")} %)`
										}
									/>
								</dl>
							</section>
							<section className="closure-bilan-bloc" aria-label="Poids">
								<h4>Poids</h4>
								<dl>
									<Ligne libelle="Poids total" valeur={grammes(apercu.poids_total_g)} />
									<Ligne libelle="Poids moyen initial" valeur={grammes(apercu.poids_moyen_initial)} style="resultat" />
								</dl>
							</section>
						</div>
					)}
					{apercu?.echantillon_conforme === false && (
						<p className="helper-text" role="status">
							Échantillon sous la taille recommandée : la création du lot demandera une confirmation.
						</p>
					)}
				</fieldset>
			)}

			{etape === 3 && (
				<fieldset className="stock-hapas-section">
					<legend>Lot de grossissement</legend>
					<div className="form-grid">
						<label>
							Code du lot
							<input
								type="text"
								value={code ?? apercu?.code_propose ?? ""}
								onChange={(event) => setCode(event.target.value)}
								placeholder="Proposé par le système"
							/>
							<FieldError messages={err("code")} />
						</label>
						<label>
							Date de mise en place
							<input
								type="date"
								value={valeurs.date_mise_en_place}
								min={valeurs.date_pesee_initiale || undefined}
								max={todayIso()}
								onChange={(event) => changer("date_mise_en_place", event.target.value)}
								required
							/>
							<FieldError messages={err("date_mise_en_place")} />
						</label>
						<label>
							Effectif entrant
							<input
								type="number"
								min="0"
								step="1"
								value={effectifEntrant ?? (apercu ? String(apercu.quantite_sortie) : "")}
								onChange={(event) => setEffectifEntrant(event.target.value)}
								required
							/>
							<FieldError messages={err("effectif_entrant")} />
						</label>
					</div>
					{apercu?.justification_requise && (
						<label>
							Justification de l&apos;écart ({nombre(apercu.ecart_effectif)})
							<textarea
								value={valeurs.justification_ecart}
								onChange={(event) => changer("justification_ecart", event.target.value)}
								required
							/>
							<FieldError messages={err("justification_ecart")} />
						</label>
					)}
					<label>
						Observation
						<textarea
							rows={3}
							value={valeurs.observation}
							onChange={(event) => changer("observation", event.target.value)}
							placeholder="Ajouter une observation"
						/>
						<FieldError messages={err("observation")} />
					</label>

					{apercu && (
						<div className="closure-bilan">
							<section className="closure-bilan-bloc" aria-label="Bilan de la sortie">
								<h4>Sortie</h4>
								<dl>
									<Ligne libelle="Lot d'origine" valeur={apercu.reference_lot_origine} />
									<Ligne libelle="Bassin destination" valeur={apercu.reference_bassin_destination} />
									<Ligne libelle="Effectif sortant" valeur={nombre(apercu.quantite_sortie)} />
									<Ligne libelle="Écart" valeur={nombre(apercu.ecart_effectif)} />
									<Ligne libelle="Effectif entrant" valeur={nombre(apercu.effectif_entrant)} style="total" />
								</dl>
							</section>
							<section className="closure-bilan-bloc" aria-label="Bilan de la pesée">
								<h4>Pesée initiale</h4>
								<dl>
									<Ligne libelle="Poissons pesés" valeur={nombre(apercu.nombre_poissons_peses)} />
									<Ligne
										libelle="Pourcentage de l'effectif"
										valeur={pourcentage === null ? "—" : `${formatDecimal(pourcentage)} %`}
									/>
									<Ligne libelle="Poids total" valeur={grammes(apercu.poids_total_g)} />
									<Ligne libelle="Poids moyen initial" valeur={grammes(apercu.poids_moyen_initial)} style="resultat" />
								</dl>
							</section>
						</div>
					)}
				</fieldset>
			)}

			<div className="form-actions">
				{etape === 1 ? (
					<Button
						variant="ghost"
						href={`/production/grossissement/nouveau${initialStockId ? `?stock=${encodeURIComponent(initialStockId)}` : ""}`}
					>
						Retour
					</Button>
				) : (
					<button
						className="button button-ghost"
						type="button"
						onClick={() => setEtape((etape - 1) as EtapeSortie)}
						disabled={isSubmitting}
					>
						← Précédent
					</button>
				)}
				{etape < 3 ? (
					<button className="button button-primary" type="submit" disabled={!etapeOk(etape as 1 | 2)}>
						{etape === 1 ? "Suivant : pesée initiale" : "Suivant : lot de grossissement"}
					</button>
				) : (
					<button className="button button-primary" type="submit" disabled={isSubmitting || !cle}>
						{isSubmitting ? "Validation…" : "Valider"}
					</button>
				)}
			</div>

			{confirmation && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isSubmitting && setConfirmation(null)}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="echantillon-dialog-title"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="echantillon-dialog-title">Échantillon sous la taille recommandée</h2>
						<p className="helper-text">
							{apercu
								? `${nombre(apercu.nombre_poissons_peses)} poissons pesés (${pourcentage === null ? "—" : formatDecimal(pourcentage)} % de l'effectif) pour ${nombre(apercu.taille_echantillon_cible)} recommandés.`
								: confirmation.message}{" "}
							Confirmer quand même la pesée initiale et créer le lot ?
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setConfirmation(null)} disabled={isSubmitting}>
								Revenir au formulaire
							</button>
							<button className="button button-primary" type="button" onClick={() => creer(true)} disabled={isSubmitting}>
								{isSubmitting ? "Validation…" : "Confirmer et créer le lot"}
							</button>
						</div>
					</div>
				</div>
			)}
		</form>
	);
}
