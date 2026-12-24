import { describe, expect, it } from "vitest";
import {
	PERIODE_MAX_JOURS,
	erreurPeriode,
	formatGrammes,
	formatPeriode,
	groupesSaisies,
	jourLocal,
	libelleStade,
	lignesPeriode,
	nombreJours,
	provendeAutorisee,
	resumeCumul,
} from "./provende.logic";
import { formatKg, type ConsommationProvende, type CumulCible } from "./types/provende.types";

/** fr-FR sépare les milliers par une espace fine insécable. */
const espaces = (texte: string) => texte.replace(/[  ]/g, " ");

describe("jourLocal", () => {
	it("donne le jour à Antananarivo (UTC+3), pas le jour UTC", () => {
		expect(jourLocal(new Date("2026-11-28T22:30:00Z"))).toBe("2026-11-29");
		expect(jourLocal(new Date("2026-11-28T20:30:00Z"))).toBe("2026-11-28");
	});
});

describe("nombreJours", () => {
	it("compte les deux bornes", () => {
		expect(nombreJours("2026-11-21", "2026-11-27")).toBe(7);
		expect(nombreJours("2026-11-27", "2026-11-27")).toBe(1);
		expect(nombreJours("2026-10-31", "2026-11-01")).toBe(2);
	});

	it("null si une date manque ou si la fin précède le début", () => {
		expect(nombreJours("", "2026-11-27")).toBeNull();
		expect(nombreJours("2026-11-28", "2026-11-27")).toBeNull();
	});
});

describe("erreurPeriode", () => {
	const aujourdhui = "2026-11-29";

	it("aucune erreur pour une période valide, y compris jusqu'à aujourd'hui", () => {
		expect(erreurPeriode("2026-11-21", "2026-11-27", aujourdhui)).toBeNull();
		expect(erreurPeriode("2026-11-29", "2026-11-29", aujourdhui)).toBeNull();
	});

	it("refuse une fin dans le futur", () => {
		expect(erreurPeriode("2026-11-28", "2026-11-30", aujourdhui)).toBe(
			"La date de fin ne peut pas être après aujourd'hui.",
		);
	});

	it("refuse une fin avant le début", () => {
		expect(erreurPeriode("2026-11-27", "2026-11-21", aujourdhui)).toBe(
			"La date de fin ne peut pas précéder la date de début.",
		);
	});

	it(`refuse plus de ${PERIODE_MAX_JOURS} jours`, () => {
		expect(erreurPeriode("2026-10-30", "2026-11-29", aujourdhui)).toBeNull();
		expect(erreurPeriode("2026-10-29", "2026-11-29", aujourdhui)).toBe(
			"Une période ne peut pas dépasser 31 jours (ici 32).",
		);
	});

	it("rien à dire tant qu'une date manque", () => {
		expect(erreurPeriode("", "", aujourdhui)).toBeNull();
	});
});

describe("provendeAutorisee", () => {
	it("bassin de traitement : seulement le type Traitement", () => {
		expect(provendeAutorisee("TRAITEMENT", "TRAITEMENT")).toBe(true);
		expect(provendeAutorisee("CROISSANCE", "TRAITEMENT")).toBe(false);
	});

	it("ailleurs : tous les types sauf Traitement", () => {
		for (const categorie of ["STOCKS", "GROSSISSEMENT"]) {
			expect(provendeAutorisee("TRAITEMENT", categorie)).toBe(false);
			expect(provendeAutorisee("DEMARRAGE", categorie)).toBe(true);
			expect(provendeAutorisee("GENITEURS", categorie)).toBe(true);
		}
	});

	it("type inconnu : refusé", () => {
		expect(provendeAutorisee(undefined, "STOCKS")).toBe(false);
	});
});

