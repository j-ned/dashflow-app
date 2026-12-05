# @dashflow/web

**English** · [Français](README.md)

DashFlow's Angular 22 front end (zoneless, signals, Tailwind CSS 4, Transloco). Overview, screenshots and security model: [README.md](../../README.md) at the repository root.

## Commands (from `apps/web`)

```bash
pnpm start          # ng serve on :4200, /api proxied to :3001 (proxy.conf.json)
pnpm test           # Vitest through ng test
pnpm lint
pnpm format:check
pnpm build
```

The front end calls `/api` (`apiUrl` in `src/environments/environment.ts`): no environment variables on the Angular side.

## Where things are

- `src/app/features/<domain>/domain/`: models, gateway interfaces, pure logic.
- `src/app/features/<domain>/infra/`: HTTP gateways that encrypt and decrypt.
- `src/app/core/services/crypto/`: client-side encryption (PBKDF2, AES-KW, AES-256-GCM).
- `public/screen/`: images used by the landing page (do not rename).
