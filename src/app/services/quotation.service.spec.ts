import './spec-env';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { InrPipe } from '../component/quotation/inr.pipe';
import { canAccept, canReject, canRevise, Quotation, QuotationService, toPayload } from './quotation.service';

describe('QuotationService', () => {
  let service: QuotationService;
  let http: HttpTestingController;

  const draft: Quotation = {
    uuid: 'u1', quoteType: 'MOVE', customerId: 5, status: 'DRAFT', displayNo: 'Draft',
    subtotal: 100, grandTotal: 105, customerName: 'Ravi',
    lines: [{ lineId: 3, chargeCode: 'TRANSPORT', description: 'Transport', quantity: '2' as any, rate: 50, gstRate: 5, amount: 100 }],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(QuotationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends only editable fields, with numbered lines', () => {
    const p = toPayload(draft);
    expect(p.grandTotal).toBeUndefined();
    expect(p.customerName).toBeUndefined();
    expect(p.status).toBeUndefined();
    expect(p.lines[0]).toEqual(jasmine.objectContaining({ lineId: 3, sortOrder: 0, quantity: 2, rate: 50, gstRate: 5 }));
    expect(p.lines[0].amount).toBeUndefined();
  });

  it('knows which actions each status allows', () => {
    expect(canRevise({ ...draft, status: 'DRAFT' })).toBeFalse();
    expect(canAccept({ ...draft, status: 'SENT' })).toBeTrue();
    expect(canReject({ ...draft, status: 'EXPIRED' })).toBeFalse();
    expect(canAccept({ ...draft, status: 'EXPIRED' })).toBeTrue();
    expect(canRevise({ ...draft, status: 'REJECTED' })).toBeTrue();
    expect(canAccept({ ...draft, status: 'ACCEPTED' })).toBeFalse();
  });

  it('updates a saved draft with PUT and creates a new one with POST', () => {
    service.save(draft).subscribe(q => expect(q.uuid).toBe('u1'));
    const put = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/quotation/u1'));
    put.flush({ responseCode: 200, data: { ...draft } });

    service.save({ ...draft, uuid: null }).subscribe();
    const post = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/quotation'));
    post.flush({ responseCode: 200, data: { ...draft, uuid: 'u2' } });
  });

  it('turns a refusal in the body into an error with the server message', done => {
    service.send('u1', true).subscribe({
      next: () => fail('should not succeed'),
      error: err => {
        expect(QuotationService.messageOf(err)).toBe('The customer has no email address.');
        done();
      },
    });
    const req = http.expectOne(r => r.url.endsWith('/quotation/u1/send'));
    expect(req.request.params.get('channel')).toBe('EMAIL');
    req.flush({ responseCode: 422, responseMessege: 'The customer has no email address.' });
  });

  it('reads a page of quotations', () => {
    service.list({ status: 'SENT', customerId: 5, q: ' ravi ' }, 1).subscribe(p => {
      expect(p.items.length).toBe(1);
      expect(p.totalPages).toBe(3);
    });
    const req = http.expectOne(r => r.url.endsWith('/quotation'));
    expect(req.request.params.get('status')).toBe('SENT');
    expect(req.request.params.get('q')).toBe('ravi');
    expect(req.request.params.get('page')).toBe('1');
    req.flush({ responseCode: 200, dataList: [draft], totalPages: 3, totalRecords: 41 });
  });

  it('formats rupees with Indian grouping', () => {
    const pipe = new InrPipe();
    expect(pipe.transform(125000, true)).toContain('1,25,000');
    expect(pipe.transform(10.5)).toContain('10.50');
    expect(pipe.transform(null)).toContain('0.00');
  });
});
