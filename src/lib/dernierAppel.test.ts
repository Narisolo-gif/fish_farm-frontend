import { describe, expect, it } from "vitest";
import { dernierAppelSeul } from "./dernierAppel";

function differe<T>() {
	let resoudre!: (valeur: T) => void;
	const promesse = new Promise<T>((r) => (resoudre = r));
	return { promesse, resoudre };
}

describe("dernierAppelSeul", () => {
	it("ignore la réponse d'un appel dépassé", async () => {
		const premier = differe<string>();
		const second = differe<string>();
		const reponses = [premier.promesse, second.promesse];
		const appeler = dernierAppelSeul((i: number) => reponses[i]);

		const a = appeler(0);
		const b = appeler(1);
		second.resoudre("récent");
		premier.resoudre("ancien");

		expect(await b).toBe("récent");
		expect(await a).toBeUndefined();
	});

	it("ignore l'erreur d'un appel dépassé", async () => {
		const premier = differe<string>();
		const appeler = dernierAppelSeul((i: number) => (i === 0 ? premier.promesse : Promise.resolve("récent")));
		const a = appeler(0);
		const b = appeler(1);
		premier.resoudre(Promise.reject(new Error("ancien")) as unknown as string);
		expect(await b).toBe("récent");
		await expect(a).resolves.toBeUndefined();
	});

	it("renvoie la valeur d'un appel seul", async () => {
		const appeler = dernierAppelSeul(async (x: number) => x * 2);
		expect(await appeler(3)).toBe(6);
	});
});
