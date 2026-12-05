export interface CustomerModels {
  customerId?: number;

  firstName?: string;
  lastName?: string;

  mobileNo?: string;
  alternateMobileNo?: string;
  /** Dial code like +91; mobileNo holds the national number. */
  mobileCountryCode?: string;
  alternateMobileCountryCode?: string;

  email?: string;
  workEmail?: string;

  shiftCompleted?: boolean;

  shiftFromCity?: string;
  shiftToCity?: string;

  toAddress?: string;
  fromAddress?: string;

  shiftingType?: string;

  shiftingStartDate?: string;   // yyyy-MM-dd
  shiftReachedDate?: string;    // yyyy-MM-dd

  companyId?: number;

  uuid?: string;

  deleteFlag?: boolean;

  shiftings?: Shifting[];

  // Party profile (Phase B)
  customerCode?: string;
  customerType?: string;
  displayName?: string;
  legalName?: string;
  gstin?: string;
  pan?: string;
  stateCode?: string;
  contactPerson?: string;
  billingAddress?: string;
  billingCity?: string;
  billingState?: string;
  billingPincode?: string;
  creditDays?: number;
  creditLimit?: number;
  defaultLrPaymentTerm?: string;
  notes?: string;
  roles?: string[];
  tags?: string[];
  addresses?: CustomerAddress[];
}

export interface CustomerAddress {
  addressId?: number;
  label?: string;
  contactPerson?: string;
  contactNo?: string;
  address?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  pincode?: string;
  gstin?: string;
  defaultBilling?: boolean;
  defaultDelivery?: boolean;
}

export interface Shifting {
  shiftingId?: number;
  itemName?: string;
  quantity?: number;
  remarks?: string;
}