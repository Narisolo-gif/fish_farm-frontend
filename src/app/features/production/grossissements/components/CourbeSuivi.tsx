"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { formatDecimal } from "@/lib/formatters";
import {
	echelleX,
	etiquettesAbscisse,
	resumePoint,
	segments,
	type PointCourbe,
} from "@/app/features/production/grossissements/suivi.logic";

/** Point sélectionné : sa position dans le SVG et le résumé affiché dans la fenêtre. */
type Selection = { cle: string; cx: number; cy: number; resume: ReturnType<typeof resumePoint> };

const LARGEUR = 560;
const HAUTEUR = 280;
const GAUCHE = 52;
const DROITE = 24;
const HAUT = 18;
const BAS = 222;
/** Écart minimal entre deux étiquettes de l'axe, pour qu'elles ne se chevauchent pas. */
const ECART_ETIQUETTES = 34;

function formatDate(value: string) {
	const [annee, mois, jour] = value.slice(0, 10).split("-");
	return annee && mois && jour ? `${jour}/${mois}/${annee}` : value;
}

function infobulle(point: PointCourbe, unite: string, nature: string) {
	const valeur = point.valeur === null ? "—" : `${formatDecimal(point.valeur)}${unite ? ` ${unite}` : ""}`;
	return `${formatDate(point.date)} · jour ${point.jour} · ${valeur} (${nature})`;
}

/**
 * Courbe du suivi en SVG, sans dépendance : abscisse en jours de cycle (proportionnelle),
 * étape (P0 = mise en place, P1, P2… = pesées) et jour sous chaque point, un `null` coupe la courbe,
 * dernier point mis en évidence, infobulle au survol, légende sous la courbe.
 * `barres` : valeurs de période (GMQ, ICA) ; `ligne` : valeurs cumulées ou mesurées.
 */
