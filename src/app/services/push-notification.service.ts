import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { FirebaseApp, initializeApp } from 'firebase/app';
import { Messaging, getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import { BehaviorSubject } from 'rxjs';
import { ENV } from 'src/assets/env';
import { getDeviceId } from './device-id';
import { ShowpopupService } from './showpopup.service';

/**
 * Multi-device FCM registration for the currently authenticated account.
 * Mirrors GoogleMapsLoaderService's shape: initialize once, report failures
 * via an observable instead of throwing, and never block the app when push
 * isn't available (missing config, denied permission, unsupported browser).
 *
 * Permission is requested contextually - from a deliberate user action (the
 * notification bell), not on first page load (plan §11) - via requestPermission().
 */
@Injectable({ providedIn: 'root' })
export class PushNotificationService {
  private readonly BASE_URL = `${ENV.CARGO_SETU}/api/v2/cargosetu/push-tokens`;

  private app: FirebaseApp | null = null;
  private messaging: Messaging | null = null;
  private initPromise: Promise<boolean> | null = null;

  readonly permissionState$ = new BehaviorSubject<NotificationPermission | 'unsupported'>('default');

  constructor(private http: HttpClient, private popup: ShowpopupService) {}

  private isConfigured(): boolean {
    return !!(ENV?.FIREBASE_API_KEY && ENV?.FIREBASE_PROJECT_ID && ENV?.FIREBASE_VAPID_KEY);
  }

  private async ensureInitialized(): Promise<boolean> {
    if (this.initPromise) {
      return this.initPromise;
    }
    this.initPromise = (async () => {
      if (!this.isConfigured() || typeof window === 'undefined' || !('Notification' in window)) {
        this.permissionState$.next('unsupported');
        return false;
      }
      const supported = await isSupported().catch(() => false);
      if (!supported) {
        this.permissionState$.next('unsupported');
        return false;
      }
      this.app = initializeApp({
        apiKey: ENV.FIREBASE_API_KEY,
        projectId: ENV.FIREBASE_PROJECT_ID,
        messagingSenderId: ENV.FIREBASE_MESSAGING_SENDER_ID,
        appId: ENV.FIREBASE_APP_ID,
      });
      this.messaging = getMessaging(this.app);
      this.permissionState$.next(Notification.permission);

      // Foreground messages: the OS/browser notification UI only fires for
      // background tabs, so a focused tab shows a toast instead (no new inbox UI yet).
      onMessage(this.messaging, (payload) => {
        const title = payload.notification?.title || 'Notification';
        const body = payload.notification?.body || '';
        this.popup.showInfo(`${title}${body ? ' — ' + body : ''}`);
      });
      return true;
    })();
    return this.initPromise;
  }

  /** Called from a deliberate user action (the bell icon), not on page load. */
  async requestPermissionAndRegister(): Promise<void> {
    const ready = await this.ensureInitialized();
    if (!ready || !this.messaging) {
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      this.permissionState$.next(permission);
      if (permission === 'granted') {
        await this.registerCurrentDevice();
      }
    } catch (e) {
      console.warn('Push permission request failed', e);
    }
  }

  /** Called after login (and whenever Firebase reports a refreshed token) if permission is already granted. */
  async registerCurrentDevice(): Promise<void> {
    const ready = await this.ensureInitialized();
    if (!ready || !this.messaging || Notification.permission !== 'granted') {
      return;
    }
    try {
      const token = await getToken(this.messaging, { vapidKey: ENV.FIREBASE_VAPID_KEY });
      if (!token) {
        return;
      }
      this.http.post<any>(this.BASE_URL, {
        deviceId: getDeviceId(),
        fcmToken: token,
        platform: 'WEB',
        deviceName: this.describeBrowser(),
      }).subscribe({
        error: (err) => console.warn('Push token registration failed', err),
      });
    } catch (e) {
      console.warn('Unable to get FCM token', e);
    }
  }

  /** Logout hook: unregister this installation, then let the normal logout flow continue. */
  unregisterCurrentDevice(): void {
    const deviceId = getDeviceId();
    this.http.delete<any>(`${this.BASE_URL}/current`, { params: { deviceId } }).subscribe({
      error: () => { /* best-effort - don't block logout on this */ },
    });
  }

  private describeBrowser(): string {
    const ua = navigator.userAgent;
    if (ua.includes('Edg/')) return 'Edge';
    if (ua.includes('Chrome/')) return 'Chrome';
    if (ua.includes('Firefox/')) return 'Firefox';
    if (ua.includes('Safari/')) return 'Safari';
    return 'Browser';
  }
}
