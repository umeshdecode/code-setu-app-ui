import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { ENV } from 'src/assets/env';
import { OptionItem } from '../services/option-list.service';

export type AppLanguage = 'EN' | 'HI';

/**
 * The language of the whole web app: English or Hindi (APP_LANGUAGE codes EN, HI).
 *
 * English text is the key: `{{ 'Dashboard' | t }}` shows the Hindi from assets/i18n/hi.json
 * when Hindi is chosen. The choice is kept in the browser and on the user's profile
 * (PUT /profile/language), and every API call sends it as Accept-Language so option
 * labels and server messages come back in the same language. Switching needs no reload.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  static readonly STORAGE_KEY = 'app_language';

  private readonly profileUrl = `${ENV?.CARGO_SETU}/api/v2/cargosetu/profile/language`;
  private readonly optionsUrl = `${ENV?.CARGO_SETU}/api/v2/cargosetu/options/APP_LANGUAGE`;
  private hindi: { [english: string]: string } = {};
  private languages?: OptionItem[];

  readonly language$ = new BehaviorSubject<AppLanguage>(LanguageService.initialLanguage());

  constructor(private http: HttpClient) {
    localStorage.setItem(LanguageService.STORAGE_KEY, this.language$.value);
    this.applyHtmlLang(this.language$.value);
  }

  get current(): AppLanguage { return this.language$.value; }
  get isHindi(): boolean { return this.current === 'HI'; }

  /** Accept-Language value for API calls. */
  get headerValue(): string { return this.isHindi ? 'hi' : 'en'; }

  /** Saved choice, else the browser's language. */
  static initialLanguage(): AppLanguage {
    const saved = localStorage.getItem(LanguageService.STORAGE_KEY);
    if (saved === 'EN' || saved === 'HI') return saved;
    return (navigator.language || '').toLowerCase().startsWith('hi') ? 'HI' : 'EN';
  }

  /** APP_INITIALIZER: loads the Hindi phrases once. */
  load(): Promise<void> {
    return new Promise(resolve => {
      this.http.get<{ [k: string]: string }>('assets/i18n/hi.json').pipe(catchError(() => of({})))
        .subscribe(map => { this.hindi = map || {}; resolve(); });
    });
  }

  /** Translates English text. `{name}` placeholders are filled from params. */
  t(text: string | null | undefined, params?: { [k: string]: any }): string {
    if (text == null) return '';
    let out = this.isHindi ? (this.hindi[text] ?? this.hindi[text.trim()] ?? text) : text;
    if (params) Object.keys(params).forEach(k => out = out.split(`{${k}}`).join(String(params[k] ?? '')));
    return out;
  }

  /** Switches the whole app now; with saveToProfile the choice is stored on the user's profile. */
  change(code: AppLanguage, saveToProfile = true): void {
    const lang: AppLanguage = code === 'HI' ? 'HI' : 'EN';
    localStorage.setItem(LanguageService.STORAGE_KEY, lang);
    this.applyHtmlLang(lang);
    if (lang !== this.current) this.language$.next(lang);
    if (saveToProfile && localStorage.getItem('token')) {
      this.http.put(this.profileUrl, { language: lang }).subscribe({ error: e => console.warn('Could not save language', e) });
    }
  }

  /** After login: the profile's language wins; with none saved, this browser's choice is saved. */
  syncFromProfile(): void {
    this.http.get<any>(this.profileUrl).subscribe({
      next: res => {
        const saved = res?.data?.language ?? res?.data ?? res?.language;
        if (saved === 'EN' || saved === 'HI') this.change(saved, false);
        else this.change(this.current, true);
      },
      error: () => { /* older server: keep the browser's choice */ }
    });
  }

  /** Languages from the APP_LANGUAGE option list (public, no login needed). */
  appLanguages(): Observable<OptionItem[]> {
    if (this.languages) return of(this.languages);
    const fallback: OptionItem[] = [
      { code: 'EN', label: 'English', meta: { native: 'English' } },
      { code: 'HI', label: 'Hindi', meta: { native: 'हिन्दी' } },
    ];
    return this.http.get<any>(this.optionsUrl).pipe(
      map(res => {
        const rows = res?.dataList ?? res?.data;
        return Array.isArray(rows) && rows.length ? rows as OptionItem[] : fallback;
      }),
      catchError(() => of(fallback)),
      tap(rows => this.languages = rows)
    );
  }

  nativeName(o: OptionItem): string {
    return (o.meta?.['native'] || '').toString().trim() || o.label;
  }

  private applyHtmlLang(lang: AppLanguage): void {
    document.documentElement.lang = lang === 'HI' ? 'hi' : 'en';
  }
}
