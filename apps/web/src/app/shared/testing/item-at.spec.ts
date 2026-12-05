import { itemAt, valueAt } from './item-at';

describe('itemAt', () => {
  it("renvoie l'élément présent à l'index", () => {
    expect(itemAt(['a', 'b'], 1)).toBe('b');
  });

  it("lève une erreur explicite quand l'index est hors de la liste", () => {
    expect(() => itemAt(['a'], 1)).toThrow("Aucun élément à l'index 1 (longueur 1)");
  });
});

describe('valueAt', () => {
  it('renvoie la valeur de la clé présente', () => {
    expect(valueAt({ a: 1 }, 'a')).toBe(1);
  });

  it('lève une erreur explicite quand la clé est absente', () => {
    expect(() => valueAt({ a: 1 }, 'b')).toThrow('Aucune valeur pour la clé « b »');
  });
});
