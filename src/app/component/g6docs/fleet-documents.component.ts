import { Component, OnInit } from '@angular/core';
import { G6_LISTS, OptionItem, OptionListService, OPTION_LISTS } from 'src/app/services/option-list.service';
import { ExpiryRow, ExpirySheet, FleetDocument, G6DocsService } from 'src/app/services/g6-docs.service';
import { VehicleService } from 'src/app/services/vehicle.service';

/** Fleet document expiry sheet (G6): RC, insurance, permit, fitness, PUC and driver licences, worst first. */
@Component({
  selector: 'app-fleet-documents',
  templateUrl: './fleet-documents.component.html',
  styleUrls: ['../quotation/quotation.css'],
})
export class FleetDocumentsComponent implements OnInit {
  sheet: ExpirySheet | null = null;
  state = '';
  loading = false;
  error = '';
  vehicles: { id: number; no: string }[] = [];

  form: FleetDocument | null = null;
  file: File | null = null;
  saving = false;
  formError = '';

  constructor(private api: G6DocsService, public options: OptionListService, private vehicleService: VehicleService) { }

  ngOnInit(): void {
    this.options.load(G6_LISTS).subscribe();
    this.vehicleService.getVehicles().subscribe({
      next: res => {
        const rows: any[] = Array.isArray(res?.data?.content) ? res.data.content : Array.isArray(res?.dataList) ? res.dataList
          : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        this.vehicles = rows.filter(v => v?.id != null).map(v => ({ id: v.id, no: v.registrationNumber || v.vehicleNumber || `#${v.id}` }));
      },
      error: () => { /* the form still shows the vehicle of an existing record */ },
    });
    this.load();
  }

  get types(): OptionItem[] { return this.options.list(OPTION_LISTS.FLEET_DOC_TYPE).filter(o => !o.meta?.['driver']); }
  get rows(): ExpiryRow[] { return (this.sheet?.rows || []).filter(r => !this.state || r.state === this.state); }
  get expires(): boolean { return this.options.find(OPTION_LISTS.FLEET_DOC_TYPE, this.form?.docType)?.meta?.['expires'] !== false; }

  get knownVehicle(): boolean { return this.vehicles.some(v => v.id === this.form?.vehicleId); }
  stateLabel(code: string): string { return this.options.labelOf(OPTION_LISTS.FLEET_DOC_STATE, code); }
  color(r: ExpiryRow): string { return r.stateColor || this.options.find(OPTION_LISTS.FLEET_DOC_STATE, r.state)?.meta?.['color'] || '#6b7280'; }
  abs(n: number): number { return Math.abs(n); }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api.expirySheet().subscribe({
      next: s => { this.sheet = s; this.loading = false; },
      error: err => { this.error = G6DocsService.messageOf(err, 'Unable to load fleet documents.'); this.loading = false; },
    });
  }

  pdf(): void {
    this.api.expirySheetPdf().subscribe({
      next: b => G6DocsService.download(b, 'Fleet_expiry_sheet.pdf'),
      error: err => this.error = G6DocsService.messageOf(err, 'PDF could not be generated.'),
    });
  }

  startNew(row?: ExpiryRow): void {
    this.form = { vehicleId: row?.vehicleId ?? null, vehicleNo: row?.vehicleNo, docType: row?.docType ?? this.types[0]?.code ?? null };
    this.file = null;
    this.formError = '';
  }

  open(row: ExpiryRow): void {
    if (row.kind === 'DRIVER') { this.error = "Update the licence date in the driver's details."; return; }
    if (!row.uuid) { this.startNew(row); return; }
    this.api.fleetDocument(row.uuid).subscribe({
      next: d => { this.form = d; this.file = null; this.formError = ''; },
      error: err => this.error = G6DocsService.messageOf(err, 'Unable to load the document.'),
    });
  }

  pickFile(ev: Event): void {
    const f = (ev.target as HTMLInputElement).files?.[0] || null;
    if (f && f.size > 8 * 1024 * 1024) { this.formError = 'The file must be 8 MB or smaller.'; return; }
    this.file = f;
  }

  save(): void {
    const f = this.form;
    if (!f || this.saving) return;
    this.formError = !f.vehicleId ? 'Choose the vehicle.' : !f.docType ? 'Choose the document type.'
      : this.expires && !f.validTill ? 'Enter the valid till date.' : '';
    if (this.formError) return;
    this.saving = true;
    this.api.saveFleetDocument({ ...f, validTill: this.expires ? f.validTill : null }, this.file).subscribe({
      next: () => { this.saving = false; this.form = null; this.load(); },
      error: err => { this.saving = false; this.formError = G6DocsService.messageOf(err, 'Could not save the document.'); },
    });
  }

  remove(): void {
    const uuid = this.form?.uuid;
    if (!uuid || this.saving) return;
    this.saving = true;
    this.api.deleteFleetDocument(uuid).subscribe({
      next: () => { this.saving = false; this.form = null; this.load(); },
      error: err => { this.saving = false; this.formError = G6DocsService.messageOf(err, 'Could not delete the document.'); },
    });
  }

  viewFile(): void {
    const uuid = this.form?.uuid;
    if (!uuid) return;
    this.api.fleetDocumentFile(uuid).subscribe({
      next: b => { const url = URL.createObjectURL(b); window.open(url, '_blank'); setTimeout(() => URL.revokeObjectURL(url), 60000); },
      error: () => this.formError = 'File not found.',
    });
  }
}
