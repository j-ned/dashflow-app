import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

const AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

export type GoogleClient = {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly redirectUri: string;
};

/** 32 octets aléatoires en base64url sans remplissage (state OAuth, verifier PKCE). */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/** URL de consentement Google : flux « code » protégé par PKCE S256 (RFC 7636). */
export function googleAuthorizationUrl(
  client: GoogleClient,
  state: string,
  codeVerifier: string,
  scopes: readonly string[],
): URL {
  const url = new URL(AUTHORIZATION_ENDPOINT);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', client.clientId);
  url.searchParams.set('redirect_uri', client.redirectUri);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set(
    'code_challenge',
    createHash('sha256').update(codeVerifier).digest('base64url'),
  );
  url.searchParams.set('scope', scopes.join(' '));
  return url;
}

const tokenResponseSchema = z.object({ access_token: z.string().min(1) });

/**
 * Échange le code d'autorisation contre un jeton d'accès. Le client s'authentifie en Basic
 * (RFC 6749 §2.3.1) ; toute réponse autre qu'un 200 portant `access_token` est un échec.
 */
export async function exchangeGoogleCode(
  client: GoogleClient,
  code: string,
  codeVerifier: string,
): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: client.redirectUri,
    code_verifier: codeVerifier,
  });
  const credentials = Buffer.from(
    `${client.clientId}:${client.clientSecret}`,
  ).toString('base64');
  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      Authorization: `Basic ${credentials}`,
    },
    body,
  });
  if (res.status !== 200) {
    // Corps non lu : il peut contenir le détail de l'erreur Google, inutile ici et jamais renvoyé.
    await res.body?.cancel();
    throw new Error(`oauth_token_failed (${res.status})`);
  }
  const parsed = tokenResponseSchema.safeParse(await res.json());
  if (!parsed.success) {
    throw new Error('oauth_token_invalid', { cause: parsed.error });
  }
  return parsed.data.access_token;
}
