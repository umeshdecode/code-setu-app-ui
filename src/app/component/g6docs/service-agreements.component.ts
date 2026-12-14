import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { G6_LISTS, OptionItem, OptionListService, OPTION_LISTS } from 'src/app/services/option-list.service';
import { G6DocsService, ServiceAgreement } from 'src/app/services/g6-docs.service';

/** Service agreements (G6): list, new from a quotation (?quotationUuid=), detail with signing link, PDF and cancel.
 *  The customer signs on the link page or on the phone in the app. */
@Component({
  selector: 'app-service-agreements',
  templateUrl: './service-agreements.component.html',
  styleUrls: ['../quotation/quotation.css'],
})
export class ServiceAgreementsComponent implements OnInit, OnDestroy {
  items: ServiceAgreement[] = [];
  status = '';
  page = 0;
  totalPages = 1;
  loading = false;
  error = '';
  private subs: Subscription[] = [];

  form: ServiceAgreement | null = null;
  dropped = new Set<number>();
  saving = false;
  formError = '';

  open: ServiceAgreement | null = null;
  note = '';
  busy = false;
  detailError = '';
  copied = false;

  constructor(private api: G6DocsService, public options: OptionListService, private route: ActivatedRoute, private router: Router) { }

  ngOnInit(): void {
    this.options.load(G6_LISTS).subscribe();
    this.subs.push(this.route.queryParamMap.subscribe(p => {
      const uuid = p.get('uuid');
      const q = p.get('quotationUuid');
      if (uuid) this.show(uuid);
      else if (q) this.startFromQuotation(q);
    }));
    this.load(0);
  }

  ngOnDestroy(): void { this.subs.forEach(s => s.unsubscribe()); }

  get statuses(): OptionItem[] { return this.options.list(OPTION_LISTS.AGREEMENT_STATUS); }
  statusLabel(a: ServiceAgreement): string { return a.statusLabel || this.options.labelOf(OPTION_LISTS.AGREEMENT_STATUS, a.status); }
  color(a: ServiceAgreement): string { return this.options.find(OPTION_LISTS.AGREEMENT_STATUS, a.status)?.meta?.['color'] || '#6b7280'; }

  setStatus(code: string): void { this.status = code; this.load(0); }

  load(page: number): void {
    this.loading = true;
    this.error = '';
    this.api.agreements({ status: this.status }, page).subscribe({
      next: r => { this.items = r.items; this.page = page; this.totalPages = r.totalPages; this.loading = false; },
      error: err => { this.error = G6DocsService.messageOf(err, 'Unable to load agreements.'); this.loading = false; },
    });
  }

  /** Opens the live agreement of this quotation, or a new one made from it. */
  startFromQuotation(quotationUuid: string): void {
    this.api.agreements({ quotationUuid }).subscribe({
      next: r => {
        const live = r.items.find(a => a.status !== 'CANCELLED');
        if (live?.uuid) { this.show(live.uuid); return; }
        this.api.agreementDraft(quotationUuid).subscribe({
          next: d => { this.form = d; this.dropped = new Set(); this.formError = ''; },
          error: err => this.error = G6DocsService.messageOf(err, 'Unable to start the agreement.'),
        });
      },
      error: err => this.error = G6DocsService.messageOf(err, 'Unable to load agreements.'),
    });
  }

  toggleClause(i: number): void { this.dropped.has(i) ? this.dropped.delete(i) : this.dropped.add(i); }
  addScope(): void { this.form?.scope.push({ description: '', amount: null }); }
  removeScope(i: number): void { this.form?.scope.splice(i, 1); }

  save(): void {
    const f = this.form;
    if (!f || this.saving) return;
    if (!f.customerName?.trim()) { this.formError = "Enter the customer's name."; return; }
    this.saving = true;
    const body: ServiceAgreement = {
      ...f,
      scope: f.scope.filter(s => s.description?.trim()),
      clauses: f.clauses.filter((_, i) => !this.dropped.has(i)),
    };
    this.api.createAgreement(body).subscribe({
      next: a => { this.saving = false; this.form = null; this.setOpen(a); this.load(0); this.router.navigate([], { queryParams: {} }); },
      error: err => { this.saving = false; this.formError = G6DocsService.messageOf(err, 'Could not save the agreement.'); },
    });
  }

  show(uuid: string): void { this.api.agreement(uuid).subscribe({ next: a => this.setOpen(a), error: () => this.open = null }); }
  private setOpen(a: ServiceAgreement): void { this.open = a; this.note = ''; this.detailError = ''; this.copied = false; }

  sendLink(): void {
    const a = this.open;
    if (!a?.uuid || this.busy) return;
    this.busy = true;
    this.api.sendSignLink(a.uuid).subscribe({
      next: r => { this.busy = false; this.setOpen(r); this.copyLink(); },
      error: err => { this.busy = false; this.detailError = G6DocsService.messageOf(err, 'Could not make the signing link.'); },
    });
  }

  copyLink(): void {
    const url = this.open?.signUrl;
    if (!url) return;
    navigator.clipboard?.writeText(url).then(() => this.copied = true, () => { /* the link is shown to copy by hand */ });
  }

  cancel(): void {
    const a = this.open;
    if (!a?.uuid || this.busy) return;
    this.busy = true;
    this.api.cancelAgreement(a.uuid, this.note.trim()).subscribe({
      next: r => { this.busy = false; this.setOpen(r); this.load(this.page); },
      error: err => { this.busy = false; this.detailError = G6DocsService.messageOf(err, 'Could not cancel the agreement.'); },
    });
  }

  pdf(a: ServiceAgreement): void {
    if (!a.uuid) return;
    this.api.agreementPdf(a.uuid).subscribe({
      next: b => G6DocsService.download(b, `Agreement_${a.agreementNo || 'agreement'}.pdf`),
      error: err => this.detailError = G6DocsService.messageOf(err, 'PDF could not be generated.'),
    });
  }
}
