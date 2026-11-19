/**
 * Indicateurs de chargement : icône animée, squelettes de contenu (liste, fiche, section, formulaire).
 * Le dessin est décoratif ; seul le libellé (masqué visuellement) est annoncé aux lecteurs d'écran.
 */

export type VarianteSquelette = "liste" | "fiche" | "section" | "formulaire";

function Bloc({ forme }: { forme: string }) {
	return <span className={`squelette-bloc squelette-${forme}`} />;
}

const DESSINS: Record<VarianteSquelette, string[]> = {
	// barre d'outils + 5 lignes de tableau
	liste: ["barre", "ligne", "ligne", "ligne", "ligne", "ligne"],
	// titre + 4 informations + onglets + 2 lignes
	fiche: ["titre", "case", "case", "case", "case", "onglets", "ligne", "ligne"],
	section: ["ligne", "ligne", "ligne-courte"],
	formulaire: ["champ", "champ", "champ", "champ"],
};

export function Squelette({ variante, label }: { variante: VarianteSquelette; label: string }) {
	return (
		<div className={`squelette squelette-${variante}`} role="status" aria-busy="true">
			<span className="sr-only">{label}</span>
			<div className="squelette-dessin" aria-hidden="true">
				{DESSINS[variante].map((forme, index) => (
					<Bloc key={index} forme={forme} />
				))}
			</div>
		</div>
	);
}

/** Valeur en attente dans une ligne d'informations (en-tête de fiche). */
export function SqueletteTexte() {
	return <span className="squelette-texte" aria-hidden="true" />;
}

export function IconeChargement() {
	return <span className="icone-chargement" aria-hidden="true" />;
}

/** Page en cours de chargement (changement de route). */
export function PageChargement() {
	return (
		<div className="page page-chargement">
			<p className="chargement-entete">
				<IconeChargement />
				<span>Chargement de la page…</span>
			</p>
			<Squelette variante="liste" label="Chargement de la page" />
		</div>
	);
}
