import { Component, Input } from '@angular/core';
import {FormsModule} from '@angular/forms';
import {UpperCasePipe} from '@angular/common';
import {HeroInterface} from "../../data/heroInterface";

@Component({
  selector: 'app-hero-detail',
    imports: [
        FormsModule,
        UpperCasePipe
    ],
  templateUrl: './hero-detail.html',
  styleUrl: './hero-detail.css'
})
export class HeroDetail {
    @Input() hero?: HeroInterface;
}
