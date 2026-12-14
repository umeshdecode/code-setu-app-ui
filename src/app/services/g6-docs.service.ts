import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ENV } from 'src/assets/env';

/** Phase G6 documents. Dates are yyyy-MM-dd. */

export interface FleetDocument {
  uuid?: string | null;
  vehicleId?: number | null;
  vehicleNo?: string | null;
  /** FLEET_DOC_TYPE option code. */
  docType?: string | null;
  docTypeLabel?: string | null;
  docNo?: string | null;
  issuer?: string | null;
  issuedOn?: string | null;
  validTill?: string | null;
  amount?: number | null;
  remarks?: string | null;
  hasFile?: boolean;
  fileType?: string | null;
}

export interface ExpiryRow {
  kind: 'VEHICLE' | 'DRIVER';
  vehicleId?: number | null;
  vehicleNo?: string | null;
  driverName?: string | null;
  docType?: string | null;
  docTypeLabel?: string | null;
  docNo?: string | null;
  uuid?: string | null;
  validTill?: string | null;
  daysLeft?: number | null;
  /** FLEET_DOC_STATE option code. */
  state: string;
  stateLabel?: string | null;
  stateColor?: string | null;
}

export interface ExpirySheet { expired: number; dueSoon: number; missing: number; valid: number; withinDays: number; rows: ExpiryRow[]; }

export interface ClaimItem {
  description: string;
  damageType?: string | null;
  damageTypeLabel?: string | null;
  quantity?: number | null;
  claimedAmount: number;
  approvedAmount?: number | null;
  note?: string | null;
}

export interface DamageClaim {
  uuid?: string | null;
  claimNo?: string | null;
  claimDate?: string | null;
  lrUuid?: string | null;
  lrNo?: string | null;
  shiftingId?: number | null;
  insuranceNo?: string | null;
  claimantName?: string | null;
  claimantPhone?: string | null;
  claimantAddress?: string | null;
  incidentDate?: string | null;
  incidentPlace?: string | null;
  description?: string | null;
  items: ClaimItem[];
  claimedTotal?: number | null;
  approvedTotal?: number | null;
  settledAmount?: number | null;
  settlementModeLabel?: string | null;
  settlementRef?: string | null;
  settledOn?: string | null;
  settlementNote?: string | null;
  voucherUuid?: string | null;
  voucherNo?: string | null;
  rejectReason?: string | null;
  /** CLAIM_STATUS option code. */
  status: string;
  statusLabel?: string | null;
  cancelNote?: string | null;
}

export interface ClaimSettlement {
  approvedAmounts: number[];
  settledAmount: number;
  paymentMode?: string | null;
  referenceNo?: string | null;
  settledOn?: string | null;
  note?: string | null;
  createVoucher: boolean;
}

export interface ScopeLine { description: string; amount?: number | null; }
export interface AgreementClause { code?: string | null; title: string; text: string; }

export interface ServiceAgreement {
  uuid?: string | null;
  agreementNo?: string | null;
  agreementDate?: string | null;
  quotationUuid?: string | null;
  quotationNo?: string | null;
  shiftingId?: number | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerAddress?: string | null;
  fromCity?: string | null;
  toCity?: string | null;
  serviceDate?: string | null;
  scope: ScopeLine[];
  totalAmount?: number | null;
  advanceAmount?: number | null;
  paymentTerms?: string | null;
  clauses: AgreementClause[];
  /** AGREEMENT_STATUS option code. */
  status?: string;
  statusLabel?: string | null;
  signMethod?: string | null;
  signerName?: string | null;
  signedAt?: string | null;
  signerIp?: string | null;
  contentHash?: string | null;
  signed?: boolean;
  signUrl?: string | null;
  signUrlExpiresAt?: string | null;
  cancelNote?: string | null;
}

export interface Page<T> { items: T[]; totalPages: number; totalRecords: number; }

/** Calls /fleet-document, /damage-claim and /service-agreement. The server answers 200 with its own responseCode. */
@Injectable({ providedIn: 'root' })
export class G6DocsService {
  private readonly base = `${ENV.CARGO_SETU}/api/v2/cargosetu`;

  constructor(private http: HttpClient) { }

  private body<T>(res: any, pick: (r: any) => T): T {
    if (res && res.responseCode != null && res.responseCode !== 200) {
      throw { error: res, message: res.responseMessege || res.responseMessage || 'Request failed.' };
    }
    return pick(res);
  }

