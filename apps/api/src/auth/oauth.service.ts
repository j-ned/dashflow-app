import { z } from 'zod';
import type { AuthRepository } from './auth.repository';
import {
  exchangeGoogleCode,
  googleAuthorizationUrl,
  randomToken,
  type GoogleClient,
} from './google-oauth';
import type { Env } from '../config/env.schema';
import type { users } from '../db/schema';
import { InternalError } from '../common/errors';

type User = typeof users.$inferSelect;
export interface GoogleProfile {
  googleId: string;
  email: string;
  displayName: string;
}

/** Profil `userinfo` de Google : seuls les champs lus ici, le reste est ignoré. */
const userinfoSchema = z.object({
  id: z.string().optional(),
  email: z.string().optional(),
  verified_email: z.boolean().optional(),
  name: z.string().optional(),
});

export class OAuthService {
  constructor(
    private readonly config: Pick<
      Env,
      'APP_URL' | 'GOOGLE_CLIENT_ID' | 'GOOGLE_CLIENT_SECRET'
    >,
    private readonly repo: Pick<
      AuthRepository,
      'findByGoogleId' | 'findByEmail' | 'updateUser' | 'createUser'
    >,
  ) {}

  /** Identifiants Google présents : sans eux, le front masque le bouton et les routes redirigent. */
  isConfigured(): boolean {
    return Boolean(
      this.config.GOOGLE_CLIENT_ID && this.config.GOOGLE_CLIENT_SECRET,
    );
  }

  private google(): GoogleClient {
    const clientId = this.config.GOOGLE_CLIENT_ID;
    const clientSecret = this.config.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret)
      throw new InternalError('Google OAuth non configuré');
    const redirectUri = `${this.config.APP_URL}/auth/oauth/google/callback`;
    return { clientId, clientSecret, redirectUri };
  }

  createAuthorization(): {
    url: string;
    state: string;
    codeVerifier: string;
  } {
    const google = this.google();
    const state = randomToken();
    const codeVerifier = randomToken();
    const url = googleAuthorizationUrl(google, state, codeVerifier, [
      'openid',
      'email',
      'profile',
    ]);
    return { url: url.toString(), state, codeVerifier };
  }

  async fetchGoogleUser(
    code: string,
    codeVerifier: string,
  ): Promise<GoogleProfile> {
    const accessToken = await exchangeGoogleCode(
      this.google(),
      code,
      codeVerifier,
    );
    const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new Error('oauth_userinfo_failed');
    const parsed = userinfoSchema.safeParse(await res.json());
    if (!parsed.success) {
      throw new Error('oauth_userinfo_failed', { cause: parsed.error });
    }
    const p = parsed.data;
    if (!p.id) throw new Error('oauth_no_id');
    if (!p.email) throw new Error('oauth_no_email');
    // Un e-mail non vérifié chez Google ne prouve rien : refuser plutôt que lier un compte.
    if (p.verified_email !== true) throw new Error('oauth_email_unverified');
    // `split` rend toujours au moins un élément : le défaut n'est là que pour le typage.
    const [localPart = p.email] = p.email.split('@');
    return {
      googleId: p.id,
      email: p.email.toLowerCase(),
      displayName: p.name ?? localPart,
    };
  }

  async findOrCreateGoogleUser(profile: GoogleProfile): Promise<User> {
    const byGoogle = await this.repo.findByGoogleId(profile.googleId);
    if (byGoogle) return byGoogle;
    const byEmail = await this.repo.findByEmail(profile.email);
    if (byEmail) {
      if (byEmail.emailVerified) {
        return this.repo.updateUser(byEmail.id, { googleId: profile.googleId });
      }
      // Compte créé par /auth/register mais jamais vérifié : il n'appartient à personne.
      // Le laisser tel quel permettrait à celui qui l'a créé (avec SON mot de passe) de se
      // connecter sur le compte de la personne qui vient de prouver l'e-mail via Google
      // (pre-account-takeover). On neutralise tout credential préexistant.
      return this.repo.updateUser(byEmail.id, {
        googleId: profile.googleId,
        password: null,
        totpSecret: null,
        totpEnabled: null,
        displayName: profile.displayName,
        emailVerified: new Date(),
      });
    }
    const created = await this.repo.createUser({
      email: profile.email,
      password: null,
      displayName: profile.displayName,
    });
    return this.repo.updateUser(created.id, {
      googleId: profile.googleId,
      emailVerified: new Date(),
    });
  }
}