describe("lignesPeriode", () => {
	const hapas = [{ id_hapa: 1 }, { id_hapa: 2 }, { id_hapa: 3 }, { id_hapa: 4 }];

	it("maquette : 700 + 700 + 650, H4 vide → 2 050 g pour 3 hapas, seules les lignes saisies partent", () => {
		const resultat = lignesPeriode(hapas, { "1": "700", "2": "700", "3": "650", "4": "" });
		expect(resultat.lignes).toEqual([
			{ id_hapa: 1, quantite_g: 700 },
			{ id_hapa: 2, quantite_g: 700 },
			{ id_hapa: 3, quantite_g: 650 },
		]);
		expect(resultat.totalG).toBe(2050);
		expect(resultat.nombreCibles).toBe(3);
		expect(resultat.erreurs).toEqual({});
		expect(resultat.valide).toBe(true);
	});

	it("0 compte comme vide : la ligne n'est pas envoyée", () => {
		const resultat = lignesPeriode(hapas, { "1": "0", "2": "300" });
		expect(resultat.lignes).toEqual([{ id_hapa: 2, quantite_g: 300 }]);
		expect(resultat.nombreCibles).toBe(1);
	});

	it("bassin sans hapa : une seule ligne, sans id_hapa", () => {
		const resultat = lignesPeriode([{ id_hapa: null }], { bassin: "42000" });
		expect(resultat.lignes).toEqual([{ quantite_g: 42000 }]);
		expect(resultat.totalG).toBe(42000);
	});

	it("rien de saisi : invalide, sans erreur de ligne", () => {
		const resultat = lignesPeriode(hapas, {});
		expect(resultat.lignes).toEqual([]);
		expect(resultat.valide).toBe(false);
		expect(resultat.erreurs).toEqual({});
	});

	it("grammes entiers positifs seulement : erreur locale sur la ligne", () => {
		const resultat = lignesPeriode(hapas, { "1": "12.5", "2": "-3", "3": "abc", "4": "100" });
		expect(resultat.erreurs).toEqual({
			"1": "Nombre entier de grammes.",
			"2": "Nombre entier de grammes.",
			"3": "Nombre entier de grammes.",
		});
		expect(resultat.lignes).toEqual([{ id_hapa: 4, quantite_g: 100 }]);
		expect(resultat.valide).toBe(false);
	});

	it("au-delà du plafond du backend : erreur locale", () => {
		const resultat = lignesPeriode([{ id_hapa: null }], { bassin: "10000000000" });
		expect(resultat.erreurs.bassin).toBe("Au plus 9 999 999 999 g.");
		expect(resultat.valide).toBe(false);
	});
});

describe("formats", () => {
	it("formatGrammes : milliers séparés", () => {
		expect(espaces(formatGrammes(2050))).toBe("2 050 g");
	});

	it("formatPeriode : « du 21/11 au 27/11 (7 j) »", () => {
		expect(formatPeriode("2026-11-21", "2026-11-27", 7)).toBe("du 21/11 au 27/11 (7 j)");
		expect(formatPeriode("2026-11-27", "2026-11-27", 1)).toBe("le 27/11 (1 j)");
	});

	it("formatKg garde 3 décimales (total_kg au gramme près)", () => {
		expect(formatKg("2.050")).toBe("2,05 kg");
		expect(formatKg("0.125")).toBe("0,125 kg");
		expect(formatKg(null)).toBe("0 kg");
	});
});

function saisie(partiel: Partial<ConsommationProvende>): ConsommationProvende {
	return {
		id: 1,
		id_bassin: 5,
		reference_bassin: "BT-02",
		id_hapa: 1,
		nom_hapa: "H1",
		id_provende: 3,
		reference_provende: "PR-TRAIT-03",
		type_provende: "Traitement",
		date_debut: "2026-11-21",
		date_fin: "2026-11-27",
		nombre_jours: 7,
		date_distribution: "2026-11-27T23:59:00+03:00",
		quantite_kg: "0.700",
		quantite_g: 700,
		observation: "",
		statut: "VALIDE",
		motif_annulation: "",
		annulee_le: null,
		id_user: 1,
		created_at: "2026-11-28T08:00:00.100000+03:00",
		...partiel,
	};
}

