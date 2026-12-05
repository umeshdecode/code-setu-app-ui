import { Pipe, PipeTransform } from '@angular/core';

const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const paise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹ with Indian digit grouping (₹1,25,000). `| inr:true` drops the paise. */
@Pipe({ name: 'inr' })
export class InrPipe implements PipeTransform {
  transform(value: number | string | null | undefined, wholeRupees = false): string {
    const n = Number(value ?? 0);
    return (wholeRupees ? whole : paise).format(isFinite(n) ? n : 0);
  }
}
