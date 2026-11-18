/**
 * Enveloppe un appel (ex. un aperçu rechargé à chaque saisie) : seule la réponse du dernier
 * appel est rendue ; les appels dépassés résolvent `undefined`, à ignorer par l'appelant.
 */
export function dernierAppelSeul<A extends unknown[], R>(
	fn: (...args: A) => Promise<R>,
): (...args: A) => Promise<R | undefined> {
	let compteur = 0;
	return async (...args: A) => {
		const numero = ++compteur;
		const resultat = await fn(...args);
		return numero === compteur ? resultat : undefined;
	};
}
