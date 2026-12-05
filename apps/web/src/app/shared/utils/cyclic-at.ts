/**
 * Élément d'une liste non vide à un index qui reboucle (palette de couleurs par rang).
 * Le type non vide garantit un résultat : pas de `undefined` à propager vers l'affichage.
 */
export function cyclicAt<T>(items: readonly [T, ...T[]], index: number): T {
  return items[index % items.length] ?? items[0];
}
