import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ENV } from 'src/assets/env';

/** A payment voucher (G4): driver advance, diesel, toll, hamali, broker payment. Dates are yyyy-MM-dd. */
export interface Voucher {
  uuid?: string | null;
  voucherNo?: string | null;
  voucherDate?: string | null;
  /** VOUCHER_TYPE option code. */
  voucherType?: string | null;
  voucherTypeLabel?: string | null;
  paidTo: string;
  paidToPhone?: string | null;
  amount: number;
  /** PAYMENT_MODE option code. */
  paymentMode?: string | null;
  paymentModeLabel?: string | null;
  referenceNo?: string | null;
  lrUuid?: string | null;
  lrNo?: string | null;
  challanUuid?: string | null;
  challanNo?: string | null;
  tripId?: number | null;
  shiftingId?: number | null;
  vehicleNo?: string | null;
  narration?: string | null;
  status?: string | null;
  cancelNote?: string | null;
}

export interface VoucherPage { items: Voucher[]; totalPages: number; totalRecords: number; }

/** A short view of a linked document from /document-links. */
export interface DocRef {
  type: string;
  typeLabel?: string | null;
  uuid?: string | null;
  number?: string | null;
  date?: string | null;
  statusLabel?: string | null;
  amount?: number | null;
}

/** Calls /voucher and /document-links. The server answers 200 with its own responseCode. */
@Injectable({ providedIn: 'root' })
export class VoucherService {
  private readonly url = `${ENV.CARGO_SETU}/api/v2/cargosetu/voucher`;
  private readonly linksUrl = `${ENV.CARGO_SETU}/api/v2/cargosetu/document-links`;

  constructor(private http: HttpClient) { }

  private body<T>(res: any, pick: (r: any) => T): T {
    if (res && res.responseCode != null && res.responseCode !== 200) {
      throw { error: res, message: res.responseMessege || res.responseMessage || 'Request failed.' };
    }
    return pick(res);
  }

  list(filters: { type?: string; status?: string; lrUuid?: string; challanUuid?: string; q?: string; from?: string; to?: string },
       page = 0, size = 20): Observable<VoucherPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    for (const [k, v] of Object.entries(filters)) if (v && String(v).trim()) params = params.set(k, String(v).trim());
    return this.http.get<any>(this.url, { params }).pipe(map(r => this.body(r, x => ({
      items: (x.dataList || []) as Voucher[],
      totalPages: x.totalPages || 1,
      totalRecords: x.totalRecords || 0,
    }))));
  }

  get(uuid: string): Observable<Voucher> {
    return this.http.get<any>(`${this.url}/${uuid}`).pipe(map(r => this.body(r, x => x.data as Voucher)));
  }

  create(v: Voucher): Observable<Voucher> {
    return this.http.post<any>(this.url, v).pipe(map(r => this.body(r, x => x.data as Voucher)));
  }

  cancel(uuid: string, note: string): Observable<Voucher> {
    return this.http.post<any>(`${this.url}/${uuid}/cancel`, { note }).pipe(map(r => this.body(r, x => x.data as Voucher)));
  }

  pdf(uuid: string): Observable<Blob> {
    return this.http.get(`${this.url}/${uuid}/pdf`, { responseType: 'blob' }).pipe(
      map(blob => {
        if (!blob || blob.type.includes('json')) throw { message: 'Voucher PDF could not be generated.' };
        return blob;
      }),
    );
  }

  /** Documents [type]/[uuid] was made from (parents) and the ones made from it (children). */
  links(type: string, uuid: string): Observable<{ parents: DocRef[]; children: DocRef[] }> {
    const params = new HttpParams().set('type', type).set('uuid', uuid);
    return this.http.get<any>(this.linksUrl, { params }).pipe(map(r => this.body(r, x => ({
      parents: (x.data?.parents || []) as DocRef[],
      children: (x.data?.children || []) as DocRef[],
    }))));
  }

  static messageOf(err: any, fallback = 'Something went wrong.'): string {
    return err?.error?.responseMessege || err?.error?.responseMessage || err?.message || fallback;
  }
}
