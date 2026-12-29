import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, map, shareReplay, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiEnvelope, AuthUser, TokenResponse } from './models';

const ACCESS_KEY = 'sentrly.accessToken';
const REFRESH_KEY = 'sentrly.refreshToken';
const USER_KEY = 'sentrly.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  readonly user = signal<AuthUser | null>(this.readUser());
  readonly accessToken = signal<string | null>(localStorage.getItem(ACCESS_KEY));
  private readonly refreshTokenValue = signal<string | null>(localStorage.getItem(REFRESH_KEY));
  private refreshing$?: Observable<void>;

  readonly isLoggedIn = computed(() => Boolean(this.accessToken()));
  readonly role = computed(() => this.user()?.role ?? null);

  login(email: string, password: string): Observable<TokenResponse> {
    return this.http.post<ApiEnvelope<TokenResponse>>(`${this.base}/auth/login`, { email, password }).pipe(
      map((response) => response.data),
      tap((tokens) => this.store(tokens)),
    );
  }

  refresh(): Observable<void> {
    const token = this.refreshTokenValue();
    this.refreshing$ ??= this.http
      .post<ApiEnvelope<TokenResponse>>(`${this.base}/auth/refresh`, { refreshToken: token })
      .pipe(
        map((response) => response.data),
        tap((tokens) => this.store(tokens)),
        map(() => undefined),
        finalize(() => {
          this.refreshing$ = undefined;
        }),
        shareReplay(1),
      );
    return this.refreshing$;
  }

  canRefresh(): boolean {
    return Boolean(this.refreshTokenValue());
  }

  logout(): void {
    const token = this.refreshTokenValue();
    if (token) {
      this.http.post(`${this.base}/auth/logout`, { refreshToken: token }).subscribe({ error: () => undefined });
    }
    this.clear();
  }

  private store(tokens: TokenResponse): void {
    localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(tokens.user));
    this.accessToken.set(tokens.accessToken);
    this.refreshTokenValue.set(tokens.refreshToken);
    this.user.set(tokens.user);
  }

  private clear(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    this.accessToken.set(null);
    this.refreshTokenValue.set(null);
    this.user.set(null);
  }

  private readUser(): AuthUser | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }
}
