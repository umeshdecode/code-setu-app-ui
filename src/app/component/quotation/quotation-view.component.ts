import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { OptionListService, OPTION_LISTS, QUOTATION_LISTS } from 'src/app/services/option-list.service';
import {
  canAccept, canReject, canRevise, Quotation, QuotationService, QUOTATION_STATUS,
} from 'src/app/services/quotation.service';
import { ShowpopupService } from 'src/app/services/showpopup.service';

/** One saved quotation with the actions its status allows. */
@Component({
  selector: 'app-quotation-view',
  templateUrl: './quotation-view.component.html',
  styleUrls: ['./quotation.css'],
})
export class QuotationViewComponent implements OnInit, OnDestroy {
  q: Quotation | null = null;
  loading = true;
  error = '';
  busy = false;
  rejecting = false;
  rejectReason: string | null = null;
  rejectNote = '';
  confirm: { title: string; message: string; run: () => void } | null = null;
  private sub?: Subscription;

  readonly S = QUOTATION_STATUS;
  readonly L = OPTION_LISTS;
  canAccept = canAccept;
  canReject = canReject;
  canRevise = canRevise;

  constructor(
    private api: QuotationService,
    public options: OptionListService,
    private route: ActivatedRoute,
    private router: Router,
    private popup: ShowpopupService,
  ) { }

  ngOnInit(): void {
    this.options.load(QUOTATION_LISTS).subscribe();
    this.sub = this.route.paramMap.subscribe(p => this.load(p.get('uuid')!));
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  load(uuid = this.q?.uuid || ''): void {
    this.loading = true;
    this.error = '';
    this.api.get(uuid).subscribe({
      next: q => { this.q = q; this.loading = false; },
      error: err => { this.error = QuotationService.messageOf(err, 'Could not load the quotation.'); this.loading = false; },
    });
  }

  statusColor(code?: string | null): string {
    return this.options.find(OPTION_LISTS.QUOTATION_STATUS, code)?.meta?.['color'] || 'grey';
  }

  get discount(): number { return this.q ? (this.q.subtotal || 0) - (this.q.taxableTotal || 0) : 0; }

  private run(action: Observable<Quotation>, done: string, then?: (q: Quotation) => void, failed?: () => void): void {
    if (this.busy) return;
    this.busy = true;
    action.subscribe({
      next: q => {
        this.busy = false;
        this.popup.showSuccess(done);
        if (then) then(q);
        else if (q.uuid !== this.q?.uuid) this.router.navigate(['/quotations', q.uuid]);
        else this.load(q.uuid!);
      },
      error: err => { this.busy = false; failed?.(); this.popup.showError(QuotationService.messageOf(err)); },
    });
  }

  edit(): void { this.router.navigate(['/quotations', this.q!.uuid, 'edit']); }

  markSent(): void {
    this.ask('Mark as sent', 'Sending gives the quotation its number and locks it. Changes after that need a revision.',
      () => this.run(this.api.send(this.q!.uuid!), 'Marked as sent'));
  }

  email(): void {
    const draft = this.q!.status === QUOTATION_STATUS.DRAFT;
    this.ask('Email PDF to customer', draft
      ? 'The quotation gets its number, is locked, and the PDF is emailed to the customer.'
      : 'The PDF is emailed to the customer again.',
      () => this.run(this.api.send(this.q!.uuid!, true), 'Quotation emailed to the customer'));
  }

  whatsapp(): void {
    // The chat window is opened during the click, so the browser does not block it.
    const go = (q: Quotation, win: Window | null) => {
      this.downloadPdf(q);
      const phone = (q.customerMobile || '').replace(/[^\d]/g, '');
      const fmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
      const text = encodeURIComponent(`Quotation ${q.displayNo} for ${fmt.format(q.grandTotal || 0)}, valid till ${q.validTill || ''}.`);
      const url = `https://wa.me/${phone}?text=${text}`;
      if (win) win.location.href = url; else window.open(url, '_blank');
      this.load(q.uuid!);
    };
    if (this.q!.status === QUOTATION_STATUS.DRAFT) {
      this.ask('Send on WhatsApp', 'The quotation gets its number and is locked. The PDF downloads so you can attach it in the chat.',
        () => {
          const win = window.open('', '_blank');
          this.run(this.api.send(this.q!.uuid!), 'Marked as sent', q => go(q, win), () => win?.close());
        });
    } else {
      go(this.q!, null);
    }
  }

  downloadPdf(q: Quotation = this.q!): void {
    this.busy = true;
    this.api.pdf(q.uuid!).subscribe({
      next: blob => {
        this.busy = false;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Quotation_${(q.displayNo || 'draft').replace(/[^A-Za-z0-9-]/g, '-')}.pdf`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: err => { this.busy = false; this.popup.showError(QuotationService.messageOf(err, 'Quotation PDF could not be generated.')); },
    });
  }

  revise(): void {
    this.ask('Revise quotation', 'A new draft revision is made from this one. The customer keeps this version until you send the revision.',
      () => this.run(this.api.revise(this.q!.uuid!), 'Revision created',
        q => this.router.navigate(['/quotations', q.uuid, 'edit'])));
  }

  accept(): void {
    this.ask('Mark accepted', `The customer accepted ${this.q!.displayNo}. Other open revisions are closed.`,
      () => this.run(this.api.accept(this.q!.uuid!), 'Quotation accepted'));
  }

  openReject(): void {
    this.rejectReason = this.options.defaultCode(OPTION_LISTS.QUOTE_REJECT_REASON);
    this.rejectNote = '';
    this.rejecting = true;
  }

  reject(): void {
    if (!this.rejectReason) return;
    this.rejecting = false;
    this.run(this.api.reject(this.q!.uuid!, this.rejectReason, this.rejectNote.trim() || null), 'Marked rejected');
  }

  remove(): void {
    this.ask('Delete draft', 'This draft will be deleted.', () => {
      this.busy = true;
      this.api.delete(this.q!.uuid!).subscribe({
        next: () => { this.busy = false; this.popup.showSuccess('Draft deleted'); this.router.navigate(['/quotations']); },
        error: err => { this.busy = false; this.popup.showError(QuotationService.messageOf(err)); },
      });
    });
  }

  private ask(title: string, message: string, run: () => void): void {
    this.confirm = { title, message, run };
  }

  confirmOk(): void {
    const c = this.confirm;
    this.confirm = null;
    c?.run();
  }
}
