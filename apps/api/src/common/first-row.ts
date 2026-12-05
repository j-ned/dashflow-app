/**
 * Première ligne d'un résultat que la requête garantit non vide (`insert … returning`, agrégat
 * sans `group by`, `update … returning` sur une ligne qui vient d'être lue). Un tableau vide est
 * alors un bug ou une course (ligne supprimée entre-temps) : erreur explicite plutôt qu'un
 * `undefined` typé comme une ligne.
 */
export function firstRow<T>(rows: readonly T[], context: string): T {
  const [first] = rows;
  if (first === undefined) {
    throw new Error(`Aucune ligne retournée : ${context}`);
  }
  return first;
}
