import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IconeChargement, PageChargement, Squelette, SqueletteTexte } from "./Chargement";

const rendu = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);

describe("Squelette", () => {
	it("annonce le chargement aux lecteurs d'écran, le dessin reste décoratif", () => {
		const html = rendu(createElement(Squelette, { variante: "liste", label: "Chargement des lots" }));
		expect(html).toMatch(/role="status"/);
		expect(html).toMatch(/aria-busy="true"/);
		expect(html).toContain('<span class="sr-only">Chargement des lots</span>');
		expect(html).toMatch(/class="squelette-dessin" aria-hidden="true"/);
	});

	it.each([
		["liste", 6],
		["fiche", 8],
		["section", 3],
		["formulaire", 4],
	] as const)("variante %s : %i blocs", (variante, blocs) => {
		const html = rendu(createElement(Squelette, { variante, label: "x" }));
		expect(html).toContain(`squelette-${variante}`);
		expect(html.match(/squelette-bloc/g)?.length).toBe(blocs);
	});
});

describe("IconeChargement et SqueletteTexte", () => {
	it("sont décoratifs", () => {
		expect(rendu(createElement(IconeChargement))).toBe('<span class="icone-chargement" aria-hidden="true"></span>');
		expect(rendu(createElement(SqueletteTexte))).toBe('<span class="squelette-texte" aria-hidden="true"></span>');
	});
});

describe("PageChargement", () => {
	it("navigation : seule l'icône tourne, les squelettes sont dans la page d'arrivée", () => {
		const html = rendu(createElement(PageChargement));
		expect(html).toMatch(/role="status"/);
		expect(html).toContain("icone-chargement icone-chargement-page");
		expect(html).toContain("Chargement de la page…");
		expect(html).not.toContain("squelette");
	});
});
