import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <div class="login-page">
      <form class="card login-card" (ngSubmit)="submit()">
        <div class="brand">
          <span class="brand-mark">S</span>
          <div>
            <h1>سنترلي</h1>
            <p>إدارة مركز الدروس من مكان واحد</p>
          </div>
        </div>

        <label class="field">
          <span>البريد الإلكتروني</span>
          <input type="email" name="email" [(ngModel)]="email" required autocomplete="username" />
        </label>

        <label class="field">
          <span>كلمة المرور</span>
          <input type="password" name="password" [(ngModel)]="password" required autocomplete="current-password" />
        </label>

        @if (error()) {
          <p class="error">{{ error() }}</p>
        }

        <button class="btn primary" type="submit" [disabled]="loading()">
          {{ loading() ? 'جاري الدخول…' : 'دخول' }}
        </button>

        <p class="hint">
          للتجربة: <code>owner&#64;nile.test</code> / <code>Passw0rd!123</code>
        </p>
      </form>
    </div>
  `,
  styles: [
    `
      .login-page {
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: linear-gradient(140deg, #0f1d3a, #1b3a72);
        padding: 24px;
      }
      .login-card {
        width: min(420px, 100%);
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .brand {
        display: flex;
        gap: 12px;
        align-items: center;
      }
      .brand-mark {
        width: 44px;
        height: 44px;
        border-radius: 14px;
        background: #2f6bff;
        color: #fff;
        display: grid;
        place-items: center;
        font-weight: 700;
      }
      h1 {
        margin: 0;
        font-size: 22px;
      }
      p {
        margin: 0;
        color: #5b6885;
        font-size: 14px;
      }
      .hint {
        font-size: 12px;
        color: #7a869c;
      }
    `,
  ],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected email = 'owner@nile.test';
  protected password = '';
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    this.loading.set(true);
    this.error.set(null);
    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate(['/dashboard']);
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(error?.error?.error?.message ?? 'تعذر تسجيل الدخول');
      },
    });
  }
}
