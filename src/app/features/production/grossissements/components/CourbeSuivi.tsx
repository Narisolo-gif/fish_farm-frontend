import { formatDecimal } from "@/lib/formatters";
import { echelleX, segments, type PointCourbe } from "@/app/features/production/grossissements/suivi.logic";

const LARGEUR = 320;
const HAUTEUR = 160;
const MARGE_X = 28;
const HAUT = 14;
const BAS = 134;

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
 * un `null` coupe la courbe, dernier point mis en évidence, infobulle native au survol.
 * `barres` : valeurs de période en barres, `ligne` : valeurs cumulées (GMQ, ICA).
 */
export function CourbeSuivi({
	titre,
	ligne,
	barres = [],
	unite,
	nature,
	seuil,
}: {
	titre: string;
	ligne: PointCourbe[];
	barres?: PointCourbe[];
	unite: string;
	nature: string;
	seuil?: number | null;
}) {
	const tous = [...ligne, ...barres];
	const valeurs = tous.flatMap((p) => (p.valeur === null ? [] : [p.valeur]));
	const max = Math.max(...valeurs, seuil ?? 0, 0) * 1.1 || 1;
	const x = echelleX(tous.map((p) => p.jour), { largeur: LARGEUR, marge: MARGE_X });
	const y = (valeur: number) => BAS - (valeur / max) * (BAS - HAUT);
	const derniere = [...ligne].reverse().find((p) => p.valeur !== null);
	const jours = tous.map((p) => p.jour);
	const description = valeurs.length
		? `${titre} : ${ligne.filter((p) => p.valeur !== null).length} point(s), dernière valeur ${derniere ? infobulle(derniere, unite, nature) : "—"}.`
		: `${titre} : aucune valeur.`;

	return (
		<section className="panel grossissement-chart-panel" aria-label={titre}>
			<h3 className="suivi-chart-title">
				{titre} {unite && <small>({unite})</small>}
			</h3>
			<svg className="grossissement-chart suivi-chart" viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} role="img" aria-label={description}>
				<g className="grossissement-chart-gridlines">
					<line x1={MARGE_X} x2={LARGEUR - 8} y1={BAS} y2={BAS} />
					<line x1={MARGE_X} x2={LARGEUR - 8} y1={(HAUT + BAS) / 2} y2={(HAUT + BAS) / 2} />
					<line x1={MARGE_X} x2={LARGEUR - 8} y1={HAUT} y2={HAUT} />
				</g>
				<text x={2} y={HAUT + 4}>{formatDecimal(max / 1.1)}</text>
				<text x={2} y={BAS}>0</text>

				{seuil != null && (
					<g>
						<line className="suivi-chart-seuil" x1={MARGE_X} x2={LARGEUR - 8} y1={y(seuil)} y2={y(seuil)} />
						<text x={LARGEUR - 8} y={y(seuil) - 4} textAnchor="end">seuil {formatDecimal(seuil)} {unite}</text>
					</g>
				)}

				{barres.map((point) =>
					point.valeur === null ? null : (
						<rect
							key={`b-${point.jour}`}
							className="grossissement-chart-bar is-secondary"
							x={x(point.jour) - 5}
							y={y(point.valeur)}
							width={10}
							height={BAS - y(point.valeur)}
						>
							<title>{`Période : ${infobulle(point, unite, nature)}`}</title>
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
							className={`suivi-chart-point${point === derniere ? " is-last" : ""}`}
							cx={x(point.jour)}
							cy={y(point.valeur)}
							r={point === derniere ? 5 : 3}
						>
							<title>{infobulle(point, unite, nature)}</title>
						</circle>
					),
				)}

				{jours.length > 0 && (
					<>
						<text x={MARGE_X} y={HAUTEUR - 8}>J{Math.min(...jours)}</text>
						<text x={LARGEUR - 8} y={HAUTEUR - 8} textAnchor="end">J{Math.max(...jours)}</text>
					</>
				)}
			</svg>
			{barres.length > 0 && (
				<p className="suivi-chart-legend">
					<span className="grossissement-legend-swatch is-secondary" /> période · <span className="suivi-legend-line" /> cumulé
				</p>
			)}
		</section>
	);
}
