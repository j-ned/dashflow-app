import { describe, it, expect } from 'vitest';
import { SENTRY_DATA_COLLECTION } from './sentry-options';

// App E2EE (santé, budget) : rien de ce qui identifie un visiteur ou porte ses données ne part
// chez Sentry. Avec `dataCollection` renseigné, Sentry repart de valeurs par défaut qui collectent
// tout : chaque option doit donc être coupée explicitement.
describe('SENTRY_DATA_COLLECTION', () => {
  it('ni en-têtes (IP du visiteur), ni cookies, ni paramètres d’URL', () => {
    expect(SENTRY_DATA_COLLECTION.httpHeaders).toEqual({
      request: false,
      response: false,
    });
    expect(SENTRY_DATA_COLLECTION.cookies).toBe(false);
    expect(SENTRY_DATA_COLLECTION.urlQueryParams).toBe(false);
  });

  it('ni corps de requête, ni identité, ni variables locales des fonctions', () => {
    expect(SENTRY_DATA_COLLECTION.httpBodies).toEqual([]);
    expect(SENTRY_DATA_COLLECTION.userInfo).toBe(false);
    expect(SENTRY_DATA_COLLECTION.stackFrameVariables).toBe(false);
    expect(SENTRY_DATA_COLLECTION.genAI).toEqual({
      inputs: false,
      outputs: false,
    });
  });

  it('ni données des requêtes SQL (paramètres, résultats), ni opérations GraphQL', () => {
    expect(SENTRY_DATA_COLLECTION.databaseQueryData).toBe(false);
    expect(SENTRY_DATA_COLLECTION.graphQL).toEqual({
      document: false,
      variables: false,
    });
  });

  it('toute option de collecte est coupée ; seules les lignes de notre code source restent', () => {
    const { frameContextLines, ...collected } = SENTRY_DATA_COLLECTION;
    const isOff = (value: unknown): boolean =>
      value === false ||
      (Array.isArray(value) && value.length === 0) ||
      (typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.values(value).every(isOff));
    expect(
      Object.entries(collected).filter(([, value]) => !isOff(value)),
    ).toEqual([]);
    expect(frameContextLines).toBe(5);
  });
});
