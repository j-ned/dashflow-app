export const environment = {
  production: true,
  // Même origine : Traefik route /api vers l'API (préfixe retiré). Plus de CORS ni de cookie tiers.
  apiUrl: '/api',
  // DSN front public par design (côté navigateur). Projet Sentry « dashflow-app-angular ».
  sentryDsn:
    'https://410079c7e1ed5b3114089b331bb761df@o4511049353723904.ingest.de.sentry.io/4512548991533136',
};
