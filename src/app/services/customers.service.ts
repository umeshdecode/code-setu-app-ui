import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ENV } from 'src/assets/env';

@Injectable({
  providedIn: 'root'
})
export class CustomersService {
  private BASE_URL = ENV.CARGO_SETU;

  constructor(private http: HttpClient) { }

  /** Customer list; optional filters by CUSTOMER_TYPE code, tag, party role and search text. */
  getCustomers(pageNumber = 0, pageSize = 5, filters: { type?: string | null; tag?: string | null; role?: string | null; q?: string | null } = {}): Observable<any> {
    let params = new HttpParams()
      .set('pageNumber', pageNumber)
      .set('pageSize', pageSize);
    if (filters.type) params = params.set('type', filters.type);
    if (filters.tag) params = params.set('tag', filters.tag);
    if (filters.role) params = params.set('role', filters.role);
    if (filters.q && filters.q.trim()) params = params.set('q', filters.q.trim());

    return this.http.get<any>(`${this.BASE_URL}/api/v2/cargosetu/customer`, { params });
  }

  /** Customers of this company with the same mobile (warn) or GSTIN (blocked: true). */
  checkDuplicate(mobileCode?: string, mobile?: string, gstin?: string, excludeCustomerId?: number | null): Observable<any> {
    let params = new HttpParams();
    if (mobile) params = params.set('mobile', mobile);
    if (mobile && mobileCode) params = params.set('mobileCode', mobileCode);
    if (gstin) params = params.set('gstin', gstin.toUpperCase());
    if (excludeCustomerId) params = params.set('excludeCustomerId', excludeCustomerId);
    return this.http.get<any>(`${this.BASE_URL}/api/v2/cargosetu/customer/check-duplicate`, { params });
  }

  // Changed to get customer by UUID
  getCustomerByUuid(uuid: string): Observable<any> {
    return this.http.get<any>(`${this.BASE_URL}/api/v2/cargosetu/customer/${uuid}`);
  }

  createCustomer(payload: any): Observable<any> {
    return this.http.post<any>(`${this.BASE_URL}/api/v2/cargosetu/customer`, payload);
  }

  updateCustomer(payload: any): Observable<any> {
    return this.http.put<any>(`${this.BASE_URL}/api/v2/cargosetu/customer`, payload);
  }

  deleteCustomer(payload: any): Observable<any> {
    return this.http.delete<any>(`${this.BASE_URL}/api/v2/cargosetu/customer`, { body: payload });
  }
getShiftType(): Observable<any> {
  return this.http.get<any>(`${this.BASE_URL}/api/v2/cargosetu/shifts/shifting-types`);
}

  getShiftingsByCustomer(customerId: number, pageNumber: number = 0, pageSize: number = 5): Observable<any> {
    return this.http.get<any>(`${this.BASE_URL}/api/v2/cargosetu/shifts/customer/${customerId}`, {
      params: { pageNumber: pageNumber.toString(), pageSize: pageSize.toString() }
    });
  }
}
