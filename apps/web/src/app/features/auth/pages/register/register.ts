import { Component, ChangeDetectionStrategy, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AuthStore } from '../../auth.store';
import { Icon } from '@shared/components/icon/icon';
import { PASSWORD_MIN_LENGTH, passwordMatchValidator } from '@shared/validators/form-validators';
import { GoogleSignIn } from '../../components/google-sign-in/google-sign-in';

type RegisterFormShape = {
  displayName: FormControl<string>;
  email: FormControl<string>;
  password: FormControl<string>;
  confirmPassword: FormControl<string>;
};

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, Icon, TranslocoPipe, GoogleSignIn],
  host: { class: 'flex min-h-screen items-center justify-center bg-canvas p-4' },
  template: `
    <main class="w-full max-w-2xl">
      <article class="w-full rounded-xl border border-border bg-surface p-10 shadow-lg">
        <header class="mb-8 text-center">
          <h1 class="text-2xl font-bold text-text-primary">DashFlow</h1>
          <p class="mt-2 text-sm text-text-muted">{{ 'auth.register.subtitle' | transloco }}</p>
        </header>

        @if (error()) {
          <p role="alert" class="mb-4 rounded-md bg-ib-red/10 p-3 text-sm text-ib-red">
            {{ error() }}
          </p>
        }

        @if (success()) {
          <p role="status" class="mb-4 rounded-md bg-ib-green/10 p-3 text-sm text-ib-green">
            {{ success() }}
          </p>
        }

        @if (step() === 'register') {
          <form
            [formGroup]="registerForm"
            (ngSubmit)="submitRegister()"
            class="flex flex-col gap-4"
          >
            <fieldset class="flex flex-col gap-4">
              <legend class="sr-only">{{ 'auth.register.legend' | transloco }}</legend>
              <div>
                <label for="displayName" class="mb-1.5 block text-sm font-medium text-text-primary">
                  {{ 'auth.register.displayName' | transloco }}
                </label>
                <input
                  type="text"
                  id="displayName"
                  formControlName="displayName"
                  class="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                  [placeholder]="'auth.register.displayNamePlaceholder' | transloco"
                />
              </div>

              <div>
                <label for="email" class="mb-1.5 block text-sm font-medium text-text-primary">
                  {{ 'auth.register.email' | transloco }}
                  <span aria-hidden="true" class="text-ib-red">*</span>
                </label>
                <input
                  type="email"
                  id="email"
                  formControlName="email"
                  aria-required="true"
                  class="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                  [placeholder]="'auth.register.emailPlaceholder' | transloco"
                />
                @if (registerForm.controls.email.touched) {
                  @if (registerForm.controls.email.errors?.['required']) {
                    <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                      'auth.register.emailRequired' | transloco
                    }}</small>
                  } @else if (registerForm.controls.email.errors?.['email']) {
                    <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                      'auth.register.emailInvalid' | transloco
                    }}</small>
                  }
                }
              </div>

              <div>
                <label for="password" class="mb-1.5 block text-sm font-medium text-text-primary">
                  {{ 'auth.register.password' | transloco }}
                  <span aria-hidden="true" class="text-ib-red">*</span>
                </label>
                <div class="relative">
                  <input
                    [type]="showPassword() ? 'text' : 'password'"
                    id="password"
                    formControlName="password"
                    aria-required="true"
                    class="w-full rounded-lg border border-border bg-canvas px-3 py-2 pr-12 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                    [placeholder]="'auth.register.passwordPlaceholder' | transloco"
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
                @if (registerForm.controls.password.touched) {
                  @if (registerForm.controls.password.errors?.['required']) {
                    <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                      'auth.register.passwordRequired' | transloco
                    }}</small>
                  } @else if (registerForm.controls.password.errors?.['minlength']) {
                    <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                      'auth.register.passwordMinLength' | transloco
                    }}</small>
                  }
                }
              </div>

              <div>
                <label
                  for="confirmPassword"
                  class="mb-1.5 block text-sm font-medium text-text-primary"
                >
                  {{ 'auth.register.confirmPassword' | transloco }}
                  <span aria-hidden="true" class="text-ib-red">*</span>
                </label>
                <div class="relative">
                  <input
                    [type]="showConfirm() ? 'text' : 'password'"
                    id="confirmPassword"
                    formControlName="confirmPassword"
                    aria-required="true"
                    class="w-full rounded-lg border border-border bg-canvas px-3 py-2 pr-12 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                    [placeholder]="'auth.register.passwordPlaceholder' | transloco"
                  />
                  <button
                    type="button"
                    (click)="showConfirm.set(!showConfirm())"
                    class="absolute right-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-11 h-11 text-text-muted hover:text-text-primary transition-colors"
                    [attr.aria-label]="(showConfirm() ? 'auth.hide' : 'auth.show') | transloco"
                  >
                    <app-icon [name]="showConfirm() ? 'eye-off' : 'eye'" size="18" />
                  </button>
                </div>
                @if (
                  registerForm.controls.confirmPassword.touched && registerForm.errors?.['mismatch']
                ) {
                  <small class="mt-1 block text-xs text-ib-red" role="alert">{{
                    'auth.register.passwordsMismatch' | transloco
                  }}</small>
                }
              </div>
            </fieldset>

            <button
              type="submit"
              data-testid="register-submit"
              [disabled]="registerForm.invalid || loading()"
              class="mt-4 w-full rounded-lg bg-ib-blue px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-ib-blue/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {{ (loading() ? 'auth.register.submitting' : 'auth.register.submit') | transloco }}
            </button>

            <app-google-sign-in />

            <p class="mt-4 text-center text-sm text-text-muted">
              {{ 'auth.register.alreadyAccount' | transloco }}
              <a routerLink="/auth/login" class="font-medium text-ib-blue hover:underline">{{
                'auth.register.signIn' | transloco
              }}</a>
            </p>
          </form>
        }

        @if (step() === 'verify') {
          <div class="flex flex-col gap-4" data-testid="register-verify-step">
            <div class="rounded-lg bg-ib-blue/5 border border-ib-blue/20 p-4 text-center">
              <p class="text-sm text-text-primary">
                {{ 'auth.register.verifySent' | transloco }}
              </p>
              <p class="mt-1 font-semibold text-text-primary">{{ pendingEmail() }}</p>
            </div>

            <form (submit)="$event.preventDefault(); submitVerify()" class="flex flex-col gap-4">
              <div>
                <label
                  for="code"
                  class="mb-1.5 block text-sm font-medium text-text-primary text-center"
                >
                  {{ 'auth.register.verifyCodeLabel' | transloco }}
                </label>
                <input
                  #codeInput
                  id="code"
                  type="text"
                  inputmode="numeric"
                  pattern="[0-9]{6}"
                  maxlength="6"
                  class="w-full rounded-lg border border-border bg-canvas px-4 py-3 text-center text-xl tracking-[0.5em] font-mono text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                  placeholder="000000"
                  (input)="codeValue.set(codeInput.value)"
                />
              </div>

              @if (needsPassword()) {
                <div>
                  <label
                    for="verify-password"
                    class="mb-1.5 block text-sm font-medium text-text-primary"
                  >
                    {{ 'auth.register.verifyPasswordLabel' | transloco }}
                  </label>
                  <input
                    #verifyPasswordInput
                    id="verify-password"
                    type="password"
                    autocomplete="current-password"
                    aria-required="true"
                    aria-describedby="verify-password-hint"
                    class="w-full rounded-lg border border-border bg-canvas px-4 py-2.5 text-sm text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue"
                    (input)="verifyPassword.set(verifyPasswordInput.value)"
                  />
                  <p id="verify-password-hint" class="mt-1.5 text-xs text-text-muted">
                    {{ 'auth.register.verifyPasswordHint' | transloco }}
                  </p>
                </div>
              }

              <button
                type="submit"
                [disabled]="
                  codeValue().length !== 6 ||
                  (needsPassword() && verifyPassword() === '') ||
                  loading()
                "
                class="w-full rounded-lg bg-ib-blue px-4 py-2.5 text-sm font-semibold text-canvas transition-colors hover:bg-ib-blue/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ib-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {{ (loading() ? 'auth.register.verifying' : 'auth.register.verify') | transloco }}
              </button>
            </form>

            <div class="flex items-center justify-between text-sm">
              <button
                type="button"
                (click)="resendCode()"
                [disabled]="resending()"
                class="font-medium text-ib-blue hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {{ (resending() ? 'auth.register.resending' : 'auth.register.resend') | transloco }}
              </button>
              <button
                type="button"
                (click)="backToRegister()"
                class="text-text-muted hover:text-text-primary transition-colors"
              >
                {{ 'auth.register.editEmail' | transloco }}
              </button>
            </div>
          </div>
        }
      </article>
    </main>
  `,
})
export class Register {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly _i18n = inject(TranslocoService);

