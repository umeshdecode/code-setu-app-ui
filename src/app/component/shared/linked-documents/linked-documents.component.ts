import { Component, Input, OnChanges } from '@angular/core';
import { Router } from '@angular/router';
import { DocRef, VoucherService } from 'src/app/services/voucher.service';

/**
 * "Linked documents": what a document was made from and what was made from it (/document-links).
 * Hidden while loading, on error and when nothing is linked. Types with a web screen open on click.
 */
@Component({
  selector: 'app-linked-documents',
  template: `
    <div class="ld" *ngIf="parents.length || children.length">
      <div class="ld-title"><span class="material-icons">account_tree</span>{{ 'Linked documents' | t }}</div>
      <ng-container *ngIf="parents.length">
        <div class="ld-head">{{ 'Made from' | t }}</div>
        <div class="ld-row" *ngFor="let d of parents" [class.clickable]="canOpen(d)" (click)="go(d)">
          <span><b>{{ d.typeLabel || d.type }}</b> · {{ d.number || ('Draft' | t) }}
            <span class="ld-note">{{ d.date | date:'d MMM y' }} {{ d.statusLabel }}</span></span>
          <span *ngIf="d.amount != null">{{ d.amount | inr }}</span>
        </div>
      </ng-container>
      <ng-container *ngIf="children.length">
        <div class="ld-head">{{ 'Made from this' | t }}</div>
        <div class="ld-row" *ngFor="let d of children" [class.clickable]="canOpen(d)" (click)="go(d)">
          <span><b>{{ d.typeLabel || d.type }}</b> · {{ d.number || ('Draft' | t) }}
            <span class="ld-note">{{ d.date | date:'d MMM y' }} {{ d.statusLabel }}</span></span>
          <span *ngIf="d.amount != null">{{ d.amount | inr }}</span>
        </div>
      </ng-container>
    </div>`,
  styles: [`
    .ld { margin-top: 14px; border: 1px solid var(--app-border); border-radius: 12px; padding: 12px; }
    .ld-title { display: flex; align-items: center; gap: 6px; font-weight: 700; color: var(--app-text); margin-bottom: 6px; }
    .ld-title .material-icons { font-size: 18px; }
    .ld-head { font-size: 0.78rem; color: var(--app-muted-text); font-weight: 600; margin-top: 6px; }
    .ld-row { display: flex; justify-content: space-between; gap: 8px; padding: 6px 4px; font-size: 0.88rem; color: var(--app-text); border-radius: 6px; }
    .ld-row.clickable { cursor: pointer; }
    .ld-row.clickable:hover { background: var(--app-primary-soft); }
    .ld-note { color: var(--app-muted-text); font-size: 0.8rem; margin-left: 6px; }
  `],
})
export class LinkedDocumentsComponent implements OnChanges {
  @Input() type = '';
  @Input() uuid = '';
  parents: DocRef[] = [];
  children: DocRef[] = [];

  constructor(private api: VoucherService, private router: Router) { }

  ngOnChanges(): void {
    this.parents = [];
    this.children = [];
    if (!this.type || !this.uuid) return;
    this.api.links(this.type, this.uuid).subscribe({
      next: r => { this.parents = r.parents; this.children = r.children; },
      error: () => { /* links are extra information */ },
    });
  }

  private static readonly LIST_PAGES: { [type: string]: string } = {
    VOUCHER: '/vouchers', DAMAGE_CLAIM: '/damage-claims', SERVICE_AGREEMENT: '/service-agreements',
  };

  canOpen(d: DocRef): boolean { return !!d.uuid && (d.type === 'QUOTATION' || !!LinkedDocumentsComponent.LIST_PAGES[d.type]); }

  go(d: DocRef): void {
    if (!this.canOpen(d)) return;
    if (d.type === 'QUOTATION') this.router.navigate(['/quotations', d.uuid]);
    else this.router.navigate([LinkedDocumentsComponent.LIST_PAGES[d.type]], { queryParams: { uuid: d.uuid } });
  }
}