describe("groupesSaisies", () => {
	it("maquette : les lignes d'un même envoi forment une saisie (3 hapas, 2,05 kg)", () => {
		const groupes = groupesSaisies([
			saisie({ id: 3, id_hapa: 3, nom_hapa: "H3", quantite_g: 650, created_at: "2026-11-28T08:00:00.300000+03:00" }),
			saisie({ id: 2, id_hapa: 2, nom_hapa: "H2", created_at: "2026-11-28T08:00:00.200000+03:00" }),
			saisie({ id: 1 }),
		]);
		expect(groupes).toHaveLength(1);
		expect(groupes[0].ids).toEqual([1, 2, 3]);
		expect(groupes[0].totalG).toBe(2050);
		expect(groupes[0].lignes.map((ligne) => [ligne.nom_hapa, ligne.quantite_g])).toEqual([
			["H1", 700],
			["H2", 700],
			["H3", 650],
		]);
		expect(groupes[0].periode).toBe("du 21/11 au 27/11 (7 j)");
	});

	it("période, provende, statut ou envoi différents : saisies distinctes, la plus récente d'abord", () => {
		const groupes = groupesSaisies([
			saisie({ id: 1 }),
			saisie({ id: 2, id_hapa: 2, statut: "ANNULEE" }),
			saisie({ id: 3, id_provende: 4, reference_provende: "PR-TRAIT-04" }),
			saisie({ id: 4, date_debut: "2026-11-14", date_fin: "2026-11-20", created_at: "2026-11-21T08:00:00+03:00" }),
			saisie({ id: 5, id_hapa: 2, created_at: "2026-11-28T09:30:00+03:00" }),
		]);
		expect(groupes.map((groupe) => groupe.ids)).toEqual([[5], [1], [2], [3], [4]]);
	});

	it("backend sans le retour 4 (ni date_debut, ni date_fin, ni quantite_g) : un jour, celui de date_distribution", () => {
		const ancienne = saisie({ quantite_kg: "1.250", date_distribution: "2026-11-26T22:30:00Z" }) as Partial<ConsommationProvende>;
		delete ancienne.date_debut;
		delete ancienne.date_fin;
		delete ancienne.nombre_jours;
		delete ancienne.quantite_g;
		const [groupe] = groupesSaisies([ancienne as ConsommationProvende]);
		// 22:30 UTC = 01:30 le 27/11 à Antananarivo.
		expect(groupe.periode).toBe("le 27/11 (1 j)");
		expect(groupe.date_debut).toBe("2026-11-27");
		expect(groupe.totalG).toBe(1250);
		expect(groupe.lignes[0].quantite_g).toBe(1250);
	});

	it("saisie ancienne d'un jour sans hapa : « le 27/11 (1 j) », bassin entier", () => {
		const [groupe] = groupesSaisies([
			saisie({ id_hapa: null, nom_hapa: null, date_debut: "2026-11-27", nombre_jours: 1 }),
		]);
		expect(groupe.periode).toBe("le 27/11 (1 j)");
		expect(groupe.lignes[0].nom_hapa).toBeNull();
	});
});

describe("resumeCumul", () => {
	const cibles: CumulCible[] = [
		{
			id_hapa: 1,
			nom_hapa: "H1",
			lot: { id: 9, reference: "LOT-T-015", stade: "EN_TRAITEMENT" },
			partage: false,
			date_ouverture_stade: "2026-11-02",
			total_kg: "3.200",
			derniere_saisie: "2026-11-27",
		},
		{
			id_hapa: 2,
			nom_hapa: "H2",
			lot: { id: 9, reference: "LOT-T-015", stade: "EN_TRAITEMENT" },
			partage: false,
			date_ouverture_stade: "2026-11-02",
			total_kg: "3.150",
			derniere_saisie: "2026-11-20",
		},
		{
			id_hapa: 7,
			nom_hapa: "H7",
			lot: null,
			partage: false,
			date_ouverture_stade: null,
			total_kg: null,
			derniere_saisie: null,
		},
	];

	it("total du bassin, ouverture la plus ancienne, dernière saisie la plus récente", () => {
		const resume = resumeCumul(cibles, null);
		expect(resume.totalKg).toBeCloseTo(6.35);
		expect(resume.ouverture).toBe("2026-11-02");
		expect(resume.derniere).toBe("2026-11-27");
		expect(resume.stade).toBe("du traitement");
		expect(resume.cibles).toHaveLength(3);
	});

	it("limité aux hapas de l'opération", () => {
		const resume = resumeCumul(cibles, new Set([2]));
		expect(resume.cibles.map((cible) => cible.id_hapa)).toEqual([2]);
		expect(resume.totalKg).toBeCloseTo(3.15);
		expect(resume.derniere).toBe("2026-11-20");
	});

	it("libellé du stade", () => {
		expect(libelleStade("EN_STOCK")).toBe("de la mise en stock");
		expect(libelleStade("EN_GROSSISSEMENT")).toBe("du grossissement");
		expect(libelleStade(undefined)).toBe("du stade");
	});
});
