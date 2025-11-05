import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Messages } from './components/messages/messages';
import { LanguageService } from './services/language.service';

@Component({
    standalone: true,
    selector: 'app-root',
    imports: [RouterOutlet, Messages, RouterLink],
    templateUrl: './app.html',
    styleUrl: './app.css'
})
export class App {
  protected readonly title = 'Grégoire';
  protected readonly language = inject(LanguageService);

  protected onToggleLanguage(): void {
    this.language.toggleLocale();
  }
}
