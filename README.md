<div align="center">

**English** · [Français](README.fr.md)

# DashFlow

**Your family's budget and health tracking in one app, end-to-end encrypted.**

Everything is encrypted in your browser before it is sent: the server only stores data it cannot read.

[**Try the demo**](https://dashflow.nedellec-julien.fr) (no sign-up, fictional data) · [Screenshots](#screenshots) · [Security](#security-end-to-end-encryption) · [Development](#development)

<img src="docs/screenshots/budget-account.webp" alt="DashFlow: bank account, confirmed balance and projected balance before the next payday" width="100%" />

</div>

## Why

A household's money and health live in different places: a banking app, a spreadsheet, a drawer full of prescriptions. Apps that bring them together ask you to hand over two of the most sensitive kinds of data you have.

DashFlow puts both in one place, and is built so that the server never sees them in clear text.

## What it does

### Budget

- **Bank account**: the confirmed balance from your statement, and the balance projected until the day before the next payday.
- **Envelopes**: holidays, taxes, savings, with goals and progress.
- **Loans and debts**: money lent to or borrowed from relatives, with every repayment.
- **Recurring entries**: monthly and yearly charges for each household member.
- **Payslip archives**: payslips stored as encrypted files.
- **Statistics**: income vs spending, breakdown by category, 6 and 12-month projections.
- **Statement**: every transaction in one list.

### Health

- **Family overview**: upcoming appointments, active prescriptions and medications for each member.
- **Patients and practitioners**: the household and its contact book.
- **Appointments**: this week, later, and past.
- **Prescriptions and documents**: files encrypted before upload.
- **Medications**: remaining stock, estimated run-out date, low-stock alerts.
- **Alerts**: appointments and medication intakes added to your calendar (.ics or Google Calendar).

### Everywhere

- `Ctrl+K` command palette to jump to any page.
- French and English, switchable at runtime.
- Dark and light themes, usable on mobile.
- TOTP two-factor authentication, Google sign-in.

## Screenshots

All screenshots come from the [demo account](https://dashflow.nedellec-julien.fr): the people, amounts and practitioners are fictional.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/budget-envelopes.webp" alt="Envelopes with goals and progress" width="100%" /><p align="center">Envelopes</p></td>
    <td width="50%"><img src="docs/screenshots/budget-analytics.webp" alt="Statistics and projections" width="100%" /><p align="center">Statistics and projections</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/budget-loans.webp" alt="Loans and debts between relatives" width="100%" /><p align="center">Loans and debts</p></td>
    <td width="50%"><img src="docs/screenshots/medical-appointments.webp" alt="Family appointments grouped by period" width="100%" /><p align="center">Appointments</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/medical-medications.webp" alt="Medication stock and run-out dates" width="100%" /><p align="center">Medications</p></td>
    <td width="50%"><img src="docs/screenshots/medical-prescriptions.webp" alt="Prescriptions with attachable encrypted documents" width="100%" /><p align="center">Prescriptions</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/command-palette.webp" alt="Ctrl+K command palette" width="100%" /><p align="center">Command palette</p></td>
    <td width="50%">
      <table><tr>
        <td><img src="docs/screenshots/mobile-account.webp" alt="Bank account on mobile" width="100%" /></td>
        <td><img src="docs/screenshots/mobile-medical.webp" alt="Health overview on mobile" width="100%" /></td>
      </tr></table>
      <p align="center">On mobile</p>
    </td>
  </tr>
</table>

## Security: end-to-end encryption

Business data is encrypted in the browser with the Web Crypto API. The server stores ciphertext and never holds a key that could open it.

```mermaid
graph LR
  P[Password] -->|PBKDF2-SHA-256, 600,000 iterations| K[Key-encryption key]
  K -->|AES-KW| M[Wrapped master key]
  D[Entity or file] -->|AES-256-GCM, random 12-byte IV| C[Ciphertext]
  M --> S[(Server: opaque data)]
  C --> S
```

- **Two levels of keys**: a random master key encrypts the data and is itself wrapped by a key derived from your password. Changing the password rewraps one key instead of re-encrypting everything. A recovery key can unwrap it too.
- **Non-extractable key in the browser**: once unlocked, the master key lives in IndexedDB as a `CryptoKey` that JavaScript cannot export. The vault locks itself after inactivity.
- **Each ciphertext is bound to its row**: entities and files are encrypted with associated data (`dashflow:row:<id>`, `dashflow:file:<id>`). Someone with write access to the database or the file storage cannot swap two records: decryption fails.
- **Separate authentication key**: the password itself never reaches the server. A separate key derived from it does, and the server hashes it again with Argon2.
- **Server side**: session in a revocable httpOnly `__Host-` cookie, CSRF protection, optional TOTP, Redis-backed rate limiting on sensitive routes, strict security headers.

What it doesn't protect against: a compromised browser or device. And if you lose both your password and your recovery key, the data is gone, by design.

## Architecture

pnpm monorepo:

| Path       | Package         | Role                                                      |
| ---------- | --------------- | --------------------------------------------------------- |
| `apps/web` | `@dashflow/web` | Angular 22 front end (zoneless, signals), served by nginx |
| `apps/api` | `@dashflow/api` | Hono API, Drizzle ORM, PostgreSQL, Redis, S3 file storage |
| `deploy`   |                 | Production compose stack and encrypted backup image       |

The front end follows a ports-and-adapters layout: pages depend on gateway interfaces in `domain/`. HTTP gateways implement them, encrypting before sending and decrypting after receiving.

**Stack**: Angular 22, TypeScript, Tailwind CSS 4, Transloco, Vitest · Hono 4, Drizzle, PostgreSQL, Redis, Zod, Argon2, otpauth, Arctic · Docker, GitHub Actions, GHCR, Dokploy, Cloudflare Tunnel, Sentry.

## Development

Requirements: Node.js 26, pnpm.

```bash
pnpm install
pnpm dev:web            # ng serve on :4200
pnpm dev:api            # API on :3001, proxied to the front end under /api
pnpm lint
pnpm test
pnpm build
pnpm --filter @dashflow/api db:migrate
```

Docker images are built from the repository root, where the lockfile and `pnpm-workspace.yaml` live:

```bash
docker build -f apps/api/Dockerfile -t dashflow-api .
docker build -f apps/web/Dockerfile -t dashflow-web .
```

### Deployment

Production runs on a Dokploy server: the `deploy/compose.yaml` stack (nginx front end relaying `/api`, the API, encrypted backups), PostgreSQL and Redis as Dokploy services, traffic through a Cloudflare tunnel. CI publishes images to GHCR from `master`, then triggers the redeploy. Setup, variables, checks and restoring a backup: [deploy/README.md](deploy/README.md).

API details: [apps/api/README.md](apps/api/README.md).

---

<div align="center">

Built by [Julien Nedellec](https://nedellec-julien.fr) · All rights reserved

</div>
