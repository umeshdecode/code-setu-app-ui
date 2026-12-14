import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { G6_LISTS, OptionItem, OptionListService, OPTION_LISTS } from 'src/app/services/option-list.service';
import { ClaimSettlement, DamageClaim, G6DocsService } from 'src/app/services/g6-docs.service';

/** Damage claims (G6): list, detail with settle / reject / cancel, claim form and settlement letter PDFs.
 *  Claims are started in the app from an LR or a move. */
@Component({
  selector: 'app-damage-claims',
  templateUrl: './damage-claims.component.html',
  styleUrls: ['../quotation/quotation.css'],
})
export class DamageClaimsComponent implements OnInit, OnDestroy {
  items: DamageClaim[] = [];
  status = '';
  query = '';
  page = 0;
  totalPages = 1;
  totalRecords = 0;
  loading = false;
  error = '';
  private search$ = new Subject<string>();
  private subs: Subscription[] = [];

  open: DamageClaim | null = null;
  settle: (ClaimSettlement & { approved: number[] }) | null = null;
  reason = '';
  busy = false;
  detailError = '';

  constructor(private api: G6DocsService, public options: OptionListService, private route: ActivatedRoute) { }

  ngOnInit(): void {
    this.options.load(G6_LISTS).subscribe();
    this.subs.push(this.search$.pipe(debounceTime(400)).subscribe(() => this.load(0)));
    this.subs.push(this.route.queryParamMap.subscribe(p => { const u = p.get('uuid'); if (u) this.show(u); }));
    this.load(0);
  }

  ngOnDestroy(): void { this.subs.forEach(s => s.unsubscribe()); }

  get statuses(): OptionItem[] { return this.options.list(OPTION_LISTS.CLAIM_STATUS); }
  get modes(): OptionItem[] { return this.options.list(OPTION_LISTS.PAYMENT_MODE); }
  statusLabel(c: DamageClaim): string { return c.statusLabel || this.options.labelOf(OPTION_LISTS.CLAIM_STATUS, c.status); }
  color(c: DamageClaim): string { return this.options.find(OPTION_LISTS.CLAIM_STATUS, c.status)?.meta?.['color'] || '#6b7280'; }
  get approvedTotal(): number { return (this.settle?.approved || []).reduce((s, a) => s + (Number(a) || 0), 0); }
  get today(): string { return new Date().toISOString().slice(0, 10); }

  setStatus(code: string): void { this.status = code; this.load(0); }
  onSearch(): void { this.search$.next(this.query); }

  load(page: number): void {
    this.loading = true;
    this.error = '';
    this.api.claims({ status: this.status, q: this.query }, page).subscribe({
      next: r => { this.items = r.items; this.page = page; this.totalPages = r.totalPages; this.totalRecords = r.totalRecords; this.loading = false; },
      error: err => { this.error = G6DocsService.messageOf(err, 'Unable to load claims.'); this.loading = false; },
    });
  }

  show(uuid: string): void {
    this.api.claim(uuid).subscribe({ next: c => this.setOpen(c), error: () => this.open = null });
  }

  private setOpen(c: DamageClaim): void { this.open = c; this.settle = null; this.reason = ''; this.detailError = ''; }

  startSettle(c: DamageClaim): void {
    const approved = c.items.map(i => Number(i.approvedAmount ?? i.claimedAmount) || 0);
    this.settle = {
      approved, approvedAmounts: [], settledAmount: approved.reduce((s, a) => s + a, 0),
      paymentMode: this.options.defaultCode(OPTION_LISTS.PAYMENT_MODE), settledOn: this.today, createVoucher: true,
    };
  }

  private done(c: DamageClaim): void { this.busy = false; this.setOpen(c); this.load(this.page); }
  private fail(err: any, msg: string): void { this.busy = false; this.detailError = G6DocsService.messageOf(err, msg); }

  saveSettle(): void {
    const c = this.open, s = this.settle;
    if (!c?.uuid || !s || this.busy) return;
    if (!(Number(s.settledAmount) >= 0)) { this.detailError = 'Enter the amount paid.'; return; }
    this.busy = true;
    const body: ClaimSettlement = { ...s, approvedAmounts: s.approved.map(a => Number(a) || 0), settledAmount: Number(s.settledAmount) };
    delete (body as any).approved;
    this.api.settleClaim(c.uuid, body).subscribe({ next: r => this.done(r), error: e => this.fail(e, 'Could not settle the claim.') });
  }

  reject(): void {
    const c = this.open;
    if (!c?.uuid || this.busy) return;
    if (!this.reason.trim()) { this.detailError = 'Enter the reason.'; return; }
    this.busy = true;
    this.api.rejectClaim(c.uuid, this.reason.trim()).subscribe({ next: r => this.done(r), error: e => this.fail(e, 'Could not reject the claim.') });
  }

  cancel(): void {
    const c = this.open;
    if (!c?.uuid || this.busy) return;
    this.busy = true;
    this.api.cancelClaim(c.uuid, this.reason.trim()).subscribe({ next: r => this.done(r), error: e => this.fail(e, 'Could not cancel the claim.') });
  }

  pdf(c: DamageClaim, letter: boolean): void {
    if (!c.uuid) return;
    (letter ? this.api.settlementLetterPdf(c.uuid) : this.api.claimPdf(c.uuid)).subscribe({
      next: b => G6DocsService.download(b, `${letter ? 'Claim_letter' : 'Claim'}_${c.claimNo || 'claim'}.pdf`),
      error: e => this.fail(e, 'PDF could not be generated.'),
    });
  }
}
