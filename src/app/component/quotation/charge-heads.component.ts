import { Component, OnInit } from '@angular/core';
import { OptionListService, OPTION_LISTS, QUOTATION_LISTS } from 'src/app/services/option-list.service';
import { ChargeHead, QuotationService } from 'src/app/services/quotation.service';
import { ShowpopupService } from 'src/app/services/showpopup.service';

/** The company's charge heads: name, SAC, GST, basis and default rate for new quotation lines. */
@Component({
  selector: 'app-charge-heads',
  templateUrl: './charge-heads.component.html',
  styleUrls: ['./quotation.css'],
})
export class ChargeHeadsComponent implements OnInit {
  heads: ChargeHead[] = [];
  loading = true;
  saving = false;
  error = '';
  readonly L = OPTION_LISTS;

  constructor(private api: QuotationService, public options: OptionListService, private popup: ShowpopupService) { }

  ngOnInit(): void {
    this.options.load(QUOTATION_LISTS).subscribe();
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api.chargeHeads().subscribe({
      next: h => { this.heads = h; this.loading = false; },
      error: err => { this.error = QuotationService.messageOf(err, 'Could not load charge heads.'); this.loading = false; },
    });
  }

  typesOf(h: ChargeHead): string {
    return (h.types || []).map(t => this.options.labelOf(OPTION_LISTS.QUOTE_TYPE, t)).join(', ');
  }

  gstCode(rate: number): string { return String(Number(rate)); }

  save(): void {
    const bad = this.heads.find(h => h.sacCode && !/^\d{4,8}$/.test(h.sacCode.trim()));
    if (bad) { this.popup.showWarning(`SAC for ${bad.label} must be 4 to 8 digits.`); return; }
    this.saving = true;
    this.api.updateChargeHeads(this.heads.map(h => ({ ...h, sacCode: h.sacCode?.trim() || null }))).subscribe({
      next: h => { this.heads = h; this.saving = false; this.popup.showSuccess('Charge heads saved'); },
      error: err => { this.saving = false; this.popup.showError(QuotationService.messageOf(err, 'Could not save charge heads.')); },
    });
  }
}
