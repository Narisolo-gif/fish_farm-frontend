"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { DataTable } from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { ApiError } from "@/lib/apiErrors";
import { useCan } from "@/lib/currentUser";
import { accepteHapas } from "@/app/features/production/shared/bassins/bassin.logic";
import { creerHapa, getBassin, modifierBassin, modifierHapa } from "@/app/features/production/shared/bassins/services/bassinApi";
import { categorieLabel, type BassinRecord, type HapaRecord } from "@/app/features/production/shared/bassins/types/bassin.types";
import { BassinMouvementsSection } from "@/app/features/production/shared/mortalite-ui/components/BassinMouvementsSection";
import { MortalitePerteJournal } from "@/app/features/production/shared/mortalite-ui/components/MortalitePerteJournal";
import { Squelette } from "@/components/Chargement";

type Onglet = "hapas" | "mouvements" | "mortalite";

function messageErreur(error: unknown, defaut: string) {
	if (error instanceof ApiError) {
		const textes = [error.generalMessage, ...Object.values(error.fieldErrors).flat()].filter(Boolean);
		return textes.length ? textes.join(" ") : error.message;
	}
	return error instanceof Error ? error.message : defaut;
}

/**
 * Fiche d'un bassin : hapas, mouvements d'effectifs, mortalités et pertes.
 * Lecture pour tous ; modification, (dés)activation du bassin et gestion des hapas : A, D.
 */
