export interface MobileCountry {
  code: string;
  name: string;
  digits: number;
  /** ISO 3166-1 alpha-2 code, used to derive the flag emoji. */
  cca2: string;
  /** Flag emoji shown in the mobile-code dropdown. */
  flag: string;
  /** True for the option marked default in the table. */
  isDefault?: boolean;
}

/**
 * Country dial codes for every phone field (signup, login, contact, staff, driver,
 * company, customer). The list comes from the COUNTRY_DIAL_CODE option table on the
 * server and is loaded once at app start by CountryCodeService, so a new country
 * needs only a new row there, no code change. Until it loads (or if the server is
 * unreachable) only India is offered.
 *
 * Components keep a reference to this array, so it is filled in place.
 */
export const MOBILE_COUNTRIES: MobileCountry[] = [
  { code: '+91', name: 'India', digits: 10, cca2: 'IN', flag: '🇮🇳' }
];

/** Flag emoji from an ISO 3166 alpha-2 code, e.g. IN gives 🇮🇳. */
export function flagFromIso(iso?: string | null): string {
  if (!iso || !/^[A-Za-z]{2}$/.test(iso)) return '🌐';
  return String.fromCodePoint(...iso.toUpperCase().split('').map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
}

/** Replaces the dial code list in place with the rows from the option table. */
export function setMobileCountries(rows: MobileCountry[]): void {
  if (!rows.length) return;
  MOBILE_COUNTRIES.splice(0, MOBILE_COUNTRIES.length, ...rows);
  const def = rows.find(r => r.isDefault) || rows[0];
  DEFAULT_MOBILE_CODE = def.code;
  DEFAULT_MOBILE_DIGITS = def.digits || 10;
}

export let DEFAULT_MOBILE_CODE = '+91';
export let DEFAULT_MOBILE_DIGITS = 10;

/** Normalises any stored code ('91', ' +91 ', '+91') to the canonical '+91' form. */
export function normalizeMobileCode(code: string | null | undefined): string {
  if (!code) return '';
  const trimmed = code.toString().trim();
  if (!trimmed) return '';
  return trimmed.startsWith('+') ? trimmed : `+${trimmed}`;
}

export function getMobileCountry(code: string | null | undefined): MobileCountry | undefined {
  const normalized = normalizeMobileCode(code);
  if (!normalized) return undefined;
  return MOBILE_COUNTRIES.find(c => c.code === normalized);
}

export function getMobileDigits(code: string | null | undefined): number {
  return getMobileCountry(code)?.digits ?? DEFAULT_MOBILE_DIGITS;
}

/** Flag emoji for a mobile code; falls back to a globe for unknown codes. */
export function getCountryFlag(code: string | null | undefined): string {
  return getMobileCountry(code)?.flag ?? '🌐';
}

/** Exact-length digit pattern for the given mobile code. */
export function getMobilePattern(code: string | null | undefined): RegExp {
  return new RegExp(`^[0-9]{${getMobileDigits(code)}}$`);
}

/** Strips non-digits and trims to the length allowed by the given mobile code. */
export function sanitizeMobileNumber(value: string | null | undefined, code: string | null | undefined): string {
  return (value ?? '').replace(/[^0-9]/g, '').slice(0, getMobileDigits(code));
}