  private params(filters: { [k: string]: any }): HttpParams {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(filters)) if (v != null && String(v).trim()) p = p.set(k, String(v).trim());
    return p;
  }

  private page<T>(url: string, filters: { [k: string]: any }): Observable<Page<T>> {
    return this.http.get<any>(url, { params: this.params(filters) }).pipe(map(r => this.body(r, x => ({
      items: (x.dataList || []) as T[], totalPages: x.totalPages || 1, totalRecords: x.totalRecords || 0,
    }))));
  }

  private one<T>(o: Observable<any>): Observable<T> { return o.pipe(map(r => this.body(r, x => x.data as T))); }

  private pdf(url: string, params: { [k: string]: any } = {}): Observable<Blob> {
    return this.http.get(url, { params: this.params(params), responseType: 'blob' }).pipe(map(blob => {
      if (!blob || blob.type.includes('json')) throw { message: 'PDF could not be generated.' };
      return blob;
    }));
  }

  // Fleet documents
  expirySheet(days?: number | null): Observable<ExpirySheet> {
    return this.one(this.http.get<any>(`${this.base}/fleet-document/expiry`, { params: this.params({ days }) }));
  }
  expirySheetPdf(): Observable<Blob> { return this.pdf(`${this.base}/fleet-document/expiry/pdf`); }
  fleetDocument(uuid: string): Observable<FleetDocument> { return this.one(this.http.get<any>(`${this.base}/fleet-document/${uuid}`)); }
  saveFleetDocument(d: FleetDocument, file?: File | null): Observable<FleetDocument> {
    const form = new FormData();
    form.append('document', new Blob([JSON.stringify(d)], { type: 'application/json' }));
    if (file) form.append('file', file, file.name);
    const req = d.uuid ? this.http.put<any>(`${this.base}/fleet-document/${d.uuid}`, form) : this.http.post<any>(`${this.base}/fleet-document`, form);
    return this.one(req);
  }
  deleteFleetDocument(uuid: string): Observable<void> {
    return this.http.delete<any>(`${this.base}/fleet-document/${uuid}`).pipe(map(r => this.body(r, () => undefined)));
  }
  fleetDocumentFile(uuid: string): Observable<Blob> {
    return this.http.get(`${this.base}/fleet-document/${uuid}/file`, { responseType: 'blob' });
  }

  // Damage claims
  claims(filters: { status?: string; q?: string }, page = 0, size = 20): Observable<Page<DamageClaim>> {
    return this.page(`${this.base}/damage-claim`, { ...filters, page, size });
  }
  claim(uuid: string): Observable<DamageClaim> { return this.one(this.http.get<any>(`${this.base}/damage-claim/${uuid}`)); }
  settleClaim(uuid: string, s: ClaimSettlement): Observable<DamageClaim> { return this.one(this.http.post<any>(`${this.base}/damage-claim/${uuid}/settle`, s)); }
  rejectClaim(uuid: string, reason: string): Observable<DamageClaim> { return this.one(this.http.post<any>(`${this.base}/damage-claim/${uuid}/reject`, { reason })); }
  cancelClaim(uuid: string, note: string): Observable<DamageClaim> { return this.one(this.http.post<any>(`${this.base}/damage-claim/${uuid}/cancel`, { note })); }
  claimPdf(uuid: string): Observable<Blob> { return this.pdf(`${this.base}/damage-claim/${uuid}/pdf`); }
  settlementLetterPdf(uuid: string): Observable<Blob> { return this.pdf(`${this.base}/damage-claim/${uuid}/settlement-letter/pdf`); }

  // Service agreements
  agreements(filters: { status?: string; q?: string; quotationUuid?: string }, page = 0, size = 20): Observable<Page<ServiceAgreement>> {
    return this.page(`${this.base}/service-agreement`, { ...filters, page, size });
  }
  agreementDraft(quotationUuid: string): Observable<ServiceAgreement> {
    return this.one(this.http.get<any>(`${this.base}/service-agreement/draft`, { params: this.params({ quotationUuid }) }));
  }
  createAgreement(a: ServiceAgreement): Observable<ServiceAgreement> { return this.one(this.http.post<any>(`${this.base}/service-agreement`, a)); }
  agreement(uuid: string): Observable<ServiceAgreement> { return this.one(this.http.get<any>(`${this.base}/service-agreement/${uuid}`)); }
  sendSignLink(uuid: string, validDays = 7): Observable<ServiceAgreement> {
    return this.one(this.http.post<any>(`${this.base}/service-agreement/${uuid}/send-link`, { validDays }));
  }
  cancelAgreement(uuid: string, note: string): Observable<ServiceAgreement> { return this.one(this.http.post<any>(`${this.base}/service-agreement/${uuid}/cancel`, { note })); }
  agreementPdf(uuid: string): Observable<Blob> { return this.pdf(`${this.base}/service-agreement/${uuid}/pdf`); }

  /** Saves a blob as a download. */
  static download(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name.replace(/[^A-Za-z0-9._-]/g, '-');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  static messageOf(err: any, fallback = 'Something went wrong.'): string {
    return err?.error?.responseMessege || err?.error?.responseMessage || err?.message || fallback;
  }
}
