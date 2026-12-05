import { Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpErrorResponse,
  HttpClient
} from '@angular/common/http';
import { Injector } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { ShowpopupService } from 'src/app/services/showpopup.service';
import { LoginService } from 'src/app/services/login.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  private isRefreshing = false;

  constructor(
    private http: HttpClient,
    private router: Router,
    private showPopup: ShowpopupService,
    // Resolved lazily (not constructor-injected) because LoginService itself
    // calls HttpClient, which would otherwise create a circular dependency
    // through this interceptor's own provider chain.
    private injector: Injector,
  ) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = localStorage.getItem('token');
    const isAuthRequest =
      req.url.includes('/login') ||
      req.url.includes('/generate-token') ||
      req.url.includes('/otp') ||
      req.url.includes('/public');

    if (token && !isAuthRequest) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }

    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 403 && !req.url.includes('/auth/refresh')) {
          return this.handle403Error(req, next);
        }
        return throwError(() => error);
      })
    );
  }

  private handle403Error(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (this.isRefreshing) {
      return throwError(() => new Error('Token refresh already in progress'));
    }

    this.isRefreshing = true;

    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) {
      this.logout('Your session has expired. Please log in again.');
      return throwError(() => new Error('No refresh token available'));
    }

    return this.http.post('/api/auth/refresh', { token: refreshToken }).pipe(
      switchMap((res: any) => {
        this.isRefreshing = false;

        const newToken = res.accessToken || res.token || res.data?.accessToken;
        if (newToken) {
          localStorage.setItem('token', newToken);

          const cloned = req.clone({
            setHeaders: {
              Authorization: `Bearer ${newToken}`
            }
          });

          return next.handle(cloned);
        }

        this.logout('Your session has expired. Please log in again.');
        return throwError(() => new Error('Invalid refresh response'));
      }),
      catchError((err) => {
        this.isRefreshing = false;
        this.logout('Your session has expired. Please log in again.');
        return throwError(() => err);
      })
    );
  }

  /**
   * Delegates to LoginService.logout() - the single source of truth for
   * ending a session - instead of clearing localStorage directly, so a
   * 403-triggered (token-expiry) logout unregisters this device's push
   * token the same way an explicit logout click does.
   */
  private logout(reason?: string): void {
    if (reason) {
      this.showPopup.showPermissionDenied(reason);
    }
    this.injector.get(LoginService).logout();
  }
}
