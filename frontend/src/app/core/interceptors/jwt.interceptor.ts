import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environment';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();

  const resolvedUrl =
    environment.apiBaseUrl && req.url.startsWith('/api')
      ? `${environment.apiBaseUrl}${req.url}`
      : req.url;

  const authReq = req.clone({
    url: resolvedUrl,
    ...(token
      ? {
          setHeaders: {
            Authorization: `Bearer ${token}`
          }
        }
      : {})
  });

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !req.url.includes('/api/auth/login')) {
        auth.logout(true);
      }
      return throwError(() => err);
    })
  );
};
