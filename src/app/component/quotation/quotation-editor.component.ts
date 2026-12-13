import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { OptionItem, OptionListService, OPTION_LISTS, QUOTATION_LISTS } from 'src/app/services/option-list.service';
import { ChargeHead, Quotation, QuotationLine, QuotationService } from 'src/app/services/quotation.service';
import { ShowpopupService } from 'src/app/services/showpopup.service';

/**
 * Builds a new quotation or edits a draft. Totals and GST always come from the
 * server's /calculate, called shortly after each change.
 */
@Component({
  selector: 'app-quotation-editor',
  templateUrl: './quotation-editor.component.html',
  styleUrls: ['./quotation.css'],
})
export class QuotationEditorComponent implements OnInit, OnDestroy {
  q: Quotation | null = null;
  heads: ChargeHead[] = [];
  loading = true;
  loadError = '';
  calcError = '';
  calculating = false;
  saving = false;
  addCode = '';
  private recalc$ = new Subject<void>();
  private subs: Subscription[] = [];
  private calcSeq = 0;

  constructor(
    private api: QuotationService,
    public options: OptionListService,
    private route: ActivatedRoute,
    private router: Router,
    private popup: ShowpopupService,
  ) { }

  ngOnInit(): void {
    this.subs.push(this.recalc$.pipe(debounceTime(500)).subscribe(() => this.calculate()));
    this.load();
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  load(): void {
    const uuid = this.route.snapshot.paramMap.get('uuid');
    const qp = this.route.snapshot.queryParamMap;
    const num = (k: string) => (qp.get(k) ? Number(qp.get(k)) : null);
    this.loading = true;
    this.loadError = '';
    forkJoin({
      opts: this.options.load(QUOTATION_LISTS),
      q: uuid ? this.api.get(uuid) : this.api.prefill({ shiftingId: num('shiftingId'), customerId: num('customerId'), type: qp.get('type') }),
      heads: this.api.chargeHeads(),
    }).subscribe({
      next: ({ q, heads }) => {
        if (q.uuid && q.editable === false) {
          this.loadError = 'Only a draft can be edited. Revise the quotation to change it.';
        }
        this.q = q;
        this.q.lines = this.q.lines || [];
        this.heads = heads;
        this.loading = false;
      },
      error: err => {
        this.loadError = QuotationService.messageOf(err, 'Could not open the quotation.');
        this.loading = false;
      },
    });
  }

  list(code: string): OptionItem[] { return this.options.list(code); }
  get defaultTreatment(): string | null { return this.options.defaultCode(OPTION_LISTS.CHARGE_TREATMENT); }
  get L() { return OPTION_LISTS; }

  get isMove(): boolean { return this.q?.quoteType === 'MOVE'; }

  /** Active heads of this quote type that are not on the quotation yet. */
  get addableHeads(): ChargeHead[] {
    if (!this.q) return [];
    const used = new Set(this.q.lines.map(l => l.chargeCode).filter(Boolean));
    return this.heads.filter(h => h.isActive && (!h.types?.length || h.types.includes(this.q!.quoteType)) && !used.has(h.code));
  }

  changed(): void {
    this.recalc$.next();
  }

  addLine(): void {
    if (!this.q || !this.addCode) return;
    if (this.addCode === '__custom') {
      this.q.lines.push({
        description: '', quantity: 1, rate: 0,
        rateBasis: this.options.defaultCode(OPTION_LISTS.RATE_BASIS),
        gstRate: Number(this.options.defaultCode(OPTION_LISTS.GST_RATE) || 0),
      });
    } else {
      const h = this.heads.find(x => x.code === this.addCode);
      if (h) {
        this.q.lines.push({
          chargeCode: h.code, description: h.label, sacCode: h.sacCode, rateBasis: h.rateBasis,
          quantity: 1, rate: h.defaultRate ?? 0, gstRate: h.gstRate, percentOfDeclared: h.percentOfDeclared,
        });
      }
    }
    this.addCode = '';
    this.changed();
  }

  removeLine(i: number): void {
    this.q?.lines.splice(i, 1);
    this.changed();
  }

  moveLine(i: number, dir: number): void {
    if (!this.q) return;
    const j = i + dir;
    if (j < 0 || j >= this.q.lines.length) return;
    const [l] = this.q.lines.splice(i, 1);
    this.q.lines.splice(j, 0, l);
  }

  isPercent(l: QuotationLine): boolean {
    return !!this.options.find(OPTION_LISTS.RATE_BASIS, l.rateBasis)?.meta?.['percentOfDeclared'];
  }

  gstCode(rate: number): string {
    return String(Number(rate));
  }

  setGst(l: QuotationLine, code: string): void {
    l.gstRate = Number(code);
    this.changed();
  }

  /** The quotation's GST mode, or the list's default. */
  get gstMode(): string | null {
    return this.q?.gstMode || this.options.defaultCode(OPTION_LISTS.GST_MODE);
  }

  /** True when one GST rate goes on every charge (GST_MODE meta common). */
  get commonGst(): boolean {
    return !!this.options.find(OPTION_LISTS.GST_MODE, this.gstMode)?.meta?.['common'];
  }

  get noGst(): boolean { return this.q?.taxMode === 'NONE'; }

  /** Switches GST mode. Going back to per charge puts each charge head's own rate back. */
  setGstMode(code: string): void {
    if (!this.q) return;
    this.q.gstMode = code;
    if (this.commonGst) {
      if (this.q.commonGstRate == null) this.q.commonGstRate = Number(this.options.defaultCode(OPTION_LISTS.GST_RATE) || 0);
    } else {
      this.q.lines.forEach(l => {
        const h = this.heads.find(x => x.code === l.chargeCode);
        if (h) l.gstRate = h.gstRate;
      });
    }
    this.changed();
  }

  setCommonGst(code: string): void {
    if (!this.q) return;
    this.q.commonGstRate = Number(code);
    this.changed();
  }

  setGstApplicable(l: QuotationLine, applies: boolean): void {
    l.gstApplicable = applies;
    this.changed();
  }

  /** Discount percent and amount are exclusive: a percent wins. */
  onDiscountPercent(): void {
    if (this.q && this.q.discountPercent) this.q.discountAmount = null;
    this.changed();
  }

  onDiscountAmount(): void {
    if (this.q && this.q.discountAmount) this.q.discountPercent = null;
    this.changed();
  }

  refreshSurvey(): void {
    if (!this.q?.shiftingId) return;
    this.api.survey(this.q.shiftingId).subscribe({
      next: s => {
        if (!this.q) return;
        this.q.itemCount = s.itemCount;
        this.q.roomCount = s.roomCount;
        this.q.totalCft = s.totalCft;
        if (s.declaredValue) this.q.declaredValue = s.declaredValue;
        this.q.suggestedTruck = s.suggestedTruck;
        this.q.truckTrips = s.truckTrips;
        this.changed();
      },
      error: err => this.calcError = QuotationService.messageOf(err),
    });
  }

  calculate(): void {
    if (!this.q || !this.q.lines.length) return;
    const seq = ++this.calcSeq;
    this.calculating = true;
    this.api.calculate(this.q).subscribe({
      next: c => {
        if (seq !== this.calcSeq || !this.q) return;
        const q = this.q;
        Object.assign(q, {
          subtotal: c.subtotal, taxableTotal: c.taxableTotal, cgst: c.cgst, sgst: c.sgst, igst: c.igst,
          rcmTax: c.rcmTax, roundOff: c.roundOff, grandTotal: c.grandTotal, taxMode: c.taxMode,
          placeOfSupply: c.placeOfSupply, placeOfSupplyName: c.placeOfSupplyName,
        });
        if (c.lines?.length === q.lines.length) {
          c.lines.forEach((s, i) => Object.assign(q.lines[i], {
            amount: s.amount, discount: s.discount, taxableValue: s.taxableValue,
            cgst: s.cgst, sgst: s.sgst, igst: s.igst, reverseCharge: s.reverseCharge,
            gstApplicable: s.gstApplicable !== false,
          }));
        }
        this.calcError = '';
        this.calculating = false;
      },
      error: err => {
        if (seq !== this.calcSeq) return;
        this.calcError = QuotationService.messageOf(err, 'Could not work out the totals.');
        this.calculating = false;
      },
    });
  }

  validate(): string | null {
    const q = this.q;
    if (!q) return 'Nothing to save.';
    if (!q.customerId) return 'Choose a customer.';
    if (!q.lines.length) return 'Add at least one charge.';
    if (q.lines.some(l => !(l.description || '').trim())) return 'Every charge needs a description.';
    if (q.lines.some(l => Number(l.rate) < 0 || Number(l.quantity) < 0)) return "Rates and quantities can't be negative.";
    if ((q.discountPercent || 0) > 100) return "Discount can't be over 100%.";
    if (q.validTill && q.quoteDate && q.validTill < q.quoteDate) return "Valid till can't be before the quotation date.";
    return null;
  }

  save(): void {
    const problem = this.validate();
    if (problem) { this.calcError = problem; return; }
    this.saving = true;
    this.api.save(this.q!).subscribe({
      next: saved => {
        this.saving = false;
        this.popup.showSuccess('Quotation saved');
        this.router.navigate(['/quotations', saved.uuid], { replaceUrl: true });
      },
      error: err => {
        this.saving = false;
        this.calcError = QuotationService.messageOf(err, 'Could not save the quotation.');
      },
    });
  }

  cancel(): void {
    if (this.q?.uuid) this.router.navigate(['/quotations', this.q.uuid]);
    else this.router.navigate(['/quotations']);
  }

  get discountShown(): number {
    return this.q ? (this.q.subtotal || 0) - (this.q.taxableTotal || 0) : 0;
  }
}
