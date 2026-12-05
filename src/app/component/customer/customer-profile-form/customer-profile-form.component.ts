import { Component, Input, OnInit } from '@angular/core';
import { OptionItem, OptionListService, OPTION_LISTS } from 'src/app/services/option-list.service';
import { GSTIN_PATTERN } from './customer-profile';

/**
 * Customer type, business details, billing & terms and branch addresses.
 * Edits [model] in place; every choice comes from the server option lists.
 */
@Component({
  selector: 'app-customer-profile-form',
  templateUrl: './customer-profile-form.component.html',
  styleUrls: ['./customer-profile-form.component.css']
})
export class CustomerProfileFormComponent implements OnInit {
  @Input() model: any;
  /** Company's business type (PACKERS_MOVERS / TRANSPORT / BOTH). */
  @Input() businessType: string | null = null;
  /** Modules enabled for the company; empty means "show everything". */
  @Input() modules: string[] = [];
  /** Prefix for input names so create and update forms don't clash. */
  @Input() idPrefix = 'cp';

  readonly L = OPTION_LISTS;

  constructor(public options: OptionListService) { }

  ngOnInit(): void {
    this.options.load(Object.values(OPTION_LISTS)).subscribe(() => {
      if (!this.model.customerType) {
        this.model.customerType = this.defaultType();
        if (this.shiftingOptional) this.model.withShifting = !this.isBusiness;
      }
    });
  }

  list(code: string): OptionItem[] { return this.options.list(code); }

  hasModule(m: string): boolean { return !this.modules?.length || this.modules.includes(m); }
  get hasFreight(): boolean { return this.hasModule('CONSIGNMENT'); }
  get shiftingOptional(): boolean { return this.hasModule('SHIFTING') && this.hasFreight; }

  get isBusiness(): boolean {
    return !!this.options.find(OPTION_LISTS.CUSTOMER_TYPE, this.model?.customerType)?.meta?.['business'];
  }

  get roleOptions(): OptionItem[] {
    return this.list(OPTION_LISTS.PARTY_ROLE).filter(o => !o.meta?.['module'] || this.hasModule(o.meta['module']));
  }

  private defaultType(): string | null {
    if (this.businessType) {
      const match = this.list(OPTION_LISTS.CUSTOMER_TYPE)
        .find(o => Array.isArray(o.meta?.['defaultFor']) && o.meta!['defaultFor'].includes(this.businessType));
      if (match) return match.code;
    }
    return this.options.defaultCode(OPTION_LISTS.CUSTOMER_TYPE);
  }

  selectType(code: string): void {
    this.model.customerType = code;
    if (this.shiftingOptional) this.model.withShifting = !this.isBusiness;
  }

  toggle(field: 'roles' | 'tags', code: string): void {
    const list: string[] = this.model[field] || (this.model[field] = []);
    const i = list.indexOf(code);
    i >= 0 ? list.splice(i, 1) : list.push(code);
  }

  /** A valid GSTIN fills PAN and the billing state. */
  onGstinChange(value: string): void {
    const g = (value || '').trim().toUpperCase();
    this.model.gstin = g;
    if (!GSTIN_PATTERN.test(g)) return;
    if (!this.model.pan) this.model.pan = g.substring(2, 12);
    const state = this.options.find(OPTION_LISTS.INDIAN_STATE, g.substring(0, 2));
    if (state) this.model.billingState = state.label;
  }

  addAddress(): void {
    (this.model.addresses = this.model.addresses || []).push({
      label: '', address: '', city: '', state: '', pincode: '', gstin: '',
      contactPerson: '', contactNo: '', defaultBilling: false, defaultDelivery: false,
    });
  }

  removeAddress(i: number): void { this.model.addresses.splice(i, 1); }

  setDefault(i: number, field: 'defaultBilling' | 'defaultDelivery', value: boolean): void {
    this.model.addresses.forEach((a: any, idx: number) => a[field] = idx === i ? value : false);
  }

  trackByIndex(i: number): number { return i; }
}
