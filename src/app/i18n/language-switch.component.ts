import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from './translate.pipe';
import { OptionItem } from '../services/option-list.service';
import { AppLanguage, LanguageService } from './language.service';

/** Language picker (APP_LANGUAGE option list). Used in the profile menu and on the login page. */
@Component({
  selector: 'app-language-switch',
  standalone: true,
  imports: [CommonModule, MatIconModule, TranslatePipe],
  template: `
    <div class="lang-switch" [class.compact]="compact">
      <mat-icon>translate</mat-icon>
      <span class="lang-title" *ngIf="!compact">{{ 'App language' | t }}</span>
      <div class="lang-options">
        <button type="button" *ngFor="let l of languages"
                [class.active]="l.code === language.current"
                (click)="pick(l)">{{ language.nativeName(l) }}</button>
      </div>
    </div>`,
  styles: [`
    .lang-switch { display: flex; align-items: center; gap: 8px; padding: 8px 12px; }
    .lang-title { flex: 1; font-size: 14px; }
    .lang-options { display: flex; gap: 4px; }
    .lang-options button { border: 1px solid #cbd5e1; background: #fff; border-radius: 16px; padding: 3px 10px;
      cursor: pointer; font-size: 13px; color: #334155; }
    .lang-options button.active { background: #2563eb; border-color: #2563eb; color: #fff; font-weight: 600; }
    .compact { padding: 0; justify-content: flex-end; }
  `]
})
export class LanguageSwitchComponent implements OnInit {
  /** Login page: just the buttons, and the choice is not saved to a profile. */
  @Input() compact = false;
  languages: OptionItem[] = [];

  constructor(public language: LanguageService) { }

  ngOnInit(): void {
    this.language.appLanguages().subscribe(rows => this.languages = rows);
  }

  pick(l: OptionItem): void {
    this.language.change(l.code as AppLanguage, !this.compact);
  }
}
