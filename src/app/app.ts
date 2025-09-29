import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {Heroes} from './components/heroes/heroes';
import {Messages} from './components/messages/messages';

@Component({
    standalone: true,
    selector: 'app-root',
    imports: [RouterOutlet, Heroes, Messages],
    templateUrl: './app.html',
    styleUrl: './app.css'
})
export class App {
  protected readonly title = 'Grégoire';
}
