import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CustomerModels } from 'src/app/models/customer-models';
import { MOBILE_COUNTRIES, MobileCountry, DEFAULT_MOBILE_CODE, getMobileDigits } from 'src/app/models/mobile-codes';
import { CompanyService } from 'src/app/services/company.service';
import { CustomersService } from 'src/app/services/customers.service';
import { StaffuserServiceService } from 'src/app/services/staffuser-service';
import { TemplateService } from 'src/app/services/template.service';
import { MatDialog } from '@angular/material/dialog';
import { DialogboxComponent } from '../dialogbox/dialogbox.component';
import { QuotationDialogComponent } from '../quotation-dialog/quotation-dialog.component';
import { PlaceLookupService, PlaceSuggestion } from 'src/app/services/place-lookup.service';
import { OptionListService, OPTION_LISTS } from 'src/app/services/option-list.service';
import { emptyProfile, profileError, profileFrom, profilePayload } from './customer-profile-form/customer-profile';

type ConnectionStatus = 'Online' | 'Offline';
type CustomerRow = CustomerModels & {
  username: string;
  serviceArea: string;
  accountNo: string;
  isp: string;
  connectionStatus: ConnectionStatus;
};

@Component({
  selector: 'app-customer',
  templateUrl: './customer.component.html',
  styleUrls: ['./customer.component.css']
})
export class CustomerComponent implements OnInit {
  customers: CustomerRow[] = [];

  searchText = '';
  selectedArea = 'Any';
  selectedStatus = 'All';
  startDate = '';
  endDate = '';
  isLoading = false;
  loadError = '';
  isDeleting = false;
  deleteMessage = '';
  deleteError = '';
  private messageTimer: any;
  downloadingQuotationId: number | string | null = null;
  isGeneratingDocument = false;
  staffList: any[] = [];
  staffLoadError = '';
  companyList: any[] = [];
  shiftingTypes: any[] = [];
  /** Company business type and enabled modules (decide customer type default and shifting section). */
  companyBusinessType: string | null = null;
  companyModules: string[] = [];
  /** CUSTOMER_TYPE filter for the list, or '' for all. */
  selectedType = '';
  readonly OPTION_LISTS = OPTION_LISTS;

  companyLoadError = '';

  // ── Create Form ─────────────────────────────────────────────────────
  showCreateForm = false;
  isCreating = false;
  createMessage = '';
  createError = '';
  newCustomer = this.getEmptyCustomerForm();
  createStep = 0;
  createSteps = ['Customer details', 'Shifting details', 'Charges', 'Review'];
  activeShiftIndex = 0;

  // ── Update Form ─────────────────────────────────────────────────────
  showUpdateForm = false;
  isUpdating = false;
  updateMessage = '';
  updateError = '';
  customerToUpdate = this.getEmptyCustomerForm();
  updateStep = 0;
  updateSteps = ['Customer details', 'Shifting details', 'Charges', 'Review'];
  activeUpdateShiftIndex = 0;

  pageSize = 5;
  pageRecords = 0;
  totalRecords = 0;
  currentPageNumber = 0;
  totalPages = 0;

  /** Country dial codes from the server list COUNTRY_DIAL_CODE (built-in list only if it can't load). */
  countryCodes: MobileCountry[] = [];
  // Server-driven city lookup for shifting From/To City (no hardcoded city list).
  citySuggestions: PlaceSuggestion[] = [];
  private activeCityTarget: { model: any; field: 'shiftFromCity' | 'shiftToCity' } | null = null;
  private citySearchTimer: any = null;

  constructor(
    private companyService: CompanyService,
    private customersService: CustomersService,
    private staffService: StaffuserServiceService,
    private templateService: TemplateService,
    private dialog: MatDialog,
    private router: Router,
    private placeLookup: PlaceLookupService,
    public optionLists: OptionListService
  ) { }

  ngOnInit(): void {
    this.loadCustomers();
    this.loadStaffList();
    this.loadCompanyList();
    this.loadShiftingTypes();
    this.optionLists.load([OPTION_LISTS.CUSTOMER_TYPE, OPTION_LISTS.COUNTRY_DIAL_CODE]).subscribe(lists => {
      const codes = lists[OPTION_LISTS.COUNTRY_DIAL_CODE] || [];
      this.countryCodes = codes.length
        ? codes.map(o => ({
          code: o.code,
          name: o.label,
          digits: Number(o.meta?.['digits']) || 0,
          cca2: o.meta?.['iso'] || '',
          flag: this.flagOf(o.meta?.['iso'])
        }))
        : MOBILE_COUNTRIES;
    });
  }

