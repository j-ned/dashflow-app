# @dashflow/web

[English](README.en.md) · **Français**

Front Angular 22 de DashFlow (zoneless, signals, Tailwind CSS 4, Transloco). Présentation, captures et modèle de sécurité : [README.fr.md](../../README.fr.md) à la racine du dépôt.

## Commandes (depuis `apps/web`)

```bash
pnpm start          # ng serve sur :4200, /api relayé vers :3001 (proxy.conf.json)
pnpm test           # Vitest via ng test
pnpm lint
pnpm format:check
pnpm build
```

Le front appelle `/api` (`apiUrl` dans `src/environments/environment.ts`) : aucune variable d'environnement côté Angular.

## Repères

- `src/app/features/<domaine>/domain/` : modèles, interfaces de gateways, logique pure.
- `src/app/features/<domaine>/infra/` : gateways HTTP qui chiffrent et déchiffrent.
- `src/app/core/services/crypto/` : chiffrement côté client (PBKDF2, AES-KW, AES-256-GCM).
- `public/screen/` : images utilisées par la page d'accueil (ne pas renommer).
