import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ENV } from 'src/assets/env';

/** A quotation line. Amounts and tax are filled by the server. */
export interface QuotationLine {
  lineId?: number | null;
  sortOrder?: number;
  chargeCode?: string | null;
  description: string;
  sacCode?: string | null;
  rateBasis?: string | null;
  quantity: number;
  rate: number;
  gstRate: number;
  /** False leaves this charge out of GST. Missing means true. */
  gstApplicable?: boolean;
  /** CHARGE_TREATMENT code; optional / at actuals / not included charges stay out of the total. */
  chargeTreatment?: string | null;
  /** Server: false when the treatment leaves this charge out of the total. */
  counted?: boolean;
  amount?: number;
  discount?: number;
  taxableValue?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  reverseCharge?: boolean;
  percentOfDeclared?: boolean;
}

export interface QuotationRevision {
  uuid: string;
  displayNo: string;
  revisionNo: number;
  status: string;
  grandTotal: number;
  createdAt?: string;
}

/** A saved quotation (Phase C). Dates are ISO strings (yyyy-MM-dd). */
export interface Quotation {
  uuid?: string | null;
  quotationNo?: string | null;
  displayNo?: string;
  revisionNo?: number;
  quoteType: string;
  customerId?: number | null;
  customerName?: string;
  customerCode?: string | null;
  customerMobile?: string | null;
  customerGstin?: string | null;
  shiftingId?: number | null;
  status?: string;
  editable?: boolean;
  quoteDate?: string | null;
  validTill?: string | null;
  fromCity?: string | null;
  fromAddress?: string | null;
  fromStateCode?: string | null;
  fromPincode?: string | null;
  toCity?: string | null;
  toAddress?: string | null;
  toStateCode?: string | null;
  toPincode?: string | null;
  moveDate?: string | null;
  vehicleType?: string | null;
  material?: string | null;
  weightKg?: number | null;
  declaredValue?: number | null;
  itemCount?: number | null;
  roomCount?: number | null;
  totalCft?: number | null;
  suggestedTruck?: string | null;
  suggestedTruckLabel?: string | null;
  truckTrips?: number | null;
  lrPaymentTerm?: string | null;
  placeOfSupply?: string | null;
  placeOfSupplyName?: string | null;
  taxMode?: string | null;
  /** GST_MODE code: a rate per charge, or commonGstRate on every charge. */
  gstMode?: string | null;
  commonGstRate?: number | null;
  subtotal?: number;
  discountPercent?: number | null;
  discountAmount?: number | null;
  taxableTotal?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  rcmTax?: number;
  roundOff?: number;
  grandTotal?: number;
  advanceAmount?: number | null;
  terms?: string | null;
  notes?: string | null;
  templateId?: number | null;
  sentAt?: string | null;
  acceptedAt?: string | null;
  rejectedAt?: string | null;
  rejectReason?: string | null;
  rejectNote?: string | null;
  createdAt?: string | null;
  lines: QuotationLine[];
  revisions?: QuotationRevision[];
}

/** A company's charge head: what new lines of that head start with. */
export interface ChargeHead {
  code: string;
  label: string;
  sacCode?: string | null;
  gstRate: number;
  rateBasis?: string | null;
  defaultRate?: number | null;
  sortOrder?: number;
  isActive: boolean;
  types: string[];
  optional?: boolean;
  gta?: boolean;
  percentOfDeclared?: boolean;
}

export interface QuotationPage {
  items: Quotation[];
  totalPages: number;
  totalRecords: number;
}

export const QUOTATION_STATUS = {
  DRAFT: 'DRAFT', SENT: 'SENT', ACCEPTED: 'ACCEPTED', REJECTED: 'REJECTED', EXPIRED: 'EXPIRED', SUPERSEDED: 'SUPERSEDED',
};

export function canRevise(q: Quotation): boolean {
  return q.status === QUOTATION_STATUS.SENT || q.status === QUOTATION_STATUS.EXPIRED || q.status === QUOTATION_STATUS.REJECTED;
}
export function canAccept(q: Quotation): boolean {
  return q.status === QUOTATION_STATUS.SENT || q.status === QUOTATION_STATUS.EXPIRED;
}
export function canReject(q: Quotation): boolean {
  return q.status === QUOTATION_STATUS.SENT;
}

/** The editable fields the server takes on calculate/create/update (totals are never sent). */
export function toPayload(q: Quotation): any {
  const out: any = { ...q };
  ['subtotal', 'taxableTotal', 'cgst', 'sgst', 'igst', 'rcmTax', 'roundOff', 'grandTotal', 'revisions',
    'customerName', 'customerCode', 'customerMobile', 'customerGstin', 'placeOfSupplyName', 'suggestedTruckLabel',
    'displayNo', 'editable', 'sentAt', 'acceptedAt', 'rejectedAt', 'createdAt', 'status'].forEach(k => delete out[k]);
  out.lines = (q.lines || []).map((l, i) => ({
    lineId: l.lineId ?? null, sortOrder: i, chargeCode: l.chargeCode ?? null, description: l.description,
    sacCode: l.sacCode ?? null, rateBasis: l.rateBasis ?? null,
    quantity: Number(l.quantity) || 0, rate: Number(l.rate) || 0, gstRate: Number(l.gstRate) || 0,
    gstApplicable: l.gstApplicable !== false,
    chargeTreatment: l.chargeTreatment ?? null,
  }));
  return out;
}

