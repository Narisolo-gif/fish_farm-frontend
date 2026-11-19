import { describe, expect, it } from "vitest";
import { formatDate, formatDateHeure, formatDecimal, listResults, parseDecimal, todayIso } from "./formatters";

describe("parseDecimal", () => {
	it("lit un décimal renvoyé en chaîne", () => {
		expect(parseDecimal("20.00")).toBe(20);
	});

	it.each(["", null, undefined, "abc"])("renvoie null pour %s", (valeur) => {
		expect(parseDecimal(valeur)).toBeNull();
	});

	it("garde un nombre", () => {
		expect(parseDecimal(3.5)).toBe(3.5);
	});
});

describe("formatDecimal", () => {
	it("formate en français avec le nombre de décimales demandé", () => {
		expect(formatDecimal("1234.5", 2).replace(/\s/g, " ")).toBe("1 234,50");
	});

	it("affiche un tiret pour une valeur absente", () => {
		expect(formatDecimal(null)).toBe("—");
	});
});

describe("todayIso", () => {
	it("donne la date du jour à Antananarivo (UTC+3)", () => {
		expect(todayIso(new Date("2026-11-17T22:30:00Z"))).toBe("2026-11-18");
	});
});

describe("listResults", () => {
	it("accepte un tableau ou une réponse paginée", () => {
		expect(listResults([1])).toEqual([1]);
		expect(listResults({ results: [2] })).toEqual([2]);
	});
});

describe("formatDate (date longue, norme de l'application)", () => {
	it("date AAAA-MM-JJ : jour, mois en lettres, année, sans passer par le fuseau du navigateur", () => {
		expect(formatDate("2026-11-19")).toBe("19 novembre 2026");
		expect(formatDate("2026-08-05")).toBe("5 août 2026");
	});

	it("premier du mois : « 1er »", () => {
		expect(formatDate("2026-12-01")).toBe("1er décembre 2026");
	});

	it("date-heure du backend : jour à Madagascar (UTC+3)", () => {
		expect(formatDate("2026-11-18T22:30:00Z")).toBe("19 novembre 2026");
		expect(formatDate("2026-11-19T08:00:00+03:00")).toBe("19 novembre 2026");
	});

	it("vide : tiret ; illisible : valeur telle quelle", () => {
		expect(formatDate(null)).toBe("—");
		expect(formatDate(undefined)).toBe("—");
		expect(formatDate("")).toBe("—");
		expect(formatDate("hier")).toBe("hier");
	});
});

describe("formatDateHeure", () => {
	it("date longue et heure à Madagascar", () => {
		expect(formatDateHeure("2026-11-19T05:07:00Z")).toBe("19 novembre 2026 à 08:07");
		expect(formatDateHeure("2026-11-01T08:07:00+03:00")).toBe("1er novembre 2026 à 08:07");
	});

	it("vide : tiret ; illisible : valeur telle quelle", () => {
		expect(formatDateHeure(null)).toBe("—");
		expect(formatDateHeure("n'importe quoi")).toBe("n'importe quoi");
	});
});