  /** Flag emoji from an ISO 3166 code, e.g. IN → 🇮🇳. */
  private flagOf(iso?: string): string {
    if (!iso || iso.length !== 2) return '🌐';
    return String.fromCodePoint(...iso.toUpperCase().split('').map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
  }

  // ── Customer type helpers ───────────────────────────────────────────
  hasModule(m: string): boolean { return !this.companyModules.length || this.companyModules.includes(m); }

  isBusinessCustomer(m: any): boolean {
    return !!this.optionLists.find(OPTION_LISTS.CUSTOMER_TYPE, m?.customerType)?.meta?.['business'];
  }

  /** Shifting steps apply to packers & movers; a "both" company chooses per customer. */
  showShifting(m: any): boolean {
    if (!this.hasModule('SHIFTING')) return false;
    if (this.hasModule('CONSIGNMENT')) return m?.withShifting !== false;
    return true;
  }

  customerTypeLabel(code?: string | null): string {
    return code ? this.optionLists.labelOf(OPTION_LISTS.CUSTOMER_TYPE, code) : '';
  }

  onTypeFilterChange(): void {
    this.currentPageNumber = 0;
    this.loadCustomers(0);
  }

  /**
   * Warns about another customer with the same mobile and blocks the same GSTIN.
   * Calls [proceed] when saving may continue.
   */
  private checkDuplicateThen(mobileCode: string, mobile: string, gstin: string, excludeId: number | null,
                             onError: (msg: string) => void, proceed: () => void): void {
    this.customersService.checkDuplicate(mobileCode, mobile, gstin, excludeId).subscribe({
      next: res => {
        const d = res?.data || {};
        const name = (m: any) => m.customerCode ? `${m.displayName} (${m.customerCode})` : m.displayName;
        if (d.blocked && d.gstinMatches?.length) {
          onError(`GSTIN already used by ${name(d.gstinMatches[0])}`);
          return;
        }
        if (d.mobileMatches?.length) {
          const ref = this.dialog.open(DialogboxComponent, {
            width: '440px',
            data: {
              title: 'Mobile number already used',
              message: `This number belongs to ${d.mobileMatches.map(name).join(', ')}. Families and brokers often share a phone. Save anyway?`,
              confirmText: 'Save anyway',
              cancelText: 'Go back'
            }
          });
          ref.afterClosed().subscribe(ok => ok ? proceed() : onError('Not saved'));
          return;
        }
        proceed();
      },
      // The server still blocks a duplicate GSTIN on save.
      error: () => proceed()
    });
  }
  loadShiftingTypes() {
    this.customersService.getShiftType().subscribe({
      next: response => {
        const types = response?.data ?? response?.dataList ?? response;
        this.shiftingTypes = Array.isArray(types) ? types : [];
        console.log('Shifting types loaded:', this.shiftingTypes);
      },
      error: error => {
        console.error('Failed to load shifting types:', error);
        this.shiftingTypes = [];
      }
    });
  }

  get visiblePageNumbers(): number[] {
    const total = this.getDisplayTotalPages();
    const current = this.getDisplayCurrentPage();
    const start = Math.max(1, current - 2);
    const end = Math.min(total, start + 4);
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }

  get serviceAreas(): string[] {
    return Array.from(new Set(this.customers.map(c => c.serviceArea).filter(Boolean)));
  }

  get filteredCustomers(): CustomerRow[] {
    const search = this.searchText.trim().toLowerCase();
    const start = this.startDate ? new Date(this.startDate) : null;
    const end = this.endDate ? new Date(this.endDate) : null;

    return this.customers.filter(customer => {
      const searchableText = [
        this.getCustomerName(customer),
        customer.customerCode, customer.gstin,
        customer.username, customer.serviceArea, customer.accountNo,
        customer.isp, customer.mobileNo, customer.email,
        customer.shiftFromCity, customer.shiftToCity, customer.customerId
      ].join(' ').toLowerCase();
      const shiftingDate = customer.shiftingStartDate ? new Date(customer.shiftingStartDate) : null;

      return (
        (!search || searchableText.includes(search)) &&
        (this.selectedArea === 'Any' || customer.serviceArea === this.selectedArea) &&
        (this.selectedStatus === 'All' || customer.connectionStatus === this.selectedStatus) &&
        (!start || (shiftingDate !== null && shiftingDate >= start)) &&
        (!end   || (shiftingDate !== null && shiftingDate <= end))
      );
    });
  }

  getCustomerName(customer: CustomerModels): string {
    if (customer.displayName) return customer.displayName;
    return [customer.firstName, customer.lastName].filter(Boolean).join(' ') || 'Customer';
  }
    getSerialNumber(customer: CustomerModels): string {
    return [customer.firstName, customer.lastName].filter(Boolean).join(' ') || 'Customer';
  }

  getStatusClass(customer: CustomerRow): string {
    return customer.connectionStatus === 'Online' ? 'online' : 'offline';
  }

  getStaffName(staff: any): string {
    return [staff?.firstName, staff?.lastName].filter(Boolean).join(' ') || staff?.userName || staff?.email || 'Staff';
  }

  setShiftCompletedBy(shifting: any, staffId: number | string | null): void {
    const selectedStaff = this.staffList.find(staff => String(staff.staffId) === String(staffId));
    shifting.shiftCompletedById = staffId || null;
    shifting.shiftCompletedBy = selectedStaff ? this.getStaffName(selectedStaff) : '';
  }

  getCompanyName(company: any): string {
    return company?.companyName || company?.name || company?.companyEmail || 'Company';
  }

  setShiftingCompany(shifting: any, companyId: number | string | null): void {
    const selectedCompany = this.companyList.find(company => String(company.companyId) === String(companyId));
    shifting.companyId = companyId || null;
    shifting.companyName = selectedCompany ? this.getCompanyName(selectedCompany) : '';
  }

  loadCustomers(pageNumber = this.currentPageNumber): void {
    this.isLoading = true;
    this.loadError = '';
    this.customersService.getCustomers(pageNumber, this.pageSize, { type: this.selectedType || null }).subscribe({
      next: response => {
        const customerList = this.extractCustomers(response);
        this.updatePagination(response, customerList.length);
        this.customers = customerList.map(c => this.toCustomerRow(c));
        this.isLoading = false;
      },
      error: error => {
        console.error('Customer API failed:', error);
        this.loadError = 'Unable to load latest customers.';
        this.isLoading = false;
      }
    });
  }

  loadStaffList(): void {
    this.staffLoadError = '';
    this.staffService.getAllStaff(0, 10).subscribe({
      next: response => {
        this.staffList = this.extractStaff(response);
      },
      error: error => {
        console.error('Staff API failed:', error);
        this.staffLoadError = 'Unable to load staff list.';
        this.staffList = [];
      }
    });
  }

  loadCompanyList(): void {
    this.companyLoadError = '';
    this.companyService.getCurrentCompany().subscribe({
      next: response => {
        this.companyList = this.extractCompanies(response);
        const company = this.companyList[0];
        this.companyBusinessType = company?.businessType || null;
        this.companyModules = Array.isArray(company?.enabledModules) ? company.enabledModules : [];
      },
      error: error => {
        console.error('Company API failed:', error);
        this.companyLoadError = 'Unable to load company list.';
        this.companyList = [];
      }
    });
  }

  goToPage(pageNumber: number): void {
    const total = this.getDisplayTotalPages();
    if (pageNumber < 0 || pageNumber >= total || pageNumber === this.currentPageNumber) return;
    this.currentPageNumber = pageNumber;
    this.loadCustomers(pageNumber);
  }

  changePageSize(): void {
    this.currentPageNumber = 0;
    this.loadCustomers(0);
  }

  // ── Create Form Actions ─────────────────────────────────────────────
  openCreateForm(): void {
    this.showCreateForm = true;
    this.showUpdateForm = false;
    this.createMessage = '';
    this.createError = '';
    this.createStep = 0;
    this.activeShiftIndex = 0;
    this.newCustomer = this.getEmptyCustomerForm();
  }

  closeCreateForm(): void {
    this.showCreateForm = false;
  }

  resetCreateForm(): void {
    this.newCustomer = this.getEmptyCustomerForm();
    this.createMessage = '';
    this.createError = '';
    this.createStep = 0;
    this.activeShiftIndex = 0;
  }

  // ── Create Stepper ──────────────────────────────────────────────────
  get isFirstCreateStep(): boolean { return this.createStep === 0; }
  get isLastCreateStep(): boolean  { return this.createStep === this.createSteps.length - 1; }

  nextCreateStep(): void {
    if (!this.validateCreateStep()) return;
    if (this.createStep === 0 && !this.showShifting(this.newCustomer)) { this.createStep = this.createSteps.length - 1; return; }
    if (!this.isLastCreateStep) this.createStep++;
  }
  prevCreateStep(): void {
    if (this.isLastCreateStep && !this.showShifting(this.newCustomer)) { this.createStep = 0; return; }
    if (!this.isFirstCreateStep) this.createStep--;
  }
  goToCreateStep(index: number): void { if (index < this.createStep) this.createStep = index; }

  validateCreateStep(): boolean {
    if (this.createStep === 0) {
      const profileProblem = profileError(this.newCustomer, this.isBusinessCustomer(this.newCustomer));
      if (profileProblem) { this.showCreateSnackbar(profileProblem, true); return false; }
      if (!this.newCustomer.mobileNumber?.trim())  { this.showCreateSnackbar('Mobile number is required', true); return false; }
      if (this.isMobileInvalid(this.newCustomer, 'mobileNumber', 'mobileCode')) { this.showCreateSnackbar(`Mobile number must be ${this.mobileDigits(this.newCustomer.mobileCode)} digits for ${this.newCustomer.mobileCode}`, true); return false; }
      if (this.isMobileInvalid(this.newCustomer, 'alternateMobileNumber', 'alternateMobileCode')) { this.showCreateSnackbar(`Alternate mobile must be ${this.mobileDigits(this.newCustomer.alternateMobileCode)} digits for ${this.newCustomer.alternateMobileCode}`, true); return false; }
      if (!this.newCustomer.email?.trim())     { this.showCreateSnackbar('Email is required', true); return false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.newCustomer.email)) { this.showCreateSnackbar('Enter a valid email address', true); return false; }
    }
    if (this.createStep === 1) {
      for (let i = 0; i < this.newCustomer.shiftings.length; i++) {
        const s = this.newCustomer.shiftings[i];
        if (!s.shiftFromCity?.trim() || !s.shiftToCity?.trim()) {
          this.showCreateSnackbar(`From and To city required for Shifting ${i + 1}`, true);
          this.activeShiftIndex = i;
          return false;
        }
      }
    }
    return true;
  }

