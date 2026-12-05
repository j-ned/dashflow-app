import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Observable, of, throwError } from 'rxjs';
import { HttpAuthGateway } from '../../infra/http-auth.gateway';
import { GoogleSignIn } from './google-sign-in';

async function render(status: () => Observable<unknown>): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [
      TranslocoTestingModule.forRoot({
        langs: {},
        translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
      }),
    ],
    providers: [{ provide: HttpAuthGateway, useValue: { googleSignInStatus: status } }],
  });
  const fixture = TestBed.createComponent(GoogleSignIn);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('GoogleSignIn', () => {
  it('serveur configuré : séparateur et lien vers le flux Google', async () => {
    const host = await render(() => of({ enabled: true }));

    const link = host.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/api/auth/oauth/google');
    expect(link?.textContent?.trim()).toBe('Google');
    expect(host.textContent).toContain('auth.login.orContinueWith');
  });

  it.each([
    ['serveur sans identifiants Google', () => of({ enabled: false })],
    ['statut injoignable', () => throwError(() => new Error('réseau'))],
    ['réponse inattendue', () => of({ enabled: 'oui' })],
  ])('%s : ni bouton ni séparateur', async (_cas, status) => {
    const host = await render(status);

    expect(host.querySelector('a')).toBeNull();
    expect(host.textContent?.trim()).toBe('');
  });
});
