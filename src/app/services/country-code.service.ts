import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom, of } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';
import { ENV } from 'src/assets/env';
import { flagFromIso, MobileCountry, setMobileCountries } from 'src/app/models/mobile-codes';

/**
 * Loads the COUNTRY_DIAL_CODE option table once at app start and fills
 * MOBILE_COUNTRIES, which every phone field uses. The endpoint is public so
 * signup and login can use it before the user has a token.
 */
@Injectable({ providedIn: 'root' })
export class CountryCodeService {
  private readonly url = `${ENV.CARGO_SETU}/api/v2/cargosetu/options/COUNTRY_DIAL_CODE`;

  constructor(private http: HttpClient) { }

  load(): Promise<void> {
    return firstValueFrom(
      this.http.get<any>(this.url).pipe(
        timeout(5000),
        catchError(err => {
          console.error('Failed to load country dial codes', err);
          return of(null);
        })
      )
    ).then(res => {
      const rows: MobileCountry[] = (res?.dataList || [])
        .filter((o: any) => o?.code)
        .map((o: any) => ({
          code: o.code,
          name: o.label,
          digits: Number(o.meta?.digits) || 10,
          cca2: o.meta?.iso || '',
          flag: flagFromIso(o.meta?.iso),
          isDefault: !!o.isDefault
        }));
      setMobileCountries(rows);
    });
  }
}