export function BassinDetail({ bassinId }: { bassinId: string }) {
	const [bassin, setBassin] = useState<BassinRecord | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [message, setMessage] = useState("");
	const [actionError, setActionError] = useState("");
	const [tab, setTab] = useState<Onglet>("hapas");
	const [edition, setEdition] = useState<{ reference: string; capacity: string } | null>(null);
	const [confirmationStatut, setConfirmationStatut] = useState(false);
	const [nouveauHapa, setNouveauHapa] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);

	const peutModifier = useCan("bassins", "partial_update");
	const peutAjouterHapa = useCan("hapas", "create");
	const peutModifierHapa = useCan("hapas", "partial_update");

	const charger = useCallback(async () => {
		try {
			setBassin(await getBassin(bassinId));
			setError("");
		} catch (loadError) {
			setError(messageErreur(loadError, "Impossible de charger le bassin."));
		} finally {
			setIsLoading(false);
		}
	}, [bassinId]);

	useEffect(() => {
		void Promise.resolve().then(charger);
	}, [charger]);

	async function executer(action: () => Promise<unknown>, succes: string) {
		setIsSubmitting(true);
		setActionError("");
		setMessage("");
		try {
			await action();
			setMessage(succes);
			await charger();
			return true;
		} catch (actionFailure) {
			setActionError(messageErreur(actionFailure, "L'opération a échoué."));
			return false;
		} finally {
			setIsSubmitting(false);
		}
	}

	if (isLoading) {
		return <div className="page"><Squelette variante="fiche" label="Chargement du bassin…" /></div>;
	}
	if (error || !bassin) {
		return (
			<div className="page">
				<Link className="lot-back-link" href="/bassins">← Bassins</Link>
				<p className="form-error" role="alert">{error || "Bassin introuvable."}</p>
			</div>
		);
	}

	const hapasActifs = bassin.hapas.filter((hapa) => hapa.actif).map((hapa) => ({ id: hapa.id, nom: hapa.nom }));
	const isInactive = bassin.statut !== "ACTIF";
	const avecHapas = accepteHapas(bassin.categorie);

	async function enregistrerEdition(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!edition || !bassin) return;
		const ok = await executer(
			() => modifierBassin(bassin.id, { reference: edition.reference.trim(), capacity: Number(edition.capacity) }),
			"Bassin modifié.",
		);
		if (ok) setEdition(null);
	}

	async function ajouterHapa(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!bassin || !nouveauHapa.trim()) return;
		const ok = await executer(() => creerHapa({ bassin: bassin.id, nom: nouveauHapa.trim() }), `Hapa « ${nouveauHapa.trim()} » ajouté.`);
		if (ok) setNouveauHapa("");
	}

	function basculerHapa(hapa: HapaRecord) {
		void executer(
			() => modifierHapa(hapa.id, { actif: !hapa.actif }),
			hapa.actif ? `Hapa « ${hapa.nom} » désactivé.` : `Hapa « ${hapa.nom} » réactivé.`,
		);
	}

	const onglets: { id: Onglet; label: string }[] = [
		...(avecHapas ? [{ id: "hapas" as const, label: "Hapas" }] : []),
		{ id: "mouvements", label: "Mouvements d'effectifs" },
		{ id: "mortalite", label: "Mortalité / perte" },
	];
	const ongletActif = !avecHapas && tab === "hapas" ? "mouvements" : tab;

	return (
		<div className="page">
			<Link className="lot-back-link" href="/bassins">← Bassins</Link>
			<PageHeader
				eyebrow={`Bassin · ${categorieLabel(bassin.categorie)}`}
				title={bassin.reference}
				description="Hapas, effectifs et mouvements du bassin."
				action={
					peutModifier ? (
						<div className="lot-actions">
							<button
								className="button button-ghost"
								type="button"
								onClick={() => setEdition({ reference: bassin.reference, capacity: String(bassin.capacity) })}
								disabled={edition !== null}
							>
								Modifier
							</button>
							<button
								className={`button ${isInactive ? "button-primary" : "button-danger"}`}
								type="button"
								onClick={() => setConfirmationStatut(true)}
							>
								{isInactive ? "Réactiver le bassin" : "Désactiver le bassin"}
							</button>
						</div>
					) : undefined
				}
			/>
			{message && <p className="form-success" role="status">{message}</p>}
			{actionError && <p className="form-error" role="alert">{actionError}</p>}

			{edition && (
				<form className="form-card wide" onSubmit={enregistrerEdition}>
					<div className="form-grid">
						<label>
							Référence
							<input
								type="text"
								value={edition.reference}
								onChange={(event) => setEdition({ ...edition, reference: event.target.value })}
								required
							/>
						</label>
						<label>
							Capacité
							<input
								type="number"
								min="1"
								step="1"
								value={edition.capacity}
								onChange={(event) => setEdition({ ...edition, capacity: event.target.value })}
								required
							/>
						</label>
					</div>
					<div className="form-actions">
						<button className="button button-ghost" type="button" onClick={() => setEdition(null)} disabled={isSubmitting}>
							Annuler
						</button>
						<button className="button button-primary" type="submit" disabled={isSubmitting}>
							{isSubmitting ? "Enregistrement..." : "Enregistrer"}
						</button>
					</div>
				</form>
			)}

			<dl className="treatment-meta">
				<div>
					<dt>Catégorie</dt>
					<dd>{categorieLabel(bassin.categorie)}</dd>
				</div>
				<div>
					<dt>Capacité</dt>
					<dd>{bassin.capacity.toLocaleString("fr-FR")}</dd>
				</div>
				<div>
					<dt>Statut</dt>
					<dd><span className={`badge ${isInactive ? "" : "badge-green"}`}>{isInactive ? "Inactif" : "Actif"}</span></dd>
				</div>
				{avecHapas && (
					<div>
						<dt>Hapas actifs</dt>
						<dd>{hapasActifs.length} / {bassin.hapas.length}</dd>
					</div>
				)}
			</dl>

			<nav className="lot-tabs" aria-label="Sections du bassin">
				{onglets.map((onglet) => (
					<button
						key={onglet.id}
						type="button"
						className={`lot-tab${ongletActif === onglet.id ? " is-active" : ""}`}
						aria-current={ongletActif === onglet.id ? "page" : undefined}
						onClick={() => setTab(onglet.id)}
					>
						{onglet.label}
					</button>
				))}
			</nav>

			{/* Chaque onglet est remonté à l'affichage : les chiffres restent à jour après une saisie. */}
			{ongletActif === "hapas" ? (
				<section className="ecloserie-section" aria-label="Hapas du bassin">
					{peutAjouterHapa && !isInactive && (
						<form className="list-toolbar lots-toolbar hapa-ajout" onSubmit={ajouterHapa}>
							<label className="journal-filter">
								<span>Nouveau hapa</span>
								<input
									type="text"
									value={nouveauHapa}
									onChange={(event) => setNouveauHapa(event.target.value)}
									placeholder="Nom du hapa"
									aria-label="Nom du nouveau hapa"
									required
								/>
							</label>
							{/* Toujours actif : le champ obligatoire signale un nom manquant. */}
							<button className="button button-primary" type="submit" disabled={isSubmitting}>
								{isSubmitting ? "Ajout..." : "+ Ajouter le hapa"}
							</button>
						</form>
					)}
					{bassin.hapas.length > 0 ? (
						<DataTable
							className={`ecloserie-table${peutModifierHapa ? " table-with-actions" : ""}`}
							headers={["Nom", "Capacité", "Statut", ...(peutModifierHapa ? ["Actions"] : [])]}
							rows={bassin.hapas.map((hapa) => [
								<strong key={`${hapa.id}-nom`}>{hapa.nom}</strong>,
								hapa.capacity ? hapa.capacity.toLocaleString("fr-FR") : "—",
								<span key={`${hapa.id}-statut`} className={`badge${hapa.actif ? " badge-green" : ""}`}>
									{hapa.actif ? "Actif" : "Inactif"}
								</span>,
								...(peutModifierHapa
									? [
											<button
												key={`${hapa.id}-action`}
												className={`button ${hapa.actif ? "button-ghost" : "button-primary"}`}
												type="button"
												onClick={() => basculerHapa(hapa)}
												disabled={isSubmitting || (isInactive && !hapa.actif)}
												title={isInactive && !hapa.actif ? "Réactivez d'abord le bassin." : undefined}
											>
												{hapa.actif ? "Désactiver" : "Réactiver"}
											</button>,
										]
									: []),
							])}
						/>
					) : (
						<p className="list-empty-state">Aucun hapa dans ce bassin.</p>
					)}
				</section>
			) : ongletActif === "mouvements" ? (
				<BassinMouvementsSection bassinId={bassin.id} hapas={hapasActifs} />
			) : (
				<MortalitePerteJournal
					bassinId={bassin.id}
					bassinCategorie={bassin.categorie}
					hapas={hapasActifs}
					readOnly={isInactive}
					readOnlyReason="Bassin inactif : aucune saisie n'est possible."
				/>
			)}

			{confirmationStatut && (
				<div className="user-dialog-backdrop" role="presentation" onClick={() => !isSubmitting && setConfirmationStatut(false)}>
					<div
						className="user-dialog"
						role="dialog"
						aria-modal="true"
						aria-labelledby="statut-bassin-title"
						onClick={(event) => event.stopPropagation()}
					>
						<h2 id="statut-bassin-title">{isInactive ? "Réactiver le bassin ?" : "Désactiver le bassin ?"}</h2>
						<p className="helper-text">
							{isInactive
								? "Le bassin redevient disponible. Ses hapas restent inactifs : réactivez-les un par un."
								: "Plus aucune saisie ne sera possible sur ce bassin, et tous ses hapas actifs seront désactivés."}
						</p>
						<div className="form-actions">
							<button className="button button-ghost" type="button" onClick={() => setConfirmationStatut(false)} disabled={isSubmitting}>
								Annuler
							</button>
							<button
								className={`button ${isInactive ? "button-primary" : "button-danger"}`}
								type="button"
								disabled={isSubmitting}
								onClick={async () => {
									await executer(
										() => modifierBassin(bassin.id, { statut: isInactive ? "ACTIF" : "INACTIF" }),
										isInactive ? "Bassin réactivé." : "Bassin désactivé, ainsi que ses hapas.",
									);
									setConfirmationStatut(false);
								}}
							>
								{isSubmitting ? "Enregistrement..." : isInactive ? "Réactiver" : "Désactiver"}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
