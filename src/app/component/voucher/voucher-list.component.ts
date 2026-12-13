import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { OptionItem, OptionListService, OPTION_LISTS, VOUCHER_LISTS } from 'src/app/services/option-list.service';
import { Voucher, VoucherService } from 'src/app/services/voucher.service';

/** Payment vouchers: list with head chips and search, new voucher form, detail with PDF and cancel. */
@Component({
  selector: 'app-voucher-list',
  templateUrl: './voucher-list.component.html',
  styleUrls: ['../quotation/quotation.css'],
})
export class VoucherListComponent implements OnInit, OnDestroy {
  items: Voucher[] = [];
  type = '';
  showCancelled = false;
  query = '';
  page = 0;
  totalPages = 1;
  totalRecords = 0;
  loading = false;
  error = '';
  private search$ = new Subject<string>();
  private subs: Subscription[] = [];
  private seq = 0;

  /** The new voucher form, when open. */
  form: Voucher | null = null;
  saving = false;
  formError = '';

  /** The voucher shown in the detail dialog. */
  open: Voucher | null = null;
  cancelNote = '';
  detailError = '';
  busy = false;

  constructor(private api: VoucherService, public options: OptionListService, private route: ActivatedRoute) { }

  ngOnInit(): void {
    this.options.load(VOUCHER_LISTS).subscribe();
    this.subs.push(this.search$.pipe(debounceTime(400)).subscribe(() => this.load(0)));
    this.subs.push(this.route.queryParamMap.subscribe(p => {
      const uuid = p.get('uuid');
      if (uuid) this.show(uuid);
    }));
    this.load(0);
  }

  ngOnDestroy(): void { this.subs.forEach(s => s.unsubscribe()); }

  get types(): OptionItem[] { return this.options.list(OPTION_LISTS.VOUCHER_TYPE); }
  get modes(): OptionItem[] { return this.options.list(OPTION_LISTS.PAYMENT_MODE); }
  get total(): number { return this.items.reduce((s, v) => s + (Number(v.amount) || 0), 0); }

  setType(code: string): void { this.type = code; this.load(0); }
  toggleCancelled(): void { this.showCancelled = !this.showCancelled; this.load(0); }
  onSearch(): void { this.search$.next(this.query); }

  load(page: number): void {
    const seq = ++this.seq;
    this.loading = true;
    this.error = '';
    this.api.list({ type: this.type, status: this.showCancelled ? 'CANCELLED' : '', q: this.query }, page).subscribe({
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
        this.error = VoucherService.messageOf(err, 'Unable to load vouchers.');
        this.loading = false;
      },
    });
  }

  typeLabel(v: Voucher): string { return v.voucherTypeLabel || this.options.labelOf(OPTION_LISTS.VOUCHER_TYPE, v.voucherType); }

  // ── New voucher ─────────────────────────────────────────────

  startNew(): void {
    const cash = this.modes.find(m => m.code === 'CASH');
    this.form = {
      voucherDate: new Date().toISOString().slice(0, 10),
      voucherType: this.options.defaultCode(OPTION_LISTS.VOUCHER_TYPE),
      paidTo: '',
      amount: 0,
      paymentMode: cash?.code || this.options.defaultCode(OPTION_LISTS.PAYMENT_MODE),
    };
    this.formError = '';
  }

  get needsNarration(): boolean {
    return !!this.options.find(OPTION_LISTS.VOUCHER_TYPE, this.form?.voucherType)?.meta?.['needsNarration'];
  }

  get needsReference(): boolean {
    return !!this.options.find(OPTION_LISTS.PAYMENT_MODE, this.form?.paymentMode)?.meta?.['needsReference'];
  }

  get today(): string { return new Date().toISOString().slice(0, 10); }

  save(): void {
    const f = this.form;
    if (!f || this.saving) return;
    const amount = Number(f.amount) || 0;
    this.formError = !f.voucherType ? 'Pick what the payment is for.'
      : !f.paidTo?.trim() ? 'Enter who was paid.'
      : amount <= 0 ? 'Enter the amount.'
      : !f.paymentMode ? 'Pick how it was paid.'
      : this.needsReference && !f.referenceNo?.trim() ? 'Enter the reference / UTR number.'
      : this.needsNarration && !f.narration?.trim() ? 'Describe what the payment was for.'
      : '';
    if (this.formError) return;
    this.saving = true;
    this.api.create({ ...f, amount, vehicleNo: f.vehicleNo?.trim() || null }).subscribe({
      next: v => {
        this.saving = false;
        this.form = null;
        this.open = v;
        this.cancelNote = '';
        this.detailError = '';
        this.load(0);
      },
      error: err => {
        this.saving = false;
        this.formError = VoucherService.messageOf(err, 'Could not save the voucher.');
      },
    });
  }

  // ── Detail ──────────────────────────────────────────────────

  show(uuid: string): void {
    this.api.get(uuid).subscribe({ next: v => { this.open = v; this.cancelNote = ''; this.detailError = ''; }, error: () => this.open = null });
  }

  pdf(v: Voucher): void {
    if (this.busy || !v.uuid) return;
    this.busy = true;
    this.detailError = '';
    this.api.pdf(v.uuid).subscribe({
      next: blob => {
        this.busy = false;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Voucher_${(v.voucherNo || 'voucher').replace(/[^A-Za-z0-9-]/g, '-')}.pdf`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      },
      error: err => {
        this.busy = false;
        this.detailError = VoucherService.messageOf(err, 'Voucher PDF could not be generated.');
      },
    });
  }

  cancel(v: Voucher): void {
    if (this.busy || !v.uuid) return;
    const note = this.cancelNote.trim();
    if (!note) {
      this.detailError = 'Enter why the voucher is cancelled.';
      return;
    }
    this.busy = true;
    this.api.cancel(v.uuid, note).subscribe({
      next: r => { this.busy = false; this.open = r; this.load(this.page); },
      error: err => { this.busy = false; this.detailError = VoucherService.messageOf(err, 'Could not cancel the voucher.'); },
    });
  }
}
