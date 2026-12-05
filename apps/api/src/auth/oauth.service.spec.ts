import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { defined } from '../../test/support/defined';
import { OAuthService } from './oauth.service';

const config = (id?: string) => ({
  GOOGLE_CLIENT_ID: id,
  GOOGLE_CLIENT_SECRET: id ? 'secret' : undefined,
  APP_URL: 'http://localhost:3001',
});
const repo = () => ({
  findByGoogleId: vi.fn(),
  findByEmail: vi.fn(),
  updateUser: vi.fn(),
  createUser: vi.fn(),
});

describe('OAuthService', () => {
  let r: ReturnType<typeof repo>;
  beforeEach(() => {
    r = repo();
  });

  it('createAuthorization : URL Google + state + verifier', () => {
    const svc = new OAuthService(config('cid'), r);
    const { url, state, codeVerifier } = svc.createAuthorization();
    expect(url).toContain('accounts.google.com');
    expect(state.length).toBeGreaterThan(0);
    expect(codeVerifier.length).toBeGreaterThan(0);
  });

  it.each([
    ['cid', true],
    [undefined, false],
  ] as const)('isConfigured (client %s) → %s', (id, expected) => {
    expect(new OAuthService(config(id), r).isConfigured()).toBe(expected);
  });

  it('createAuthorization : lance si non configuré', () => {
    const svc = new OAuthService(config(undefined), r);
    expect(() => svc.createAuthorization()).toThrow(
      'Google OAuth non configuré',
    );
  });

  it('findOrCreate : googleId existant → renvoie le user', async () => {
    const svc = new OAuthService(config('cid'), r);
    r.findByGoogleId.mockResolvedValue({ id: 'u1', email: 'a@b.com' });
    const user = await svc.findOrCreateGoogleUser({
      googleId: 'g1',
      email: 'a@b.com',
      displayName: 'A',
    });
    expect(user.id).toBe('u1');
    expect(r.createUser).not.toHaveBeenCalled();
  });

  it('findOrCreate : email existant VÉRIFIÉ sans googleId → lien du googleId seul, credentials intacts', async () => {
    const svc = new OAuthService(config('cid'), r);
    r.findByGoogleId.mockResolvedValue(undefined);
    r.findByEmail.mockResolvedValue({
      id: 'u2',
      email: 'a@b.com',
      emailVerified: new Date('2026-01-01'),
    });
    r.updateUser.mockResolvedValue({ id: 'u2', email: 'a@b.com' });
    await svc.findOrCreateGoogleUser({
      googleId: 'g1',
      email: 'a@b.com',
      displayName: 'A',
    });
    expect(r.updateUser).toHaveBeenCalledWith('u2', { googleId: 'g1' });
  });

  it('findOrCreate : email existant NON vérifié → pre-account-takeover neutralisé (password/2FA effacés, puis vérifié)', async () => {
    const svc = new OAuthService(config('cid'), r);
    r.findByGoogleId.mockResolvedValue(undefined);
    r.findByEmail.mockResolvedValue({
      id: 'u2',
      email: 'a@b.com',
      password: 'hash-de-l-attaquant',
      totpSecret: 'S',
      emailVerified: null,
    });
    r.updateUser.mockResolvedValue({ id: 'u2', email: 'a@b.com' });
    await svc.findOrCreateGoogleUser({
      googleId: 'g1',
      email: 'a@b.com',
      displayName: 'A',
    });
    expect(r.updateUser).toHaveBeenCalledWith(
      'u2',
      expect.objectContaining({
        googleId: 'g1',
        password: null,
        totpSecret: null,
        totpEnabled: null,
        emailVerified: expect.any(Date),
      }),
    );
  });

  it('findOrCreate : inconnu → création sans password', async () => {
    const svc = new OAuthService(config('cid'), r);
    r.findByGoogleId.mockResolvedValue(undefined);
    r.findByEmail.mockResolvedValue(undefined);
    r.createUser.mockResolvedValue({ id: 'u3', email: 'a@b.com' });
    r.updateUser.mockResolvedValue({
      id: 'u3',
      email: 'a@b.com',
      googleId: 'g1',
    });
    await svc.findOrCreateGoogleUser({
      googleId: 'g1',
      email: 'a@b.com',
      displayName: 'A',
    });
    const arg = defined(r.createUser.mock.calls[0], 'appel de createUser')[0];
    expect(arg.password).toBeNull();
  });

  describe('Google : flux code + PKCE (contrat avec Google)', () => {
    const CALLBACK = 'http://localhost:3001/auth/oauth/google/callback';
    const BASE64URL_32_BYTES = /^[A-Za-z0-9_-]{43}$/;

    afterEach(() => {
      vi.restoreAllMocks();
    });

    /** Réponses de Google, servies dans l'ordre ; chaque requête reçue est conservée. */
    function stubGoogle(...responses: Response[]) {
      const requests: Request[] = [];
      vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        requests.push(new Request(input, init));
        const next = responses.shift();
        return next
          ? Promise.resolve(next)
          : Promise.reject(new Error('requête Google inattendue'));
      });
      return requests;
    }
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    const TOKENS = {
      access_token: 'at-1',
      token_type: 'Bearer',
      expires_in: 3599,
    };
    const PROFILE = {
      id: 'g-42',
      email: 'Lea.Martin@Example.com',
      verified_email: true,
      name: 'Léa Martin',
    };

    it("URL d'autorisation : code + PKCE S256, scopes openid email profile, retour sur le callback", () => {
      const svc = new OAuthService(config('cid'), r);
      const { url, state, codeVerifier } = svc.createAuthorization();
      const parsed = new URL(url);

      expect(parsed.origin + parsed.pathname).toBe(
        'https://accounts.google.com/o/oauth2/v2/auth',
      );
      expect(Object.fromEntries(parsed.searchParams)).toEqual({
        response_type: 'code',
        client_id: 'cid',
        redirect_uri: CALLBACK,
        state,
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256')
          .update(codeVerifier)
          .digest('base64url'),
        scope: 'openid email profile',
      });
      expect(state).toMatch(BASE64URL_32_BYTES);
      expect(codeVerifier).toMatch(BASE64URL_32_BYTES);
    });

    it('state et verifier sont tirés au hasard à chaque autorisation', () => {
      const svc = new OAuthService(config('cid'), r);
      const a = svc.createAuthorization();
      const b = svc.createAuthorization();
      expect(a.state).not.toBe(b.state);
      expect(a.codeVerifier).not.toBe(b.codeVerifier);
    });

    it('échange le code (client authentifié en Basic, verifier PKCE) puis lit le profil avec le jeton', async () => {
      const requests = stubGoogle(json(TOKENS), json(PROFILE));
      const svc = new OAuthService(config('cid'), r);

      const profile = await svc.fetchGoogleUser('code-1', 'verifier-1');

      expect(profile).toEqual({
        googleId: 'g-42',
        email: 'lea.martin@example.com',
        displayName: 'Léa Martin',
      });
      const [token, userinfo] = requests;
      expect(token?.method).toBe('POST');
      expect(token?.url).toBe('https://oauth2.googleapis.com/token');
      expect(token?.headers.get('Content-Type')).toBe(
        'application/x-www-form-urlencoded',
      );
      expect(token?.headers.get('Authorization')).toBe(
        `Basic ${Buffer.from('cid:secret').toString('base64')}`,
      );
      expect(
        Object.fromEntries(new URLSearchParams(await token?.text())),
      ).toEqual({
        grant_type: 'authorization_code',
        code: 'code-1',
        redirect_uri: CALLBACK,
        code_verifier: 'verifier-1',
      });
      expect(userinfo?.url).toBe(
        'https://www.googleapis.com/oauth2/v2/userinfo',
      );
      expect(userinfo?.headers.get('Authorization')).toBe('Bearer at-1');
    });

    it('sans nom chez Google : le nom affiché est la partie locale de l’e-mail', async () => {
      stubGoogle(json(TOKENS), json({ ...PROFILE, name: undefined }));
      const svc = new OAuthService(config('cid'), r);
      const profile = await svc.fetchGoogleUser('code-1', 'verifier-1');
      expect(profile.displayName).toBe('Lea.Martin');
    });

    it.each([
      [
        'code refusé par Google (400 invalid_grant)',
        json({ error: 'invalid_grant' }, 400),
      ],
      ['réponse de jeton sans access_token', json({ token_type: 'Bearer' })],
      ['erreur serveur Google (500)', new Response('oops', { status: 500 })],
    ])(
      'échange de code en échec : %s → rejeté, profil jamais demandé',
      async (_cas, response) => {
        const requests = stubGoogle(response);
        const svc = new OAuthService(config('cid'), r);
        await expect(
          svc.fetchGoogleUser('code-1', 'verifier-1'),
        ).rejects.toThrow();
        expect(requests).toHaveLength(1);
      },
    );

    it.each([
      [
        'profil illisible',
        new Response('nope', { status: 401 }),
        'oauth_userinfo_failed',
      ],
      [
        'e-mail non vérifié',
        json({ ...PROFILE, verified_email: false }),
        'oauth_email_unverified',
      ],
      ['sans e-mail', json({ ...PROFILE, email: undefined }), 'oauth_no_email'],
      ['sans identifiant', json({ ...PROFILE, id: undefined }), 'oauth_no_id'],
    ])('profil Google refusé : %s → %s', async (_cas, response, message) => {
      stubGoogle(json(TOKENS), response);
      const svc = new OAuthService(config('cid'), r);
      await expect(svc.fetchGoogleUser('code-1', 'verifier-1')).rejects.toThrow(
        message,
      );
    });
  });
});
