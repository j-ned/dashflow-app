/**
 * Élément d'une liste dans un test, sans `!` ni `?.` : un élément manquant fait échouer le test
 * avec un message clair au lieu d'une assertion qui comparerait `undefined`.
 */
export function itemAt<T>(list: ArrayLike<T>, index: number): T {
  const item = list[index];
  if (item === undefined) {
    throw new Error(`Aucun élément à l'index ${index} (longueur ${list.length})`);
  }
  return item;
}

/** Valeur d'un dictionnaire dans un test : une clé absente fait échouer le test avec un message clair. */
export function valueAt<T>(record: Readonly<Record<string, T>>, key: string): T {
  const value = record[key];
  if (value === undefined) {
    throw new Error(`Aucune valeur pour la clé « ${key} »`);
  }
  return value;
}