export function CourbeSuivi({
	titre,
	ligne,
	libelleLigne,
	barres = [],
	libelleBarres = "",
	avecInitial,
	unite,
	nature,
	seuil,
}: {
	titre: string;
	ligne: PointCourbe[];
	libelleLigne: string;
	barres?: PointCourbe[];
	libelleBarres?: string;
	avecInitial: boolean;
	unite: string;
	nature: string;
	seuil?: number | null;
}) {
	const tous = [...ligne, ...barres];
	const valeurs = tous.flatMap((p) => (p.valeur === null ? [] : [p.valeur]));
	const maxValeur = Math.max(...valeurs, seuil ?? 0, 0);
	const max = maxValeur * 1.1 || 1;
	const x = echelleX(tous.map((p) => p.jour), { largeur: LARGEUR - DROITE + GAUCHE, marge: GAUCHE });
	const y = (valeur: number) => BAS - (valeur / max) * (BAS - HAUT);
	const derniere = [...ligne].reverse().find((p) => p.valeur !== null);
	const graduations = [0, max / 2, max];

	// Étiquettes de l'axe : une par point de la série la plus longue, sans chevauchement.
	const reference = ligne.length >= barres.length ? ligne : barres;
	const etiquettes = etiquettesAbscisse(reference, { avecInitial }).reduce<ReturnType<typeof etiquettesAbscisse>>(
		(gardees, etiquette) => {
			const derniereGardee = gardees.at(-1);
			return derniereGardee && x(etiquette.jour) - x(derniereGardee.jour) < ECART_ETIQUETTES ? gardees : [...gardees, etiquette];
		},
		[],
	);

	// Fenêtre de résumé ouverte au clic (ou Entrée) sur un point ; fermée par Échap, la croix ou un clic ailleurs.
	const [selection, setSelection] = useState<Selection | null>(null);
	const zone = useRef<HTMLDivElement>(null);
	const etapes = new Map(
		[...etiquettesAbscisse(ligne, { avecInitial }), ...etiquettesAbscisse(barres, { avecInitial: false })].map((e) => [
			e.jour,
			e.etape,
		]),
	);

	useEffect(() => {
		if (!selection) return;
		function fermerSiDehors(event: MouseEvent) {
			if (zone.current && !zone.current.contains(event.target as Node)) setSelection(null);
		}
		function fermerSurEchap(event: globalThis.KeyboardEvent) {
			if (event.key === "Escape") setSelection(null);
		}
		document.addEventListener("mousedown", fermerSiDehors);
		document.addEventListener("keydown", fermerSurEchap);
		return () => {
			document.removeEventListener("mousedown", fermerSiDehors);
			document.removeEventListener("keydown", fermerSurEchap);
		};
	}, [selection]);

	function basculer(cle: string, point: PointCourbe, serie: string, cx: number, cy: number) {
		setSelection((courante) =>
			courante?.cle === cle
				? null
				: { cle, cx, cy, resume: resumePoint(point, { serie, etape: etapes.get(point.jour) ?? "—", unite, nature }) },
		);
	}

	function interactif(cle: string, point: PointCourbe, serie: string, cx: number, cy: number) {
		return {
			tabIndex: 0,
			role: "button",
			"aria-label": `${serie}, ${etapes.get(point.jour) ?? ""} jour ${point.jour} : afficher le résumé`,
			"aria-expanded": selection?.cle === cle,
			onClick: () => basculer(cle, point, serie, cx, cy),
			onKeyDown: (event: KeyboardEvent<SVGElement>) => {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					basculer(cle, point, serie, cx, cy);
				}
			},
		};
	}

	const description = valeurs.length
		? `${titre} : ${ligne.filter((p) => p.valeur !== null).length} point(s), dernière valeur ${derniere ? infobulle(derniere, unite, nature) : "—"}.`
		: `${titre} : aucune valeur.`;

	return (
		<section className="panel grossissement-chart-panel" aria-label={titre}>
			<h3 className="suivi-chart-title">
				{titre} {unite && <small>({unite})</small>}
			</h3>
			<div className="suivi-chart-zone" ref={zone}>
			<svg className="suivi-chart" viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} role="group" aria-label={description}>
				<g className="grossissement-chart-gridlines">
					{graduations.map((valeur) => (
						<line key={valeur} x1={GAUCHE} x2={LARGEUR - DROITE} y1={y(valeur)} y2={y(valeur)} />
					))}
				</g>
				{graduations.map((valeur) => (
					<text key={`g-${valeur}`} x={GAUCHE - 8} y={y(valeur) + 4} textAnchor="end">
						{formatDecimal(valeur, valeur >= 100 ? 0 : 1)}
					</text>
				))}

				{seuil != null && (
					<line className="suivi-chart-seuil" x1={GAUCHE} x2={LARGEUR - DROITE} y1={y(seuil)} y2={y(seuil)} />
				)}

				{barres.map((point) =>
					point.valeur === null ? null : (
						<rect
							key={`b-${point.jour}`}
							className={`grossissement-chart-bar is-secondary suivi-chart-cible${selection?.cle === `b-${point.jour}` ? " is-selected" : ""}`}
							x={x(point.jour) - 9}
							y={y(point.valeur)}
							width={18}
							height={BAS - y(point.valeur)}
							{...interactif(`b-${point.jour}`, point, libelleBarres, x(point.jour), y(point.valeur))}
						>
							<title>{`${libelleBarres} : ${infobulle(point, unite, nature)}`}</title>
						</rect>
					),
				)}

				{segments(ligne).map((morceau) => (
					<polyline
						key={`s-${morceau[0].jour}`}
						className="grossissement-chart-line"
						points={morceau.map((p) => `${x(p.jour)},${y(p.valeur as number)}`).join(" ")}
					/>
				))}
				{ligne.map((point) =>
					point.valeur === null ? null : (
						<circle
							key={`p-${point.jour}`}
							className={`suivi-chart-point suivi-chart-cible${point === derniere ? " is-last" : ""}${selection?.cle === `p-${point.jour}` ? " is-selected" : ""}`}
							cx={x(point.jour)}
							cy={y(point.valeur)}
							r={point === derniere ? 6 : 4}
							{...interactif(`p-${point.jour}`, point, libelleLigne, x(point.jour), y(point.valeur))}
						>
							<title>{`${libelleLigne} : ${infobulle(point, unite, nature)}`}</title>
						</circle>
					),
				)}

				<line className="suivi-chart-axe" x1={GAUCHE} x2={LARGEUR - DROITE} y1={BAS} y2={BAS} />
				{etiquettes.map((etiquette) => (
					<g key={`e-${etiquette.jour}`} className="suivi-chart-etiquette">
						<line x1={x(etiquette.jour)} x2={x(etiquette.jour)} y1={BAS} y2={BAS + 5} />
						<text x={x(etiquette.jour)} y={BAS + 20} textAnchor="middle" className="is-etape">
							{etiquette.etape}
						</text>
						<text x={x(etiquette.jour)} y={BAS + 35} textAnchor="middle">
							{etiquette.detail}
						</text>
					</g>
				))}
				<text x={LARGEUR - DROITE} y={HAUTEUR - 4} textAnchor="end">jour de cycle</text>
			</svg>

			{selection && (
				<div
					className={`suivi-point-popup${selection.cy < HAUTEUR * 0.45 ? " is-below" : ""}${
						selection.cx < LARGEUR * 0.25 ? " is-start" : selection.cx > LARGEUR * 0.75 ? " is-end" : ""
					}`}
					role="dialog"
					aria-label={`Résumé : ${selection.resume.titre}`}
					style={{
						left: `${(selection.cx / LARGEUR) * 100}%`,
						top: `${(selection.cy / HAUTEUR) * 100}%`,
					}}
				>
					<div className="suivi-point-popup-header">
						<strong>{selection.resume.titre}</strong>
						<button type="button" className="suivi-point-popup-close" onClick={() => setSelection(null)} aria-label="Fermer le résumé">
							×
						</button>
					</div>
					<dl>
						{selection.resume.lignes.map(([libelle, valeur]) => (
							<div key={libelle}>
								<dt>{libelle}</dt>
								<dd>{valeur}</dd>
							</div>
						))}
					</dl>
				</div>
			)}
			</div>

			<ul className="suivi-chart-legend" aria-label={`Légende : ${titre}`}>
				<li>
					<span className="suivi-legend-line" aria-hidden="true" /> {libelleLigne}
				</li>
				{barres.length > 0 && (
					<li>
						<span className="suivi-legend-bar" aria-hidden="true" /> {libelleBarres}
					</li>
				)}
				{seuil != null && (
					<li>
						<span className="suivi-legend-seuil" aria-hidden="true" /> Seuil de vente ({formatDecimal(seuil, 0)} {unite})
					</li>
				)}
				<li className="suivi-legend-note">P0 : mise en place · P1, P2… : pesées</li>
			</ul>
		</section>
	);
}
