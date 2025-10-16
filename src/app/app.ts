import { Component, signal } from '@angular/core';
import {RouterLink, RouterOutlet} from '@angular/router';
import {Messages} from './components/messages/messages';

@Component({
    standalone: true,
    selector: 'app-root',
    imports: [RouterOutlet, Messages, RouterLink],
    templateUrl: './app.html',
    styleUrl: './app.css'
})
export class App {
  protected readonly title = 'Grégoire';
}
