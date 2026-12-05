// category est un champ texte libre (pas de table) : matching tolérant accent+casse pour éviter que « Alimentation » et « alimentation » tombent en « Autre ».
import { foldText } from './fold-text';

type BudgetCategoryKey =
  | 'housing'
  | 'transport'
  | 'food'
  | 'health'
  | 'leisure'
  | 'subscription'
  | 'insurance'
  | 'envelope'
  | 'repayment'
  | 'other';

export type BudgetCategory = {
  readonly key: BudgetCategoryKey;
  /** Libellé FR canonique = valeur historiquement stockée en base. */
  readonly label: string;
  readonly i18nKey: string;
  readonly color: string;
};

/**
 * Table indexée par clé : le type exige une entrée par `BudgetCategoryKey`, les groupes y
 * puisent sans recherche ni assertion. L'ordre d'écriture fixe celui de `BUDGET_CATEGORIES`.
 */
const CATEGORY_BY_KEY: Readonly<Record<BudgetCategoryKey, BudgetCategory>> = {
  housing: {
    key: 'housing',
    label: 'Logement',
    i18nKey: 'budget.analytics.category.housing',
    color: 'var(--color-ib-blue)',
  },
  transport: {
    key: 'transport',
    label: 'Transport',
    i18nKey: 'budget.analytics.category.transport',
    color: 'var(--color-ib-cyan)',
  },
  food: {
    key: 'food',
    label: 'Alimentation',
    i18nKey: 'budget.analytics.category.food',
    color: 'var(--color-ib-green)',
  },
  health: {
    key: 'health',
    label: 'Santé',
    i18nKey: 'budget.analytics.category.health',
    color: 'var(--color-ib-red)',
  },
  leisure: {
    key: 'leisure',
    label: 'Loisirs',
    i18nKey: 'budget.analytics.category.leisure',
    color: 'var(--color-ib-purple)',
  },
  subscription: {
    key: 'subscription',
    label: 'Abonnement',
    i18nKey: 'budget.analytics.category.subscription',
    color: 'var(--color-ib-orange)',
  },
  insurance: {
    key: 'insurance',
    label: 'Assurance',
    i18nKey: 'budget.analytics.category.insurance',
    color: 'var(--color-ib-yellow)',
  },
  envelope: {
    key: 'envelope',
    label: 'Enveloppe',
    i18nKey: 'budget.analytics.category.envelope',
    color: 'var(--color-ib-cyan)',
  },
  repayment: {
    key: 'repayment',
    label: 'Remboursement',
    i18nKey: 'budget.analytics.category.repayment',
    color: 'var(--color-ib-pink)',
  },
  other: {
    key: 'other',
    label: 'Autre',
    i18nKey: 'budget.analytics.category.other',
    color: 'var(--color-text-muted)',
  },
};

export const BUDGET_CATEGORIES: readonly BudgetCategory[] = Object.values(CATEGORY_BY_KEY);

const OTHER_CATEGORY = CATEGORY_BY_KEY.other;

const BY_FOLDED_LABEL = new Map<string, BudgetCategory>(
  BUDGET_CATEGORIES.map((category) => [foldText(category.label), category]),
);

/** Résout un libellé brut (texte libre) vers une catégorie connue, sinon « Autre ». */
export function normalizeCategory(raw: string | null | undefined): BudgetCategory {
  if (!raw) return OTHER_CATEGORY;
  return BY_FOLDED_LABEL.get(foldText(raw)) ?? OTHER_CATEGORY;
}

// Taxonomie groupée
export type CategoryGroup = {
  readonly key: string;
  readonly label: string;
  readonly categories: readonly BudgetCategory[];
};

export const CATEGORY_GROUPS: readonly CategoryGroup[] = [
  {
    key: 'living',
    label: 'Vie courante',
    categories: [CATEGORY_BY_KEY.food, CATEGORY_BY_KEY.housing, CATEGORY_BY_KEY.transport],
  },
  {
    key: 'recurring',
    label: 'Récurrent',
    categories: [
      CATEGORY_BY_KEY.subscription,
      CATEGORY_BY_KEY.insurance,
      CATEGORY_BY_KEY.repayment,
    ],
  },
  {
    key: 'wellbeing',
    label: 'Bien-être',
    categories: [CATEGORY_BY_KEY.health, CATEGORY_BY_KEY.leisure],
  },
  {
    key: 'misc',
    label: 'Divers',
    categories: [CATEGORY_BY_KEY.envelope, CATEGORY_BY_KEY.other],
  },
];

const BY_KEY = new Map<string, BudgetCategory & { group: string }>(
  CATEGORY_GROUPS.flatMap((g) => g.categories.map((c) => [c.key, { ...c, group: g.label }])),
);

/** Métadonnées d'un code catégorie ; retombe sur « Autre » si inconnu. */
export function categoryMeta(code: string | null | undefined): BudgetCategory & { group: string } {
  return (code && BY_KEY.get(code)) || { ...OTHER_CATEGORY, group: 'Divers' };
}