  protected readonly showPassword = signal(false);
  protected readonly showConfirm = signal(false);
  protected readonly loading = signal(false);
  protected readonly resending = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');
  protected readonly step = signal<'register' | 'verify'>('register');
  protected readonly pendingEmail = signal('');
  protected readonly codeValue = signal('');
  protected readonly verifyPassword = signal('');
  /**
   * Le serveur enregistre le mot de passe avec la vérification. Après une inscription ou une
   * connexion refusée, le store a gardé la clé ; page rechargée entre-temps, il faut le redemander.
   */
  protected readonly needsPassword = computed(
    () => this.auth.pendingVerificationEmail() !== this.pendingEmail(),
  );

  constructor() {
    const params = this.route.snapshot.queryParams;
    if (params['verify'] && params['email']) {
      this.pendingEmail.set(params['email']);
      this.step.set('verify');
      this.resendCode();
    }
  }

  protected readonly registerForm = new FormGroup<RegisterFormShape>(
    {
      displayName: new FormControl('', { nonNullable: true }),
      email: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.email],
      }),
      password: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH)],
      }),
      confirmPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    { validators: [passwordMatchValidator('password', 'confirmPassword')] },
  );

  protected async submitRegister(): Promise<void> {
    if (this.registerForm.invalid) return;

    this.loading.set(true);
    this.error.set('');

    try {
      const { email, password, displayName } = this.registerForm.getRawValue();
      await this.auth.register(email, password, displayName || undefined);
      this.pendingEmail.set(email);
      this.step.set('verify');
      this.success.set('');
    } catch {
      this.error.set(this._i18n.translate('auth.register.errors.registerFailed'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async submitVerify(): Promise<void> {
    const code = this.codeValue().trim();
    if (code.length !== 6) return;
    const password = this.needsPassword() ? this.verifyPassword() : undefined;
    if (password === '') return;

    this.loading.set(true);
    this.error.set('');

    try {
      await (password === undefined
        ? this.auth.verifyCode(this.pendingEmail(), code)
        : this.auth.verifyCode(this.pendingEmail(), code, password));
      this.router.navigate(['/budget']);
    } catch {
      this.error.set(this._i18n.translate('auth.register.errors.codeInvalid'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async resendCode(): Promise<void> {
    this.resending.set(true);
    this.error.set('');
    this.success.set('');

    try {
      await this.auth.resendCode(this.pendingEmail());
      this.success.set(this._i18n.translate('auth.register.success.codeSent'));
    } catch {
      this.error.set(this._i18n.translate('auth.register.errors.resendFailed'));
    } finally {
      this.resending.set(false);
    }
  }

  protected backToRegister(): void {
    this.step.set('register');
    this.error.set('');
    this.success.set('');
    this.codeValue.set('');
  }
}
