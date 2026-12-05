<div align="center">

[English](README.md) · **Français**

# DashFlow

**Le budget et le suivi médical de ta famille dans une seule app, chiffrés de bout en bout.**

Tout est chiffré dans ton navigateur avant d'être envoyé : le serveur ne stocke que des données qu'il ne peut pas lire.

[**Tester la démo**](https://dashflow.nedellec-julien.fr) (sans inscription, données fictives) · [Captures](#captures) · [Sécurité](#sécurité-chiffrement-de-bout-en-bout) · [Développement](#développement)

<img src="docs/screenshots/budget-account.webp" alt="DashFlow : compte bancaire, solde confirmé et solde projeté avant la prochaine paie" width="100%" />

</div>

## Pourquoi

L'argent et la santé d'un foyer vivent à des endroits différents : une appli bancaire, un tableur, un tiroir rempli d'ordonnances. Les applis qui les rassemblent te demandent de confier deux des types de données les plus sensibles que tu aies.

DashFlow réunit les deux, et il est conçu pour que le serveur ne les voie jamais en clair.

## Ce que ça fait

### Budget

- **Compte bancaire** : le solde confirmé d'après ton relevé, et le solde projeté jusqu'à la veille de la prochaine paie.
- **Enveloppes** : vacances, impôts, épargne, avec objectifs et progression.
- **Prêts et dettes** : l'argent prêté à des proches ou emprunté, avec chaque remboursement.
- **Échéances récurrentes** : charges mensuelles et annuelles de chaque membre du foyer.
- **Archives de paie** : les fiches de paie stockées en fichiers chiffrés.
- **Statistiques** : revenus et dépenses, répartition par catégorie, projections sur 6 et 12 mois.
- **Relevé** : toutes les transactions dans une seule liste.

### Santé

- **Vue globale de la famille** : prochains rendez-vous, ordonnances actives et médicaments de chaque membre.
- **Patients et praticiens** : le foyer et son carnet de contacts.
- **Rendez-vous** : cette semaine, plus tard, passés.
- **Ordonnances et documents** : fichiers chiffrés avant l'envoi.
- **Médicaments** : stock restant, date d'épuisement estimée, alertes de stock bas.
- **Alertes** : rendez-vous et prises de médicaments ajoutés à ton agenda (.ics ou Google Agenda).

### Partout

- Palette de commandes `Ctrl+K` pour aller sur n'importe quelle page.
- Français et anglais, changeables à la volée.
- Thèmes sombre et clair, utilisable sur mobile.
- Double authentification TOTP, connexion avec Google.

## Captures

Toutes les captures viennent du [compte démo](https://dashflow.nedellec-julien.fr) : les personnes, les montants et les praticiens sont fictifs.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/budget-envelopes.webp" alt="Enveloppes avec objectifs et progression" width="100%" /><p align="center">Enveloppes</p></td>
    <td width="50%"><img src="docs/screenshots/budget-analytics.webp" alt="Statistiques et projections" width="100%" /><p align="center">Statistiques et projections</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/budget-loans.webp" alt="Prêts et dettes entre proches" width="100%" /><p align="center">Prêts et dettes</p></td>
    <td width="50%"><img src="docs/screenshots/medical-appointments.webp" alt="Rendez-vous de la famille regroupés par période" width="100%" /><p align="center">Rendez-vous</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/medical-medications.webp" alt="Stock des médicaments et dates d'épuisement" width="100%" /><p align="center">Médicaments</p></td>
    <td width="50%"><img src="docs/screenshots/medical-prescriptions.webp" alt="Ordonnances avec documents chiffrés en pièce jointe" width="100%" /><p align="center">Ordonnances</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/command-palette.webp" alt="Palette de commandes Ctrl+K" width="100%" /><p align="center">Palette de commandes</p></td>
    <td width="50%">
      <table><tr>
        <td><img src="docs/screenshots/mobile-account.webp" alt="Compte bancaire sur mobile" width="100%" /></td>
        <td><img src="docs/screenshots/mobile-medical.webp" alt="Vue globale santé sur mobile" width="100%" /></td>
      </tr></table>
      <p align="center">Sur mobile</p>
    </td>
  </tr>
</table>

## Sécurité : chiffrement de bout en bout

Les données métier sont chiffrées dans le navigateur avec l'API Web Crypto. Le serveur stocke du chiffré et ne détient jamais de clé capable de l'ouvrir.

```mermaid
graph LR
  P[Mot de passe] -->|PBKDF2-SHA-256, 600 000 itérations| K[Clé de chiffrement de clé]
  K -->|AES-KW| M[Clé maîtresse enveloppée]
  D[Entité ou fichier] -->|AES-256-GCM, IV aléatoire de 12 octets| C[Chiffré]
  M --> S[(Serveur : données opaques)]
  C --> S
```

- **Deux niveaux de clés** : une clé maîtresse aléatoire chiffre les données, et elle est elle-même enveloppée par une clé dérivée de ton mot de passe. Changer de mot de passe réenveloppe une clé au lieu de tout rechiffrer. Une clé de récupération peut aussi l'ouvrir.
- **Clé non extractible dans le navigateur** : une fois déverrouillée, la clé maîtresse vit dans IndexedDB sous forme de `CryptoKey` que le JavaScript ne peut pas exporter. Le coffre se verrouille tout seul après une période d'inactivité.
- **Chaque chiffré est lié à sa ligne** : entités et fichiers sont chiffrés avec des données associées (`dashflow:row:<id>`, `dashflow:file:<id>`). Quelqu'un qui peut écrire dans la base ou dans le stockage de fichiers ne peut pas échanger deux enregistrements : le déchiffrement échoue.
- **Clé d'authentification séparée** : le mot de passe lui-même n'arrive jamais au serveur. Une autre clé dérivée de lui y arrive, et le serveur la hache à nouveau avec Argon2.
- **Côté serveur** : session dans un cookie httpOnly `__Host-` révocable, protection CSRF, TOTP en option, limitation de débit sur les routes sensibles (Redis), en-têtes de sécurité stricts.

Ce que ça ne protège pas : un navigateur ou un appareil compromis. Et si tu perds à la fois ton mot de passe et ta clé de récupération, les données sont perdues, c'est voulu.

## Architecture

Monorepo pnpm :

| Chemin     | Package         | Rôle                                                       |
| ---------- | --------------- | ---------------------------------------------------------- |
| `apps/web` | `@dashflow/web` | Front Angular 22 (zoneless, signals), servi par nginx      |
| `apps/api` | `@dashflow/api` | API Hono, Drizzle ORM, PostgreSQL, Redis, stockage S3      |
| `deploy`   |                 | Pile compose de production et image de sauvegarde chiffrée |

Le front suit une architecture ports et adaptateurs : les pages dépendent d'interfaces de gateways dans `domain/`. Des gateways HTTP les implémentent : elles chiffrent avant d'envoyer et déchiffrent après réception.

**Stack** : Angular 22, TypeScript, Tailwind CSS 4, Transloco, Vitest · Hono 4, Drizzle, PostgreSQL, Redis, Zod, Argon2, otpauth, Arctic · Docker, GitHub Actions, GHCR, Dokploy, Cloudflare Tunnel, Sentry.

## Développement

Prérequis : Node.js 26, pnpm.

```bash
pnpm install
pnpm dev:web            # ng serve sur :4200
pnpm dev:api            # API sur :3001, servie au front sous /api
pnpm lint
pnpm test
pnpm build
pnpm --filter @dashflow/api db:migrate
```

Les images Docker se construisent depuis la racine du dépôt, où vivent le lockfile et `pnpm-workspace.yaml` :

```bash
docker build -f apps/api/Dockerfile -t dashflow-api .
docker build -f apps/web/Dockerfile -t dashflow-web .
```

### Déploiement

La production tourne sur un serveur Dokploy : pile `deploy/compose.yaml` (front nginx qui relaie `/api`, API, sauvegardes chiffrées), PostgreSQL et Redis en services Dokploy, trafic par un tunnel Cloudflare. La CI publie les images sur GHCR depuis `master` puis déclenche le redéploiement. Mise en place, variables, vérifications et restauration d'une sauvegarde : [deploy/README.md](deploy/README.md).

Détails de l'API : [apps/api/README.md](apps/api/README.md).

---

<div align="center">

Fait par [Julien Nedellec](https://nedellec-julien.fr) · Tous droits réservés

</div>
