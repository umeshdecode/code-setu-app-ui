import { Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpErrorResponse,
  HttpClient,
  HttpContextToken
} from '@angular/common/http';
import { Injector } from '@angular/core';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { catchError, filter, switchMap, take } from 'rxjs/operators';
import { ENV } from 'src/assets/env';
import { Router } from '@angular/router';
import { ShowpopupService } from 'src/app/services/showpopup.service';
import { LoginService } from 'src/app/services/login.service';
import { LanguageService } from 'src/app/i18n/language.service';

/** Marks a request already replayed after a token refresh, so it is never refreshed twice. */
const TOKEN_RETRIED = new HttpContextToken<boolean>(() => false);

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  private static readonly REFRESH_PATH = '/api/v2/cargosetu/refreshtoken';

  private isRefreshing = false;
  /** Emits the new token once a refresh finishes, so requests that failed meanwhile can retry with it. */
  private refreshedToken$ = new BehaviorSubject<string | null>(null);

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

    // Option labels and server messages come back in the user's language (EN/HI).
    if (!req.headers.has('Accept-Language')) {
      const lang = localStorage.getItem(LanguageService.STORAGE_KEY) === 'HI' ? 'hi' : 'en';
      req = req.clone({ setHeaders: { 'Accept-Language': lang } });
    }

    if (token && !isAuthRequest) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }

    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        // An expired token reaches the backend as an unauthenticated request (401/403).
        const authFailed = error.status === 401 || error.status === 403;
        if (authFailed && token && !isAuthRequest && !req.url.includes(AuthInterceptor.REFRESH_PATH)
            && !req.context.get(TOKEN_RETRIED)) {
          return this.refreshAndRetry(req, next, token);
        }
        return throwError(() => error);
      })
    );
  }

  /**
   * Gets a new access token from the backend (GET /api/v2/cargosetu/refreshtoken with the current,
   * possibly expired, token) and replays the failed request once. Requests that fail while a refresh
   * is running wait for it instead of starting their own.
   */
  private refreshAndRetry(req: HttpRequest<any>, next: HttpHandler, oldToken: string): Observable<HttpEvent<any>> {
    if (this.isRefreshing) {
      return this.refreshedToken$.pipe(
        filter((t): t is string => t !== null),
        take(1),
        switchMap(newToken => next.handle(this.withToken(req, newToken)))
      );
    }

    this.isRefreshing = true;
    this.refreshedToken$.next(null);

    return this.http.get<any>(`${ENV.CARGO_SETU}${AuthInterceptor.REFRESH_PATH}`, {
      headers: { Authorization: `Bearer ${oldToken}` }
    }).pipe(
      switchMap((res: any) => {
        this.isRefreshing = false;
        const newToken = res?.accessToken || res?.token || res?.data?.accessToken;
        if (!newToken) {
          this.logout('Your session has expired. Please log in again.');
          return throwError(() => new Error('Invalid refresh response'));
        }
        localStorage.setItem('token', newToken);
        this.refreshedToken$.next(newToken);
        // Replayed once: a second 401/403 is a real permission problem and is passed to the caller.
        return next.handle(this.withToken(req, newToken));
      }),
      catchError((err) => {
        if (this.isRefreshing) {
          // The refresh itself failed: the session cannot be renewed.
          this.isRefreshing = false;
          this.logout('Your session has expired. Please log in again.');
        }
        return throwError(() => err);
      })
    );
  }

  private withToken(req: HttpRequest<any>, token: string): HttpRequest<any> {
    return req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
      context: req.context.set(TOKEN_RETRIED, true)
    });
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