  // ── Create Snackbar ─────────────────────────────────────────────────
  createSnackbar = { message: '', error: false, visible: false };
  private createSnackbarTimer: any;

  showCreateSnackbar(message: string, error = false): void {
    clearTimeout(this.createSnackbarTimer);
    this.createSnackbar = { message, error, visible: true };
    this.createSnackbarTimer = setTimeout(() => this.createSnackbar.visible = false, 3500);
  }

  // ── Create Shifting helpers ─────────────────────────────────────────
  getShiftLabel(s: any, i: number): string {
    return s.shiftFromCity && s.shiftToCity ? `${s.shiftFromCity} → ${s.shiftToCity}` : `Shifting ${i + 1}`;
  }

  addShifting(): void {
    this.newCustomer.shiftings.push(this.getEmptyShiftingForm());
    this.activeShiftIndex = this.newCustomer.shiftings.length - 1;
  }

  removeShifting(index: number): void {
    if (this.newCustomer.shiftings.length <= 1) { this.showCreateSnackbar('At least one shifting is required', true); return; }
    this.newCustomer.shiftings.splice(index, 1);
    this.activeShiftIndex = Math.max(0, this.activeShiftIndex - 1);
  }

  addExtraCharge(shiftIndex: number): void {
    this.newCustomer.shiftings[shiftIndex].charges.extracharges.push({ chargeName: '', chargeValue: null, chargeRate: null });
  }

