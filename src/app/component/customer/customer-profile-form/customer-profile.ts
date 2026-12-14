/** Party-profile helpers shared by the customer create/update forms (Phase B). */

export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const PINCODE_PATTERN = /^[1-9][0-9]{5}$/;

/** Empty profile fields added to a new customer form. */
export function emptyProfile(): any {
  return {
    customerCode: null,
    customerType: null,
    legalName: '',
    gstin: '',
    pan: '',
    billingAddress: '',
    billingCity: '',
    billingState: '',
    billingPincode: '',
    creditDays: null,
    creditLimit: null,
    defaultLrPaymentTerm: null,
    preferredLanguage: null,
    notes: '',
    roles: [] as string[],
    tags: [] as string[],
    addresses: [] as any[],
    withShifting: true,
  };
}

/** Profile fields of a customer loaded from the API. */
export function profileFrom(d: any): any {
  return {
    ...emptyProfile(),
    customerCode: d.customerCode || null,
    customerType: d.customerType || null,
    legalName: d.legalName || '',
    gstin: d.gstin || '',
    pan: d.pan || '',
    billingAddress: d.billingAddress || '',
    billingCity: d.billingCity || '',
    billingState: d.billingState || '',
    billingPincode: d.billingPincode || '',
    creditDays: d.creditDays ?? null,
    creditLimit: d.creditLimit ?? null,
    defaultLrPaymentTerm: d.defaultLrPaymentTerm || null,
    preferredLanguage: d.preferredLanguage || null,
    notes: d.notes || '',
    roles: [...(d.roles || [])],
    tags: [...(d.tags || [])],
    addresses: (d.addresses || []).map((a: any) => ({ ...a })),
    withShifting: Array.isArray(d.shiftings) && d.shiftings.length > 0,
  };
}

/** First problem with the profile, or null. */
export function profileError(m: any, isBusiness: boolean): string | null {
  if (isBusiness && !m.legalName?.trim()) return 'Business name is required';
  if (!isBusiness && !m.firstName?.trim()) return 'First name is required';
  const gstin = (m.gstin || '').trim().toUpperCase();
  if (gstin && !GSTIN_PATTERN.test(gstin)) return 'GSTIN looks wrong (e.g. 24ABCDE1234F1Z5)';
  const pan = (m.pan || '').trim().toUpperCase();
  if (pan && !PAN_PATTERN.test(pan)) return 'PAN looks wrong (e.g. ABCDE1234F)';
  if (gstin && pan && GSTIN_PATTERN.test(gstin) && gstin.substring(2, 12) !== pan) {
    return `PAN must match the GSTIN (${gstin.substring(2, 12)})`;
  }
  const pin = (m.billingPincode || '').trim();
  if (pin && !PINCODE_PATTERN.test(pin)) return 'Billing pincode must be 6 digits';
  let billing = 0;
  for (const a of m.addresses || []) {
    if (!a.address?.trim()) return 'Each branch address needs the address line';
    const ag = (a.gstin || '').trim().toUpperCase();
    if (ag && !GSTIN_PATTERN.test(ag)) return `GSTIN of address "${a.label || a.address}" looks wrong`;
    if (a.defaultBilling) billing++;
  }
  if (billing > 1) return 'Only one address can be the default billing address';
  return null;
}

/** Profile part of the create/update payload. */
export function profilePayload(m: any, isBusiness: boolean): any {
  const person = [m.firstName, m.lastName].filter(Boolean).join(' ').trim();
  return {
    customerType: m.customerType,
    legalName: isBusiness ? (m.legalName || '').trim() : '',
    displayName: isBusiness ? (m.legalName || '').trim() : person,
    contactPerson: isBusiness ? person : '',
    gstin: (m.gstin || '').trim().toUpperCase(),
    pan: (m.pan || '').trim().toUpperCase(),
    billingAddress: m.billingAddress || '',
    billingCity: m.billingCity || '',
    billingState: m.billingState || '',
    billingPincode: m.billingPincode || '',
    creditDays: m.creditDays === '' ? null : m.creditDays,
    creditLimit: m.creditLimit === '' ? null : m.creditLimit,
    defaultLrPaymentTerm: m.defaultLrPaymentTerm || null,
    // Language for WhatsApp, SMS and email to this customer ('' clears it).
    preferredLanguage: m.preferredLanguage || '',
    notes: m.notes || '',
    roles: m.roles || [],
    tags: m.tags || [],
    addresses: (m.addresses || []).map((a: any) => ({ ...a, gstin: (a.gstin || '').toUpperCase() })),
  };
}
