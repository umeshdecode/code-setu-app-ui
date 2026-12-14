import { TranslatePipe } from '../../i18n/translate.pipe';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
@Component({
  selector: 'app-about',
  templateUrl: './about.component.html',
  standalone:true,
  imports:[TranslatePipe, 
    CommonModule,MatCardModule,MatButtonModule,MatIconModule,MatListModule
  ],
  styleUrls: ['./about.component.css']
})
export class AboutComponent implements OnInit {

  constructor() { }

  ngOnInit(): void {
  }

}
