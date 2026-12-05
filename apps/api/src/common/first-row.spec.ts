import { describe, it, expect } from 'vitest';
import { firstRow } from './first-row';

describe('firstRow()', () => {
  it('rend la première ligne', () => {
    expect(firstRow([{ id: 'a' }, { id: 'b' }], 'contexte')).toEqual({
      id: 'a',
    });
  });

  it("lève une erreur nommant le contexte quand la requête n'a rendu aucune ligne", () => {
    expect(() => firstRow([], 'users.update')).toThrow(
      'Aucune ligne retournée : users.update',
    );
  });
});
