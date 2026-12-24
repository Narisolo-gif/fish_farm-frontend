import { vi } from "vitest";

/** Un appel reçu par le faux backend : chemin complet, méthode, corps JSON décodé (ou `null`). */
export type AppelApi = { url: string; method: string; body: unknown };

/**
 * Remplace `fetch`, `window` et `localStorage` (avec un `access_token`) pour tester un service.
 * `repondre` décide de la réponse de chaque appel. Appeler `vi.unstubAllGlobals()` dans `afterEach`.
 */
export function mockApi(
	repondre: (appel: AppelApi) => { status?: number; body?: unknown },
): { appels: AppelApi[] } {
	const appels: AppelApi[] = [];
	const store = new Map([["access_token", "jeton-test"], ["refresh_token", "refresh-test"]]);
	const storage = {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => void store.set(k, v),
		removeItem: (k: string) => void store.delete(k),
	};
	vi.stubGlobal("localStorage", storage);
	vi.stubGlobal("window", { localStorage: storage, location: { assign: vi.fn() } });
	vi.stubGlobal(
		"fetch",
		vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
			const corps = typeof init.body === "string" && init.body !== "" ? JSON.parse(init.body) : null;
			const appel: AppelApi = { url: String(input), method: init.method ?? "GET", body: corps };
			appels.push(appel);
			const { status = 200, body = null } = repondre(appel);
			return new Response(status === 204 ? null : JSON.stringify(body), { status });
		}),
	);
	return { appels };
}
