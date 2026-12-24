import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	clicDeNavigation,
	demarrerNavigation,
	DELAI_MAXIMUM_NAVIGATION,
	navigationEnCours,
	surNavigation,
	terminerNavigation,
} from "./navigationEnCours";

const ici = { origin: "http://localhost:3000", pathname: "/production/lots" };
const clic = (href: string | null, extra: Partial<Parameters<typeof clicDeNavigation>[0]> = {}) =>
	clicDeNavigation({ href, target: "", download: false, button: 0, modificateur: false, ...extra }, ici);

describe("clicDeNavigation", () => {
	it("lien interne vers une autre page : navigation", () => {
		expect(clic("/production/lots/12")).toBe(true);
		expect(clic("http://localhost:3000/bassins")).toBe(true);
		expect(clic("/production/stock/nouveau?lot=3")).toBe(true);
	});

	it("même page (ancre, filtre d'adresse), autre site, nouvel onglet, téléchargement, clic modifié : pas d'indicateur", () => {
		expect(clic("/production/lots")).toBe(false);
		expect(clic("/production/lots?page=2")).toBe(false);
		expect(clic("#haut")).toBe(false);
		expect(clic("https://exemple.com/x")).toBe(false);
		expect(clic("mailto:a@b.c")).toBe(false);
		expect(clic(null)).toBe(false);
		expect(clic("/bassins", { target: "_blank" })).toBe(false);
		expect(clic("/bassins", { download: true })).toBe(false);
		expect(clic("/bassins", { button: 1 })).toBe(false);
		expect(clic("/bassins", { modificateur: true })).toBe(false);
	});
});

describe("état de navigation", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => {
		terminerNavigation();
		vi.useRealTimers();
	});

	it("démarre, prévient les abonnés, se termine à l'arrivée", () => {
		const abonne = vi.fn();
		const desabonner = surNavigation(abonne);
		demarrerNavigation();
		expect(navigationEnCours()).toBe(true);
		terminerNavigation();
		expect(navigationEnCours()).toBe(false);
		expect(abonne).toHaveBeenCalledTimes(2);
		desabonner();
	});

	it("se termine seule si la page n'arrive jamais (erreur réseau)", () => {
		demarrerNavigation();
		vi.advanceTimersByTime(DELAI_MAXIMUM_NAVIGATION);
		expect(navigationEnCours()).toBe(false);
	});
});
