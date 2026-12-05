/**
 * Valeur qu'un test attend présente (élément d'un tableau, argument d'un appel de mock) : la
 * rend typée sans `undefined`, ou fait échouer le test avec un message qui nomme ce qui manque.
 */
export function defined<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Valeur attendue absente : ${what}`);
  return value;
}
