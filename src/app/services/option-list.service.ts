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
  QUOTE_TYPE: 'QUOTE_TYPE',
  CHARGE_HEAD: 'CHARGE_HEAD',
  RATE_BASIS: 'RATE_BASIS',
  QUOTATION_STATUS: 'QUOTATION_STATUS',
  QUOTE_REJECT_REASON: 'QUOTE_REJECT_REASON',
  GST_RATE: 'GST_RATE',
  GST_MODE: 'GST_MODE',
  TRUCK_SIZE: 'TRUCK_SIZE',
  ITEM_VOLUME: 'ITEM_VOLUME',
  APP_LANGUAGE: 'APP_LANGUAGE',
  DOCUMENT_LANGUAGE: 'DOCUMENT_LANGUAGE',
  CHARGE_TREATMENT: 'CHARGE_TREATMENT',
  COMPANY_BADGE: 'COMPANY_BADGE',
  WATERMARK_MODE: 'WATERMARK_MODE',
  VOUCHER_TYPE: 'VOUCHER_TYPE',
  PAYMENT_MODE: 'PAYMENT_MODE',
  FLEET_DOC_TYPE: 'FLEET_DOC_TYPE',
  FLEET_DOC_STATE: 'FLEET_DOC_STATE',
  CLAIM_STATUS: 'CLAIM_STATUS',
  DAMAGE_TYPE: 'DAMAGE_TYPE',
  AGREEMENT_STATUS: 'AGREEMENT_STATUS',
};

/** Every list the payment voucher screen uses. */
export const VOUCHER_LISTS = ['VOUCHER_TYPE', 'PAYMENT_MODE'];

/** Every list the Phase G6 screens (fleet documents, claims, agreements) use. */
export const G6_LISTS = ['FLEET_DOC_TYPE', 'FLEET_DOC_STATE', 'CLAIM_STATUS', 'DAMAGE_TYPE', 'AGREEMENT_STATUS', 'PAYMENT_MODE'];

/** Every list the quotation screens use. */
export const QUOTATION_LISTS = [
  OPTION_LISTS.QUOTE_TYPE, OPTION_LISTS.RATE_BASIS, OPTION_LISTS.QUOTATION_STATUS, OPTION_LISTS.QUOTE_REJECT_REASON,
  OPTION_LISTS.GST_RATE, OPTION_LISTS.GST_MODE, OPTION_LISTS.TRUCK_SIZE, OPTION_LISTS.LR_PAYMENT_TERM, OPTION_LISTS.INDIAN_STATE,
  OPTION_LISTS.CHARGE_TREATMENT,
];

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
