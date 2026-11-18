/**
 * Enveloppe un appel (ex. un aperçu rechargé à chaque saisie) : seule la réponse du dernier
 * appel est rendue ; les appels dépassés résolvent `undefined` (même en cas d'erreur), à ignorer par l'appelant.
 */
export function dernierAppelSeul<A extends unknown[], R>(
	fn: (...args: A) => Promise<R>,
): (...args: A) => Promise<R | undefined> {
	let compteur = 0;
	return async (...args: A) => {
		const numero = ++compteur;
		try {
			const resultat = await fn(...args);
			return numero === compteur ? resultat : undefined;
		} catch (erreur) {
			// L'erreur d'un appel dépassé ne doit pas remplacer l'état du plus récent.
			if (numero !== compteur) {
				return undefined;
			}
			throw erreur;
		}
	};
}
