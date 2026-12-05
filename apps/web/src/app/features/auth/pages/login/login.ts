import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AuthStore } from '../../auth.store';
import { Icon } from '@shared/components/icon/icon';
import { Toaster } from '@shared/components/toast/toast';
import { PASSWORD_MIN_LENGTH } from '@shared/validators/form-validators';
import { GoogleSignIn } from '../../components/google-sign-in/google-sign-in';

type LoginFormShape = {
  email: FormControl<string>;
  password: FormControl<string>;
};

/** 6 chiffres (TOTP) ou 10 caractères alphanumériques avec tiret/espace optionnel (code de secours). */
export function isSecondFactorCode(input: string): boolean {
  const v = input.trim();
  if (/^\d{6}$/.test(v)) return true;
  return /^[a-z0-9]{5}[\s-]?[a-z0-9]{5}$/i.test(v);
}

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, Icon, TranslocoPipe, GoogleSignIn],
  host: { class: 'flex min-h-screen items-center justify-center bg-canvas p-4' },
  template: `
    <main class="w-full max-w-2xl">
      <article class="w-full rounded-xl border border-border bg-surface p-10 shadow-lg">
        <header class="mb-8 text-center">
          <h1 class="text-2xl font-bold text-text-primary">DashFlow</h1>
          <p class="mt-2 text-sm text-text-muted">{{ 'auth.appTagline' | transloco }}</p>
        </header>

        @if (error()) {
          <p role="alert" class="mb-4 rounded-md bg-ib-red/10 p-3 text-sm text-ib-red">
            {{ error() }}
          </p>
        }

        @if (step() === 'credentials') {
          <form [formGroup]="form" (ngSubmit)="submitLogin()" class="flex flex-col gap-4">
            <fieldset class="flex flex-col gap-4">
              <legend class="sr-only">{{ 'auth.login.credentialsLegend' | transloco }}</legend>
              <div>
                <label for="email" class="mb-1.5 block text-sm font-medium text-text-primary">
                  {{ 'auth.login.email' | transloco }}
                  <span aria-hidden="true" class="text-ib-red">*</span>
                </label>
                <input
                  type="email"
                  id="email"
                  formControlName="email"
                  aria-required="true"
                  class="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                  [placeholder]="'auth.login.emailPlaceholder' | transloco"
                />
                @if (form.controls.email.touched) {
                  @if (form.controls.email.errors?.['required']) {
                    <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                      'auth.login.emailRequired' | transloco
                    }}</small>
                  } @else if (form.controls.email.errors?.['email']) {
                    <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                      'auth.login.emailInvalid' | transloco
                    }}</small>
                  }
                }
              </div>

              <div>
                <label for="password" class="mb-1.5 block text-sm font-medium text-text-primary">
                  {{ 'auth.login.password' | transloco }}
                  <span aria-hidden="true" class="text-ib-red">*</span>
                </label>
                <div class="relative">
                  <input
                    [type]="showPassword() ? 'text' : 'password'"
                    id="password"
                    formControlName="password"
                    aria-required="true"
                    class="w-full rounded-lg border border-border bg-canvas px-3 py-2 pr-12 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                    [placeholder]="'auth.login.passwordPlaceholder' | transloco"
                  />
                  <button
                    type="button"
                    (click)="showPassword.set(!showPassword())"
                    class="absolute right-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-11 h-11 text-text-muted hover:text-text-primary transition-colors"
                    [attr.aria-label]="(showPassword() ? 'auth.hide' : 'auth.show') | transloco"
                  >
                    <app-icon [name]="showPassword() ? 'eye-off' : 'eye'" size="18" />
                  </button>
                </div>
                @if (form.controls.password.touched) {
                  @if (form.controls.password.errors?.['required']) {
                    <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                      'auth.login.passwordRequired' | transloco
                    }}</small>
                  } @else if (form.controls.password.errors?.['minlength']) {
                    <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                      'auth.login.passwordMinLength' | transloco
                    }}</small>
                  }
                }
              </div>
            </fieldset>

            <button
              type="submit"
              data-testid="login-submit"
              [disabled]="form.invalid || loading()"
              class="mt-4 w-full rounded-lg bg-ib-blue px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-ib-blue/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {{ (loading() ? 'auth.login.submitting' : 'auth.login.submit') | transloco }}
            </button>

            <p class="mt-2 text-center">
              <a
                routerLink="/auth/forgot-password"
                class="text-sm text-text-muted hover:text-ib-blue transition-colors"
                >{{ 'auth.login.forgotPassword' | transloco }}</a
              >
            </p>

            <app-google-sign-in />

            <p class="mt-4 text-center text-sm text-text-muted">
              {{ 'auth.login.noAccount' | transloco }}
              <a routerLink="/auth/register" class="font-medium text-ib-blue hover:underline">{{
                'auth.login.signUp' | transloco
              }}</a>
            </p>
          </form>
        }

        @if (step() === 'totp') {
          <div class="flex flex-col gap-4" data-testid="login-totp-step">
            <div class="rounded-lg bg-ib-blue/5 border border-ib-blue/20 p-4 text-center">
              <p class="text-sm text-text-primary">
                {{ 'auth.login.totpPrompt' | transloco }}
              </p>
            </div>

            <form (submit)="$event.preventDefault(); submitTotp()" class="flex flex-col gap-4">
              <div>
                <label
                  for="totp"
                  class="mb-1.5 block text-sm font-medium text-text-primary text-center"
                >
                  {{ 'auth.login.totpLabel' | transloco }}
                </label>
                <input
                  #totpInput
                  id="totp"
                  type="text"
                  inputmode="text"
                  maxlength="12"
                  autocomplete="one-time-code"
                  autocapitalize="off"
                  spellcheck="false"
                  class="w-full rounded-lg border border-border bg-canvas px-4 py-3 text-center text-xl tracking-[0.3em] font-mono text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                  placeholder="000000"
                  (input)="totpValue.set(totpInput.value)"
                />
                <p class="mt-1.5 text-xs text-text-muted text-center">
                  {{ 'auth.login.totpBackupHint' | transloco }}
                </p>
              </div>

              <button
                type="submit"
                [disabled]="!totpValueValid() || loading()"
                class="w-full rounded-lg bg-ib-blue px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-ib-blue/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {{ (loading() ? 'auth.login.verifying' : 'auth.login.verify') | transloco }}
              </button>
            </form>

            <button
              type="button"
              (click)="backToCredentials()"
              class="text-sm text-text-muted hover:text-text-primary transition-colors text-center"
            >
              {{ 'auth.login.back' | transloco }}
            </button>
          </div>
        }
      </article>
    </main>
  `,
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly _i18n = inject(TranslocoService);
  private readonly toaster = inject(Toaster);

  protected readonly showPassword = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly step = signal<'credentials' | 'totp'>('credentials');
  protected readonly totpValue = signal('');
  /**
   * Retour Google sur un compte 2FA : le serveur n'a pas ouvert de session, il attend le second
   * facteur (preuve du premier dans un cookie HttpOnly). L'étape du code sert alors à terminer
   * cette connexion-là, pas un login par mot de passe.
   */
  private readonly oauthPending = signal(false);
  /** Code TOTP à 6 chiffres ou code de secours `xxxxx-xxxxx` (casse, tiret, espaces libres). */
  protected readonly totpValueValid = computed(() => isSecondFactorCode(this.totpValue()));

  constructor() {
    this.handleOAuthCallback();
  }

  private async handleOAuthCallback(): Promise<void> {
    const params = this.route.snapshot.queryParams;

    if (params['error']) {
      const messages: Record<string, string> = {
        oauth_failed: this._i18n.translate('auth.login.errors.oauthFailed'),
        oauth_expired: this._i18n.translate('auth.login.errors.oauthExpired'),
        oauth_no_email: this._i18n.translate('auth.login.errors.oauthNoEmail'),
        oauth_unavailable: this._i18n.translate('auth.login.errors.oauthUnavailable'),
      };
      this.error.set(
        messages[params['error']] ?? this._i18n.translate('auth.login.errors.oauthGeneric'),
      );
      return;
    }

    if (params['oauth'] === 'mfa') {
      this.oauthPending.set(true);
      this.step.set('totp');
      return;
    }

    if (params['oauth'] === 'success') {
      this.loading.set(true);
      try {
        await this.auth.hydrateFromCookie();
        this.redirectAfterLogin();
      } catch {
        this.error.set(this._i18n.translate('auth.login.errors.oauthGeneric'));
      } finally {
        this.loading.set(false);
      }
    }
  }

  protected readonly form = new FormGroup<LoginFormShape>({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH)],
    }),
  });

  protected async submitLogin(): Promise<void> {
    if (this.form.invalid) return;

    this.loading.set(true);
    this.error.set('');

    try {
      const { email, password } = this.form.getRawValue();
      const outcome = await this.auth.login(email, password);
      if (outcome === 'mfa_required') {
        this.step.set('totp');
        this.error.set('');
        return;
      }
      this.redirectAfterLogin();
    } catch (err: unknown) {
      if (this.getErrorCode(err) === 'EMAIL_NOT_VERIFIED') {
        const { email } = this.form.getRawValue();
        this.router.navigate(['/auth/register'], { queryParams: { email, verify: true } });
        return;
      }
      this.error.set(this._i18n.translate('auth.login.errors.invalidCredentials'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async submitTotp(): Promise<void> {
    const code = this.totpValue().trim();
    if (!isSecondFactorCode(code)) return;

    this.loading.set(true);
    this.error.set('');

    try {
      if (this.oauthPending()) {
        await this.auth.completeOAuthLogin(code);
      } else {
        const { email, password } = this.form.getRawValue();
        await this.auth.login(email, password, code);
      }
      const remaining = this.auth.lastBackupCodesRemaining();
      if (remaining !== null) {
        this.toaster.info('auth.login.backupCodeUsed', { count: remaining });
      }
      this.redirectAfterLogin();
    } catch (err: unknown) {
      if (this.getErrorCode(err) === 'MFA_PROOF_REJECTED') {
        // La preuve du passage par Google n'est plus valable : il faut repartir de la connexion.
        this.backToCredentials();
        this.error.set(this._i18n.translate('auth.login.errors.oauthExpired'));
        return;
      }
      this.error.set(this._i18n.translate('auth.login.errors.invalidTotp'));
    } finally {
      this.loading.set(false);
    }
  }

  protected backToCredentials(): void {
    this.step.set('credentials');
    this.totpValue.set('');
    this.error.set('');
    if (this.oauthPending()) {
      this.oauthPending.set(false);
      // Sans `?oauth=mfa` dans l'URL, un rechargement ne ramène pas à l'étape du code.
      this.router.navigate(['/auth/login'], { replaceUrl: true });
    }
  }

  private redirectAfterLogin(): void {
    this.toaster.success('auth.login.success');
    if (this.auth.needsEncryptionSetup()) {
      this.router.navigate(['/auth/onboarding'], { replaceUrl: true });
    } else if (this.auth.needsUnlock()) {
      this.router.navigate(['/auth/unlock'], { replaceUrl: true });
    } else {
      this.router.navigate(['/budget'], { replaceUrl: true });
    }
  }

  private getErrorCode(err: unknown): string | undefined {
    if (err && typeof err === 'object' && 'code' in err) {
      return (err as { code?: string }).code;
    }
    return undefined;
  }
}
