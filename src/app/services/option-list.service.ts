import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { ENV } from 'src/assets/env';

/** One entry of a server-managed dropdown (tblm_option_list). Values live in the database, never in code. */
export interface OptionItem {
  code: string;
  label: string;
  description?: string;
  icon?: string;
  isDefault?: boolean;
  meta?: { [key: string]: any } | null;
}

export const OPTION_LISTS = {
  CUSTOMER_TYPE: 'CUSTOMER_TYPE',
  CUSTOMER_TAG: 'CUSTOMER_TAG',
  PARTY_ROLE: 'PARTY_ROLE',
  LR_PAYMENT_TERM: 'LR_PAYMENT_TERM',
  SHIFTING_TYPE: 'SHIFTING_TYPE',
  INDIAN_STATE: 'INDIAN_STATE',
  COUNTRY_DIAL_CODE: 'COUNTRY_DIAL_CODE',
};

@Injectable({ providedIn: 'root' })
export class OptionListService {
  private readonly url = `${ENV.CARGO_SETU}/api/v2/cargosetu/options`;
  private cache: { [list: string]: OptionItem[] } = {};

  constructor(private http: HttpClient) { }

  /** Loads the given lists (cached) as a map of list code to options. */
  load(lists: string[]): Observable<{ [list: string]: OptionItem[] }> {
    const missing = lists.filter(l => !this.cache[l]);
    if (missing.length === 0) return of(this.pick(lists));
    const params = new HttpParams().set('lists', missing.join(','));
    return this.http.get<any>(this.url, { params }).pipe(
      tap(res => {
        const data = res?.data || {};
        Object.keys(data).forEach(k => this.cache[k] = Array.isArray(data[k]) ? data[k] : []);
      }),
      map(() => this.pick(lists)),
      catchError(err => {
        console.error('Failed to load option lists', missing, err);
        return of(this.pick(lists));
      })
    );
  }

  list(listCode: string): OptionItem[] {
    return this.cache[listCode] || [];
  }

  find(listCode: string, code?: string | null): OptionItem | undefined {
    return code ? this.list(listCode).find(o => o.code === code) : undefined;
  }

  labelOf(listCode: string, code?: string | null): string {
    return this.find(listCode, code)?.label || code || '';
  }

  defaultCode(listCode: string): string | null {
    const items = this.list(listCode);
    return (items.find(o => o.isDefault) || items[0])?.code ?? null;
  }

  private pick(lists: string[]): { [list: string]: OptionItem[] } {
    const out: { [list: string]: OptionItem[] } = {};
    lists.forEach(l => out[l] = this.cache[l] || []);
    return out;
  }
}