  removeExtraCharge(shiftIndex: number, chargeIndex: number): void {
    this.newCustomer.shiftings[shiftIndex].charges.extracharges.splice(chargeIndex, 1);
  }

  trackByIndex(index: number): number { return index; }

  createCustomer(): void {
    this.isCreating = true;
    this.createMessage = '';
    this.createError = '';
    // Code and national number are sent separately so web and app store phones the same way.
    this.newCustomer.mobileNo = this.newCustomer.mobileNumber || '';
    this.newCustomer.mobileCountryCode = this.newCustomer.mobileCode || DEFAULT_MOBILE_CODE;
    this.newCustomer.alternateMobileNo = this.newCustomer.alternateMobileNumber || '';
    this.newCustomer.alternateMobileCountryCode = this.newCustomer.alternateMobileNumber ? this.newCustomer.alternateMobileCode : null;
    const payload = {
      ...this.newCustomer,
      ...profilePayload(this.newCustomer, this.isBusinessCustomer(this.newCustomer)),
      shiftings: this.showShifting(this.newCustomer) ? this.newCustomer.shiftings : []
    };
    this.checkDuplicateThen(this.newCustomer.mobileCountryCode, this.newCustomer.mobileNo, payload.gstin, null,
      msg => { this.isCreating = false; this.showCreateSnackbar(msg, true); },
      () => this.submitCreate(payload));
  }

  private submitCreate(payload: any): void {
    this.customersService.createCustomer(payload).subscribe({
      next: (res: any) => {
        this.isCreating = false;
        // The backend always answers HTTP 200 and embeds the real outcome in
        // responseCode — a 422 (e.g. a negative charge) lands here too, not in `error`.
        const code = res?.responseCode;
        if (code === 200 || code === 201) {
          this.createMessage = res?.responseMessege || res?.responseMessage || 'Customer created successfully.';
          this.resetCreateForm();
          this.showCreateForm = false;
          this.loadCustomers();
        } else {
          this.createError = res?.responseMessege || res?.responseMessage || 'Unable to create customer.';
          this.showCreateSnackbar(this.createError, true);
        }
      },
      error: error => {
        console.error('Create customer failed:', error);
        this.isCreating = false;
        this.createError = error.error?.responseMessege || error.error?.responseMessage || error.error?.message || 'Unable to create customer.';
        this.showCreateSnackbar(this.createError, true);
      }
    });
  }

  // ── Update Form Actions ─────────────────────────────────────────────
  openUpdateForm(customer: CustomerRow): void {
    this.showCreateForm = false;
    this.showUpdateForm = true;          // open immediately — stays open on error too
    this.updateMessage = '';
    this.updateError = '';
    this.updateStep = 0;
    this.activeUpdateShiftIndex = 0;
    this.isUpdating = false;
    this.customerToUpdate = this.getEmptyCustomerForm(); // blank skeleton while API loads

    if (!customer.uuid) {
      this.updateError = 'No customer identifier (UUID) available for update.';
      return;
    }

    this.customersService.getCustomerByUuid(customer.uuid).subscribe({
      next: (response) => {
        // handle both {data: {...}} and direct object responses
        const d = response?.data || response;
        if (!d) { this.updateError = 'Failed to load customer details.'; return; }

        // Newer records carry the code separately; older ones may have "+91…" in the number.
        const parsedMobile = d.mobileCountryCode
          ? { code: d.mobileCountryCode, number: d.mobileNo || '' }
          : this.parsePhoneNumber(d.mobileNo || '');
        const parsedAlternate = d.alternateMobileCountryCode
          ? { code: d.alternateMobileCountryCode, number: d.alternateMobileNo || '' }
          : this.parsePhoneNumber(d.alternateMobileNo || '');

        this.customerToUpdate = {
          ...profileFrom(d),
          customerId: d.customerId,
          firstName: d.firstName || '',
          lastName: d.lastName || '',
          mobileCode: parsedMobile.code,
          mobileNumber: parsedMobile.number,
          alternateMobileCode: parsedAlternate.code,
          alternateMobileNumber: parsedAlternate.number,
          mobileNo: d.mobileNo || '',
          alternateMobileNo: d.alternateMobileNo || '',
          email: d.email || '',
          workEmail: d.workEmail || '',
          uuid: d.uuid || '',
          shiftings: (d.shiftings && d.shiftings.length > 0)
            ? d.shiftings.map((s: any) => {
              // API sends chargesDTO; locally we use charges — normalise here
              const src = s.chargesDTO || s.charges || {};
              return {
                ...s,
                charges: {
                  transportCharge:    src.transportCharge    ?? null,
                  packingCharge:      src.packingCharge      ?? null,
                  loadingCharge:      src.loadingCharge      ?? null,
                  unloadingCharge:    src.unloadingCharge    ?? null,
                  unpackingCharge:    src.unpackingCharge    ?? null,
                  carTransportCharge: src.carTransportCharge ?? null,
                  riskInsureCharge:   src.riskInsureCharge   ?? null,
                  storageCharge:      src.storageCharge      ?? null,
                  statisticalCharge:  src.statisticalCharge  ?? null,
                  serviceCharge:      src.serviceCharge      ?? null,
                  serviceRate:        src.serviceRate        ?? null,
                  gstRate:            src.gstRate            ?? 18,
                  gstCharge:          src.gstCharge          ?? null,
                  // API may use extraChargesList (capital L) — normalise to extracharges
                  extracharges: (src.extraChargesList || src.extracharges || []).map((e: any) => ({
                    chargeName:  e.chargeName  || '',
                    chargeValue: e.chargeValue ?? null,
                    chargeRate:  e.chargeRate  ?? null
                  }))
                }
              };
            })
            : [this.getEmptyShiftingForm()]
        };
        // Normalise dates to YYYY-MM-DD for <input type="date">
        this.customerToUpdate.shiftings.forEach((s: any) => {
          s.shiftingStartDate = s.shiftingStartDate ? new Date(s.shiftingStartDate).toISOString().slice(0, 10) : '';
          s.shiftReachedDate  = s.shiftReachedDate  ? new Date(s.shiftReachedDate).toISOString().slice(0, 10)  : '';
        });
      },
      error: (error) => {
        console.error('Error fetching customer for update:', error);
        // form stays open so the error message is visible
        this.updateError = error.error?.responseMessege || error.error?.message || 'Unable to load customer for update.';
      }
    });
  }

