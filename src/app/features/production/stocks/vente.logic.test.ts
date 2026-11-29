import { describe, expect, it } from "vitest";
import { dateSortieVente, stocksVendables, venteLignes } from "./vente.logic";

describe("stocksVendables", () => {
	const stock = (id: number, id_lot: number, finalite: string | null) => ({ id, id_lot, finalite });
	it("garde les stocks vente ou mixte dont le lot n'est pas clôturé", () => {
		const stocks = [
			stock(1, 10, "VENTE"),
			stock(2, 11, "MIXTE"),
			stock(3, 12, "GROSSISSEMENT"),
			stock(4, 13, "VENTE"),
			stock(5, 14, "MIXTE"),
		];
		const lots = [
			{ id: 10, stade: "EN_STOCK" },
			{ id: 11, stade: "EN_GROSSISSEMENT" },
			{ id: 12, stade: "EN_STOCK" },
			{ id: 13, stade: "CLOTUREE" },
			{ id: 14, stade: "EN_STOCK" },
		];
		// Un lot mixte parti au grossissement garde ses hapas vente en stock : il reste vendable.
		expect(stocksVendables(stocks, lots).map((s) => s.id)).toEqual([1, 2, 5]);
	});
});

const apercu = [
	{ id_hapa: 3, nom_hapa: "H3", effectif: 986 },
	{ id_hapa: 4, nom_hapa: "H4", effectif: 940 },
];

describe("venteLignes", () => {
	it("état après la vente, total vendu, hapas libérés et corps", () => {
		const resultat = venteLignes(apercu, { 3: "986", 4: "400" });
		expect(resultat.lignes.map((ligne) => [ligne.reste, ligne.libere, ligne.erreur])).toEqual([
			[0, true, null],
			[540, false, null],
		]);
		expect(resultat.lignes[0].etat).toBe("Hapa libéré");
		expect(resultat.lignes[1].etat).toMatch(/^Reste 540 en stock$/);
		expect(resultat.total).toBe(1386);
		expect(resultat.liberes).toBe(1);
		expect(resultat.corps).toEqual([
			{ id_hapa: 3, quantite: 986 },
			{ id_hapa: 4, quantite: 400 },
		]);
		expect(resultat.valide).toBe(true);
	});

	it("une quantité vide ou nulle n'est pas envoyée et laisse le hapa en stock", () => {
		const resultat = venteLignes(apercu, { 3: "", 4: "0" });
		expect(resultat.corps).toEqual([]);
		expect(resultat.total).toBe(0);
		expect(resultat.liberes).toBe(0);
		expect(resultat.lignes.map((ligne) => ligne.reste)).toEqual([986, 940]);
		expect(resultat.valide).toBe(false);
	});

	it("une quantité au-delà de l'effectif est une erreur locale", () => {
		const resultat = venteLignes(apercu, { 3: "1000" });
		expect(resultat.lignes[0].erreur).toMatch(/dépasse l'effectif du hapa/);
		expect(resultat.valide).toBe(false);
	});

	it("une quantité négative ou décimale est une erreur locale", () => {
		const resultat = venteLignes(apercu, { 3: "-1", 4: "2.5" });
		expect(resultat.lignes.every((ligne) => ligne.erreur !== null)).toBe(true);
		expect(resultat.corps).toEqual([]);
		expect(resultat.valide).toBe(false);
	});
});

describe("dateSortieVente", () => {
	it("vide ou aujourd'hui : pas de date envoyée, le serveur prend l'heure courante", () => {
		expect(dateSortieVente("", "2026-11-29")).toBeUndefined();
		expect(dateSortieVente("2026-11-29", "2026-11-29")).toBeUndefined();
	});

	it("autre jour : midi, avec le décalage de Madagascar", () => {
		expect(dateSortieVente("2026-11-28", "2026-11-29")).toBe("2026-11-28T12:00:00+03:00");
	});
});