/** Calls the saved-quotation endpoints. The server answers 200 with its own responseCode. */
@Injectable({ providedIn: 'root' })
export class QuotationService {
  private readonly url = `${ENV.CARGO_SETU}/api/v2/cargosetu/quotation`;

  constructor(private http: HttpClient) { }

  private body<T>(res: any, pick: (r: any) => T): T {
    if (res && res.responseCode != null && res.responseCode !== 200) {
      throw { error: res, message: res.responseMessege || res.responseMessage || 'Request failed.' };
    }
    return pick(res);
  }

  private one(obs: Observable<any>): Observable<Quotation> {
    return obs.pipe(map(r => this.body(r, x => x.data as Quotation)));
  }

  list(filters: { status?: string; type?: string; customerId?: number | null; shiftingId?: number | null; q?: string },
       page = 0, size = 20): Observable<QuotationPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.type) params = params.set('type', filters.type);
    if (filters.customerId) params = params.set('customerId', filters.customerId);
    if (filters.shiftingId) params = params.set('shiftingId', filters.shiftingId);
    if (filters.q && filters.q.trim()) params = params.set('q', filters.q.trim());
    return this.http.get<any>(this.url, { params }).pipe(map(r => this.body(r, x => ({
      items: (x.dataList || []) as Quotation[],
      totalPages: x.totalPages || 1,
      totalRecords: x.totalRecords || 0,
    }))));
  }

  get(uuid: string): Observable<Quotation> {
    return this.one(this.http.get<any>(`${this.url}/${uuid}`));
  }

  prefill(opts: { shiftingId?: number | null; customerId?: number | null; type?: string | null }): Observable<Quotation> {
    let params = new HttpParams();
    if (opts.shiftingId) params = params.set('shiftingId', opts.shiftingId);
    if (opts.customerId) params = params.set('customerId', opts.customerId);
    if (opts.type) params = params.set('type', opts.type);
    return this.one(this.http.get<any>(`${this.url}/prefill`, { params }));
  }

  survey(shiftingId: number): Observable<Quotation> {
    return this.one(this.http.get<any>(`${this.url}/survey`, { params: new HttpParams().set('shiftingId', shiftingId) }));
  }

  calculate(q: Quotation): Observable<Quotation> {
    return this.one(this.http.post<any>(`${this.url}/calculate`, toPayload(q)));
  }

  save(q: Quotation): Observable<Quotation> {
    return q.uuid
      ? this.one(this.http.put<any>(`${this.url}/${q.uuid}`, toPayload(q)))
      : this.one(this.http.post<any>(this.url, toPayload(q)));
  }

  delete(uuid: string): Observable<void> {
    return this.http.delete<any>(`${this.url}/${uuid}`).pipe(map(r => this.body(r, () => undefined)));
  }

  send(uuid: string, email = false): Observable<Quotation> {
    const params = email ? new HttpParams().set('channel', 'EMAIL') : undefined;
    return this.one(this.http.post<any>(`${this.url}/${uuid}/send`, null, { params }));
  }

  revise(uuid: string): Observable<Quotation> {
    return this.one(this.http.post<any>(`${this.url}/${uuid}/revise`, null));
  }

  accept(uuid: string): Observable<Quotation> {
    return this.one(this.http.post<any>(`${this.url}/${uuid}/accept`, null));
  }

  reject(uuid: string, reason: string, note?: string | null): Observable<Quotation> {
    return this.one(this.http.post<any>(`${this.url}/${uuid}/reject`, { reason, note: note || null }));
  }

  pdf(uuid: string): Observable<Blob> {
    return this.http.get(`${this.url}/${uuid}/pdf`, { responseType: 'blob' }).pipe(
      map(blob => {
        if (!blob || blob.type.includes('json')) throw { message: 'Quotation PDF could not be generated.' };
        return blob;
      }));
  }

  chargeHeads(): Observable<ChargeHead[]> {
    return this.http.get<any>(`${this.url}/charge-heads`).pipe(map(r => this.body(r, x => (x.dataList || []) as ChargeHead[])));
  }

  updateChargeHeads(heads: ChargeHead[]): Observable<ChargeHead[]> {
    const body = heads.map(h => ({
      code: h.code, label: h.label, sacCode: h.sacCode || null, gstRate: h.gstRate, rateBasis: h.rateBasis || null,
      defaultRate: h.defaultRate ?? null, sortOrder: h.sortOrder ?? null, isActive: h.isActive,
    }));
    return this.http.put<any>(`${this.url}/charge-heads`, body).pipe(map(r => this.body(r, x => (x.dataList || []) as ChargeHead[])));
  }

  /** Message for a refusal or HTTP error. */
  static messageOf(err: any, fallback = 'Something went wrong.'): string {
    return err?.error?.responseMessege || err?.error?.responseMessage || err?.message || fallback;
  }
}
