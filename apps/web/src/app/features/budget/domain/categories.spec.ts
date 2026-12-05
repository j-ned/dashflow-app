import { BUDGET_CATEGORIES, categoryMeta, CATEGORY_GROUPS, normalizeCategory } from './categories';
import { itemAt } from '@shared/testing/item-at';

describe('categories taxonomy', () => {
  it('expose des groupes non vides', () => {
    expect(CATEGORY_GROUPS.length).toBeGreaterThan(0);
    expect(itemAt(CATEGORY_GROUPS, 0).categories.length).toBeGreaterThan(0);
  });

  it('categoryMeta résout un code connu', () => {
    const meta = categoryMeta('food');
    expect(meta.label).toBe('Alimentation');
    expect(meta.group).toBeTruthy();
  });

  it('categoryMeta retombe sur « Autre » pour un code inconnu', () => {
    expect(categoryMeta('inexistant').key).toBe('other');
  });

  it('normalizeCategory reste fonctionnel (rétro-compat)', () => {
    expect(normalizeCategory('ALIMENTATION').key).toBe('food');
  });

  it('liste les catégories dans un ordre stable, chacune avec sa propre clé', () => {
    expect(BUDGET_CATEGORIES.map((c) => c.key)).toEqual([
      'housing',
      'transport',
      'food',
      'health',
      'leisure',
      'subscription',
      'insurance',
      'envelope',
      'repayment',
      'other',
    ]);
    expect(categoryMeta('other')).toMatchObject({ key: 'other', label: 'Autre', group: 'Divers' });
  });

  it('range chaque catégorie dans exactement un groupe, en réutilisant la même définition', () => {
    expect(CATEGORY_GROUPS.map((g) => [g.key, g.categories.map((c) => c.key)])).toEqual([
      ['living', ['food', 'housing', 'transport']],
      ['recurring', ['subscription', 'insurance', 'repayment']],
      ['wellbeing', ['health', 'leisure']],
      ['misc', ['envelope', 'other']],
    ]);
    const grouped = CATEGORY_GROUPS.flatMap((g) => g.categories);
    expect(grouped).toHaveLength(BUDGET_CATEGORIES.length);
    for (const category of BUDGET_CATEGORIES) expect(grouped).toContain(category);
  });
});
