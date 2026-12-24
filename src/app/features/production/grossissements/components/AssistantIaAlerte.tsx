"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ActionIcon } from "@/components/ActionIcon";
import { SectionHeading } from "@/components/ui";
import { IconeChargement } from "@/components/Chargement";
import { expliquerAlerte } from "@/app/features/production/grossissements/services/grossissementApi";
import {
	doitDemanderExplication,
	messageErreurExplication,
	type EtatExplication,
} from "@/app/features/production/grossissements/explication.logic";
import type { AlerteSuivi } from "@/app/features/production/grossissements/types/grossissement.types";

/**
 * Explications des alertes d'un lot, gardées en mémoire le temps de la visite de la page
 * (rien en base ni dans localStorage). Une seule demande à la fois.
 */
export function useExplicationsAlertes(idLot: number) {
	const [etats, setEtats] = useState<Record<string, EtatExplication>>({});
	const [choisie, setChoisie] = useState<{ idLot: number; code: string } | null>(null);
	// Incrémenté à chaque clic : sert de `key` au panneau, qui se rouvre s'il était replié.
	const [ouverture, setOuverture] = useState(0);
	const demandeEnCours = useRef(false);

	function expliquer(code: string, regenerer = false) {
		if (demandeEnCours.current) return;
		const cle = `${idLot}:${code}`;
		setChoisie({ idLot, code });
		setOuverture((n) => n + 1);
		if (!doitDemanderExplication(etats[cle], regenerer)) return;
		demandeEnCours.current = true;
		setEtats((courants) => ({ ...courants, [cle]: { statut: "chargement" } }));
		expliquerAlerte(idLot, code)
			.then((reponse) => setEtats((courants) => ({ ...courants, [cle]: { statut: "succes", analyse: reponse.analyse } })))
			.catch((erreur: unknown) =>
				setEtats((courants) => ({ ...courants, [cle]: { statut: "erreur", message: messageErreurExplication(erreur) } })),
			)
			.finally(() => {
				demandeEnCours.current = false;
			});
	}

	return {
		codeChoisi: choisie?.idLot === idLot ? choisie.code : null,
		ouverture,
		etat: (code: string): EtatExplication | undefined => etats[`${idLot}:${code}`],
		enCours: Object.values(etats).some((etat) => etat.statut === "chargement"),
		expliquer,
	};
}

/**
 * Panneau « Assistant IA » : la demande (bulle « Vous ») puis la réponse en 3 parties, sans zone de saisie.
 * Repliable ; un nouveau clic sur « Expliquer » le rouvre (le parent change sa `key`).
 */
export function AssistantIaAlerte({
	alerte,
	etat,
	enCours,
	onRegenerer,
}: {
	alerte: AlerteSuivi;
	etat: EtatExplication | undefined;
	enCours: boolean;
	onRegenerer: () => void;
}) {
	const panneau = useRef<HTMLElement>(null);
	const idContenu = useId();
	const [replie, setReplie] = useState(false);

	// Le panneau peut être hors de l'écran (mobile, longue liste d'alertes) : on l'amène à la vue.
	useEffect(() => {
		panneau.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
	}, [alerte.code]);

	return (
		<section ref={panneau} className="panel discussion-widget assistant-ia" aria-label="Assistant IA">
			<div className="discussion-widget-heading">
				<SectionHeading
					title="Assistant IA"
					action={
						<button
							className="button button-ghost icon-button"
							type="button"
							aria-expanded={!replie}
							aria-controls={idContenu}
							aria-label={replie ? "Déplier l'assistant IA" : "Replier l'assistant IA"}
							title={replie ? "Déplier" : "Replier"}
							onClick={() => setReplie((valeur) => !valeur)}
						>
							<ActionIcon name={replie ? "expand" : "collapse"} />
						</button>
					}
				/>
				{!replie && <p>Explication d&apos;une alerte du suivi, à partir des données du lot.</p>}
			</div>

			<div id={idContenu} className="assistant-ia-contenu" hidden={replie}>
				<div className="discussion-widget-messages" aria-live="polite">
					<article className="discussion-widget-message">
						<span>Vous</span>
						<p>Expliquer l&apos;alerte : {alerte.message}</p>
					</article>

					{etat?.statut === "chargement" && (
						<p className="assistant-ia-attente">
							<IconeChargement /> Analyse en cours…
						</p>
					)}

					{etat?.statut === "erreur" && <p className="form-error">{etat.message}</p>}

					{etat?.statut === "succes" && (
						<article className="assistant-ia-reponse">
							<span>Assistant IA</span>
							<h3>Constat</h3>
							<p>{etat.analyse.constat}</p>
							<h3>Explication</h3>
							<p>{etat.analyse.explication}</p>
							<h3>Action proposée</h3>
							<p>{etat.analyse.action_proposee}</p>
						</article>
					)}
				</div>

				{etat?.statut === "succes" && (
					<p className="discussion-widget-note assistant-ia-mention">
						Réponse générée par IA : aide à la décision, à vérifier. Aucune décision n&apos;est prise automatiquement.
					</p>
				)}

				{etat && etat.statut !== "chargement" && (
					<div className="assistant-ia-actions">
						<button className="button button-ghost button-petit" type="button" onClick={onRegenerer} disabled={enCours}>
							{etat.statut === "erreur" ? "Réessayer" : "Régénérer"}
						</button>
					</div>
				)}
			</div>
		</section>
	);
}