  closeUpdateForm(): void {
    this.showUpdateForm = false;
  }

  resetUpdateForm(): void {
    this.customerToUpdate = this.getEmptyCustomerForm();
    this.updateMessage = '';
    this.updateError = '';
    this.updateStep = 0;
    this.activeUpdateShiftIndex = 0;
  }

  // ── Update Stepper ──────────────────────────────────────────────────
  get isFirstUpdateStep(): boolean { return this.updateStep === 0; }
  get isLastUpdateStep(): boolean  { return this.updateStep === this.updateSteps.length - 1; }

  nextUpdateStep(): void {
    if (!this.validateUpdateStep()) return;
    if (this.updateStep === 0 && !this.showShifting(this.customerToUpdate)) { this.updateStep = this.updateSteps.length - 1; return; }
    if (!this.isLastUpdateStep) this.updateStep++;
  }
  prevUpdateStep(): void {
    if (this.isLastUpdateStep && !this.showShifting(this.customerToUpdate)) { this.updateStep = 0; return; }
    if (!this.isFirstUpdateStep) this.updateStep--;
  }
  goToUpdateStep(index: number): void { if (index < this.updateStep) this.updateStep = index; }

  validateUpdateStep(): boolean {
    if (this.updateStep === 0) {
      const profileProblem = profileError(this.customerToUpdate, this.isBusinessCustomer(this.customerToUpdate));
      if (profileProblem) { this.showUpdateSnackbar(profileProblem, true); return false; }
      if (!this.customerToUpdate.mobileNumber?.trim())  { this.showUpdateSnackbar('Mobile number is required', true); return false; }
      if (this.isMobileInvalid(this.customerToUpdate, 'mobileNumber', 'mobileCode')) { this.showUpdateSnackbar(`Mobile number must be ${this.mobileDigits(this.customerToUpdate.mobileCode)} digits for ${this.customerToUpdate.mobileCode}`, true); return false; }
      if (this.isMobileInvalid(this.customerToUpdate, 'alternateMobileNumber', 'alternateMobileCode')) { this.showUpdateSnackbar(`Alternate mobile must be ${this.mobileDigits(this.customerToUpdate.alternateMobileCode)} digits for ${this.customerToUpdate.alternateMobileCode}`, true); return false; }
      if (!this.customerToUpdate.email?.trim())     { this.showUpdateSnackbar('Email is required', true); return false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.customerToUpdate.email)) { this.showUpdateSnackbar('Enter a valid email address', true); return false; }
    }
    if (this.updateStep === 1) {
      for (let i = 0; i < this.customerToUpdate.shiftings.length; i++) {
        const s = this.customerToUpdate.shiftings[i];
        if (!s.shiftFromCity?.trim() || !s.shiftToCity?.trim()) {
          this.showUpdateSnackbar(`From and To city required for Shifting ${i + 1}`, true);
          this.activeUpdateShiftIndex = i;
          return false;
        }
      }
    }
    return true;
  }

  // ── Update Snackbar ─────────────────────────────────────────────────
  updateSnackbar = { message: '', error: false, visible: false };
  private updateSnackbarTimer: any;

  showUpdateSnackbar(message: string, error = false): void {
    clearTimeout(this.updateSnackbarTimer);
    this.updateSnackbar = { message, error, visible: true };
    this.updateSnackbarTimer = setTimeout(() => this.updateSnackbar.visible = false, 3500);
  }

  // ── Update Shifting helpers ─────────────────────────────────────────
  addUpdateShifting(): void {
    this.customerToUpdate.shiftings.push(this.getEmptyShiftingForm());
    this.activeUpdateShiftIndex = this.customerToUpdate.shiftings.length - 1;
  }

  removeUpdateShifting(index: number): void {
    if (this.customerToUpdate.shiftings.length <= 1) { this.showUpdateSnackbar('At least one shifting is required', true); return; }
    this.customerToUpdate.shiftings.splice(index, 1);
    this.activeUpdateShiftIndex = Math.max(0, this.activeUpdateShiftIndex - 1);
  }

  addUpdateExtraCharge(shiftIndex: number): void {
    this.customerToUpdate.shiftings[shiftIndex].charges.extracharges.push({ chargeName: '', chargeValue: null, chargeRate: null });
  }

  removeUpdateExtraCharge(shiftIndex: number, chargeIndex: number): void {
    this.customerToUpdate.shiftings[shiftIndex].charges.extracharges.splice(chargeIndex, 1);
  }

  updateCustomer(): void {
    this.isUpdating = true;
    this.updateMessage = '';
    this.updateError = '';

    const payload = {
      customerId: this.customerToUpdate.customerId,
      firstName: this.customerToUpdate.firstName,
      lastName: this.customerToUpdate.lastName,
      mobileNo: this.customerToUpdate.mobileNumber || '',
      mobileCountryCode: this.customerToUpdate.mobileCode || DEFAULT_MOBILE_CODE,
      alternateMobileNo: this.customerToUpdate.alternateMobileNumber || '',
      alternateMobileCountryCode: this.customerToUpdate.alternateMobileNumber ? this.customerToUpdate.alternateMobileCode : null,
      email: this.customerToUpdate.email,
      workEmail: this.customerToUpdate.workEmail,
      uuid: this.customerToUpdate.uuid,
      ...profilePayload(this.customerToUpdate, this.isBusinessCustomer(this.customerToUpdate)),
      shiftings: this.showShifting(this.customerToUpdate)
        ? this.customerToUpdate.shiftings.map((s: any) => ({
          ...s,
          chargesDTO: s.charges  // send back as chargesDTO to match API
        }))
        : []
    };

    this.checkDuplicateThen(payload.mobileCountryCode, payload.mobileNo, payload.gstin, payload.customerId,
      msg => { this.isUpdating = false; this.showUpdateSnackbar(msg, true); },
      () => this.submitUpdate(payload));
  }

  private submitUpdate(payload: any): void {
    this.customersService.updateCustomer(payload).subscribe({
      next: (res: any) => {
        this.isUpdating = false;
        // The backend always answers HTTP 200 and embeds the real outcome in
        // responseCode — a 422 (e.g. a negative charge) lands here too, not in `error`.
        const code = res?.responseCode;
        if (code === 200 || code === 201) {
          this.updateMessage = res?.responseMessege || res?.responseMessage || 'Customer updated successfully.';
          this.showUpdateForm = false;
          this.loadCustomers();
        } else {
          this.updateError = res?.responseMessege || res?.responseMessage || 'Unable to update customer.';
          this.showUpdateSnackbar(this.updateError, true);
        }
      },
      error: error => {
        console.error('Update customer failed:', error);
        this.isUpdating = false;
        this.updateError = error.error?.responseMessege || error.error?.responseMessage || error.error?.message || 'Unable to update customer.';
        this.showUpdateSnackbar(this.updateError, true);
      }
    });
  }

  // ── Private helpers ─────────────────────────────────────────────────
  private extractCustomers(response: any): any[] {
    if (!response) return [];
    if (Array.isArray(response?.data?.content)) return response.data.content;
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.dataList)) return response.dataList;
    if (Array.isArray(response?.data)) return response.data;
    console.warn('Unknown response format:', response);
    return [];
  }

  private extractStaff(response: any): any[] {
    if (!response) return [];
    if (Array.isArray(response?.data?.content)) return response.data.content;
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response?.dataList)) return response.dataList;
    if (Array.isArray(response)) return response;
    return [];
  }

  private extractCompanies(response: any): any[] {
    if (!response) return [];
    if (Array.isArray(response?.data?.content)) return response.data.content;
    if (Array.isArray(response?.dataList)) return response.dataList;
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response)) return response;
    // Fallback if data is a single object (e.g. from getCurrentCompany)
    if (response?.data && typeof response.data === 'object') return [response.data];
    return [];
  }

  private updatePagination(response: any, loadedRecords: number): void {
    const pageData = response?.data;
    this.pageRecords       = pageData?.numberOfElements ?? loadedRecords;
    this.totalRecords      = pageData?.totalElements    ?? loadedRecords;
    this.currentPageNumber = pageData?.number           ?? 0;
    this.totalPages        = pageData?.totalPages       ?? 1;
  }

  getDisplayCurrentPage(): number  { return this.currentPageNumber + 1; }
  getDisplayTotalPages(): number   { return this.totalPages || (this.filteredCustomers.length > 0 ? 1 : 0); }
  getDisplayTotalRecords(): number { return this.totalRecords || this.filteredCustomers.length; }

  private toCustomerRow(customer: any): CustomerRow {
    const firstName = customer.firstName || customer.name || customer.customerName || 'Customer';
    const lastName = customer.lastName || '';
    const username = customer.username || customer.userName || customer.accountNo || customer.accountNumber || '';
    const serviceArea = customer.serviceArea || customer.shiftings?.[0]?.shiftFromCity || 'ACT';
    const accountNo = customer.accountNo || customer.accountNumber || username || String(customer.customerId || '');
    const rawStatus = customer.status || customer.connectionStatus || (customer.shiftings?.[0]?.isShiftCompleted ? 'Online' : 'Offline');
    const connectionStatus: ConnectionStatus = String(rawStatus).toLowerCase() === 'online' ? 'Online' : 'Offline';

    return {
      ...customer,
      firstName, lastName, username, serviceArea, accountNo,
      isp: customer.isp || customer.ispName || 'admin',
      connectionStatus,
      mobileNo: customer.mobileNo || customer.mobile || customer.mobileNumber || ''
    };
  }

  clearFilters(): void {
    this.searchText = '';
    this.selectedArea = 'Any';
    this.selectedStatus = 'All';
    this.startDate = '';
    this.endDate = '';
  }

  exportCustomers(): void {
    const rows = this.filteredCustomers.map(customer => [
      customer.customerId || '',
      this.getCustomerName(customer),
      customer.username,
      customer.mobileNo || '',
      customer.accountNo,
      customer.serviceArea,
      customer.connectionStatus,
      customer.isp
    ]);
    const csv = [
      ['Customer ID', 'Name', 'Username', 'Mobile', 'Account No', 'Service Area', 'Connection Status', 'ISP Name'],
      ...rows
    ].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'customers.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  deleteCustomer(customer: CustomerRow): void {
    const dialogRef = this.dialog.open(DialogboxComponent, {
      width: '420px',
      disableClose: true,
      data: {
        title: 'Delete Customer',
        message: 'Are you sure you want to delete this customer?',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (!confirmed) {
        return;
      }

      const payload = {
        customerId: customer.customerId || 0,
        firstName: customer.firstName || '',
        lastName: customer.lastName || '',
        mobileNo: customer.mobileNo || '',
        alternateMobileNo: customer.alternateMobileNo || '',
        email: customer.email || '',
        workEmail: customer.workEmail || '',
        uuid: customer.uuid || ''
      };

      this.isDeleting = true;
      this.deleteMessage = '';
      this.deleteError = '';
      this.customersService.deleteCustomer(payload).subscribe({
        next: () => {
          this.isDeleting = false;
          this.showMessage('Customer deleted successfully.');
          this.loadCustomers();
        },
        error: error => {
          console.error('Delete customer failed:', error);
          this.isDeleting = false;
          this.showError(error.error?.responseMessege || error.error?.message || 'Unable to delete customer.');
        }
      });
    });
  }

  openWorkspace(customer: CustomerRow): void {
    const shiftId = this.getCustomerShiftingId(customer);
    if (!shiftId) { this.deleteError = 'No shifting id found for this customer.'; return; }
    const customerId = customer.customerId || (customer as any).uuid || '';
    this.router.navigate(['/customer', customerId, 'shifting', shiftId]);
  }

  generateQuotation(customer: CustomerRow): void {
    const dialogRef = this.dialog.open(QuotationDialogComponent, {
      width: '720px',
      maxHeight: '90vh',
      disableClose: false,
      panelClass: 'quotation-dialog-container',
      data: {
        customerId: customer.customerId,
        customerName: this.getCustomerName(customer)
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.blob) {
        this.downloadBlob(result.blob, `quotation-${result.shiftingId}.pdf`);
        this.showMessage('Quotation PDF downloaded successfully.');
      } else if (result?.action === 'sent') {
        this.showMessage(result.message || 'Quotation generated and sent to customer successfully.');
      }
    });
  }

  generateInvoice(customer: CustomerRow): void {
    const shiftingId = this.getCustomerShiftingId(customer);
    if (!shiftingId) { this.showError('No shifting id found for this customer.'); return; }
    this.downloadingQuotationId = shiftingId;
    this.isGeneratingDocument = true;
    this.templateService.getInvoicePdf(shiftingId).subscribe({
      next: (blob) => {
        this.downloadBlob(blob, `invoice-${shiftingId}.pdf`);
        this.showMessage('Invoice PDF downloaded successfully.');
        this.downloadingQuotationId = null;
        this.isGeneratingDocument = false;
      },
      error: (error) => {
        console.error('Invoice PDF download failed:', error);
        this.showError('Unable to generate invoice PDF.');
        this.downloadingQuotationId = null;
        this.isGeneratingDocument = false;
      }
    });
  }

  generateLRCopy(customer: CustomerRow): void {
    const shiftingId = this.getCustomerShiftingId(customer);
    if (!shiftingId) { this.showError('No shifting id found for this customer.'); return; }
    this.downloadingQuotationId = shiftingId;
    this.isGeneratingDocument = true;
    this.templateService.getLRCopyPdf(shiftingId).subscribe({
      next: (blob) => {
        this.downloadBlob(blob, `lr-copy-${shiftingId}.pdf`);
        this.showMessage('LR Copy downloaded successfully.');
        this.downloadingQuotationId = null;
        this.isGeneratingDocument = false;
      },
      error: (error) => {
        console.error('LR Copy download failed:', error);
        this.showError('Unable to generate LR Copy.');
        this.downloadingQuotationId = null;
        this.isGeneratingDocument = false;
      }
    });
  }

  generateItemList(customer: CustomerRow): void {
    const shiftingId = this.getCustomerShiftingId(customer);
    if (!shiftingId) { this.showError('No shifting id found for this customer.'); return; }
    this.downloadingQuotationId = shiftingId;
    this.isGeneratingDocument = true;
    this.templateService.getItemListPdf(shiftingId).subscribe({
      next: (blob) => {
        this.downloadBlob(blob, `item-list-${shiftingId}.pdf`);
        this.showMessage('Item List downloaded successfully.');
        this.downloadingQuotationId = null;
        this.isGeneratingDocument = false;
      },
      error: (error) => {
        console.error('Item List download failed:', error);
        this.showError('Unable to generate Item List.');
        this.downloadingQuotationId = null;
        this.isGeneratingDocument = false;
      }
    });
  }

  downloadCustomerQuotation(customer: CustomerRow): void {
    const shiftingId = this.getCustomerShiftingId(customer);

    this.deleteMessage = '';
    this.deleteError = '';

    if (!shiftingId) {
      this.showError('No shifting id found for this customer.');
      return;
    }

    this.downloadingQuotationId = shiftingId;
    this.isGeneratingDocument = true;
    this.templateService.getQuotationPdf(shiftingId).subscribe({
      next: (blob) => {
        this.downloadBlob(blob, `quotation-${shiftingId}.pdf`);
        this.showMessage('Quotation PDF downloaded successfully.');
        this.downloadingQuotationId = null;
        this.isGeneratingDocument = false;
      },
      error: (error) => {
        console.error('Quotation PDF download failed:', error);
        this.showError('Unable to generate quotation PDF.');
        this.downloadingQuotationId = null;
        this.isGeneratingDocument = false;
      }
    });
  }

  isQuotationDownloading(customer: CustomerRow): boolean {
    const shiftingId = this.getCustomerShiftingId(customer);
    return !!shiftingId && this.downloadingQuotationId === shiftingId;
  }

  private getCustomerShiftingId(customer: any): number | string | null {
    return customer?.shiftingId
      || customer?.shiftId
      || customer?.shiftings?.[0]?.shiftingId
      || customer?.shiftings?.[0]?.id
      || null;
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    window.URL.revokeObjectURL(url);
  }

  private showMessage(msg: string): void {
    this.deleteMessage = msg;
    this.deleteError = '';
    clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(() => this.deleteMessage = '', 3000);
  }

  private showError(msg: string): void {
    this.deleteError = msg;
    this.deleteMessage = '';
    clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(() => this.deleteError = '', 3000);
  }

  private getEmptyShiftingForm(): any {
    return {
      isShiftCompleted: false,
      shiftFromCity: '',
      shiftToCity: '',
      fromAddress: '',
      toAddress: '',
      shiftingType: '',
      companyId: null,
      companyName: '',
      shiftingStartDate: new Date().toISOString().slice(0, 10),
      shiftReachedDate: '',
      shiftCompletedBy: '',
      shiftCompletedById: null,
      tokenMoney: 0,
      customerId: null,
      charges: {
        transportCharge: null,
        packingCharge: null,
        loadingCharge: null,
        unloadingCharge: null,
        unpackingCharge: null,
        carTransportCharge: null,
        riskInsureCharge: null,
        storageCharge: null,
        statisticalCharge: null,
        serviceCharge: null,
        serviceRate: null,
        gstRate: 18,
        gstCharge: null,
        extracharges: [
          { chargeName: 'Toll Charge', chargeValue: null, chargeRate: null },
          { chargeName: 'Lift Handling Charge', chargeValue: null, chargeRate: null }
        ]
      }
    };
  }

  private getEmptyCustomerForm(): any {
    return {
      customerId: null,
      firstName: '',
      lastName: '',
      mobileCode: DEFAULT_MOBILE_CODE,
      mobileNumber: '',
      alternateMobileCode: DEFAULT_MOBILE_CODE,
      alternateMobileNumber: '',
      mobileNo: '',
      alternateMobileNo: '',
      email: '',
      workEmail: '',
      uuid: '',
      ...emptyProfile(),
      shiftings: [this.getEmptyShiftingForm()]
    };
  }

  /** Allowed digits for a mobile code, from the server list COUNTRY_DIAL_CODE. */
  mobileDigits(code: string): number {
    const c = this.countryCodes.find(x => x.code === code);
    return c?.digits || getMobileDigits(code);
  }

  mobilePlaceholder(code: string): string {
    return '0'.repeat(this.mobileDigits(code));
  }

  /** True when the number is present but does not match the code's digit count. */
  isMobileInvalid(model: any, numberField: string, codeField: string): boolean {
    const value = model?.[numberField];
    if (!value) return false;
    return !new RegExp(`^[0-9]{${this.mobileDigits(model?.[codeField])}}$`).test(value);
  }

  private sanitizeMobile(value: string | null | undefined, code: string): string {
    return (value ?? '').replace(/[^0-9]/g, '').slice(0, this.mobileDigits(code));
  }

  /** Keeps typing digit-only and capped at the selected country's length. */
  onMobileInput(model: any, numberField: string, codeField: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = this.sanitizeMobile(input.value, model?.[codeField]);
    if (input.value !== digits) {
      input.value = digits;
    }
    if (model) model[numberField] = digits;
  }

  /** Re-trims an already typed number when the country code changes. */
  onMobileCodeChange(model: any, numberField: string, codeField: string): void {
    if (!model) return;
    model[numberField] = this.sanitizeMobile(model[numberField], model[codeField]);
  }

  /** Debounced server-driven lookup for a shifting's From/To City field. */
  onCityInput(model: any, field: 'shiftFromCity' | 'shiftToCity'): void {
    this.activeCityTarget = { model, field };
    clearTimeout(this.citySearchTimer);
    const term = model?.[field];
    this.citySearchTimer = setTimeout(() => {
      this.placeLookup.searchCities(term).subscribe(suggestions => {
        if (this.activeCityTarget?.model === model && this.activeCityTarget?.field === field) {
          this.citySuggestions = suggestions;
        }
      });
    }, 400);
  }

  selectCityForShift(place: PlaceSuggestion): void {
    if (!this.activeCityTarget) return;
    const { model, field } = this.activeCityTarget;
    model[field] = place.name;
    this.citySuggestions = [];
    this.activeCityTarget = null;
  }

  isActiveCityField(model: any, field: 'shiftFromCity' | 'shiftToCity'): boolean {
    return this.activeCityTarget?.model === model && this.activeCityTarget?.field === field && this.citySuggestions.length > 0;
  }

  /** Lets a mousedown-selected suggestion register before the list is cleared on blur. */
  hideCitySuggestionsSoon(): void {
    setTimeout(() => { this.citySuggestions = []; this.activeCityTarget = null; }, 150);
  }

  parsePhoneNumber(fullNo: string): { code: string, number: string } {
    if (!fullNo) return { code: '+91', number: '' };
    if (fullNo.startsWith('+')) {
      const match = [...this.countryCodes].sort((a, b) => b.code.length - a.code.length)
        .find(c => fullNo.startsWith(c.code));
      if (match) {
        return {
          code: match.code,
          number: fullNo.substring(match.code.length)
        };
      }
      const matchRegex = fullNo.match(/^(\+\d{1,4})(\d+)$/);
      if (matchRegex) {
        return {
          code: matchRegex[1],
          number: matchRegex[2]
        };
      }
    }
    return { code: '+91', number: fullNo };
  }
}

