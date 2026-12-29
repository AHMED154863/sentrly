import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Adds the access token to every API call, and on a 401 it refreshes once and
 * replays the request. The refresh itself never loops.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const token = auth.accessToken();
  const authorised = token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;

  return next(authorised).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthCall = request.url.includes('/auth/login') || request.url.includes('/auth/refresh');
      if (error.status === 401 && !isAuthCall && auth.canRefresh()) {
        return auth.refresh().pipe(
          switchMap(() =>
            next(request.clone({ setHeaders: { Authorization: `Bearer ${auth.accessToken()}` } })),
          ),
        );
      }
      return throwError(() => error);
    }),
  );
};
