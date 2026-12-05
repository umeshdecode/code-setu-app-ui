import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { CompanyService } from 'src/app/services/company.service';
import { CustomersService } from 'src/app/services/customers.service';
import { OptionItem, OptionListService, OPTION_LISTS, QUOTATION_LISTS } from 'src/app/services/option-list.service';
import { Quotation, QuotationService } from 'src/app/services/quotation.service';

/** Saved quotations with status chips and search; starts new move or freight quotations. */
@Component({
  selector: 'app-quotation-list',
  templateUrl: './quotation-list.component.html',
  styleUrls: ['./quotation.css'],
})
export class QuotationListComponent implements OnInit, OnDestroy {
  items: Quotation[] = [];
  status = '';
  query = '';
  page = 0;
  totalPages = 1;
  totalRecords = 0;
  loading = false;
  error = '';
  customerId: number | null = null;
  shiftingId: number | null = null;
  private modules: string[] = [];
  private search$ = new Subject<string>();
  private subs: Subscription[] = [];
  private seq = 0;

  // New quotation dialog
  picking = false;
  pickType: OptionItem | null = null;
  customerQuery = '';
  customers: any[] = [];
  customersLoading = false;
  pickedCustomer: any = null;
  private customerSearch$ = new Subject<string>();

  constructor(
    private api: QuotationService,
    public options: OptionListService,
    private customersService: CustomersService,
    private companyService: CompanyService,
    private route: ActivatedRoute,
    private router: Router,
  ) { }

  ngOnInit(): void {
    this.options.load(QUOTATION_LISTS).subscribe();
    this.companyService.getCurrentCompany().subscribe({
      next: (r: any) => {
        const c = Array.isArray(r?.data) ? r.data[0] : (r?.data || r);
        this.modules = Array.isArray(c?.enabledModules) ? c.enabledModules : [];
      },
      error: () => this.modules = [],
    });
    this.subs.push(this.search$.pipe(debounceTime(400)).subscribe(() => this.load(0)));
    this.subs.push(this.customerSearch$.pipe(debounceTime(350)).subscribe(q => this.searchCustomers(q)));
    this.subs.push(this.route.queryParamMap.subscribe(p => {
      this.customerId = p.get('customerId') ? Number(p.get('customerId')) : null;
      this.shiftingId = p.get('shiftingId') ? Number(p.get('shiftingId')) : null;
      this.load(0);
    }));
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  get statuses(): OptionItem[] { return this.options.list(OPTION_LISTS.QUOTATION_STATUS); }

  statusColor(code?: string): string {
    return this.options.find(OPTION_LISTS.QUOTATION_STATUS, code)?.meta?.['color'] || 'grey';
  }

  setStatus(code: string): void {
    this.status = code;
    this.load(0);
  }

  onSearch(): void { this.search$.next(this.query); }

  load(page: number): void {
    const seq = ++this.seq;
    this.loading = true;
    this.error = '';
    this.api.list({ status: this.status, customerId: this.customerId, shiftingId: this.shiftingId, q: this.query }, page).subscribe({
      next: res => {
        if (seq !== this.seq) return;
        this.items = res.items;
        this.page = page;
        this.totalPages = res.totalPages;
        this.totalRecords = res.totalRecords;
        this.loading = false;
      },
      error: err => {
        if (seq !== this.seq) return;
        this.error = QuotationService.messageOf(err, 'Unable to load quotations.');
        this.loading = false;
      },
    });
  }

  open(q: Quotation): void {
    this.router.navigate(['/quotations', q.uuid]);
  }

  clearFilter(): void {
    this.router.navigate(['/quotations']);
  }

  // ── New quotation ───────────────────────────────────────────

  /** Quote types whose module (meta "module") the company has; the server checks again. */
  get allowedTypes(): OptionItem[] {
    return this.options.list(OPTION_LISTS.QUOTE_TYPE)
      .filter(o => !o.meta?.['module'] || !this.modules.length || this.modules.includes(o.meta['module']));
  }

  startNew(): void {
    const types = this.allowedTypes;
    if (this.shiftingId && types.some(t => t.code === 'MOVE')) {
      this.router.navigate(['/quotations/new'], { queryParams: { shiftingId: this.shiftingId, type: 'MOVE' } });
      return;
    }
    this.picking = true;
    this.pickType = types.length === 1 ? types[0] : null;
    this.pickedCustomer = null;
    this.customerQuery = '';
    this.customers = [];
    if (this.customerId) {
      this.customersLoading = true;
      this.customersService.getCustomers(0, 50).subscribe({
        next: r => {
          const all = this.extract(r);
          this.pickedCustomer = all.find((c: any) => c.customerId === this.customerId) || null;
          if (!this.pickedCustomer) this.searchCustomers('');
          this.customersLoading = false;
        },
        error: () => { this.customersLoading = false; this.searchCustomers(''); },
      });
    } else {
      this.searchCustomers('');
    }
  }

  onCustomerSearch(): void { this.customerSearch$.next(this.customerQuery); }

  private searchCustomers(q: string): void {
    this.customersLoading = true;
    this.customersService.getCustomers(0, 20, { q }).subscribe({
      next: r => { this.customers = this.extract(r); this.customersLoading = false; },
      error: () => { this.customers = []; this.customersLoading = false; },
    });
  }

  private extract(r: any): any[] {
    if (Array.isArray(r?.data?.content)) return r.data.content;
    if (Array.isArray(r?.dataList)) return r.dataList;
    if (Array.isArray(r?.data)) return r.data;
    return [];
  }

  customerName(c: any): string {
    return c?.displayName || [c?.firstName, c?.lastName].filter(Boolean).join(' ') || 'Customer';
  }

  shiftingsOf(c: any): any[] {
    return Array.isArray(c?.shiftings) ? c.shiftings.filter((s: any) => s?.shiftingId) : [];
  }

  pickCustomer(c: any): void {
    this.pickedCustomer = c;
    if (this.pickType && this.pickType.code !== 'MOVE') this.go({ customerId: c.customerId, type: this.pickType.code });
  }

  pickShifting(s: any): void {
    this.go({ shiftingId: s.shiftingId, type: 'MOVE' });
  }

  private go(params: any): void {
    this.picking = false;
    this.router.navigate(['/quotations/new'], { queryParams: params });
  }
}
