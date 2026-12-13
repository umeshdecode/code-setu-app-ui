import { Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from './language.service';

/**
 * `{{ 'Dashboard' | t }}` or `{{ 'Hello {name}' | t:{ name: user } }}`.
 * Impure so a language switch shows at once; the lookup is a plain map read.
 */
@Pipe({ name: 't', pure: false, standalone: true })
export class TranslatePipe implements PipeTransform {
  constructor(private language: LanguageService) { }

  transform(text: string | null | undefined, params?: { [k: string]: any }): string {
    return this.language.t(text, params);
  }
}
